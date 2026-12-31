# Choosing Shards

QueryFlow is split into small shards so you only compile—and only install native libraries for—the capabilities your application actually uses. **Most applications only need one or two core shards.**

## Start Minimal

| What you are building | Shards to add | Extra native deps |
|---|---|---|
| Embedded SQL / DataFrames over arrays, CSV, Parquet, Vortex, ORC, Avro, Arrow IPC, Delta, Iceberg, or in-process streams | `queryflow-engine` | `libzstd`, `libssl`, `pkg-config` |
| Standard SQL string, date, math, JSON, Variant, and time-series functions (`UPPER`, `DATE_TRUNC`, `SHA256`, `json_get`, …) | + `queryflow-functions` | Same as `queryflow-engine` |
| Custom connector, index, or Arrow utility without the SQL engine | `queryflow-common` | None |

```yaml
# Recommended default for most Crystal apps
dependencies:
  queryflow-engine:
    github: queryflow-cr/engine
    branch: main
  queryflow-functions:
    github: queryflow-cr/functions
    branch: main
```

::: tip Why not always install the umbrella shard?
The `queryflow` umbrella shard imports all 25 QueryFlow libraries plus ADBC, Arrow Flight SQL, and SQLite federation. On a cold build, `queryflow-engine` + `queryflow-functions` compiles roughly **40% faster** and produces a **~35% smaller** binary than the full umbrella—and doesn't require `libsqlite3`.
:::

## When to Add Optional Extensions

Only add an extension shard when your app needs a specific capability beyond core `queryflow-engine`:

| Need | Add shard | Notes |
|---|---|---|
| Compressed/tailing NDJSON, directory globs, Hive `key=value/` partitions, Debezium CDC, SSE/WebSocket feeds | [`queryflow-connectors`](/libraries/connectors) | Core already includes plain `register_csv` / `register_ndjson` for single files |
| Query an existing SQLite or PostgreSQL database | [`queryflow-db-federation`](/libraries/db-federation) | Adds `libsqlite3` (for SQLite) |
| Let `psql`, BI tools, or Postgres drivers query your app | [`queryflow-pg`](/libraries/pg) | Server & client wire protocol (different from federation!) |
| Expose SQL / PromQL over HTTP, SSE, or WebSockets | [`queryflow-http-api`](/libraries/http-api) | Pulls in `metrics`, `connectors`, and `otel` |
| Embedded durable key-value / SQL storage on disk | [`queryflow-lsm`](/libraries/lsm) | Pure-Crystal WAL + LSM-Tree |
| Hot in-memory + cold Parquet/Vortex storage with skip indexes | [`queryflow-tiered-storage`](/libraries/tiered-storage) | Includes `bloom` and `search` |
| Vector similarity / HNSW search, BM25 full-text, or geospatial `ST_*` | [`queryflow-vector`](/libraries/vector), [`queryflow-search`](/libraries/search), [`queryflow-geo`](/libraries/geo) | Add only the index/UDF pack you need |
| Kafka/Redpanda or NATS/JetStream pipelines | [`queryflow-kafka`](/libraries/kafka), [`queryflow-nats`](/libraries/nats) | Pure-Crystal protocol clients |
| OpenTelemetry OTLP ingestion or PromQL queries | [`queryflow-otel`](/libraries/otel), [`queryflow-promql`](/libraries/promql) | Standalone or combined |
| `EXPLAIN ANALYZE` profiling, plan tracing, or interactive CLI | [`queryflow-metrics`](/libraries/metrics), [`queryflow-tracing`](/libraries/tracing), [`queryflow-cli`](/libraries/cli) | Add for diagnostics or tooling |
| Multi-node cluster execution | [`queryflow-cluster`](/libraries/cluster), [`queryflow-distributed`](/libraries/distributed) | Uses Arrow Flight + Substrait |

## When to Use the `queryflow` Umbrella

Use the all-in-one [`queryflow`](/core/umbrella) shard when:
- You want **SQL `CREATE EXTERNAL TABLE ... STORED AS PARQUET` / `COPY ... TO ... STORED AS PARQUET`** wired up automatically on every session (core `queryflow-engine` supports `register_parquet` directly, whereas SQL `STORED AS PARQUET` auto-registration lives in the umbrella).
- You need the embedded **[ADBC 1.1.0 driver](/core/adbc)** or **[Arrow Flight SQL service](/core/flight-sql)**.
- You are prototyping interactively and want every shard available under one `require "queryflow"`.

## Next Steps

- Learn how to read and write files and cloud buckets in [Querying Files & Cloud Storage](/guide/querying-files).
- Browse all optional shards by use case in the [Extensions Catalogue](/libraries/).
