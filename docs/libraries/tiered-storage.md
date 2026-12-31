# Tiered Storage (`queryflow-tiered-storage`)

<div class="qf-meta">
  <div class="qf-meta-item"><strong>Shard:</strong> <code>queryflow-tiered-storage</code></div>
  <div class="qf-meta-item"><strong>Repo:</strong> <a href="https://github.com/queryflow-cr/tiered-storage">queryflow-cr/tiered-storage</a></div>
  <div class="qf-meta-item"><strong>Native deps:</strong> <code>libzstd</code>, <code>libssl</code>, <code>pkg-config</code>, Rust (for Vortex)</div>
  <div class="qf-meta-item"><strong>Depends on:</strong> <code>queryflow-bloom</code>, <code>queryflow-search</code>, <code>arrow-parquet</code>, <code>arrow-vortex</code>, <code>lru-cache</code></div>
</div>

`queryflow-tiered-storage` is a generalized hot/cold tiered columnar storage engine—similar in spirit to InfluxDB IOx and Quickwit split storage. It combines an in-memory streaming hot tier (`BatchChain`), a durable object-store WAL (`ObjectWal`), and immutable cold Apache Parquet or Vortex segments on any `ObjectStore` with co-located companion skip indexes.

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

## Architecture

1. **Hot tier (`BatchChain`):** Appends incoming `Arrow::RecordBatch`es into ref-counted `ChainNode`s with per-node min/max `ColumnStatSummary`, optional dictionary encoding, lazy Split-Block Bloom Filters (`ensure_sbbf`), and `HotNodeFilter` pruning during live scans.
2. **Crash recovery (`ObjectWal`):** Persists hot-tier batches as immutable WAL micro-segments on `ObjectStore`.
3. **Write-then-evict cold flush:** `TieredTable#flush_to_cold` writes flushed hot nodes to immutable cold Parquet or Vortex files, commits them atomically to `ManifestStore` (`TableManifest`), and evicts flushed hot nodes cleanly without double-counting rows.
4. **Companion skip indexes (`CompanionIndex`):** Automatically writes `.cidx` sidecar Split-Block Bloom Filters and `TrigramIndex` substring bitmaps, `.fts` BM25 segments (`queryflow-search`), and `TraceIndexManager` lookup indexes alongside each cold file.
5. **Routing, caching & lifecycle:**
   - `QueryScope::All`, `QueryScope::HotOnly`, `QueryScope::ColdOnly`
   - `LruCache` metadata caching and `MmapFileCache` / `MmapLocalReadStore` zero-copy local cold reads
   - `RollupManager` downsampling tiers, time-bucketed compaction, `TieredSchemaEvolution`, GDPR predicate/tenant deletion, and time-based retention eviction

## Quick Example

```crystal
require "queryflow-tiered-storage"

pool = Arrow::MemoryPool.new
store = ObjectStore::MemoryObjectStore.new

schema = Arrow::Schema.new([
  Arrow::Field.new("ts", Arrow::DataType.int64, nullable: false),
  Arrow::Field.new("service", Arrow::DataType.utf8_view, nullable: false),
])

config = QueryFlow::Tiered::TieredConfig.new(
  table_name: "logs",
  cold_root: "logs",
  time_column: "ts",
  bloom_columns: ["service"],
)

table = QueryFlow::Tiered::TieredTable.new(schema, store, config)

batch = Arrow::RecordBatch.new(schema, [
  Arrow::Int64Array.from_values([1_700_000_000_000_000_000_i64], pool: pool),
  Arrow::Utf8ViewArray.from_values(["api"], pool: pool),
] of Arrow::ColumnArray)

table.append(batch)
flushed_rows = table.flush_to_cold(pool)
puts "Flushed #{flushed_rows} row(s) to cold storage"

# Register directly in QueryFlow::Session for unified hot + cold SQL queries
session = QueryFlow::Session.new(QueryFlow::RuntimeEnv.new(memory_pool: pool))
session.register_table("logs", table)
batches = session.collect(session.sql("SELECT service, COUNT(*) FROM logs WHERE service = 'api' GROUP BY service"))
batches.each(&.release)
table.release
```

## Manifest Versioning & Point-in-Time Recovery

`ManifestStore` tracks immutable manifest snapshots with compare-and-swap (CAS) retry safety, time-travel lookups (`snapshot_at_time`), rollback (`restore_to_version`), and retention garbage collection (`gc_old_versions`).
