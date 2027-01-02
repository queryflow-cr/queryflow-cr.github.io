# Metrics, Catalog & Governance (`queryflow-metrics`)

<div class="qf-meta">
  <div class="qf-meta-item"><strong>Shard:</strong> <code>queryflow-metrics</code></div>
  <div class="qf-meta-item"><strong>Repo:</strong> <a href="https://github.com/queryflow-cr/metrics">queryflow-cr/metrics</a></div>
  <div class="qf-meta-item"><strong>Depends on:</strong> <code>queryflow-engine</code></div>
  <div class="qf-meta-item"><strong>Native deps:</strong> <code>libzstd</code>, <code>libssl</code>, <code>pkg-config</code></div>
  <div class="qf-meta-item"><strong>API:</strong> <a href="/api/queryflow-metrics/">Symbol Reference →</a></div>
</div>

**What this adds:** Three production operations toolkits in one shard:
1. **`EXPLAIN ANALYZE` & `system.*` introspection catalog** (`system.tables`, `system.queries`, `system.metrics`).
2. **Multi-tenant security & governance** (`AuthProvider`, JWT/JWKS, hot-reloadable TLS, `QuotaEnforcer`, `UsageMeter`, tamper-evident `AuditLog`).
3. **Continuous alerting & recording rules** (`RulesEngine`, `AlertRule`, `RecordingRule`).

**When you don't need it:**
- If you want visual execution graphs (Graphviz DOT, Mermaid, Perfetto/Chrome Trace, or folded flamegraphs), use [`queryflow-tracing`](/libraries/tracing).
- If you are running embedded single-tenant queries without HTTP/PG servers, you can skip the security and rules modules.

## Installation

```yaml
dependencies:
  queryflow-metrics:
    github: queryflow-cr/metrics
    branch: main
```

```crystal
require "queryflow-metrics"
```

## 1. `EXPLAIN ANALYZE` & Virtual `system.*` Catalog

Registering the system schema exposes three live SQL tables backed by `QueryFlow::Metrics::QueryRegistry`:
- `system.tables` — registered tables across all catalogs
- `system.queries` — recent and active queries with row counts and latency
- `system.metrics` — per-operator `OperatorMetrics` snapshots (output rows, batches, compute time, watermarks, peak off-GC memory)

```crystal
require "queryflow-metrics"

QueryFlow::Session.open do |session|
  registry = session.register_system_schema

  registry.execute_with_metrics(
    session,
    "SELECT table_name FROM system.tables ORDER BY table_name",
  ) do |_batches, tree, record|
    puts tree
    puts "Query #{record.query_id} returned #{record.output_rows} row(s)"
  end
end
```

For quick ad-hoc profiling, use the **scoped block form** of `session.explain_analyze` so result batches are released automatically:

```crystal
session.explain_analyze("SELECT COUNT(*) FROM system.tables") do |_batches, tree|
  puts tree
end
```

*(Note: the non-block tuple-returning overload `batches, tree = session.explain_analyze(...)` returns owned batches that the caller must `.release`.)*

## 2. Multi-Tenant Security & Governance (`QueryFlow::Security`)

Shared across [`queryflow-pg`](/libraries/pg), [`queryflow-http-api`](/libraries/http-api), and [`queryflow-otel`](/libraries/otel):
- **Authentication (`AuthProvider`, `JwksProvider`, `TenantContext`, `Role`):** Constant-time static and SHA-256 hashed API keys, `HS256`/`RS256`/`ES256` JWT verification with auto-refreshing OIDC/JWKS endpoints, and tenant-header RBAC.
- **Hot-reloadable TLS (`ReloadableTlsContext`, `ReloadableTlsServer`):** Zero-downtime certificate rotation.
- **Quotas & metering (`QuotaEnforcer`, `UsageMeter`, `ControlPlaneStore`):** Token-bucket ingest rate limits, active series cardinality caps, query concurrency/memory/scan budgets, and Prometheus/JSON usage metering.
- **Tamper-evident audit logs (`AuditLog`):** SHA-256 hash-chained JSONL audit log (`FileAuditSink`, `CallbackAuditSink`) with `AuditLog.verify_chain`.

## 3. Continuous Recording & Alerting Rules (`QueryFlow::Rules`)

`RulesEngine` evaluates periodic SQL rules automatically:
- **`RecordingRule`** — materializes aggregated SQL results into `MaterializedTargetTable`s.
- **`AlertRule`** — evaluates `AlertCondition` (`row_count` or `threshold`) through a `Pending -> Firing -> Resolved` state machine with `Silence` / `LabelMatcher` suppression and `WebhookAlertSink` / `CallbackAlertSink` dispatch.

## Related Documentation

- [Plan Tracing (`queryflow-tracing`)](/libraries/tracing)
- [HTTP / SSE / WebSocket API (`queryflow-http-api`)](/libraries/http-api)
- [PostgreSQL Wire Server (`queryflow-pg`)](/libraries/pg)
