# Live Flight Streaming (`queryflow-live-flight`)

<div class="qf-meta">
  <div class="qf-meta-item"><strong>Shard:</strong> <code>queryflow-live-flight</code></div>
  <div class="qf-meta-item"><strong>Repo:</strong> <a href="https://github.com/queryflow-cr/live-flight">queryflow-cr/live-flight</a></div>
  <div class="qf-meta-item"><strong>Native deps:</strong> <code>libzstd</code>, <code>libssl</code>, <code>pkg-config</code></div>
  <div class="qf-meta-item"><strong>Depends on:</strong> <code>arrow-flight</code>, <code>arrow-ipc</code>, <code>queryflow-cluster</code>, <code>queryflow-substrait</code></div>
</div>

`queryflow-live-flight` implements a reactive **`LiveFrame` streaming protocol** over Apache Arrow Flight—designed for real-time dashboards, live log/trace tails, heatmaps, and scatter-gather cluster queries that need typed incremental updates with replayable resume cursors.

## Installation

```yaml
dependencies:
  queryflow-live-flight:
    github: queryflow-cr/live-flight
    branch: main
```

```crystal
require "queryflow-live-flight"
```

## Core Concepts

### 1. Typed `LiveFrame` Wire Protocol
Each `LiveFrame` pairs an `Arrow::RecordBatch` payload with `FrameMetadata` (encoded as JSON or compact `BincodeCodec` inside `Arrow::Flight::FlightData#app_metadata`):

- **Frame kinds (`FrameKind`):** `Schema`, `Data`, `Append`, `Update`, `Expire`, `Replace`, `Heartbeat`, `Warning`, `Complete`
- **Response shapes (`ResponseShape`):** `Table`, `TimeSeries`, `Heatmap`, `TraceTimeline`, `TraceTree`, `PatternGroups`, `Scalar`
- **Schema-once encoding:** `LiveStreamEncoder` / `LiveStreamDecoder` send schemas once per table over Flight.

### 2. Multiplexed & Resumable Streams
- `LiveStream` and `LiveStreamSender` provide bounded, cancellable frame channels.
- `HeartbeatEmitter` injects periodic watermarks/keepalives.
- `StreamMultiplexer` fans multiple streams together.
- `LiveReplayBuffer` and `ResumableLiveHub` support `resume_from_seq` reconnects without losing frames.

### 3. Reactive UI Views & Incremental Aggregation
- **`ViewDelta` & `ViewStrategy` (`TableViewStrategy`):** Apply incoming `LiveFrame`s directly to reactive client/UI view state.
- **`IncrementalLiveAggregator` (`LiveAggSpec`):** Maintains $O(\Delta)$ streaming aggregates (`COUNT`, `SUM`, `MIN`, `MAX`, `AVG`) with debounced `Replace` frames and expiration/retraction support.
- **`ClusterQueryCoordinator`:** Fans out pooled Arrow Flight legs across SWIM cluster peers (`scatter_gather_flight`) and merges results cleanly.

## Quick Example

```crystal
require "queryflow-live-flight"

pool = Arrow::MemoryPool.new
schema = Arrow::Schema.new([
  Arrow::Field.new("metric", Arrow::DataType::Utf8View, nullable: false),
  Arrow::Field.new("value", Arrow::DataType::Float64, nullable: false),
])
batch = Arrow::RecordBatch.new(schema, [
  Arrow::Utf8ViewArray.from_values(["cpu"], pool: pool),
  Arrow::Float64Array.from_values([0.42], pool: pool),
] of Arrow::ColumnArray)

stream = QueryFlow::LiveFlight::LiveStream.from_frames([
  QueryFlow::LiveFlight::LiveFrame.schema(schema, shape: QueryFlow::LiveFlight::ResponseShape::TimeSeries),
  QueryFlow::LiveFlight::LiveFrame.data(batch),
])

while frame = stream.next_frame
  puts "Frame kind: #{frame.metadata.kind}"
  frame.release
end
```
