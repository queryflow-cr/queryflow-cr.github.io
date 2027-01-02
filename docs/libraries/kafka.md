# Kafka & Redpanda (`queryflow-kafka`)

<div class="qf-meta">
  <div class="qf-meta-item"><strong>Shard:</strong> <code>queryflow-kafka</code></div>
  <div class="qf-meta-item"><strong>Repo:</strong> <a href="https://github.com/queryflow-cr/kafka">queryflow-cr/kafka</a></div>
  <div class="qf-meta-item"><strong>Depends on:</strong> <code>queryflow-connectors</code>, <a href="https://github.com/Qard/kafka.cr"><code>Qard/kafka.cr</code></a></div>
  <div class="qf-meta-item"><strong>Native deps:</strong> <code>libzstd</code>, <code>libssl</code>, <code>pkg-config</code> (no <code>librdkafka</code>)</div>
  <div class="qf-meta-item"><strong>API:</strong> <a href="/api/queryflow-kafka/">Symbol Reference →</a></div>
</div>

**What this adds:** Pure-Crystal Apache Kafka / Redpanda source tables (`KafkaSourceTable`) and streaming sinks (`KafkaSink`) with no `librdkafka` C library dependency.

**When you don't need it:** For in-process streaming queries, core `queryflow-engine`'s `session.register_stream` with a Crystal `Channel` requires no broker or extension (see [Your First Live Query](/streaming/)).

## Prerequisites

- A reachable Kafka or Redpanda broker (for example `127.0.0.1:9092`) with the target topic created (e.g., `orders` containing JSON payloads like `{"order_id": 1, "amount": 25.0}`).

## Installation

```yaml
dependencies:
  queryflow-kafka:
    github: queryflow-cr/kafka
    branch: main
```

```crystal
require "queryflow-kafka"
```

## Reading a Topic (Bounded Replay vs. Continuous Tailing)

Set `bounded: true` to replay existing offsets and terminate cleanly; set `bounded: false` (with `EMIT CHANGES` or windows) to tail new messages continuously:

```crystal
require "queryflow-kafka"

schema = Arrow::Schema.new([
  Arrow::Field.new("order_id", Arrow::DataType::Int64, nullable: false),
  Arrow::Field.new("amount", Arrow::DataType::Float64, nullable: false),
])

QueryFlow::Session.open do |session|
  session.register_table(
    "orders",
    QueryFlow::Kafka::KafkaSourceTable.new(
      host: "127.0.0.1",
      port: 9092,
      topic: "orders",
      schema: schema,
      partitions: [0],
      bounded: true,
    ),
  )

  puts session.sql_df("SELECT COUNT(*) AS orders, SUM(amount) AS total FROM orders").show
end
```

## Writing Results Back to Kafka (`KafkaSink`)

`KafkaSink.new` takes a `QueryFlow::Kafka::Client`, a destination topic, and an optional `key_column` that must exist in the query output schema:

```crystal
require "queryflow-kafka"

schema = Arrow::Schema.new([
  Arrow::Field.new("order_id", Arrow::DataType::Int64, nullable: false),
  Arrow::Field.new("amount", Arrow::DataType::Float64, nullable: false),
])

client = QueryFlow::Kafka::Client.new("127.0.0.1", 9092)
begin
  QueryFlow::Session.open do |session|
    session.register_table(
      "orders",
      QueryFlow::Kafka::KafkaSourceTable.new(
        host: "127.0.0.1",
        port: 9092,
        topic: "orders",
        schema: schema,
        partitions: [0],
        bounded: true,
      ),
    )

    sink = QueryFlow::Kafka::KafkaSink.new(
      client,
      "orders-filtered",
      key_column: "order_id",
    )
    plan = session.sql("SELECT order_id, amount FROM orders WHERE amount >= 10.0")
    sink.write_stream(session.execute_stream(plan))
  end
ensure
  client.close
end
```

## Capabilities

- **Pure-Crystal wire protocol (`QueryFlow::Kafka::Client` & `Protocol`):** RecordBatch v2 encoding/decoding, CRC32C validation, metadata, produce, fetch, SASL authentication (`SaslConfig`), and consumer-group offsets.
- **JSON & Debezium CDC decoding:** Decodes plain JSON or Debezium CDC envelopes directly into Arrow batches via `queryflow-connectors`.
- **Multi-partition scanning & batched sinks:** Consumes partitions concurrently (`start_offset` / `end_offset` for replay) and writes batches with configurable `max_batch_records`.

## Related Documentation

- [Streaming & Live Queries](/streaming/)
- [NDJSON, Globs & CDC (`queryflow-connectors`)](/libraries/connectors)
- [NATS & JetStream (`queryflow-nats`)](/libraries/nats)
