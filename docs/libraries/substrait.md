# Substrait Plan Interchange (`queryflow-substrait`)

<div class="qf-meta">
  <div class="qf-meta-item"><strong>Shard:</strong> <code>queryflow-substrait</code></div>
  <div class="qf-meta-item"><strong>Repo:</strong> <a href="https://github.com/queryflow-cr/substrait">queryflow-cr/substrait</a></div>
  <div class="qf-meta-item"><strong>Built on:</strong> <a href="https://github.com/Qard/protobuf.cr"><code>Qard/protobuf.cr</code></a>, <code>queryflow-engine</code></div>
</div>

`queryflow-substrait` serializes and deserializes `QueryFlow::LogicalPlan` trees to and from the official **[Substrait](https://substrait.io) Protobuf binary wire format**—Crystal's counterpart to `datafusion-substrait`. It powers both cross-engine query plan exchange (with DuckDB, DataFusion, Velox, or Ibis) and distributed stage shipping in [`queryflow-distributed`](/libraries/distributed).

## Installation

```yaml
dependencies:
  queryflow-substrait:
    github: queryflow-cr/substrait
    branch: main
```

```crystal
require "queryflow-substrait"
```

## Coverage

- **Official Substrait Protobuf v3 schema (`0.63.0`):** `SubstraitPlan`, `PlanRel`, `RelRoot`, `Version`, `SimpleExtensionURI`, and `SimpleExtensionDeclaration` (`ExtensionFunction`, `ExtensionType`, `ExtensionTypeVariation`).
- **Relational operators:** Round-trips `ReadRel` (named tables & schemas), `FilterRel`, `ProjectRel`, `AggregateRel`, `JoinRel`, `SortRel`, `FetchRel` (limit/offset), `SetRel`, and scalar/aggregate/window expressions.
- **Function & UDF extensions:** Automatically assigns Substrait extension anchors to QueryFlow scalar, aggregate, window, and custom UDFs (including dynamic numeric functions and `date_bin`).

## Quick Example

```crystal
require "queryflow-substrait"

session = QueryFlow::Session.new
plan = session.sql("SELECT 1 + 2 AS answer")

# Serialize to Substrait Protobuf bytes
wire_bytes = QueryFlow::Substrait.to_bytes(plan)

# Restore on another node or session
restored = QueryFlow::Substrait.from_bytes(wire_bytes, session)

batches = session.collect(restored)
puts "Restored plan returned #{batches.sum(&.row_count)} row(s)"
batches.each(&.release)
```

Use `QueryFlow::Substrait.to_plan_message(plan)` when you need to inspect or transform the structured Substrait Protobuf object before encoding.
