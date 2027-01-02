# PromQL Engine (`queryflow-promql`)

<div class="qf-meta">
  <div class="qf-meta-item"><strong>Shard:</strong> <code>queryflow-promql</code></div>
  <div class="qf-meta-item"><strong>Repo:</strong> <a href="https://github.com/queryflow-cr/promql">queryflow-cr/promql</a></div>
  <div class="qf-meta-item"><strong>Depends on:</strong> <code>queryflow-engine</code>, <code>queryflow-functions</code>, <a href="https://github.com/Qard/promql.cr"><code>Qard/promql.cr</code></a></div>
  <div class="qf-meta-item"><strong>Native deps:</strong> <code>libzstd</code>, <code>libssl</code>, <code>pkg-config</code></div>
  <div class="qf-meta-item"><strong>API:</strong> <a href="/api/queryflow-promql/">Symbol Reference →</a></div>
</div>

**What this adds:** A complete **PromQL** parser, relational `LogicalPlanner` / `ExecutionPlan`, vectorized O(S + T) sliding-window evaluator, and drop-in Prometheus/Grafana HTTP API handler over any QueryFlow metrics table.

**When you don't need it:**
- You do **not** need [`queryflow-otel`](/libraries/otel) to use `queryflow-promql`—it works standalone over any Crystal table or Parquet file mapped via `MetricTableSchema`.
- If you only want SQL time-series helpers (`rate`, `histogram_quantile`, `time_bucket_gapfill`), core [`queryflow-functions`](/core/functions) already provides them without PromQL syntax.

## Installation

```yaml
dependencies:
  queryflow-promql:
    github: queryflow-cr/promql
    branch: main
```

```crystal
require "queryflow-promql"
```

## First Working Example

This standalone example registers a custom `otel_metrics` table (passing columns as a `NamedTuple` because `name` matches `session.register`'s table-name parameter) and evaluates a PromQL `rate(...)` aggregation:

```crystal
require "queryflow-promql"

base_sec = 1_700_000_000_i64
base_ns = base_sec * 1_000_000_000_i64
eval_time_sec = (base_sec + 60_i64).to_f64

QueryFlow::Session.open do |session|
  session.register("otel_metrics", {
    time_unix_nano: [base_ns, base_ns + 60_000_000_000_i64],
    service_name: ["api", "api"],
    name: ["http_requests_total", "http_requests_total"],
    value: [100.0, 220.0],
    attributes_json: [%({"env":"prod"}), %({"env":"prod"})],
    tenant_id: ["acme", "acme"],
  })

  planner = QueryFlow::PromQL::LogicalPlanner.new(session)
  plan = planner.plan(%{sum by (service_name) (rate(http_requests_total[5m])) * 60}, eval_time_sec)

  session.each_batch(plan) do |batch|
    puts "Computed #{batch.row_count} PromQL result row(s)"
  end
end
```

## Capabilities

- **Full PromQL Parser (`QueryFlow::PromQL::Parser`):** Vector & matrix selectors (`=`, `!=`, `=~`, `!~`), subqueries (`[range:step]`), `offset` and `@` modifiers, range & instant functions (`rate`, `irate`, `increase`, `delta`, `avg_over_time`, `histogram_quantile`, `predict_linear`, `absent`, math/clamp/sort), aggregations (`sum`, `avg`, `min`, `max`, `count`, `stddev`, `stdvar`, `topk`, `bottomk`, `quantile`, `group` with `by`/`without`), binary matching (`bool`, `on`/`ignoring`, `group_left`/`group_right`), and set operators (`and`/`or`/`unless`).
- **Schema-Agnostic (`MetricTableSchema`):** Defaults to OpenTelemetry `otel_metrics` (`MetricTableSchema.otel_default`), while letting you map custom column names, direct label columns, any timestamp unit (s/ms/µs/ns), and an optional `SeriesIndex`.
- **Relational `LogicalPlanner`:** Compiles PromQL into optimizable `QueryFlow::LogicalPlan` / `ExecutionPlan` trees (`TableScan` + `Filter` + `Projection` + pushed-down `Aggregate`/`Sort`/`Limit` + `PromEvalExec`).
- **Direct Evaluator & Grafana HTTP API:** Evaluate instant/range queries directly (`Engine#query_instant`, `Engine#query_range`, `label_names`, `label_values`, `metadata`) or mount `HttpApiHandler` for `/api/v1/{query,query_range,labels,label/:name/values,series,metadata}`.

## Related Documentation

- [OpenTelemetry OTLP (`queryflow-otel`)](/libraries/otel)
- [HTTP / SSE / WebSocket API (`queryflow-http-api`)](/libraries/http-api)
- [Built-in Functions & Sketches (`queryflow-functions`)](/core/functions)
