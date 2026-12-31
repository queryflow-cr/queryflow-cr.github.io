# Your First Live Query

QueryFlow runs batch analytics and live streaming on the **exact same engine**. You don't need Kafka, NATS, or a cluster to start streaming—an in-process Crystal `Channel` is enough to build a live SQL query.

## How a Live Query Differs from a Batch Query

When you query a CSV file or in-memory array, the input is **bounded**: QueryFlow reads to the end and returns a final answer.

When you query a live event stream, the input is **unbounded**: rows keep arriving over time. Instead of waiting forever for the stream to end, you add **`EMIT CHANGES`** so QueryFlow emits each update to the result as soon as new events arrive:

| Incoming event | What happens to the running total for `east` |
|---|---|
| Purchase of `10.0` | Insert `total = 10.0` |
| Purchase of `25.0` | Update `total` from `10.0` to `35.0` |
| Purchase of `5.0` | Update `total` from `35.0` to `40.0` |

## A Complete, Self-Contained Live Query

This program creates a `Channel(QueryFlow::StreamMessage)`, registers it as a table named `"orders"`, sends three events from a background fiber, and prints each live update as it arrives:

```crystal
require "queryflow-engine"

QueryFlow::Session.open do |session|
  schema = Arrow::Schema.new([
    Arrow::Field.new("region", Arrow::DataType::Utf8View, nullable: false),
    Arrow::Field.new("amount", Arrow::DataType::Float64, nullable: false),
  ])

  ch = Channel(QueryFlow::StreamMessage).new(8)
  session.register_stream("orders", schema, ch)

  # Producer fiber: push live batches into the channel
  spawn do
    pool = session.memory_pool
    [
      {["east"], [10.0]},
      {["east"], [25.0]},
      {["west"], [15.0]},
    ].each do |regions, amounts|
      batch = Arrow::RecordBatch.new(schema, [
        Arrow::Utf8ViewArray.from_values(regions, pool: pool),
        Arrow::Float64Array.from_values(amounts, pool: pool),
      ] of Arrow::ColumnArray)
      ch.send(batch)
    end
    ch.send(QueryFlow::EndOfStream.new)
  end

  plan = session.sql(<<-SQL)
    SELECT region, SUM(amount) AS total, COUNT(*) AS orders
    FROM orders
    GROUP BY region
    EMIT CHANGES
  SQL

  session.each_batch(plan) do |batch|
    ops = batch.ops.not_nil!
    regions = batch["region"].as(Arrow::Utf8ViewArray)
    totals = batch["total"].as(Arrow::Float64Array)
    counts = batch["orders"].as(Arrow::Int64Array)

    batch.row_count.times do |i|
      op = QueryFlow::ChangelogOp.from_value(ops.raw_value(i))
      puts "#{op.tag} region=#{regions[i]} total=#{totals[i]} orders=#{counts[i]}"
    end
  end
end
```

Expected output:

```text
+I region=east total=10.0 orders=1
-U region=east total=10.0 orders=1
+U region=east total=35.0 orders=2
+I region=west total=15.0 orders=1
```

Look closely at those four lines:
- First `east` order (`10.0`): emits `+I` (insert).
- Second `east` order (`25.0`): emits `-U` (retract old total `10.0`) followed by `+U` (new total `35.0`).
- First `west` order (`15.0`): emits `+I` (insert).

Because the example sends `QueryFlow::EndOfStream.new`, the program terminates cleanly once all three events are processed. In a long-running service, you leave the channel open and cancel the query via a `CancellationToken` on shutdown.

## Next Steps

- Learn how retractions (`+I`, `-U`, `+U`, `-D`) work and how `MaterializedView` maintains the current snapshot automatically in [Changes, Retractions & Views](/streaming/changes-and-views).
