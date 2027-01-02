# Querying Files & Cloud Storage

QueryFlow lets you register local files, directories, and cloud object-storage buckets as SQL tables—and query them with the exact same SQL or DataFrame code you use for in-memory arrays.

## Supported File Formats in `queryflow-engine`

Registering a file inspects its schema and metadata without eagerly loading the whole file into memory:

| Method | Format | Notes |
|---|---|---|
| `register_csv(name, uri, ...)` | CSV | Automatic schema inference or explicit `schema:` |
| `register_ndjson(name, uri, ...)` | Newline-delimited JSON | Single-file reader (add [`queryflow-connectors`](/libraries/connectors) for gzip/zstd/tailing/globs) |
| `register_parquet(name, uri)` | Apache Parquet | Row-group statistics pruning + filter pushdown while decoding |
| `register_vortex(name, uri)` | Vortex (`.vortex`) | Projection, zone-map pruning, and limit pushdown |
| `register_orc(name, uri)` | Apache ORC | Stripe statistics pruning |
| `register_avro(name, uri)` | Apache Avro | Schema read from file header |
| `register_arrow_ipc(name, uri)` | Apache Arrow IPC / Feather v2 | Zero-copy columnar file format |
| `register_ipc(name, uri)` | QueryFlow QIPC | Compact internal streaming/file IPC format |
| `register_delta(name, uri, ...)` | Delta Lake | Reads Delta transaction logs |
| `register_iceberg(name, uri, ...)` | Apache Iceberg | Iceberg tables & REST Catalog |
| `register_ducklake(name, uri, ...)` | DuckLake | DuckLake catalog metadata |

## Reading a Local CSV File

Create `sales.csv`:

```text title="sales.csv"
region,amount
east,10.0
west,25.0
east,15.0
north,40.0
```

Query it with `register_csv`:

```crystal
require "queryflow-engine"

QueryFlow::Session.open do |session|
  session.register_csv("sales", "sales.csv")

  puts session.sql_df(<<-SQL).show
    SELECT region, SUM(amount) AS revenue, COUNT(*) AS orders
    FROM sales
    GROUP BY region
    ORDER BY revenue DESC, region
  SQL
end
```

```text title="Output"
+--------+---------+--------+
| region | revenue | orders |
+--------+---------+--------+
| north  | 40.0    | 1      |
| east   | 25.0    | 2      |
| west   | 25.0    | 1      |
+--------+---------+--------+
```

## Reading Parquet Files

Swapping CSV for Parquet changes only one line:

```crystal check
require "queryflow-engine"

QueryFlow::Session.open do |session|
  session.register_parquet("events", "file:///data/events.parquet")

  puts session.sql_df(<<-SQL).show
    SELECT event_type, COUNT(*) AS total
    FROM events
    WHERE status >= 400
    GROUP BY event_type
    ORDER BY total DESC
  SQL
end
```

Because `register_parquet` pushes projections and `WHERE` predicates into the reader, QueryFlow only decodes the referenced columns and skips row groups whose min/max statistics cannot match `status >= 400`.

<Info title="SQL `CREATE EXTERNAL TABLE ... STORED AS PARQUET`">
Direct Crystal registration (`session.register_parquet`, `register_vortex`, `register_orc`, `register_avro`) works in `queryflow-engine` alone. Automatic SQL `CREATE EXTERNAL TABLE ... STORED AS PARQUET` / `COPY ... STORED AS PARQUET` handlers are wired up automatically by the [`queryflow` umbrella](/core/umbrella), or can be registered manually via `session.register_external_format`.
</Info>

## Writing Query Results to Files

You can export results using SQL `COPY ... TO` (CSV, NDJSON, or Arrow IPC in `queryflow-engine`) or via `DataFrame` helpers (`write_csv`, `write_ipc`):

```crystal
require "queryflow-engine"

QueryFlow::Session.open do |session|
  session.register("sales",
    region: ["east", "west", "east", "north"],
    amount: [10.0, 25.0, 15.0, 40.0],
  )

  # SQL COPY TO
  session.each_batch(<<-SQL) { }
    COPY (
      SELECT region, SUM(amount) AS revenue
      FROM sales
      GROUP BY region
      ORDER BY revenue DESC, region
    ) TO 'file:///tmp/region_revenue.csv' STORED AS CSV
  SQL

  # Or via DataFrame helpers
  session.dataframe("sales")
    .filter(QueryFlow.col("amount") > 10.0)
    .write_csv("/tmp/large_sales.csv")
end
```

## Reading from Cloud Storage (S3, GCS, Azure)

All file readers go through `ObjectStore::Registry` on the `Session`. Register a cloud store scheme once (without `://`), then pass URIs using that scheme:

```yaml
# Add the cloud store backend you need to shard.yml
dependencies:
  object-store-s3:
    github: object-store-cr/object-store-s3
    branch: main
```

```crystal check
require "queryflow-engine"
require "object-store-s3"

QueryFlow::Session.open do |session|
  s3 = ObjectStore::S3ObjectStore.new(bucket: "my-lakehouse", region: "us-east-1")
  session.register_object_store("s3", s3)

  # Because `s3` is already scoped to "my-lakehouse", the URI path is the object key:
  session.register_parquet("events", "s3://events/2026.parquet")
end
```

<Warning title="Scheme registration &amp; bucket paths">
- Always pass the scheme **without** `://`—for example `"s3"` or `"mem"`, not `"s3://"` or `"mem://"`.
- A bucket-specific `ObjectStore::S3ObjectStore` already knows its bucket, so pass `"s3://events/2026.parquet"` (do not repeat the bucket name in the URI, or the store will request `/my-lakehouse/my-lakehouse/events/2026.parquet`).
</Warning>

## Multi-File Directories, Globs & Hive Partitions

Need to scan an entire directory of files, use globs like `logs/region=*/part-*.ndjson.zst`, or extract Hive `key=value/` partition columns automatically? Add the [`queryflow-connectors`](/libraries/connectors) extension shard and use `session.register_listing(...)`.

## Next Steps

- Learn when to use SQL vs. the fluent DataFrame API in [SQL & DataFrames](/guide/sql-and-dataframes).
- Learn all the ways to consume query results in [Reading Results & Typed Rows](/guide/reading-results).
