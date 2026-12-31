# Execution Plan Tracing & Profiling (`queryflow-tracing`)

<div class="qf-meta">
  <div class="qf-meta-item"><strong>Shard:</strong> <code>queryflow-tracing</code></div>
  <div class="qf-meta-item"><strong>Repo:</strong> <a href="https://github.com/queryflow-cr/tracing">queryflow-cr/tracing</a></div>
  <div class="qf-meta-item"><strong>Depends on:</strong> <code>queryflow-common</code>, <code>queryflow-engine</code></div>
</div>

`queryflow-tracing` instruments every operator in a QueryFlow `ExecutionPlan` tree to emit OpenTelemetry-compatible spans and export rich visual query profiles—`EXPLAIN ANALYZE`, Graphviz DOT, Mermaid flowcharts, Chrome Trace / Perfetto JSON, and Brendan Gregg folded flamegraphs.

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

## Capabilities

- **Thread-safe per-operator & per-partition metrics (`OperatorMetrics`, `PartitionMetrics`):** Atomic counters for `output_rows`, `output_batches`, `output_bytes`, `elapsed_compute_ns`, `wall_time_ns`, `first_batch_ns`, `spill_bytes`, and `partitions_executed`.
- **OpenTelemetry-compatible spans (`TraceSpan`, `SpanExporter`):** 32-hex `trace_id`, 16-hex `span_id`, `parent_span_id` DAG linkage, and OTLP/JSON export (`to_otlp_json`, `TraceSpan.otlp_resource_spans_json`) via `InMemorySpanExporter`, `JsonlSpanExporter`, or `CallbackSpanExporter`.
- **Transparent instrumentation (`InstrumentedExec`, `TracingPhysicalOptimizerRule`, `QueryProfiler`):** Preserves exact partitioning, ordering, boundedness, and multi-partition `-Dexecution_context` execution.
- **5 Built-In Profile Exporters on `PlanProfile`:**
  - `profile.explain_analyze` — indented operator tree with rows, batches, bytes, compute ms, % share, and rows/sec
  - `profile.to_dot` — Graphviz DOT digraph heat-colored by compute share
  - `profile.to_mermaid` — Mermaid `flowchart TD` diagram with operator stats
  - `profile.to_chrome_trace_json` — Perfetto / `chrome://tracing` JSON Trace Event Format
  - `profile.to_folded_flamegraph` — collapsed stacks (`Root;SortExec;HashAggregateExec;MemorySourceExec 1420`) for `flamegraph.pl` and `speedscope`

## Quick Example

```crystal
require "queryflow-tracing"

session = QueryFlow::Session.new
pool = session.memory_pool

schema = Arrow::Schema.new([
  Arrow::Field.new("event", Arrow::DataType::Utf8View, nullable: false),
  Arrow::Field.new("latency_ms", Arrow::DataType::Float64, nullable: false),
])
batch = Arrow::RecordBatch.new(schema, [
  Arrow::Utf8ViewArray.from_values(["login", "query", "logout"], pool: pool),
  Arrow::Float64Array.from_values([12.4, 48.9, 5.1], pool: pool),
] of Arrow::ColumnArray)
table = session.register_batches("events", schema, [batch])

exporter = QueryFlow::Tracing::InMemorySpanExporter.new
result = QueryFlow::Tracing::QueryProfiler.profile(
  session,
  "SELECT event, latency_ms FROM events ORDER BY latency_ms DESC",
  exporter: exporter,
)

puts result.profile.explain_analyze
puts result.profile.to_mermaid

result.release
table.release
```
