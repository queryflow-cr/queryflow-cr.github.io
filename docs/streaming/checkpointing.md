# Checkpointing & External Streams

Once you have a continuous query running in-process, production streaming pipelines need three things: **backpressure**, **clean cancellation**, and **state recovery** across restarts.

## Backpressure & Cancellation

Every edge between operators in QueryFlow is a bounded `Channel(QueryFlow::StreamMessage)`. If a downstream sink or UI consumer slows down, upstream channels fill up and naturally pause reading from sources instead of growing memory unboundedly.

To stop an unbounded query cleanly (for example, on `SIGTERM` or client disconnect), pass a `QueryFlow::CancellationToken` to `session.each_batch` or `session.execute_stream`:

```crystal skip
token = QueryFlow::CancellationToken.new

spawn do
  sleep 5.seconds
  token.cancel
end

begin
  session.each_batch(plan, cancellation: token) do |batch|
    # process live batch
  end
rescue QueryFlow::QueryCancelledError
  puts "Stream stopped cleanly"
end
```

## Stateful Checkpointing

Stateful operators (windowed aggregations, `EMIT CHANGES` hash aggregates, and streaming joins) support Chandy-Lamport barrier checkpointing via `QueryFlow::CheckpointBarrier(epoch)`.

Configure a `StateStore` on `RuntimeEnv`:
- **`QueryFlow::MemoryStateStore`** — in-memory snapshots for tests and ephemeral pipelines (included in `queryflow-engine`).
- **`QueryFlow::FileStateStore`** — local filesystem checkpoint snapshots (included in `queryflow-engine`).
- **`QueryFlow::LSM::LsmStateStore`** — WAL-backed embedded LSM persistence (via [`queryflow-lsm`](/libraries/lsm)).

When a `CheckpointBarrier` reaches an operator (aligning all inputs on multi-input operators like joins), the operator snapshots its state to the configured `StateStore` and forwards the barrier downstream.

## Connecting External Streaming Systems

Everything in this Streaming guide works out of the box with just `queryflow-engine`. When you are ready to connect external message brokers, CDC feeds, or reactive UI clients, add only the extension shard you need:

- **[queryflow-connectors](/libraries/connectors)**: Tailing NDJSON files, Debezium CDC envelopes mapped to ChangelogOp, plus HTTP SSE and WebSocket sources.
- **[queryflow-kafka](/libraries/kafka)**: Consume topics as streaming tables and write continuous SQL results to Kafka or Redpanda.
- **[queryflow-nats](/libraries/nats)**: Subscribe to NATS / JetStream subjects and publish streaming SQL output back to subjects.
- **[queryflow-live-flight](/libraries/live-flight)**: Stream reactive query deltas over Arrow Flight to dashboards and live UIs with cursor replay.
