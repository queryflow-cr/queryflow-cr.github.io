# Interactive SQL CLI & Formatter (`queryflow-cli`)

<div class="qf-meta">
  <div class="qf-meta-item"><strong>Shard:</strong> <code>queryflow-cli</code></div>
  <div class="qf-meta-item"><strong>Repo:</strong> <a href="https://github.com/queryflow-cr/cli">queryflow-cr/cli</a></div>
  <div class="qf-meta-item"><strong>Depends on:</strong> <code>queryflow-engine</code>, <code>queryflow-functions</code>, <code>queryflow-connectors</code>, <code>queryflow-metrics</code>, <code>object-store-{s3,gcs,azure}</code></div>
  <div class="qf-meta-item"><strong>Native deps:</strong> <code>libzstd</code>, <code>libssl</code>, <code>pkg-config</code></div>
  <div class="qf-meta-item"><strong>API:</strong> <a href="/api/queryflow-cli/">Symbol Reference →</a></div>
</div>

**What this adds:** A standalone interactive SQL REPL (`queryflow` executable, Crystal's counterpart to `datafusion-cli`) and an embeddable multi-format `TableFormatter` (Unicode tables, Markdown, CSV, TSV, JSON/NDJSON, expanded records, and live `MaterializedView` rendering).

**When you don't need it:** For quick table output in core `queryflow-engine`, `session.sql_df(...).show` already prints formatted ASCII tables without installing `queryflow-cli` or its cloud object-store dependencies.

## Quickstart: Build & Run the Standalone REPL

```bash
git clone https://github.com/queryflow-cr/cli queryflow-cli
cd queryflow-cli
shards build --release -Dexecution_context
./bin/queryflow
```

Example interactive session:

```sql
queryflow> \load sales sales.csv
queryflow> SELECT region, SUM(amount) AS revenue FROM sales GROUP BY region ORDER BY revenue DESC;
queryflow> \dt
queryflow> \timing on
```

Queries run across all CPU cores by default when compiled with `-Dexecution_context`. Limit parallelism with `--threads N` or `\set threads N` inside the REPL.

::: note Pre-wired CLI conveniences
The standalone CLI automatically registers Parquet, Vortex, Delta Lake, CSV, NDJSON, Hive-partitioned `ListingTable`, built-in functions, `EXPLAIN ANALYZE`, `system.*` tables, and multi-bucket URI routers for `s3://`, `gs://`, `az://` / `abfs://` / `abfss://`, and `http[s]://`. Plain `queryflow-engine` sessions do not wire those cloud routers automatically unless you register them yourself.
:::

## Embedding `TableFormatter` in Your App

Add `queryflow-cli` to your `shard.yml`:

```yaml
dependencies:
  queryflow-cli:
    github: queryflow-cr/cli
    branch: main
```

```crystal
require "queryflow-cli"

QueryFlow::Session.open do |session|
  session.register_builtin_functions

  plan = session.sql("SELECT 'queryflow' AS engine, 42 AS answer")
  session.collect(plan) do |batches|
    puts QueryFlow::CLI::TableFormatter.format(plan.schema, batches)
  end
end
```

## Capabilities

- **Interactive Multiline REPL (`QueryFlow::CLI::App`, powered by `I3oris/reply`):** Syntax-aware multiline SQL editing, tab completion, persistent history, meta-commands (`\dt`, `\d`, `\load`, `\timing`, `\set`), and non-interactive script execution (`App#run_argv`).
- **Multi-Format Output (`QueryFlow::CLI::TableFormatter`):** Formats `Arrow::RecordBatch` arrays and live `MaterializedView` snapshots (`render_materialized_view`) as Unicode box tables, Markdown, CSV, TSV, JSON/NDJSON, or expanded vertical records with optional ANSI color and truncation.

## Related Documentation

- [Reading Results & Typed Rows](/guide/reading-results)
- [Foundation Shards (Cloud Object Storage)](/libraries/foundation)
