# Changes, Retractions & Views

In [Your First Live Query](/streaming/), updating a running total emitted two rows: `-U` for the old value and `+U` for the new value. This signed-change model—often called a **changelog** or **Z-set**—lets QueryFlow chain continuous aggregations, joins, and filters accurately even when earlier rows are updated or deleted.

## Changelog Operations (`ChangelogOp`)

Every row in an `EMIT CHANGES` batch carries an operation tag in `batch.ops`:

| `QueryFlow::ChangelogOp` | Tag | Sign | Meaning |
|---|---|---|---|
| `ChangelogOp::Insert` | `+I` | `+1` | A new row appeared in the result |
| `ChangelogOp::UpdateBefore` | `-U` | `-1` | The previous version of a row being replaced (retraction) |
| `ChangelogOp::UpdateAfter` | `+U` | `+1` | The new version of the row |
| `ChangelogOp::Delete` | `-D` | `-1` | A row was removed completely (for example, a group became empty) |

If an input stream deletes or updates an earlier record (such as a Debezium CDC event from a database), QueryFlow retracts its contribution automatically—even recovering non-additive aggregates like `MIN` and `MAX`.

## Maintaining Live State with `MaterializedView`

Most applications don't want to track `+I` / `-U` / `+U` / `-D` rows by hand. `QueryFlow::MaterializedView` consumes an `EMIT CHANGES` stream and keeps the current live result table up to date in memory:

```crystal
require "queryflow-engine"

QueryFlow::Session.open do |session|
  schema = Arrow::Schema.new([
    Arrow::Field.new("region", Arrow::DataType::Utf8View, nullable: false),
    Arrow::Field.new("amount", Arrow::DataType::Float64, nullable: false),
  ])

  ch = Channel(QueryFlow::StreamMessage).new(8)
  session.register_stream("orders", schema, ch)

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

  stream = session.execute_stream(plan)
  view = QueryFlow::MaterializedView.new(stream.schema)

  # On a finite stream, consume runs until EndOfStream.
  # On an unbounded stream, call view.consume(stream) inside a spawned fiber
  # and read view.row_count / view.rows from other fibers.
  view.consume(stream)

  puts "Active groups: #{view.row_count}"
  view.rows.each { |row| puts row.inspect }
end
```

```text title="Output"
Active groups: 2
{"region" => "east", "total" => 35.0, "orders" => 2}
{"region" => "west", "total" => 15.0, "orders" => 1}
```

<Warning title="Unbounded streams &amp; `view.consume`">
`view.consume(stream)` loops until the stream emits `EndOfStream`. When reading from an endless source (like Kafka or an open `Channel`), run `spawn { view.consume(stream) }` in its own fiber so your application can read `view.rows` concurrently while updates arrive—and cancel the stream cleanly with a `CancellationToken` on shutdown.
</Warning>

## Applying Batches Incrementally

If you want to run custom logic (such as broadcasting UI deltas or logging updates) after each batch, pair `session.each_batch(plan)` with `view.apply_batch(batch.batch)`:

```crystal skip
session.each_batch(plan) do |lease|
  view.apply_batch(lease.batch)
  puts "View now has #{view.row_count} active group(s)"
end
```

## Next Steps

- Group events into fixed or sliding time buckets using event-time watermarks in [Event Time & Windows](/streaming/windows).
