# Bloom Filters & Secondary Indexes (`queryflow-bloom`)

<div class="qf-meta">
  <div class="qf-meta-item"><strong>Shard:</strong> <code>queryflow-bloom</code></div>
  <div class="qf-meta-item"><strong>Repo:</strong> <a href="https://github.com/queryflow-cr/bloom">queryflow-cr/bloom</a></div>
  <div class="qf-meta-item"><strong>Native deps:</strong> <code>libzstd</code>, <code>pkg-config</code> (via <code>arrow-parquet</code>)</div>
</div>

`queryflow-bloom` adds Parquet/DataFusion-compatible **Split-Block Bloom Filters (SBBF)**, dynamic runtime join predicate pushdown (`BloomPushdownRule`), and pluggable secondary indexes (`BloomIndex`, `ZoneMapIndex`, `BitmapIndex`) to QueryFlow.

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

## Dynamic Runtime Join Predicate Pushdown

Register `QueryFlow::Bloom::BloomPushdownRule` on your session's physical optimizer to automatically instrument eligible `Inner` and `LeftSemi` `HashJoinExec` plans with paired `BloomFilterBuildExec` + `BloomFilterProbeExec` operators sharing a thread-safe `DynamicFilterState`. Probe-side batches are pruned early before hashing or materializing untouched columns, with automatic bypass if the build side exceeds `max_build_rows`:

```crystal
require "queryflow-bloom"

session = QueryFlow::Session.new
session.physical_optimizer.add_rule(
  QueryFlow::Bloom::BloomPushdownRule.new(fpp: 0.01)
)
```

## Standalone Split-Block Bloom Filter & `MinMaxFilter`

`SplitBlockBloomFilter` uses 256-bit (8 × `UInt32`) 64-byte cache-line-aligned blocks matching the Apache Parquet SBBF specification, with zero-allocation `Utf8ViewArray` probing, `merge!`, and Parquet-compatible `to_bytes` / `from_bytes` serialization:

```crystal
bf = QueryFlow::Bloom::SplitBlockBloomFilter.for_expected_ndv(10_000_i64, 0.01)
bf.insert(42_i64)
bf.might_contain?(42_i64) # => true

mm = QueryFlow::Bloom::MinMaxFilter.new
mm.update(10_i64)
mm.update(50_i64)
mm.might_contain?(25_i64) # => true
mm.might_contain?(99_i64) # => false
```

## Pluggable Secondary Indexes (`IndexedTableProvider`)

Wrap Arrow batches in `IndexedTableProvider` and attach any combination of:

- **`ZoneMapIndex`** — per-batch min/max/null counts for `=`, `<`, `<=`, `>`, `>=`, `BETWEEN`, `IN`, `IS NULL`, `IS NOT NULL`
- **`BloomIndex`** — per-batch SBBF for `=` and `IN (...)` batch pruning
- **`BitmapIndex`** — compressed Roaring-style 16-bit `ChunkedBitmap` postings returning exact matching batch and row IDs

```crystal
schema = Arrow::Schema.new([
  Arrow::Field.new("id", Arrow::DataType::Int64, nullable: false),
  Arrow::Field.new("region", Arrow::DataType::Utf8View, nullable: false),
])
batch = Arrow::RecordBatch.new(schema, [
  Arrow::Int64Array.from_values([1_i64, 2_i64, 3_i64]),
  Arrow::Utf8ViewArray.from_values(["us-east", "eu-west", "us-east"]),
] of Arrow::ColumnArray)

indexed = QueryFlow::Bloom::IndexedTableProvider.new(schema, [batch])
indexed.add_zone_map_index("id")
indexed.add_bloom_index("id", fpp: 0.01)
indexed.add_bitmap_index("region")

session.register_table("events", indexed)
```
