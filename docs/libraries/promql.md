# PromQL Engine (`queryflow-promql`)

<div class="qf-meta">
  <div class="qf-meta-item"><strong>Shard:</strong> <code>queryflow-promql</code></div>
  <div class="qf-meta-item"><strong>Repo:</strong> <a href="https://github.com/queryflow-cr/promql">queryflow-cr/promql</a></div>
  <div class="qf-meta-item"><strong>Built on:</strong> <a href="https://github.com/Qard/promql.cr"><code>Qard/promql.cr</code></a>, <code>queryflow-engine</code>, <code>queryflow-functions</code></div>
</div>

`queryflow-promql` adds a full **PromQL** parser, relational `LogicalPlanner` / `ExecutionPlan`, vectorized $O(S + T)$ sliding-window evaluator, and drop-in Prometheus/Grafana HTTP API handler to QueryFlow.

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

## Features

- **Full PromQL Parser (`QueryFlow::PromQL::Parser`):** Vector & matrix selectors (`=`, `!=`, `=~`, `!~`), subqueries (`[range:step]`), `offset` and `@` modifiers, range & instant functions (`rate`, `irate`, `increase`, `delta`, `avg_over_time`, `histogram_quantile`, `predict_linear`, `absent`, math/clamp/sort), aggregations (`sum`, `avg`, `min`, `max`, `count`, `stddev`, `stdvar`, `topk`, `bottomk`, `quantile`, `group` with `by`/`without`), binary matching (`bool`, `on`/`ignoring`, `group_left`/`group_right`), and set operators (`and`/`or`/`unless`).
- **Schema-Agnostic (`MetricTableSchema`):** Defaults to OpenTelemetry `otel_metrics` (`MetricTableSchema.otel_default`), while letting you map any custom Arrow table schema (custom column names, direct label columns, second/ms/µs/ns timestamps) and optional `SeriesIndex`.
- **Relational `LogicalPlanner`:** Compiles PromQL into optimizable `QueryFlow::LogicalPlan` / `ExecutionPlan` trees (`TableScan` + `Filter` + `Projection` + pushed-down `Aggregate`/`Sort`/`Limit` + `PromEvalExec`) compatible with `plan.explain`, `LogicalOptimizer`, and `session.collect`.
- **Direct Evaluator & Prometheus HTTP API:** Evaluate instant/range queries directly (`Engine#query_instant`, `Engine#query_range`, `label_names`, `label_values`, `metadata`) or mount `HttpApiHandler` for Grafana/Prometheus `/api/v1/{query,query_range,labels,label/:name/values,series,metadata}`.

## Quick Example

```crystal
require "queryflow-promql"

base_sec = 1_700_000_000_i64
base_ns = base_sec * 1_000_000_000_i64
eval_time_sec = (base_sec + 60_i64).to_f64

batch = Arrow::RecordBatch.from(
  time_unix_nano: [base_ns, base_ns + 60_000_000_000_i64],
  service_name: ["api", "api"],
  name: ["http_requests_total", "http_requests_total"],
  value: [100.0, 220.0],
  attributes_json: [%({"env":"prod"}), %({"env":"prod"})],
  tenant_id: ["acme", "acme"],
)

session = QueryFlow::Session.new
table = session.register_batches("otel_metrics", batch.schema, [batch])

begin
  planner = QueryFlow::PromQL::LogicalPlanner.new(session)
  plan = planner.plan(%{sum by (service_name) (rate(http_requests_total[5m])) * 60}, eval_time_sec)
  puts plan.explain

  batches = session.collect(plan)
  begin
    batches.each { |b| puts "rows=#{b.row_count}" }
  ensure
    batches.each(&.release)
  end
ensure
  table.release
end
```
