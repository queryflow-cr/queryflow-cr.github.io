# Domain Types (`queryflow-common`)

<div class="qf-meta">
  <div class="qf-meta-item"><strong>Shard:</strong> <code>queryflow-common</code></div>
  <div class="qf-meta-item"><strong>Repo:</strong> <a href="https://github.com/queryflow-cr/common">queryflow-cr/common</a></div>
  <div class="qf-meta-item"><strong>Native deps:</strong> None</div>
  <div class="qf-meta-item"><strong>Depends on:</strong> <code>arrow</code></div>
  <div class="qf-meta-item"><strong>API:</strong> <a href="/api/queryflow-common/">Symbol Reference →</a></div>
</div>

`queryflow-common` is the lightweight shared foundation shard intended for **connector, index, and utility authors** who need QueryFlow's core domain types without pulling in the full SQL engine.

*(Regular application developers using `queryflow-engine` receive `queryflow-common` transitively and rarely need to install it directly.)*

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

## Error Types

`QueryFlow::Error` is the base exception for QueryFlow planning and runtime errors. `queryflow-common` also re-exports Arrow's core error classes under the `QueryFlow` namespace for convenience:

| Type | Base Class | Meaning |
|---|---|---|
| `QueryFlow::Error` | `Exception` | Base QueryFlow exception |
| `QueryFlow::CardinalityLimitError` | `QueryFlow::Error` | Raised by `FlatGroupTable` when distinct groups exceed `max_groups` (`#group_count`, `#max_groups`) |
| `QueryFlow::MemoryLimitError` | `Arrow::Error` | Alias for `Arrow::MemoryLimitError` |
| `QueryFlow::TypeError` | `Arrow::Error` | Alias for `Arrow::TypeError` |
| `QueryFlow::SchemaError` | `Arrow::Error` | Alias for `Arrow::SchemaError` |
| `QueryFlow::CastError` | `Arrow::Error` | Alias for `Arrow::CastError` |
| `QueryFlow::ArithmeticError` | `Arrow::Error` | Alias for `Arrow::ArithmeticError` |
| `QueryFlow::IndexOutOfBoundsError` | `Arrow::Error` | Alias for `Arrow::IndexOutOfBoundsError` |
| `QueryFlow::UnsupportedError` | `Arrow::Error` | Alias for `Arrow::UnsupportedError` |

::: warning Arrow aliases keep `Arrow::Error` inheritance
Because aliases like `QueryFlow::MemoryLimitError` inherit from `Arrow::Error` (not `QueryFlow::Error`), rescuing `QueryFlow::Error` alone does not catch them. See [Errors & Troubleshooting](/guide/errors) for rescuing all four error roots (`QueryFlow::Error | SqlParser::Error | Arrow::Error | ObjectStore::Error`).
:::

## Operators & Table References

- **`QueryFlow::BinaryOp`** — arithmetic, comparison, and logical operators (`#arithmetic?`, `#comparison?`, `#logical?`, `#symbol`).
- **`QueryFlow::JoinType`** — `Inner`, `Left`, `Right`, `Full`, `LeftSemi`, `LeftAnti`.
- **`QueryFlow::TableReference`** — structured 1-, 2-, or 3-part SQL identifier (`table`, `schema.table`, or `catalog.schema.table`):

```crystal
require "queryflow-common"

ref = QueryFlow::TableReference.parse("warehouse.analytics.events")
puts "#{ref.catalog} / #{ref.schema} / #{ref.table}"
# => warehouse / analytics / events
```

## Streaming Changelog Enums

Continuous `EMIT CHANGES` queries encode row updates and retractions with `QueryFlow::ChangelogOp` (`Int8` enum) and `QueryFlow::EmitMode` (`Final`, `OnWatermark`, `Changes`). For the conceptual introduction, see [Changes, Retractions & Views](/streaming/changes-and-views).

```crystal
require "queryflow-common"

op = QueryFlow::ChangelogOp::UpdateBefore
puts "#{op.tag} (sign=#{op.sign}, retract?=#{op.retract?})"
# => -U (sign=-1, retract?=true)
```

## Typed Scalar Values (`ScalarValue`)

`QueryFlow::ScalarValue` wraps a single Arrow-typed literal value with lossless casting and Arrow array materialization:

```crystal
require "queryflow-common"

Arrow::Arena.open do |arena|
  price = QueryFlow::ScalarValue.from(42_i64).cast_to(Arrow::DataType::Float64)
  arr = arena.track(price.to_array(3, arena.pool))
  const_arr = arena.track(price.to_constant_array(10_000, arena.pool))
  puts "#{arr.length} / #{const_arr.length}"
end
```

Available constructors include `ScalarValue.null`, `ScalarValue.from(...)`, `.date32`, `.timestamp`, `.duration`, `.decimal128`, and `.interval`.

## Internals: Off-GC Group Hash Table (`FlatGroupTable`)

`QueryFlow::FlatGroupTable` is an internal open-addressed hash table backed by off-GC `Arrow::MemoryPool` arenas, used by QueryFlow's hash aggregation operators:

- 1-byte H2 control tags for fast probing without Boehm GC allocations per group key
- Strict cardinality limits via `max_groups:` (raises `CardinalityLimitError`)
- Dedicated UTF-8 fast path (`find_or_insert_utf8`) and batch key decoding (`decode_keys`)

```crystal
require "queryflow-common"

QueryFlow::FlatGroupTable.open(max_groups: 10_000_i64) do |table|
  key = "us-east".to_slice
  hash = Arrow::RowEncoder.hash_bytes(key.to_unsafe, key.size)
  group_id, inserted = table.find_or_insert(key.to_unsafe, key.size, hash)
  puts "group_id=#{group_id}, inserted=#{inserted}, total=#{table.group_count}"
end
```
