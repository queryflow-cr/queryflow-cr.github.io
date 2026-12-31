# Domain Types (`queryflow-common`)

<div class="qf-meta">
  <div class="qf-meta-item"><strong>Shard:</strong> <code>queryflow-common</code></div>
  <div class="qf-meta-item"><strong>Repo:</strong> <a href="https://github.com/queryflow-cr/common">queryflow-cr/common</a></div>
  <div class="qf-meta-item"><strong>Native deps:</strong> None</div>
  <div class="qf-meta-item"><strong>Depends on:</strong> <code>arrow</code></div>
</div>

`queryflow-common` is the lightweight foundation shard shared by every other QueryFlow library. It defines the error hierarchy, streaming changelog enums, relational operator enums, structured table identifiers, typed scalar literals, and an off-GC open-addressed group hash table.

Use `queryflow-common` directly if you are building a custom connector, index, or Arrow utility that needs QueryFlow's core domain types without pulling in the full SQL engine.

## Installation

```yaml
dependencies:
  queryflow-common:
    github: queryflow-cr/common
    branch: main
```

```crystal
require "queryflow-common"
```

## Error Hierarchy

`QueryFlow::Error` is the base exception for QueryFlow runtime and planning errors, and re-exports Arrow's core error classes under the `QueryFlow` namespace so callers can rescue uniformly:

| Type | Meaning |
|---|---|
| `QueryFlow::Error` | Base QueryFlow exception |
| `QueryFlow::CardinalityLimitError` | Raised by `FlatGroupTable` when distinct groups exceed `max_groups` (`#group_count`, `#max_groups`) |
| `QueryFlow::MemoryLimitError` | Alias for `Arrow::MemoryLimitError` |
| `QueryFlow::TypeError` | Alias for `Arrow::TypeError` |
| `QueryFlow::SchemaError` | Alias for `Arrow::SchemaError` |
| `QueryFlow::CastError` | Alias for `Arrow::CastError` |
| `QueryFlow::ArithmeticError` | Alias for `Arrow::ArithmeticError` |
| `QueryFlow::IndexOutOfBoundsError` | Alias for `Arrow::IndexOutOfBoundsError` |
| `QueryFlow::UnsupportedError` | Alias for `Arrow::UnsupportedError` |

## Streaming Changelog & Emission Modes

Continuous streaming queries represent updates and deletions as signed Z-set rows using `QueryFlow::ChangelogOp` (`Int8` enum):

- `ChangelogOp::Insert` — tag `"+I"`, `sign == +1`, `positive? == true`
- `ChangelogOp::UpdateAfter` — tag `"+U"`, `sign == +1`, `positive? == true`
- `ChangelogOp::UpdateBefore` — tag `"-U"`, `sign == -1`, `retract? == true`
- `ChangelogOp::Delete` — tag `"-D"`, `sign == -1`, `retract? == true`

```crystal
op = QueryFlow::ChangelogOp::UpdateBefore
puts "#{op.tag} (sign=#{op.sign}, retract?=#{op.retract?})"
# => -U (sign=-1, retract?=true)
```

`QueryFlow::EmitMode` controls when stateful operators emit results: `Final`, `OnWatermark`, or `Changes` (for SQL `EMIT CHANGES`).

## Operators & Table References

- **`QueryFlow::BinaryOp`** — arithmetic, comparison, and logical operators (`#arithmetic?`, `#comparison?`, `#logical?`, `#symbol`).
- **`QueryFlow::JoinType`** — `Inner`, `Left`, `Right`, `Full`, `LeftSemi`, `LeftAnti`.
- **`QueryFlow::TableReference`** — structured 1-, 2-, or 3-part SQL identifier (`table`, `schema.table`, or `catalog.schema.table`):

```crystal
ref = QueryFlow::TableReference.parse("warehouse.analytics.events")
ref.catalog # => "warehouse"
ref.schema  # => "analytics"
ref.table   # => "events"
ref.to_s    # => "warehouse.analytics.events"
```

## Typed Scalar Values (`ScalarValue`)

`QueryFlow::ScalarValue` wraps a single Arrow-typed value (`RawValue`) with strict/lossless casting and Arrow array materialization:

```crystal
Arrow::Arena.open do |arena|
  # Construct scalars from Crystal primitives or temporal/decimal helpers
  price = QueryFlow::ScalarValue.from(42_i64).cast_to(Arrow::DataType::Float64)
  ts    = QueryFlow::ScalarValue.timestamp(1_700_000_000_i64, Arrow::TimeUnit::Second)
  dec   = QueryFlow::ScalarValue.decimal128(12345_i128, precision: 10, scale: 2)

  # Materialize an N-element Arrow array or an O(1)-memory ConstantArray
  arr = arena.track(price.to_array(3, arena.pool))
  const_arr = arena.track(price.to_constant_array(10_000, arena.pool))
  puts "#{arr.length} / #{const_arr.length}"
end
```

Available constructors include `ScalarValue.null`, `ScalarValue.from(...)`, `.date32`, `.timestamp`, `.duration`, `.decimal128`, and `.interval`.

## Off-GC Group Hash Table (`FlatGroupTable`)

`QueryFlow::FlatGroupTable` is a SwissTable-inspired open-addressed hash table backed by off-GC `Arrow::MemoryPool` arenas:

- 1-byte H2 control tags for fast SIMD-friendly probing
- Zero Boehm GC objects allocated per distinct group key
- Strict cardinality limits via `max_groups:` (raises `CardinalityLimitError` without leaking partial allocations)
- Dedicated zero-copy UTF-8 fast path (`find_or_insert_utf8`)
- Batch decoding back into Arrow columns (`decode_keys`)

```crystal
QueryFlow::FlatGroupTable.open(max_groups: 10_000_i64) do |table|
  key = "us-east".to_slice
  hash = Arrow::RowEncoder.hash_bytes(key.to_unsafe, key.size)
  group_id, inserted = table.find_or_insert(key.to_unsafe, key.size, hash)
  puts "group_id=#{group_id}, inserted=#{inserted}, total=#{table.group_count}"
end
```
