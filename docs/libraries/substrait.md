# Substrait Plan Interchange (`queryflow-substrait`)

<div class="qf-meta">
  <div class="qf-meta-item"><strong>Shard:</strong> <code>queryflow-substrait</code></div>
  <div class="qf-meta-item"><strong>Repo:</strong> <a href="https://github.com/queryflow-cr/substrait">queryflow-cr/substrait</a></div>
  <div class="qf-meta-item"><strong>Depends on:</strong> <code>queryflow-engine</code>, <a href="https://github.com/Qard/protobuf.cr"><code>Qard/protobuf.cr</code></a></div>
  <div class="qf-meta-item"><strong>Native deps:</strong> <code>libzstd</code>, <code>libssl</code>, <code>pkg-config</code></div>
  <div class="qf-meta-item"><strong>API:</strong> <a href="/api/queryflow-substrait/">Symbol Reference →</a></div>
</div>

**What this adds:** Serializes and deserializes `QueryFlow::LogicalPlan` trees to and from the official **[Substrait](https://substrait.io) Protobuf binary format (v0.63.0)** for cross-engine plan exchange (DuckDB, DataFusion, Velox, Ibis) and distributed stage shipping.

**When you don't need it:** If all query planning and execution happen in one process, `queryflow-engine` needs no plan serialization.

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

## First Working Example

Serialize a logical plan over a named table to Substrait Protobuf bytes, restore it on a second session with matching table registration, and execute it:

```crystal
require "queryflow-substrait"

QueryFlow::Session.open do |producer|
  producer.register("sales", region: ["east", "west"], amount: [10.0, 25.0])
  plan = producer.sql("SELECT region, SUM(amount) AS total FROM sales GROUP BY region ORDER BY region")

  # Serialize LogicalPlan -> Substrait Protobuf bytes
  wire_bytes = QueryFlow::Substrait.to_bytes(plan)

  # Restore and execute on another session (or remote worker) with the same table schema
  QueryFlow::Session.open do |consumer|
    consumer.register("sales", region: ["east", "west"], amount: [10.0, 25.0])
    restored = QueryFlow::Substrait.from_bytes(wire_bytes, consumer)

    consumer.each_batch(restored) do |batch|
      regions = batch["region"].as(Arrow::Utf8ViewArray)
      totals = batch["total"].as(Arrow::Float64Array)
      batch.row_count.times { |i| puts "#{regions[i]} => #{totals[i]}" }
    end
  end
end
```

Expected output:

```text
east => 10.0
west => 25.0
```

## Requirements & Interoperability Notes

- **Matching catalog & UDFs on the receiving side:** Substrait plans reference tables by name (`ReadRel`) and functions by extension URI/name. The receiving `Session` must have the referenced tables and any non-built-in UDFs registered before calling `QueryFlow::Substrait.from_bytes`.
- **Supported relational operators:** Round-trips `ReadRel`, `FilterRel`, `ProjectRel`, `AggregateRel`, `JoinRel`, `SortRel`, `FetchRel` (limit/offset), `SetRel`, and scalar/aggregate/window expressions.
- **Inspecting plan messages:** Use `QueryFlow::Substrait.to_plan_message(plan)` to inspect or transform the structured Protobuf message before encoding.

## Related Documentation

- [Distributed Execution (`queryflow-distributed`)](/libraries/distributed)
- [SQL & Streaming Engine (`queryflow-engine`)](/core/engine)
