# Bloom Filters & Secondary Indexes (`queryflow-bloom`)

<div class="qf-meta">
  <div class="qf-meta-item"><strong>Shard:</strong> <code>queryflow-bloom</code></div>
  <div class="qf-meta-item"><strong>Repo:</strong> <a href="https://github.com/queryflow-cr/bloom">queryflow-cr/bloom</a></div>
  <div class="qf-meta-item"><strong>Depends on:</strong> <code>queryflow-engine</code>, <code>arrow-parquet</code></div>
  <div class="qf-meta-item"><strong>Native deps:</strong> <code>libzstd</code>, <code>libssl</code>, <code>pkg-config</code></div>
  <div class="qf-meta-item"><strong>API:</strong> <a href="/api/queryflow-bloom/">Symbol Reference →</a></div>
</div>

**What this adds:** Parquet-compatible **Split-Block Bloom Filters (SBBF)**, dynamic runtime join predicate pushdown (`BloomPushdownRule`), and pluggable secondary indexes (`ZoneMapIndex`, `BloomIndex`, `BitmapIndex`) that skip non-matching batches before decoding or hashing.

**When you don't need it:** Core `queryflow-engine` already prunes Parquet/Vortex row groups using min/max statistics. Add `queryflow-bloom` when you have selective joins over large probe tables or want secondary indexes on in-memory batch collections.

## Installation

```yaml
dependencies:
  queryflow-bloom:
    github: queryflow-cr/bloom
    branch: main
```

```crystal
require "queryflow-bloom"
```

## 1. Secondary Indexes (`IndexedTableProvider`)

Wrap batches in `IndexedTableProvider.open` and attach any combination of:
- **`ZoneMapIndex`** — per-batch min/max/null counts for range and equality predicates
- **`BloomIndex`** — per-batch SBBF for `=` and `IN (...)` batch pruning
- **`BitmapIndex`** — compressed 16-bit `ChunkedBitmap` postings returning exact matching batch and row IDs

```crystal
require "queryflow-bloom"

batch = Arrow::RecordBatch.from(
  id: [1_i64, 2_i64, 3_i64],
  region: ["us-east", "eu-west", "us-east"],
)

QueryFlow::Bloom::IndexedTableProvider.open(batch.schema, [batch]) do |indexed|
  indexed.add_zone_map_index("id")
  indexed.add_bloom_index("id", fpp: 0.01)
  indexed.add_bitmap_index("region")

  QueryFlow::Session.open do |session|
    session.register_table("events", indexed)
    puts session.sql_df("SELECT id, region FROM events WHERE region = 'us-east' ORDER BY id").show
  end
end
```

Expected output:

```text
+----+---------+
| id | region  |
+----+---------+
| 1  | us-east |
| 3  | us-east |
+----+---------+
```

*(Note: `IndexedTableProvider.open` takes ownership of the supplied batches and releases them when the block exits.)*

## 2. Dynamic Runtime Join Predicate Pushdown

Register `QueryFlow::Bloom::BloomPushdownRule` on a session's physical optimizer to instrument eligible `Inner` and `LeftSemi` `HashJoinExec` plans with paired `BloomFilterBuildExec` + `BloomFilterProbeExec` operators. Probe-side batches are pruned early before hashing, with automatic bypass if the build side exceeds `max_build_rows`:

```crystal
require "queryflow-bloom"

QueryFlow::Session.open do |session|
  session.physical_optimizer.add_rule(
    QueryFlow::Bloom::BloomPushdownRule.new(fpp: 0.01),
  )
end
```

## 3. Standalone Split-Block Bloom Filter & `MinMaxFilter`

`SplitBlockBloomFilter` uses 256-bit (8 × `UInt32`) 64-byte cache-line-aligned blocks matching the Apache Parquet SBBF spec, with zero-allocation `Utf8ViewArray` probing, `merge!`, and `to_bytes` / `from_bytes`:

```crystal
require "queryflow-bloom"

bf = QueryFlow::Bloom::SplitBlockBloomFilter.for_expected_ndv(10_000_i64, 0.01)
bf.insert(42_i64)
puts "might_contain?(42) = #{bf.might_contain?(42_i64)}"

mm = QueryFlow::Bloom::MinMaxFilter.new
mm.update(10_i64)
mm.update(50_i64)
puts "25 in [10..50]? #{mm.might_contain?(25_i64)}; 99? #{mm.might_contain?(99_i64)}"
```

## Related Documentation

- [Tiered Storage (`queryflow-tiered-storage`)](/libraries/tiered-storage)
- [Architecture & Execution](/core/architecture)
