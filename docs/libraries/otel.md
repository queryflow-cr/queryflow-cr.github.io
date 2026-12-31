# OpenTelemetry OTLP Ingestion (`queryflow-otel`)

<div class="qf-meta">
  <div class="qf-meta-item"><strong>Shard:</strong> <code>queryflow-otel</code></div>
  <div class="qf-meta-item"><strong>Repo:</strong> <a href="https://github.com/queryflow-cr/otel">queryflow-cr/otel</a></div>
  <div class="qf-meta-item"><strong>Native deps:</strong> <code>libzstd</code>, <code>libssl</code>, <code>pkg-config</code></div>
  <div class="qf-meta-item"><strong>Built on:</strong> <code>Qard/otlp.cr</code>, <code>Qard/protobuf.cr</code>, <code>queryflow-promql</code>, <code>queryflow-metrics</code></div>
</div>

`queryflow-otel` embeds a complete OpenTelemetry OTLP receiver, pre-storage redaction & tail-sampling pipeline, streaming SQL telemetry tables, series index, and Prometheus/OTLP metrics exporters directly inside QueryFlow.

## Installation

```yaml
dependencies:
  queryflow-otel:
    github: queryflow-cr/otel
    branch: main
```

```crystal
require "queryflow-otel"
```

## Capabilities

- **Spec-compliant OTLP & pprof codecs (`OtlpProto`, `ProfilesCodec`, `Compression`):** Encodes/decodes OTLP `ExportLogsServiceRequest`, `ExportMetricsServiceRequest`, `ExportTraceServiceRequest`, OTLP Profiles (`v1development`), and Google `pprof`, with bounded-memory Gzip, Zstd, and Snappy decompression over pooled off-GC `ScratchBufferPool` buffers.
- **Turnkey HTTP Receiver (`OtlpHttpReceiver`):** Serves standard collector endpoints out of the box:
  - `POST /v1/logs`, `POST /v1/metrics`, `POST /v1/traces`, `POST /v1development/profiles`
  - `POST /api/v1/write` (Prometheus Remote-Write via `RemoteWriteCodec`)
  - `GET /health` and `GET /metrics`
  - Optional `AuthProvider`, `QuotaEnforcer`, `UsageMeter`, TLS, CORS, and `google.rpc.Status` / `partialSuccess` responses
- **Pre-storage Pipeline (`Pipeline`, `PiiRedactor`, `TailSampler`):** Redacts sensitive keys and PII patterns (emails, SSNs, bearer tokens, credit cards) before storage, and applies per-tenant tail-based trace sampling (100% error/high-latency retention + deterministic probabilistic sampling).
- **Live SQL Signal Tables (`OtelIngestHub`, `OtelStreamTable`, `SeriesStore`):** Calling `hub.register_tables(session)` exposes incoming telemetry directly as five streaming SQL tables:
  - `otel_logs`
  - `otel_metrics`
  - `otel_traces`
  - `otel_profiles`
  - `otel_series` (cardinality-bounded, TTL-evictable inverted label index compatible with `PromQL::SeriesIndex`)
- **Distribution & Exporters:** Consistent-hash quorum replication (`OtlpDistributor`), Kafka/NATS broker envelope bridging (`BrokerIngestBridge`), and `PrometheusExporter` / `OtlpMetricsExporter`.

## Quick Example

```crystal
require "queryflow-otel"

pool = Arrow::MemoryPool.new
session = QueryFlow::Session.new(QueryFlow::RuntimeEnv.new(memory_pool: pool))

series_store = QueryFlow::Otel::SeriesStore.new(max_series_per_tenant: 100_000)
hub = QueryFlow::Otel::OtelIngestHub.new(pool: pool, series_store: series_store)
hub.register_tables(session)

pipeline = QueryFlow::Otel::Pipeline.new(
  hub,
  redactor: QueryFlow::Otel::PiiRedactor.new,
  series_store: series_store,
)

receiver = QueryFlow::Otel::OtlpHttpReceiver.new(
  hub,
  host: "127.0.0.1",
  port: 4318,
  pipeline: pipeline,
)

bound_port = receiver.start
puts "OTLP HTTP receiver listening on :#{bound_port}"
# Query `otel_logs`, `otel_metrics`, `otel_traces`, `otel_profiles`, `otel_series` via `session.sql(...)`

receiver.stop
hub.close
```
