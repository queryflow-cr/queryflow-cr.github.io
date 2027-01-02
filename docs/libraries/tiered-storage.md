# Tiered Storage (`queryflow-tiered-storage`)

<div class="qf-meta">
  <div class="qf-meta-item"><strong>Shard:</strong> <code>queryflow-tiered-storage</code></div>
  <div class="qf-meta-item"><strong>Repo:</strong> <a href="https://github.com/queryflow-cr/tiered-storage">queryflow-cr/tiered-storage</a></div>
  <div class="qf-meta-item"><strong>Depends on:</strong> <code>queryflow-engine</code>, <code>queryflow-bloom</code>, <code>queryflow-search</code>, <code>arrow-parquet</code>, <code>arrow-vortex</code>, <code>lru-cache</code></div>
  <div class="qf-meta-item"><strong>Native deps:</strong> <code>libzstd</code>, <code>libssl</code>, <code>pkg-config</code></div>
  <div class="qf-meta-item"><strong>API:</strong> <a href="/api/queryflow-tiered-storage/">Symbol Reference →</a></div>
</div>

**What this adds:** A hot/cold columnar storage engine that keeps recent rows queryable in memory while flushing older batches to immutable cold Parquet or Vortex files on local disk or cloud object storage—with co-located Bloom, trigram, and full-text skip indexes.

**When you don't need it:**
- If you only query static Parquet/Vortex files you already generated elsewhere, core [`queryflow-engine`](/guide/querying-files) is enough.
- If you want primary-key point lookups and row-level upserts on local disk, use [`queryflow-lsm`](/libraries/lsm).

## Installation

```yaml
dependencies:
  queryflow-tiered-storage:
    github: queryflow-cr/tiered-storage
    branch: main
```

```crystal
require "queryflow-tiered-storage"
```

## First Working Example: Write → Flush → Query

This self-contained walkthrough appends a batch to the in-memory hot tier, flushes it to cold storage, and runs a SQL query spanning both tiers:

```crystal
require "queryflow-tiered-storage"

Arrow::MemoryPool.open do |pool|
  store = ObjectStore::MemoryObjectStore.new

  schema = Arrow::Schema.new([
    Arrow::Field.new("ts", Arrow::DataType::Int64, nullable: false),
    Arrow::Field.new("service", Arrow::DataType::Utf8View, nullable: false),
  ])

  config = QueryFlow::Tiered::TieredConfig.new(
    table_name: "logs",
    cold_root: "logs",
    time_column: "ts",
    bloom_columns: ["service"],
  )

  QueryFlow::Tiered::TieredTable.open(schema, store, config) do |table|
    Arrow::RecordBatch.from(
      ts: [1_700_000_000_000_000_000_i64],
      service: ["api"],
      pool: pool,
      schema: schema,
    ) do |batch|
      table.append(batch)
    end

    flushed_rows = table.flush_to_cold(pool)
    puts "Flushed #{flushed_rows} row(s) to cold storage"

    QueryFlow::Session.open(QueryFlow::RuntimeEnv.new(memory_pool: pool)) do |session|
      session.register_table("logs", table)
      puts session.sql_df("SELECT service, COUNT(*) AS hits FROM logs WHERE service = 'api' GROUP BY service").show
    end
  end
end
```

Expected output:

```text
Flushed 1 row(s) to cold storage
+---------+------+
| service | hits |
+---------+------+
| api     | 1    |
+---------+------+
```

::: note Durability in production
The example above uses `ObjectStore::MemoryObjectStore` without a WAL for fast, clean execution. For crash durability in production, pass a persistent store (`ObjectStore::LocalObjectStore` or `ObjectStore::S3ObjectStore`) and attach an `ObjectWal` so unflushed hot-tier batches replay automatically on restart.
:::

## Architecture & Advanced Capabilities

1. **Hot tier (`BatchChain`):** Appends incoming `Arrow::RecordBatch`es into ref-counted `ChainNode`s with per-node min/max `ColumnStatSummary`, optional dictionary encoding, lazy Split-Block Bloom Filters (`ensure_sbbf`), and `HotNodeFilter` pruning.
2. **Crash recovery (`ObjectWal`):** Persists hot-tier batches as immutable WAL micro-segments on `ObjectStore`.
3. **Write-then-evict cold flush:** `TieredTable#flush_to_cold` writes cold Parquet or Vortex segments, commits atomically to `ManifestStore` (`TableManifest`), and evicts flushed hot nodes without double-counting rows.
4. **Companion skip indexes (`CompanionIndex`):** Writes `.cidx` sidecar Bloom & trigram bitmaps, `.fts` BM25 segments (`queryflow-search`), and `TraceIndexManager` lookups alongside each cold file.
5. **Lifecycle & time travel:**
   - `QueryScope::All`, `QueryScope::HotOnly`, `QueryScope::ColdOnly`
   - `MmapFileCache` / `MmapLocalReadStore` zero-copy local reads
   - `RollupManager` downsampling tiers, time-bucketed compaction, `TieredSchemaEvolution`, GDPR predicate/tenant deletion, retention eviction, and `ManifestStore` CAS time-travel (`snapshot_at_time`, `restore_to_version`, `gc_old_versions`)

## Related Documentation

- [LSM Storage (`queryflow-lsm`)](/libraries/lsm)
- [Bloom Filters (`queryflow-bloom`)](/libraries/bloom)
- [Full-Text Search (`queryflow-search`)](/libraries/search)
