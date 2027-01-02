# OpenTelemetry OTLP Ingestion (`queryflow-otel`)

<div class="qf-meta">
  <div class="qf-meta-item"><strong>Shard:</strong> <code>queryflow-otel</code></div>
  <div class="qf-meta-item"><strong>Repo:</strong> <a href="https://github.com/queryflow-cr/otel">queryflow-cr/otel</a></div>
  <div class="qf-meta-item"><strong>Depends on:</strong> <code>queryflow-engine</code>, <code>queryflow-functions</code>, <code>queryflow-promql</code>, <code>queryflow-metrics</code>, <code>Qard/otlp.cr</code>, <code>Qard/protobuf.cr</code></div>
  <div class="qf-meta-item"><strong>Native deps:</strong> <code>libzstd</code>, <code>libssl</code>, <code>pkg-config</code></div>
  <div class="qf-meta-item"><strong>API:</strong> <a href="/api/queryflow-otel/">Symbol Reference →</a></div>
</div>

**What this adds:** Embeds an OpenTelemetry OTLP HTTP receiver, pre-storage PII redaction & tail-sampling pipeline, live SQL telemetry tables, and Prometheus/OTLP exporters directly inside your QueryFlow application.

**When you don't need it:**
- If you want to trace *QueryFlow's own* query execution plans, use [`queryflow-tracing`](/libraries/tracing) instead.
- If you only want PromQL over your own custom metrics table, [`queryflow-promql`](/libraries/promql) works standalone without an OTLP receiver.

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

## First Working Example

This example starts an OTLP HTTP receiver on an ephemeral port, registers the live OTLP tables on a `Session`, and shuts down cleanly:

```crystal
require "queryflow-otel"

Arrow::MemoryPool.open do |pool|
  QueryFlow::Session.open(QueryFlow::RuntimeEnv.new(memory_pool: pool)) do |session|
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
      port: 0,
      pipeline: pipeline,
    )

    begin
      bound_port = receiver.start
      puts "OTLP HTTP receiver listening on http://127.0.0.1:#{bound_port}"
      # In a long-running service, keep the process alive while OTLP clients
      # POST to /v1/logs, /v1/metrics, /v1/traces, and /v1development/profiles,
      # and query the registered tables via `session.sql(...)`.
    ensure
      receiver.stop
      hub.close
    end
  end
end
```

## Registered SQL Signal Tables

Calling `hub.register_tables(session)` always registers four live streaming SQL tables:
- **`otel_logs`**
- **`otel_metrics`**
- **`otel_traces`**
- **`otel_profiles`**

When a `SeriesStore` is provided to `OtelIngestHub.new(series_store: ...)`, it also registers **`otel_series`** (a cardinality-bounded, TTL-evictable inverted label index compatible with `PromQL::SeriesIndex`).

## HTTP Receiver Endpoints

`OtlpHttpReceiver` serves standard OpenTelemetry and Prometheus endpoints:
- `POST /v1/logs`, `POST /v1/metrics`, `POST /v1/traces`, `POST /v1development/profiles` (Protobuf & JSON, with bounded Gzip/Zstd/Snappy decompression)
- `POST /api/v1/write` (Prometheus Remote-Write via `RemoteWriteCodec`)
- `GET /health` and `GET /metrics`

## Advanced Capabilities

- **Pre-storage pipeline (`Pipeline`, `PiiRedactor`, `TailSampler`):** Redacts sensitive keys/PII patterns and applies per-tenant tail-based trace sampling before storage.
- **Governance:** Supports `AuthProvider`, `QuotaEnforcer`, `UsageMeter`, TLS, and CORS from [`queryflow-metrics`](/libraries/metrics).
- **Distribution & export:** Consistent-hash quorum replication (`OtlpDistributor`), Kafka/NATS broker bridging (`BrokerIngestBridge`), and `PrometheusExporter` / `OtlpMetricsExporter`.

## Related Documentation

- [PromQL Engine (`queryflow-promql`)](/libraries/promql)
- [Plan Tracing (`queryflow-tracing`)](/libraries/tracing)
- [HTTP / SSE / WebSocket API (`queryflow-http-api`)](/libraries/http-api)
