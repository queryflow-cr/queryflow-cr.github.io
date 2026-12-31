# What is QueryFlow?

**QueryFlow** is a streaming-first, extensible columnar SQL query engine and modular database framework written in Crystal.

If you are familiar with the Rust data ecosystem, think of QueryFlow as Crystal's counterpart to **[Apache DataFusion](https://datafusion.apache.org/)** paired with a continuous streaming runtime (in the spirit of Arroyo, Materialize, and DuckDB)—built end-to-end on native off-GC Apache Arrow memory layouts (`arrow-cr/*`).

## What can you build with it?

QueryFlow is designed as **building blocks** rather than a single rigid database server. Depending on which shards you pull in, you can use it for:

- **Embedded analytics in Crystal applications:** Run vectorized SQL or DataFrame queries over Parquet, Vortex, ORC, Avro, CSV, NDJSON, Delta Lake, Apache Iceberg, or DuckLake datasets directly inside your process—with zero external database daemon.
- **Real-time streaming & CDC pipelines:** Ingest live streams from Kafka, NATS/JetStream, Debezium CDC, SSE, WebSockets, or OpenTelemetry OTLP, compute tumbling/hopping event-time windows or retractable aggregations with `EMIT CHANGES`, and maintain live `MaterializedView`s.
- **Custom database engines & vertical backends:** Combine `queryflow-engine` with `queryflow-lsm` or `queryflow-tiered-storage`, add domain-specific indexes (`queryflow-vector`, `queryflow-search`, `queryflow-geo`, `queryflow-bloom`), and expose your database over PostgreSQL Wire Protocol v3 (`queryflow-pg`), Arrow Flight SQL, ADBC, HTTP/SSE/WebSocket (`queryflow-http-api`), or PromQL (`queryflow-promql`).
- **Multi-node distributed query systems:** Add SWIM gossip membership (`queryflow-cluster`), Substrait plan serialization (`queryflow-substrait`), and Arrow Flight stage shuffling (`queryflow-distributed`) to fan out queries across a cluster.

## Core vs. Additional Libraries

QueryFlow is split into **25 repositories** under [`queryflow-cr`](https://github.com/queryflow-cr) so you only pay compile time and native dependencies for the pieces you actually use:

| Layer | Shards | Role |
|---|---|---|
| **Core** | [`queryflow`](/core/umbrella), [`queryflow-common`](/core/common), [`queryflow-engine`](/core/engine), [`queryflow-functions`](/core/functions) | Shared domain types, SQL/DataFrame/streaming query engine, vectorized UDFs, and the batteries-included umbrella distribution with ADBC & Flight SQL. |
| **Storage & Indexing** | [`lsm`](/libraries/lsm), [`tiered-storage`](/libraries/tiered-storage), [`bloom`](/libraries/bloom), [`vector`](/libraries/vector), [`search`](/libraries/search), [`geo`](/libraries/geo) | Persistent storage engines and specialized indexes / search UDFs. |
| **Connectors & Federation** | [`connectors`](/libraries/connectors), [`kafka`](/libraries/kafka), [`nats`](/libraries/nats), [`db-federation`](/libraries/db-federation), [`otel`](/libraries/otel) | Streaming ingestion/sinks, CDC, external DB federation, and OTLP telemetry. |
| **Protocols & Languages** | [`pg`](/libraries/pg), [`http-api`](/libraries/http-api), [`live-flight`](/libraries/live-flight), [`promql`](/libraries/promql), [`substrait`](/libraries/substrait) | Wire servers/clients, reactive UI streaming, PromQL, and portable logical plans. |
| **Clustering & Observability** | [`cluster`](/libraries/cluster), [`distributed`](/libraries/distributed), [`metrics`](/libraries/metrics), [`tracing`](/libraries/tracing), [`cli`](/libraries/cli) | Multi-node coordination, distributed execution, `EXPLAIN ANALYZE`, plan tracing, and the interactive REPL. |

## Next Steps

- Ready to run your first query? Head to [Getting Started](/guide/getting-started).
- Want to understand how off-GC memory pools, streaming watermarks, and multi-core pipelines work? Read [Architecture & Execution](/guide/architecture).
- Looking for a specific shard? Browse [All Libraries](/libraries/).
