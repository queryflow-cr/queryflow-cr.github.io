# Event Time & Windows

Real-world events don't always arrive in strict timestamp order. QueryFlow uses **event-time windows** (`TUMBLE` and `HOP`) driven by **watermarks** so aggregations are computed by when events *happened*, not when they arrived—and old window state is evicted automatically so memory stays bounded.

## Tumbling Windows (`TUMBLE`)

A **tumbling window** partitions time into fixed-size, non-overlapping buckets (for example, every 10 seconds or every 1 minute).

You can test `TUMBLE` directly on a small in-memory table—no broker required:

```crystal
require "queryflow-engine"

QueryFlow::Session.open do |session|
  session.register("events",
    ts: [0_i64, 5_i64, 12_i64, 18_i64, 25_i64],
    val: [10.0, 20.0, 5.0, 15.0, 100.0],
  )

  puts session.sql_df(<<-SQL).show
    SELECT
      window_start,
      window_end,
      SUM(val) AS total
    FROM TUMBLE(TABLE events, DESCRIPTOR(ts), INTERVAL '10' NANOSECOND)
    GROUP BY window_start, window_end
    ORDER BY window_start
  SQL
end
```

Expected output:

```text
+--------------+------------+-------+
| window_start | window_end | total |
+--------------+------------+-------+
| 0            | 10         | 30.0  |
| 10           | 20         | 20.0  |
| 20           | 30         | 100.0 |
+--------------+------------+-------+
```

In production schemas where `ts` is a `Timestamp` column (nanoseconds, microseconds, or milliseconds), use standard intervals like `INTERVAL '1' MINUTE` or `INTERVAL '5' SECOND`.

## Hopping (Sliding) Windows (`HOP`)

A **hopping window** slides forward by a step size smaller than the window duration, producing overlapping windows (for example, a 5-minute window advancing every 1 minute):

```sql
SELECT
  window_start,
  window_end,
  COUNT(*) AS events_in_window
FROM HOP(
  TABLE events,
  DESCRIPTOR(ts),
  INTERVAL '1' MINUTE,   -- slide interval
  INTERVAL '5' MINUTE    -- window size
)
GROUP BY window_start, window_end
```

## How Watermarks Close Windows

On a bounded table (CSV, Parquet, in-memory arrays), QueryFlow automatically emits `Watermark::MAX` at the end of the table so every window closes and emits its final results.

On an unbounded `Channel(QueryFlow::StreamMessage)` stream, producers advance event time by sending `QueryFlow::Watermark.new(timestamp_ns)`:

- Any window whose `window_end <= watermark` is finalized, emitted downstream, and **evicted from memory**.
- Events arriving with timestamps earlier than the current watermark are treated as late data according to your allowed lateness.
- Without watermarks (or `EMIT CHANGES`), `StreamingPlanValidator` rejects unbounded blocking aggregations at planning time so a query can never silently buffer memory forever.

## Streaming Joins

When joining two live unbounded streams, QueryFlow automatically plans a **`SymmetricHashJoinExec`** that indexes arriving batches on both sides and emits matching joined rows incrementally as events arrive on either stream.

## Next Steps

- Learn about state checkpointing, backpressure, and connecting external streaming brokers in [Checkpointing & External Streams](/streaming/checkpointing).
