# Built-in Functions & Sketches (`queryflow-functions`)

<div class="qf-meta">
  <div class="qf-meta-item"><strong>Shard:</strong> <code>queryflow-functions</code></div>
  <div class="qf-meta-item"><strong>Repo:</strong> <a href="https://github.com/queryflow-cr/functions">queryflow-cr/functions</a></div>
  <div class="qf-meta-item"><strong>Native deps:</strong> <code>libzstd</code>, <code>libssl</code>, <code>pkg-config</code></div>
  <div class="qf-meta-item"><strong>Depends on:</strong> <code>queryflow-engine</code>, <code>arrow-variant</code></div>
  <div class="qf-meta-item"><strong>API:</strong> <a href="/api/queryflow-functions/">Symbol Reference →</a></div>
</div>

`queryflow-functions` adds QueryFlow's standard library of 170+ vectorized SQL functions—strings, math, dates and times, JSON, nested collections, hashing, binary Variant, observability/time-series helpers—plus streaming approximate sketches (`HyperLogLog` and `TDigest`).

## Installation

```yaml
dependencies:
  queryflow-functions:
    github: queryflow-cr/functions
    branch: main
```

Register the function pack on a `Session` with a single call:

```crystal
require "queryflow-engine"
require "queryflow-functions"

QueryFlow::Session.open do |session|
  session.register_builtin_functions

  puts session.sql_df(<<-SQL).show
    SELECT
      UPPER('queryflow') AS name,
      LENGTH('queryflow') AS len,
      json_get_int('{"user":{"score":42}}', '$.user.score') AS score
  SQL
end
```

Expected output:

```text
+-----------+-----+-------+
| name      | len | score |
+-----------+-----+-------+
| QUERYFLOW | 9   | 42    |
+-----------+-----+-------+
```

## Everyday Function Categories

### Strings & ReDoS-Safe Regex
Vectorized directly over `Utf8ViewArray` buffers:
- `lower`, `upper`, `length`, `trim`, `ltrim`, `rtrim`, `substr`, `concat`, `replace`, `split_part`, `starts_with`, `ends_with`
- `regexp_match` and ReDoS-guarded `safe_regexp_match` (`QueryFlow::Functions.validate_safe_regex!`)

### Numeric & Math
- Rounding, absolute value, powers, logarithms, trigonometric functions, and numeric helpers

### Date & Time
- `date_trunc`, `date_bin`, `extract`, `to_timestamp`, `now`

### JSON (Zero-DOM)
Streaming UTF-8 byte navigation over `Arrow::Utf8ViewArray` (also backing SQL `->` and `->>` operators):
- `json_get`, `json_get_str`, `json_get_int`, `json_get_float`, `json_get_bool`, `json_length`, `json_keys`

### Nested Collections
- Array/list, struct, and map extraction and manipulation functions

### Crypto & Hashing
- `sha256`, `md5`, and fast `xxhash64` (`QueryFlow::Functions.xxhash64`)

## Specialized Functions

### Binary Variant SQL (`arrow-variant`)
9 vectorized functions operating directly on compact binary Variant values without reparsing JSON text:
- `to_variant(json_str)` — parse JSON into binary Variant
- `variant_get(v, path)` — extract nested Variant value by JSONPath (`'$.user.score'`)
- `variant_get_str(v, path)`, `variant_get_int(v, path)`, `variant_get_float(v, path)`, `variant_get_bool(v, path)` — typed extraction
- `variant_type(v [, path])`, `variant_to_json(v)`, `is_variant_null(v [, path])`

### Observability & Time-Series Helpers
Prometheus- and OpenTelemetry-compatible time-series computations callable from SQL and Crystal (`QueryFlow::Functions`):
- `rate`, `irate`, `increase`, `delta` (`prom_rate`, `prom_irate`, `prom_increase`, `prom_delta`)
- `histogram_quantile`, `exp_histogram_quantile`
- `time_bucket_gapfill` with `GapfillStrategy::Null`, `GapfillStrategy::Zero`, or `GapfillStrategy::Locf` (last observation carried forward)

## Streaming Approximate Sketches

When exact `COUNT(DISTINCT ...)` or exact percentiles would use too much memory over millions of rows, use `HyperLogLog` (cardinality estimation) or `TDigest` (streaming quantiles) directly in Crystal or inside custom aggregate UDFs:

```crystal
require "queryflow-functions"

# Approximate distinct count
hll = QueryFlow::Functions::HyperLogLog.new
["alice", "bob", "alice", "carol"].each { |u| hll.add(u) }
puts "Estimated distinct users: #{hll.estimate.round}"

# Streaming p95 / p99 latency estimation
td = QueryFlow::Functions::TDigest.new(compression: 100.0)
[12.0, 15.5, 18.0, 22.1, 140.0].each { |ms| td.add(ms) }
puts "p95 = #{td.quantile(0.95).round(1)}"
```

Both sketches implement `#merge(other)` for parallel per-partition aggregation and `#reset` for window reuse.
