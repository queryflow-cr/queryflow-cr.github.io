# NATS & JetStream (`queryflow-nats`)

<div class="qf-meta">
  <div class="qf-meta-item"><strong>Shard:</strong> <code>queryflow-nats</code></div>
  <div class="qf-meta-item"><strong>Repo:</strong> <a href="https://github.com/queryflow-cr/nats">queryflow-cr/nats</a></div>
  <div class="qf-meta-item"><strong>Native deps:</strong> <code>libzstd</code>, <code>libssl</code>, <code>pkg-config</code></div>
  <div class="qf-meta-item"><strong>Built on:</strong> <a href="https://github.com/jgaskins/nats"><code>jgaskins/nats</code></a>, <code>queryflow-connectors</code></div>
</div>

`queryflow-nats` connects QueryFlow directly to Core NATS subjects and durable NATS JetStream consumers as streaming SQL tables (`NatsSourceTable`) and streaming output publishers (`NatsSink`).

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

## Key Features

- **Core NATS & JetStream sources (`QueryFlow::Connectors::NatsSourceTable`):** Subscribe to Core NATS subjects (with optional queue groups) or durable JetStream consumers (`jetstream: true`, `jetstream_consumer`, `auto_ack`) as an unbounded `TableProvider`.
- **Zero-DOM fast JSON & Debezium CDC decoding (`FastNatsJsonDecoder`, `NatsMessageAdapter`):** Decodes incoming `NATS::Message` / `NATS::JetStream::Message` payloads directly into off-GC `Arrow::RecordBatch`es.
- **Projection & `LIMIT` pushdown (`NatsScanExec`):** Decodes only projected columns and cleanly unsubscribes on cancellation or once `LIMIT` is satisfied.
- **Streaming `NatsSink`:** Publishes `RecordBatchStream` outputs back to NATS subjects either row-by-row as JSON or in batched NDJSON payloads (`batch_mode: true`).

## Quick Example

```crystal
require "queryflow-nats"

nats = NATS::Client.new(URI.parse("nats://127.0.0.1:4222"))

schema = Arrow::Schema.new([
  Arrow::Field.new("id", Arrow::DataType::Int64, nullable: false),
  Arrow::Field.new("event", Arrow::DataType::Utf8View, nullable: false),
])

session = QueryFlow::Session.new
session.register_table(
  "clicks",
  QueryFlow::Connectors::NatsSourceTable.new(nats, "events.clicks", schema)
)

sink = QueryFlow::Connectors::NatsSink.new(nats, "events.clicks.filtered")
plan = session.sql("SELECT id, event FROM clicks WHERE event = 'purchase' LIMIT 10")
sink.write_stream(session.execute_stream(plan))
```
