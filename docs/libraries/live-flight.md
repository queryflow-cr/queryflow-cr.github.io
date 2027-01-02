# Live Flight Streaming (`queryflow-live-flight`)

<div class="qf-meta">
  <div class="qf-meta-item"><strong>Shard:</strong> <code>queryflow-live-flight</code></div>
  <div class="qf-meta-item"><strong>Repo:</strong> <a href="https://github.com/queryflow-cr/live-flight">queryflow-cr/live-flight</a></div>
  <div class="qf-meta-item"><strong>Depends on:</strong> <code>queryflow-engine</code>, <code>arrow-flight</code>, <code>arrow-ipc</code>, <code>queryflow-cluster</code>, <code>queryflow-substrait</code></div>
  <div class="qf-meta-item"><strong>Native deps:</strong> <code>libzstd</code>, <code>libssl</code>, <code>pkg-config</code></div>
  <div class="qf-meta-item"><strong>API:</strong> <a href="/api/queryflow-live-flight/">Symbol Reference →</a></div>
</div>

**What this adds:** A reactive **`LiveFrame` streaming protocol** over Apache Arrow Flight for real-time dashboards, live log/trace tails, and heatmaps—delivering typed incremental updates (`Append`, `Update`, `Expire`, `Replace`, `Heartbeat`) with replayable reconnect cursors.

**When you don't need it:**
- If you want standard static SQL queries over Arrow Flight (for `pyarrow.flight` or BI tools), use [Arrow Flight SQL](/core/flight-sql).
- If you only need in-process live views without a network protocol, use core `MaterializedView` in [Changes, Retractions & Views](/streaming/changes-and-views).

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

## First Working Example

Create a `LiveStream` carrying a schema frame and a data frame, and consume it with scoped `each_frame` (which releases each frame's Arrow batch automatically after the block):

```crystal
require "queryflow-live-flight"

Arrow::MemoryPool.open do |pool|
  batch = Arrow::RecordBatch.from(
    metric: ["cpu"],
    value: [0.42],
    pool: pool,
  )

  stream = QueryFlow::LiveFlight::LiveStream.from_frames([
    QueryFlow::LiveFlight::LiveFrame.schema(
      batch.schema,
      shape: QueryFlow::LiveFlight::ResponseShape::TimeSeries,
    ),
    QueryFlow::LiveFlight::LiveFrame.data(batch),
  ])

  stream.each_frame do |frame|
    puts "Frame kind=#{frame.metadata.kind} rows=#{frame.batch.try(&.row_count) || 0}"
  end
end
```

Expected output:

```text
Frame kind=Schema rows=0
Frame kind=Data rows=1
```

## Core Concepts

### 1. Typed `LiveFrame` Wire Protocol
Each `LiveFrame` pairs an `Arrow::RecordBatch` payload with `FrameMetadata` (encoded as JSON or compact `BincodeCodec` inside `Arrow::Flight::FlightData#app_metadata`):
- **Frame kinds (`FrameKind`):** `Schema`, `Data`, `Append`, `Update`, `Expire`, `Replace`, `Heartbeat`, `Warning`, `Complete`
- **Response shapes (`ResponseShape`):** `Table`, `TimeSeries`, `Heatmap`, `TraceTimeline`, `TraceTree`, `PatternGroups`, `Scalar`
- **Schema-once encoding:** `LiveStreamEncoder` / `LiveStreamDecoder` send schemas once per stream.

### 2. Multiplexed & Resumable Streams
- `LiveStream` and `LiveStreamSender` provide bounded, cancellable frame channels.
- `HeartbeatEmitter` injects periodic watermarks/keepalives.
- `StreamMultiplexer` fans multiple streams together.
- `LiveReplayBuffer` and `ResumableLiveHub` let clients reconnect with `resume_from_seq`. If a client falls behind the buffer's retention window and its cursor has expired, the hub triggers a full snapshot resynchronization (`Replace` frame).

### 3. Reactive UI Views, Incremental Aggregation & Cluster Scatter-Gather
- **`ViewDelta` & `ViewStrategy` (`TableViewStrategy`):** Apply incoming `LiveFrame`s directly to reactive client/UI view state.
- **`IncrementalLiveAggregator` (`LiveAggSpec`):** Maintains O(Δ) streaming aggregates (`COUNT`, `SUM`, `MIN`, `MAX`, `AVG`) with debounced `Replace` frames and expiration/retraction support.
- **`ClusterQueryCoordinator`:** Fans out pooled Arrow Flight legs across [`queryflow-cluster`](/libraries/cluster) peers (`scatter_gather_flight`) and merges results cleanly.

## Related Documentation

- [Arrow Flight & Flight SQL](/core/flight-sql)
- [Changes, Retractions & Views](/streaming/changes-and-views)
- [SWIM Cluster (`queryflow-cluster`)](/libraries/cluster)
