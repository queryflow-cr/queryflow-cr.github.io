# NATS & JetStream (`queryflow-nats`)

<div class="qf-meta">
  <div class="qf-meta-item"><strong>Shard:</strong> <code>queryflow-nats</code></div>
  <div class="qf-meta-item"><strong>Repo:</strong> <a href="https://github.com/queryflow-cr/nats">queryflow-cr/nats</a></div>
  <div class="qf-meta-item"><strong>Depends on:</strong> <code>queryflow-connectors</code>, <a href="https://github.com/jgaskins/nats"><code>jgaskins/nats</code></a></div>
  <div class="qf-meta-item"><strong>Native deps:</strong> <code>libzstd</code>, <code>libssl</code>, <code>pkg-config</code></div>
  <div class="qf-meta-item"><strong>API:</strong> <a href="/api/queryflow-nats/">Symbol Reference →</a></div>
</div>

**What this adds:** Connects QueryFlow to Core NATS subjects and durable NATS JetStream consumers as streaming SQL tables (`NatsSourceTable`) and streaming output publishers (`NatsSink`).

**When you don't need it:** For in-process event streams without an external broker, use core `queryflow-engine`'s `session.register_stream` (see [Your First Live Query](/streaming/)).

## Prerequisites

- A running NATS server (e.g., `nats-server` on `nats://127.0.0.1:4222`), publishing JSON messages such as `{"id": 1, "event": "purchase"}` to `events.clicks`.

## Installation

```yaml
dependencies:
  queryflow-nats:
    github: queryflow-cr/nats
    branch: main
```

```crystal
require "queryflow-nats"
```

## First Working Example

This program filters incoming messages on `events.clicks`, publishes matching rows to `events.clicks.filtered`, and stops cleanly once 10 matching purchases arrive:

```crystal
require "queryflow-nats"

nats = NATS::Client.new(URI.parse("nats://127.0.0.1:4222"))

schema = Arrow::Schema.new([
  Arrow::Field.new("id", Arrow::DataType::Int64, nullable: false),
  Arrow::Field.new("event", Arrow::DataType::Utf8View, nullable: false),
])

begin
  QueryFlow::Session.open do |session|
    session.register_table(
      "clicks",
      QueryFlow::Connectors::NatsSourceTable.new(nats, "events.clicks", schema),
    )

    sink = QueryFlow::Connectors::NatsSink.new(nats, "events.clicks.filtered")
    plan = session.sql("SELECT id, event FROM clicks WHERE event = 'purchase' LIMIT 10")
    sink.write_stream(session.execute_stream(plan))
  end
ensure
  nats.close
end
```

::: note Stream termination
Because `NatsSourceTable` is an unbounded source, `LIMIT 10` waits until 10 matching `"purchase"` messages arrive (and then automatically unsubscribes). Without a `LIMIT`, pass a `CancellationToken` to `session.execute_stream(plan, cancellation)` so the pipeline can shut down cleanly.
:::

## Capabilities

- **Core NATS & JetStream sources (`QueryFlow::Connectors::NatsSourceTable`):** Subscribe to Core NATS subjects (with optional queue groups) or durable JetStream consumers (`jetstream: true`, `jetstream_consumer`, `auto_ack`).
- **Fast JSON & Debezium CDC decoding (`FastNatsJsonDecoder`, `NatsMessageAdapter`):** Decodes incoming `NATS::Message` / `NATS::JetStream::Message` payloads directly into off-GC Arrow batches.
- **Projection & `LIMIT` pushdown (`NatsScanExec`):** Decodes only projected columns and unsubscribes on cancellation or `LIMIT`.
- **Streaming `NatsSink`:** Publishes `RecordBatchStream` outputs row-by-row as JSON or in batched NDJSON payloads (`batch_mode: true`).

## Related Documentation

- [Streaming & Live Queries](/streaming/)
- [Kafka & Redpanda (`queryflow-kafka`)](/libraries/kafka)
- [NDJSON, Globs & CDC (`queryflow-connectors`)](/libraries/connectors)
