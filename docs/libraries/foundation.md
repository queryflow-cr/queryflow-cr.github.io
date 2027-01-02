# Foundation Shards (Arrow, ObjectStore & SQL Parser)

Ordinary QueryFlow applications receive the required foundation shards transitively through `queryflow-engine`—you do not need to install them manually unless you are configuring a specific cloud object-storage backend (`object-store-s3`, `object-store-gcs`, `object-store-azure`) or using the Arrow / SQL parser APIs directly.

You can browse the complete Crystal API reference for every foundation shard in the [API Reference](/api/).

## Apache Arrow Columnar Stack (`arrow-cr`)

| Shard | Repository | API Docs | Role |
|---|---|---|---|
| `arrow` *(umbrella)* | [`arrow-cr/arrow`](https://github.com/arrow-cr/arrow) | [API →](/api/arrow/) | Bundles [`arrow-buffer`](/api/arrow-buffer/), [`arrow-schema`](/api/arrow-schema/), [`arrow-array`](/api/arrow-array/), compute kernels ([`arith`](/api/arrow-arith/), [`cast`](/api/arrow-cast/), [`ord`](/api/arrow-ord/), [`select`](/api/arrow-select/), [`predicate`](/api/arrow-predicate/), [`row`](/api/arrow-row/), [`stats`](/api/arrow-stats/)), and [`arrow-ffi`](/api/arrow-ffi/). |
| `arrow-ipc` | [`arrow-cr/arrow-ipc`](https://github.com/arrow-cr/arrow-ipc) | [API →](/api/arrow-ipc/) | Arrow IPC File (Feather v2) and IPC Stream readers/writers. |
| `arrow-parquet` | [`arrow-cr/arrow-parquet`](https://github.com/arrow-cr/arrow-parquet) | [API →](/api/arrow-parquet/) | Native Apache Parquet reader/writer with Zstd/Snappy/Gzip/LZ4 compression and row-group statistics. |
| `arrow-vortex` | [`arrow-cr/arrow-vortex`](https://github.com/arrow-cr/arrow-vortex) | [API →](/api/arrow-vortex/) | Vortex `.vortex` columnar format reader/writer with zone maps. |
| `arrow-avro` / `arrow-orc` | [`arrow-cr/arrow-avro`](https://github.com/arrow-cr/arrow-avro), [`arrow-cr/arrow-orc`](https://github.com/arrow-cr/arrow-orc) | [Avro](/api/arrow-avro/) · [ORC](/api/arrow-orc/) | Apache Avro and Apache ORC readers/writers. |
| `arrow-variant` | [`arrow-cr/arrow-variant`](https://github.com/arrow-cr/arrow-variant) | [API →](/api/arrow-variant/) | Binary semi-structured Variant encoding (used by `queryflow-functions` Variant UDFs). |
| `arrow-flight` / `arrow-flight-sql` | [`arrow-cr/arrow-flight`](https://github.com/arrow-cr/arrow-flight), [`arrow-cr/arrow-flight-sql`](https://github.com/arrow-cr/arrow-flight-sql) | [Flight](/api/arrow-flight/) · [Flight SQL](/api/arrow-flight-sql/) | Arrow Flight gRPC streaming and Flight SQL protocol types & client/server. |
| `arrow-adbc` | [`arrow-cr/arrow-adbc`](https://github.com/arrow-cr/arrow-adbc) | [API →](/api/arrow-adbc/) | Arrow Database Connectivity (ADBC) 1.1.0 driver/connection/statement interfaces. |

### Lakehouse Table Formats

| Shard | Repository | API Docs | Session Helper |
|---|---|---|---|
| `arrow-delta` | [`arrow-cr/arrow-delta`](https://github.com/arrow-cr/arrow-delta) | [API →](/api/arrow-delta/) | `session.register_delta("orders", uri)` |
| `arrow-iceberg` | [`arrow-cr/arrow-iceberg`](https://github.com/arrow-cr/arrow-iceberg) | [API →](/api/arrow-iceberg/) | `session.register_iceberg("warehouse", uri)` (v2 + REST Catalog) |
| `arrow-ducklake` | [`arrow-cr/arrow-ducklake`](https://github.com/arrow-cr/arrow-ducklake) | [API →](/api/arrow-ducklake/) | `session.register_ducklake("lake", uri)` |

## Cloud Object Storage (`object-store-cr`)

All QueryFlow file readers, lakehouses, and [`queryflow-tiered-storage`](/libraries/tiered-storage) read and write through the `ObjectStore` interface (also available as `QueryFlow::IOStore::ObjectStore`):

- [`object-store-cr/object-store`](https://github.com/object-store-cr/object-store) ([API →](/api/object-store/)) — Core trait + local filesystem, in-memory, and HTTP stores (included with `queryflow-engine`)
- [`object-store-cr/object-store-s3`](https://github.com/object-store-cr/object-store-s3) ([API →](/api/object-store-s3/)) — Amazon S3 & S3-compatible stores (MinIO, R2, Tigris)
- [`object-store-cr/object-store-gcs`](https://github.com/object-store-cr/object-store-gcs) ([API →](/api/object-store-gcs/)) — Google Cloud Storage
- [`object-store-cr/object-store-azure`](https://github.com/object-store-cr/object-store-azure) ([API →](/api/object-store-azure/)) — Azure Blob Storage

Add only the cloud backend shard you need alongside `queryflow-engine`:

```yaml
dependencies:
  queryflow-engine:
    github: queryflow-cr/engine
    branch: main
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

  # `s3` is already bound to "my-lakehouse", so pass the object key after `s3://`:
  session.register_parquet("events", "s3://events/2026.parquet")
end
```

<Note title="Bucket-specific store vs. multi-bucket URI routing">
- A single `ObjectStore::S3ObjectStore.new(bucket: "my-lakehouse", ...)` already targets that bucket; the registry forwards everything after `s3://` as the object key. Passing `s3://my-lakehouse/events/2026.parquet` to a bucket-bound store would double the bucket prefix.
- If you want conventional multi-bucket `s3://<bucket>/<key>` URIs routed dynamically across buckets, see [`queryflow-cli`](/libraries/cli)'s S3 URI router or register a separate scheme per bucket.
</Note>

## SQL Parser (`sql-parser-cr`)

[`sql-parser-cr/sql-parser`](https://github.com/sql-parser-cr/sql-parser) ([API →](/api/sql-parser/)) provides QueryFlow's extensible SQL lexer, AST, and dialect definitions—supporting **ANSI**, **PostgreSQL**, and **Streaming** SQL dialects (including `EMIT CHANGES`, `TUMBLE`, `HOP`, and `WATERMARK`).
