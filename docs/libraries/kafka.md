# Kafka & Redpanda (`queryflow-kafka`)

<div class="qf-meta">
  <div class="qf-meta-item"><strong>Shard:</strong> <code>queryflow-kafka</code></div>
  <div class="qf-meta-item"><strong>Repo:</strong> <a href="https://github.com/queryflow-cr/kafka">queryflow-cr/kafka</a></div>
  <div class="qf-meta-item"><strong>Native deps:</strong> <code>libzstd</code>, <code>pkg-config</code> (no <code>librdkafka</code>!)</div>
  <div class="qf-meta-item"><strong>Built on:</strong> <a href="https://github.com/Qard/kafka.cr"><code>Qard/kafka.cr</code></a>, <code>queryflow-connectors</code></div>
</div>

`queryflow-kafka` provides a pure-Crystal Apache Kafka / Redpanda binary wire protocol client, multi-partition streaming `TableProvider` source, and batched `RecordBatchStream` sink—with zero `librdkafka` dependency.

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

## Features

- **Pure-Crystal Kafka wire protocol (`QueryFlow::Kafka::Client` & `Protocol`):** Binary framing, RecordBatch v2 encoding/decoding, CRC32C checksum validation, metadata, produce, fetch, SASL authentication (`SaslConfig`), and consumer-group offset APIs.
- **Multi-partition streaming & bounded source (`KafkaSourceTable` / `KafkaScanExec`):** Consumes one or more partitions concurrently; supports bounded offset ranges (`start_offset` / `end_offset`, `bounded: true`) for batch replays or unbounded continuous tailing with consumer-group offset commits.
- **JSON & Debezium CDC decoding:** Uses `queryflow-connectors` (`PayloadFormat`) to decode plain JSON rows or Debezium CDC envelopes directly into Arrow batches.
- **Batched `KafkaSink`:** Streams query results back to Kafka topics with configurable `max_batch_records` and optional `key_column` partitioning.

## Quick Example

```crystal
require "queryflow-kafka"

schema = Arrow::Schema.new([
  Arrow::Field.new("order_id", Arrow::DataType::Int64, nullable: false),
  Arrow::Field.new("amount", Arrow::DataType::Float64, nullable: false),
])

session = QueryFlow::Session.new
session.register_table(
  "orders",
  QueryFlow::Kafka::KafkaSourceTable.new(
    host: "127.0.0.1",
    port: 9092,
    topic: "orders",
    schema: schema,
    partitions: [0],
    bounded: true,
  )
)

session.each_batch("SELECT COUNT(*), SUM(amount) FROM orders") do |batch|
  puts "Rows: #{batch.row_count}"
end
```

## Writing Results Back to Kafka

```crystal
sink = QueryFlow::Kafka::KafkaSink.new(
  host: "127.0.0.1",
  port: 9092,
  topic: "orders-summary",
  key_column: "region",
)
sink.write_stream(session.execute_stream(plan))
```
