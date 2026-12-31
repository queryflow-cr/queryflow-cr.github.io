# SQL & Streaming Engine (`queryflow-engine`)

<div class="qf-meta">
  <div class="qf-meta-item"><strong>Shard:</strong> <code>queryflow-engine</code></div>
  <div class="qf-meta-item"><strong>Repo:</strong> <a href="https://github.com/queryflow-cr/engine">queryflow-cr/engine</a></div>
  <div class="qf-meta-item"><strong>Native deps:</strong> <code>libssl</code>, <code>libzstd</code>, <code>pkg-config</code></div>
</div>

`queryflow-engine` is the heart of QueryFlow—the Crystal counterpart to Apache DataFusion's `datafusion-core`, `datafusion-expr`, `datafusion-optimizer`, and `datafusion-physical-plan` crates, extended with first-class streaming operators, event-time watermarks, and incremental `EMIT CHANGES` retractions.

## Installation

```yaml
dependencies:
  queryflow-engine:
    github: queryflow-cr/engine
    branch: main
```

```crystal
require "queryflow-engine"
```

## Session & RuntimeEnv

`QueryFlow::Session` is the main entry point for registering catalogs, tables, object stores, UDFs, and running SQL or DataFrame queries. Pass a `QueryFlow::RuntimeEnv` to share a custom `Arrow::MemoryPool` (with optional byte limits) or disk spill manager:

```crystal
pool = Arrow::MemoryPool.new(limit_bytes: 512_i64 * 1024 * 1024)
env = QueryFlow::RuntimeEnv.new(memory_pool: pool)
session = QueryFlow::Session.new(env)
```

Key `Session` capabilities:
- **Catalogs & schemas:** `register_catalog`, `register_schema`, `register_table`, `deregister_table`, plus built-in `information_schema` (`tables`, `columns`, `schemata`).
- **SQL dialects:** `session.dialect = ...` (supports `sql-parser`'s multi-dialect SQL parsing) and parameterized SQL plan caching (`clear_sql_plan_cache`, `param_plan_cache_hits`).
- **Execution methods:** `session.sql(query)`, `session.sql_df(query)`, `session.collect(plan)`, `session.execute_sql_stream(...)`, and compile-time typed `session.stream_typed(RowType, plan)`.

## Registering Data Sources

### In-Memory Batches & Live Streams

```crystal
# Bounded in-memory table
session.register_batches("orders", schema, [batch1, batch2])

# Unbounded streaming table backed by a Crystal Channel(StreamMessage)
ch = Channel(QueryFlow::StreamMessage).new(16)
session.register_stream("events", schema, ch)
```

### File Formats & Lakehouse Tables

`queryflow-engine` includes native Arrow-backed providers for columnar files and lakehouse tables:

| Method | Format / Catalog |
|---|---|
| `register_parquet(name, uri)` | Apache Parquet (row-group pruning + filter evaluation while decoding) |
| `register_vortex(name, uri)` | Vortex `.vortex` (projection + zone-map pruning + limit pushdown) |
| `register_orc(name, uri)` | Apache ORC (stripe statistics pruning) |
| `register_avro(name, uri)` | Apache Avro |
| `register_arrow_ipc(name, uri)` / `register_ipc(name, uri)` | Arrow IPC / Feather v2 / QIPC |
| `register_csv(name, uri, ...)` | Delimited CSV |
| `register_ndjson(name, uri, ...)` | Newline-delimited JSON |
| `register_delta(name, uri, ...)` | Delta Lake table |
| `register_iceberg(name, uri, ...)` | Apache Iceberg v2 & REST Catalog |
| `register_ducklake(name, uri, ...)` | DuckLake catalog |

Register cloud backends with `session.register_object_store("s3", store)` (or `"gs"`, `"az"`) to read any of these formats directly from cloud object storage. You can also write query results back with `write_csv`, `write_ipc`, `write_ndjson`, or SQL `COPY ... TO`.

## DataFrame API

Prefer a fluent Crystal API over raw SQL strings? Use `session.dataframe("sales")` or `session.sql_df(...)`:

```crystal
df = session.dataframe("sales")
  .filter(QueryFlow::Expr.col("amount") > QueryFlow::Expr.lit(10.0))
  .select_columns(:region, :amount)
  .sort("amount")
  .limit(50)

puts df.explain
puts df.show(20)

df.each_batch do |batch|
  puts "Batch rows: #{batch.row_count}"
end
```

`DataFrame` supports `filter`, `project`, `select_columns`, `with_column`, `with_column_renamed`, `drop_columns`, `sort`, `distinct`, `limit`, `aggregate`, `join`, `cross_join`, `union`, `union_distinct`, `intersect`, `except`, `window`, `cache` / `release_cache`, `count`, `show`, `explain`, `write_csv`, and `write_ipc`.

## Streaming SQL, Windows & `MaterializedView`

QueryFlow executes both bounded and unbounded queries over the same operator pipeline:

- **Event-time windows:** `TUMBLE` and `HOP` windowing with automatic state eviction as `QueryFlow::Watermark` advances.
- **Streaming joins:** `SymmetricHashJoinExec` maintains dual state across two live streams.
- **Incremental `EMIT CHANGES`:** Continuous aggregations emit changelog retractions (`+I`, `-U`, `+U`, `-D`) as keys update.
- **`MaterializedView`:** Consumes a changelog `RecordBatchStream` and maintains the live Z-set result table in memory:

```crystal
plan = session.sql(<<-SQL)
  SELECT region, SUM(amount) AS total
  FROM live_sales
  GROUP BY region
  EMIT CHANGES
SQL

exec = session.create_physical_plan(plan)
stream = exec.execute(0, QueryFlow::TaskContext.new(session.runtime_env))

view = QueryFlow::MaterializedView.new(exec.schema)
view.consume(stream)
puts "Active groups: #{view.row_count}"
puts view.rows
```

## Compile-Time Typed Row Decoding

Use `QueryFlow.define_schema` to decode columnar batches directly into typed Crystal structs without manual column downcasting:

```crystal
QueryFlow.define_schema SalesRow, region: String, total: Float64

plan = session.sql("SELECT region, SUM(amount) AS total FROM sales GROUP BY region")
session.stream_typed(SalesRow, plan).each do |row|
  puts "#{row.region} => #{row.total}"
end
```

## Extending the Engine

Every major extension point is a standard Crystal `module`:

- **Custom data sources:** Include `QueryFlow::TableProvider` (implement `#schema`, `#boundedness`, `#scan`, and optionally `#supports_filter_pushdown`, `#statistics`, `#insert_batches`) and register via `session.register_table("my_table", provider)`.
- **Custom catalogs & schemas:** Include `QueryFlow::CatalogProvider` or `QueryFlow::SchemaProvider` and register via `session.register_catalog` / `session.register_schema`.
- **Custom functions:** Register vectorized `ScalarUDF`, `AggregateUDF`, `WindowUDF`, or `TableFunction` via `session.register_udf`, `register_udaf`, `register_udwf`, and `register_udtf`.
- **Custom formats & `COPY TO` writers:** Hook into `CREATE EXTERNAL TABLE ... STORED AS ...` and `COPY ... TO` via `session.register_external_format` and `session.register_copy_writer`.
