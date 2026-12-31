# Metrics, Security & Rules (`queryflow-metrics`)

<div class="qf-meta">
  <div class="qf-meta-item"><strong>Shard:</strong> <code>queryflow-metrics</code></div>
  <div class="qf-meta-item"><strong>Repo:</strong> <a href="https://github.com/queryflow-cr/metrics">queryflow-cr/metrics</a></div>
  <div class="qf-meta-item"><strong>Native deps:</strong> <code>libssl</code> (OpenSSL TLS, SHA-256, RSA/ECDSA JWKS)</div>
</div>

`queryflow-metrics` bundles production observability and multi-tenant governance for QueryFlow: lock-free per-operator execution metrics, `EXPLAIN ANALYZE`, a virtual `system.*` introspection catalog, multi-tenant authentication & quotas, audit logs, and a continuous alerting/recording rules engine.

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

You can also call `session.explain_analyze("SELECT ...")` directly to get `{batches, formatted_tree}`.

## 2. Multi-Tenant Security & Governance (`QueryFlow::Security`)

Shared across [`queryflow-pg`](/libraries/pg), [`queryflow-http-api`](/libraries/http-api), and [`queryflow-otel`](/libraries/otel):

- **Authentication (`AuthProvider`, `JwksProvider`, `TenantContext`, `Role`):** Constant-time static and SHA-256 hashed API keys, `HS256`/`RS256`/`ES256` JWT verification with auto-refreshing OIDC/JWKS endpoints, and strict tenant-header RBAC.
- **Hot-reloadable TLS (`ReloadableTlsContext`, `ReloadableTlsServer`):** Zero-downtime certificate rotation.
- **Quotas & metering (`QuotaEnforcer`, `UsageMeter`, `ControlPlaneStore`):** Token-bucket ingest rate limits, active series cardinality caps, query concurrency/memory/scan budgets, and Prometheus/JSON usage metering.
- **Tamper-evident audit logs (`AuditLog`):** SHA-256 hash-chained JSONL audit log (`FileAuditSink`, `CallbackAuditSink`) with chain verification (`AuditLog.verify_chain`).

## 3. Continuous Recording & Alerting Rules (`QueryFlow::Rules`)

`RulesEngine` evaluates periodic SQL rules automatically:
- **`RecordingRule`** — writes aggregated query results into `MaterializedTargetTable`s.
- **`AlertRule`** — evaluates `AlertCondition` (`row_count` or `threshold`) through a `Pending -> Firing -> Resolved` state machine with `Silence` / `LabelMatcher` suppression and `WebhookAlertSink` / `CallbackAlertSink` dispatch (including Slack-formatted JSON).
