# Execution Plan Tracing & Profiling (`queryflow-tracing`)

<div class="qf-meta">
  <div class="qf-meta-item"><strong>Shard:</strong> <code>queryflow-tracing</code></div>
  <div class="qf-meta-item"><strong>Repo:</strong> <a href="https://github.com/queryflow-cr/tracing">queryflow-cr/tracing</a></div>
  <div class="qf-meta-item"><strong>Depends on:</strong> <code>queryflow-common</code>, <code>queryflow-engine</code></div>
  <div class="qf-meta-item"><strong>Native deps:</strong> <code>libzstd</code>, <code>libssl</code>, <code>pkg-config</code></div>
  <div class="qf-meta-item"><strong>API:</strong> <a href="/api/queryflow-tracing/">Symbol Reference →</a></div>
</div>

**What this adds:** Per-operator and per-partition `ExecutionPlan` instrumentation that emits OpenTelemetry spans and exports visual query profiles—`EXPLAIN ANALYZE`, Graphviz DOT, Mermaid flowcharts, Chrome Trace / Perfetto JSON, and folded flamegraphs.

**When you don't need it:**
- If you want a `system.*` SQL catalog, Prometheus metrics, or multi-tenant auth/quotas, use [`queryflow-metrics`](/libraries/metrics).
- If you want to *ingest* external OpenTelemetry telemetry from other services into SQL tables, use [`queryflow-otel`](/libraries/otel).

## Installation

```yaml
dependencies:
  queryflow-tracing:
    github: queryflow-cr/tracing
    branch: main
```

```crystal
require "queryflow-tracing"
```

## First Working Example

`QueryProfiler.profile` runs a query, yields a scoped result containing the `PlanProfile` (auto-releasing batches on block exit), and lets you export the profile in any supported format:

```crystal
require "queryflow-tracing"

QueryFlow::Session.open do |session|
  session.register("events",
    event: ["login", "query", "logout"],
    latency_ms: [12.4, 48.9, 5.1],
  )

  exporter = QueryFlow::Tracing::InMemorySpanExporter.new
  QueryFlow::Tracing::QueryProfiler.profile(
    session,
    "SELECT event, latency_ms FROM events ORDER BY latency_ms DESC",
    exporter: exporter,
  ) do |result|
    puts result.profile.explain_analyze
    puts result.profile.to_mermaid
  end
end
```

In the `explain_analyze` tree, look for the highest `%` compute share and `rows/sec` bottlenecks—those pinpoint whether a query is spending time in scan decoding, sorting, hashing, or joins.

## Capabilities

- **Thread-safe per-operator & per-partition metrics (`OperatorMetrics`, `PartitionMetrics`):** Atomic counters for `output_rows`, `output_batches`, `output_bytes`, `elapsed_compute_ns`, `wall_time_ns`, `first_batch_ns`, `spill_bytes`, and `partitions_executed`.
- **OpenTelemetry spans (`TraceSpan`, `SpanExporter`):** 32-hex `trace_id`, 16-hex `span_id`, `parent_span_id` DAG linkage, and OTLP/JSON export (`to_otlp_json`, `TraceSpan.otlp_resource_spans_json`) via `InMemorySpanExporter`, `JsonlSpanExporter`, or `CallbackSpanExporter`.
- **Transparent instrumentation (`InstrumentedExec`, `TracingPhysicalOptimizerRule`, `QueryProfiler`):** Preserves partitioning, ordering, boundedness, and `-Dexecution_context` parallel execution.
- **5 Built-in Profile Exporters on `PlanProfile`:**
  - `profile.explain_analyze` — indented operator tree with rows, batches, bytes, compute ms, % share, and rows/sec
  - `profile.to_dot` — Graphviz DOT digraph heat-colored by compute share
  - `profile.to_mermaid` — Mermaid `flowchart TD` diagram with operator stats
  - `profile.to_chrome_trace_json` — Perfetto / `chrome://tracing` JSON Trace Event Format
  - `profile.to_folded_flamegraph` — collapsed stacks for `flamegraph.pl` and `speedscope`

## Related Documentation

- [Metrics, Catalog & Governance (`queryflow-metrics`)](/libraries/metrics)
- [OpenTelemetry OTLP Ingestion (`queryflow-otel`)](/libraries/otel)
- [Architecture & Execution](/core/architecture)
