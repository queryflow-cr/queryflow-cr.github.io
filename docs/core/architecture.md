# Architecture & Execution

This reference explains how QueryFlow executes queries under the hood—its logical and physical optimizer passes, off-GC Arrow memory layout, unified streaming message protocol, and parallel pipeline scheduling.

*(If you are new to QueryFlow, start with the shorter [How Queries Work](/guide/how-it-works) guide first.)*

## Design Principles

1. **Streaming-first; analytical is a special case.** Every physical operator produces and consumes a unified `RecordBatchStream` of `StreamMessage` values (`Arrow::RecordBatch | Watermark | CheckpointBarrier | EndOfStream | StreamError`). A bounded analytical query is simply a stream that terminates with `Watermark::MAX` and `EndOfStream`.
2. **Keep columnar payloads off Boehm GC.** Buffers live in 64-byte aligned memory (`posix_memalign`) managed by reference counting and `Arrow::MemoryPool`. Boehm GC never scans gigabytes of columnar data, preventing stop-the-world pauses in long-running services and enabling strict byte budgets.
3. **Arrow-compatible at the boundary, fast inside.** Arrays follow Apache Arrow layouts—including 16-byte German-style `Utf8View` / `BinaryView` strings with inline 12-byte values and 4-byte prefixes—while adding `SelectionVector`s for late materialization so `FilterExec` avoids copying untouched columns.
4. **Shared-nothing parallel pipelines.** Under `-Dexecution_context` with `target_partitions > 1`, each partition runs in its own fiber and owns its own mutable hash tables and accumulators. Bounded `Channel(StreamMessage)` edges transfer batch ownership and enforce natural backpressure.
5. **Idiomatic Crystal extensibility.** Extension points use Crystal `module`s (`TableProvider`, `CatalogProvider`, `OptimizerRule`, `ScalarUDF`, `AggregateUDF`, `WindowUDF`, `TableFunction`, `StateStore`) and abstract classes (`ExecutionPlan`), tree rewrites use blocks (`TreeNode`), and application boundaries support compile-time typed rows via `QueryFlow.define_schema`.

## Query Lifecycle

Every query passes through four pipeline stages:

```text
SQL string / DataFrame  (plus optional PromQL or Substrait frontends)
  │
  ▼  1. Parse & Bind (SqlToRel / LogicalPlanBuilder)
LogicalPlan + Qualified Schema
  │
  ▼  2. Logical Optimization (fixed-point TreeNode rules)
Optimized LogicalPlan (filter/projection/limit pushdown, decorrelation, CSE)
  │
  ▼  3. Physical Planning & Optimization
ExecutionPlan (StreamingPlanValidator, EnforceDistribution, EnforceSorting, CombinePartialFinalAggregate)
  │
  ▼  4. Execution (TaskContext + Fiber::ExecutionContext)
RecordBatchStream yielding StreamMessage (RecordBatch | Watermark | Barrier | EndOfStream)
```

## Execution Subsystems

### 1. Logical Optimization
The logical optimizer applies fixed-point rewrite passes using `TreeNode#transform_down` and `TreeNode#transform_up`:
- Constant folding and boolean simplification
- Conjunct splitting and filter pushdown through projections, joins, and into `TableProvider#supports_filter_pushdown`
- Projection pruning across joins, aggregates, and scans
- Limit pushdown and TopK (`Sort + Limit`) fusion
- Common subexpression elimination (CSE)
- Subquery decorrelation (`IN`, `EXISTS`, and correlated scalar subqueries rewritten to semi/anti/left joins)

### 2. Physical Optimization & Partitioning
The physical optimizer validates streaming invariants and inserts data movement only where required:
- `StreamingPlanValidator` — checks unbounded queries for invalid blocking operators without watermarks or `EMIT CHANGES`
- `CombinePartialFinalAggregate` — splits aggregations into two-phase partial + final hash aggregation
- `EnforceDistribution` — inserts `RepartitionExec` (hash partitioning) or `CoalescePartitionsExec` only when an operator's `required_input_distribution` differs from its child's `output_partitioning`
- `EnforceSorting` — eliminates redundant sorts when inputs are already ordered

### 3. Unified Streaming Messages

Every `ExecutionPlan#execute(partition, context)` returns a `RecordBatchStream` emitting `StreamMessage`:

```crystal check
require "queryflow-engine"

alias StreamMessage =
  Arrow::RecordBatch |
  QueryFlow::Watermark |
  QueryFlow::CheckpointBarrier |
  QueryFlow::EndOfStream |
  QueryFlow::StreamError
```

- **`Watermark(timestamp)`** drives event-time progress for `TUMBLE` / `HOP` windows and late-data eviction. Bounded scans automatically emit `Watermark::MAX` before `EndOfStream`.
- **`CheckpointBarrier(epoch)`** propagates through the operator DAG (aligning multi-input operators like joins) to trigger Chandy-Lamport state snapshots into `MemoryStateStore` or `FileStateStore` (and optional durable backends like `LsmStateStore`).
- **Changelog / Retractions (`EMIT CHANGES`)** tag rows with `QueryFlow::ChangelogOp` (`+I`, `+U`, `-U`, `-D`) so downstream views (`MaterializedView` and optional streaming sinks) can update incrementally as aggregations change.

### 4. Selective Scans, Dynamic Join Pruning & Spilling
- **Parquet / Vortex / ORC scans** evaluate pushed-down predicates while decoding and prune entire row groups/stripes using min/max zone maps.
- **Dynamic join predicate transfer** pushes build-side join keys back into probe-side scans to skip non-matching row groups before decoding (optionally enhanced with split-block Bloom filters via [`queryflow-bloom`](/libraries/bloom)).
- **External spilling:** `ExternalSortExec` spills sorted runs to temporary files via `DiskManager` when operator memory approaches `RuntimeEnv#spill_memory_budget` (distinct from `Arrow::MemoryPool`'s hard `limit_bytes` ceiling).

### 5. Cancellation & Backpressure
- Bounded `Channel(StreamMessage)` queues pause upstream sources automatically whenever downstream sinks or stateful operators slow down.
- `CancellationToken` / `ScopedCancellationToken` propagate query cancellations and timeouts (`QueryCancelledError`, `QueryTimeoutError`) immediately across all partition fibers, releasing every active `RecordBatch` and `MemoryReservation`.
