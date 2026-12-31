# Interactive SQL CLI & Formatter (`queryflow-cli`)

<div class="qf-meta">
  <div class="qf-meta-item"><strong>Shard:</strong> <code>queryflow-cli</code></div>
  <div class="qf-meta-item"><strong>Repo:</strong> <a href="https://github.com/queryflow-cr/cli">queryflow-cr/cli</a></div>
  <div class="qf-meta-item"><strong>Native deps:</strong> <code>libzstd</code>, <code>libssl</code>, <code>pkg-config</code>, Rust (for Vortex)</div>
  <div class="qf-meta-item"><strong>Binary target:</strong> <code>queryflow</code> (<code>src/queryflow_cli.cr</code>)</div>
</div>

`queryflow-cli` is the Crystal counterpart to Apache DataFusion's `datafusion-cli`—shipping an interactive multiline SQL REPL, a multi-format `TableFormatter`, a live `MaterializedView` renderer, pre-wired cloud object stores (`s3://`, `gs://`, `az://`, `http[s]://`), and the standalone `queryflow` executable.

## Installation

Add `queryflow-cli` to your `shard.yml` to embed `TableFormatter` or `QueryFlow::CLI::App`:

```yaml
dependencies:
  queryflow-cli:
    github: queryflow-cr/cli
    branch: main
```

Or build the standalone `queryflow` binary directly from the repo:

```bash
git clone https://github.com/queryflow-cr/cli queryflow-cli
cd queryflow-cli
shards build --release -Dexecution_context
./bin/queryflow
```

Queries run across all CPU cores by default when compiled with `-Dexecution_context`. Limit parallelism with `--threads N` or `\set threads N` inside the REPL.

## Features

- **Interactive Multiline REPL (`QueryFlow::CLI::App`, powered by `I3oris/reply`):**
  - Syntax-aware multiline SQL input, tab auto-completion, and persistent command history
  - Meta-commands including `\dt`, `\d`, `\load`, `\timing`, and `\set`
  - Script & non-interactive flag execution (`App#run_argv`)
- **Multi-Format Output (`QueryFlow::CLI::TableFormatter`):**
  - Formats `Arrow::RecordBatch` arrays and live `MaterializedView` snapshots (`render_materialized_view`) as Unicode box tables, Markdown, CSV, TSV, JSON/NDJSON, or expanded vertical records with optional ANSI color and row truncation.
- **Pre-Wired Formats & Cloud Storage:**
  - Automatically registers Parquet, Vortex, Delta Lake, CSV, NDJSON, Hive-partitioned `ListingTable`, built-in functions, `EXPLAIN ANALYZE`, `system.*` tables, and URI routers for `s3://`, `gs://`, `az://` / `abfs://` / `abfss://`, and `http[s]://`.

## Embedding `TableFormatter` in Your App

```crystal
require "queryflow-cli"

session = QueryFlow::Session.new
session.register_builtin_functions

plan = session.sql("SELECT 'queryflow' AS engine, 42 AS answer")
batches = session.collect(plan)
puts QueryFlow::CLI::TableFormatter.format(plan.schema, batches)
batches.each(&.release)
```
