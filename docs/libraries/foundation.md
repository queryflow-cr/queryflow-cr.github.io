# Foundation Shards (Arrow, ObjectStore & SQL Parser)

QueryFlow sits atop three sister Crystal organizations that are also usable standalone outside QueryFlow:

## Apache Arrow Columnar Stack (`arrow-cr`)

| Shard | Repository | Role |
|---|---|---|
| `arrow` | [`arrow-cr/arrow`](https://github.com/arrow-cr/arrow) | Off-GC 64-byte aligned buffers, `Arrow::MemoryPool`, primitive/view/nested arrays, `RecordBatch`, `SelectionVector`, `RowEncoder`, vectorized compute kernels, and Arrow C Data Interface. |
| `arrow-ipc` | [`arrow-cr/arrow-ipc`](https://github.com/arrow-cr/arrow-ipc) | Arrow IPC File (Feather v2) and IPC Stream readers/writers. |
| `arrow-parquet` | [`arrow-cr/arrow-parquet`](https://github.com/arrow-cr/arrow-parquet) | Native Apache Parquet reader/writer with Zstd/Snappy/Gzip/LZ4 compression and row-group statistics. |
| `arrow-vortex` | [`arrow-cr/arrow-vortex`](https://github.com/arrow-cr/arrow-vortex) | Vortex `.vortex` columnar format reader/writer with zone maps and Pco compression. |
| `arrow-avro` / `arrow-orc` | [`arrow-cr/arrow-avro`](https://github.com/arrow-cr/arrow-avro), [`arrow-cr/arrow-orc`](https://github.com/arrow-cr/arrow-orc) | Apache Avro and Apache ORC readers/writers. |
| `arrow-variant` | [`arrow-cr/arrow-variant`](https://github.com/arrow-cr/arrow-variant) | Binary semi-structured Variant encoding (used by `queryflow-functions` Variant UDFs). |
| `arrow-flight` / `arrow-flight-sql` | [`arrow-cr/arrow-flight`](https://github.com/arrow-cr/arrow-flight), [`arrow-cr/arrow-flight-sql`](https://github.com/arrow-cr/arrow-flight-sql) | Arrow Flight gRPC streaming and Flight SQL protocol types & client/server. |
| `arrow-adbc` | [`arrow-cr/arrow-adbc`](https://github.com/arrow-cr/arrow-adbc) | Arrow Database Connectivity (ADBC) 1.1.0 driver/connection/statement interfaces. |

### Lakehouse Table Formats

| Shard | Repository | Session Helper |
|---|---|---|
| `arrow-delta` | [`arrow-cr/arrow-delta`](https://github.com/arrow-cr/arrow-delta) | `session.register_delta("orders", uri)` |
| `arrow-iceberg` | [`arrow-cr/arrow-iceberg`](https://github.com/arrow-cr/arrow-iceberg) | `session.register_iceberg("warehouse", uri)` (v2 + REST Catalog) |
| `arrow-ducklake` | [`arrow-cr/arrow-ducklake`](https://github.com/arrow-cr/arrow-ducklake) | `session.register_ducklake("lake", uri)` |

## Cloud Object Storage (`object-store-cr`)

All QueryFlow file formats, lakehouses, and [`queryflow-tiered-storage`](/libraries/tiered-storage) talk to storage through the `IOStore::ObjectStore` interface:

- [`object-store-cr/object-store`](https://github.com/object-store-cr/object-store) — Core trait + local filesystem, in-memory, and HTTP stores
- [`object-store-cr/object-store-s3`](https://github.com/object-store-cr/object-store-s3) — Amazon S3 & S3-compatible stores (MinIO, R2, Tigris)
- [`object-store-cr/object-store-gcs`](https://github.com/object-store-cr/object-store-gcs) — Google Cloud Storage
- [`object-store-cr/object-store-azure`](https://github.com/object-store-cr/object-store-azure) — Azure Blob Storage

Register any cloud store once on your `Session` and query `s3://`, `gs://`, or `az://` URIs transparently:

```crystal
require "queryflow"

s3 = IOStore::S3ObjectStore.new(bucket: "my-lakehouse", region: "us-east-1")
session = QueryFlow::Session.new
session.register_object_store("s3", s3)
session.register_parquet("events", "s3://my-lakehouse/events/2026.parquet")
```

## Multi-Dialect SQL Parser (`sql-parser-cr`)

[`sql-parser-cr/sql-parser`](https://github.com/sql-parser-cr/sql-parser) provides QueryFlow's extensible SQL lexer, AST, and dialect definitions (ANSI, PostgreSQL, MySQL, BigQuery, Snowflake, DuckDB, plus streaming SQL extensions like `EMIT CHANGES` and `WATERMARK`).
