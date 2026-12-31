# Built-in Functions & Sketches (`queryflow-functions`)

<div class="qf-meta">
  <div class="qf-meta-item"><strong>Shard:</strong> <code>queryflow-functions</code></div>
  <div class="qf-meta-item"><strong>Repo:</strong> <a href="https://github.com/queryflow-cr/functions">queryflow-cr/functions</a></div>
  <div class="qf-meta-item"><strong>Native deps:</strong> <code>libssl</code> (OpenSSL) + <code>queryflow-engine</code> deps</div>
  <div class="qf-meta-item"><strong>Depends on:</strong> <code>queryflow-engine</code>, <code>arrow-variant</code></div>
</div>

`queryflow-functions` provides QueryFlow's standard library of vectorized SQL scalar functions, binary Variant and zero-DOM JSON functions, observability/time-series helpers, and streaming approximate sketches (`HyperLogLog` and `TDigest`).

## Installation

```yaml
dependencies:
  queryflow-functions:
    github: queryflow-cr/functions
    branch: main
```

Register the entire function pack on a `Session` with a single call:

```crystal
require "queryflow-functions"

session = QueryFlow::Session.new
session.register_builtin_functions
```

## Function Categories

### Binary Variant SQL (`arrow-variant`)
9 vectorized functions operating directly on compact binary Variant values without JSON reparsing:
- `to_variant(json_str)` — parse JSON into binary Variant
- `variant_get(v, path)` — extract nested Variant value by JSONPath (`'$.user.score'`)
- `variant_get_str(v, path)`, `variant_get_int(v, path)`, `variant_get_float(v, path)`, `variant_get_bool(v, path)` — typed extraction
- `variant_type(v [, path])`, `variant_to_json(v)`, `is_variant_null(v [, path])`

### Zero-DOM JSON Functions
Streaming UTF-8 byte navigation over `Arrow::Utf8ViewArray` (also backing SQL `->` and `->>` operators):
- `json_get`, `json_get_str`, `json_get_int`, `json_get_float`, `json_get_bool`, `json_length`, `json_keys`

### Strings & ReDoS-Safe Regex
Vectorized directly over 16-byte `Utf8ViewArray` buffers:
- `lower`, `upper`, `length`, `trim`, `ltrim`, `rtrim`, `substr`, `concat`, `replace`, `split_part`, `starts_with`, `ends_with`
- `regexp_match` and ReDoS-guarded `safe_regexp_match` (`QueryFlow::Functions.validate_safe_regex!`)

### Date / Time, Math & Crypto
- **Date / Time:** `date_trunc`, `date_bin`, `extract`, `to_timestamp`, `now`
- **Math:** trigonometric, logarithmic, rounding, and numeric UDFs
- **Crypto / Hashing:** `sha256`, `md5`, and fast `xxhash64` (`QueryFlow::Functions.xxhash64`)
- **Nested collections:** array/list, struct, and map helpers

### Observability & Time-Series Functions
Prometheus- and OpenTelemetry-compatible time-series computations callable from both SQL and Crystal (`QueryFlow::Functions`):
- `rate`, `irate`, `increase`, `delta` (`prom_rate`, `prom_irate`, `prom_increase`, `prom_delta`)
- `histogram_quantile`, `exp_histogram_quantile`
- `time_bucket_gapfill` with `GapfillStrategy::Null`, `GapfillStrategy::Zero`, or `GapfillStrategy::Locf` (last observation carried forward)

## Quick SQL Example

```crystal
require "queryflow-functions"

QueryFlow::Session.open do |session|
  session.register_builtin_functions

  plan = session.sql(<<-SQL)
    SELECT
      UPPER('queryflow') AS name,
      SHA256('hello') AS digest,
      variant_get_int(to_variant('{"user":{"score":42}}'), '$.user.score') AS score
  SQL

  total = session.with_batches(plan) { |cursor| cursor.sum(&.row_count) }
  puts "Computed #{total} row(s)"
end
```

## Streaming Approximate Sketches

Use `HyperLogLog` (cardinality estimation via Ertl 2017) and `TDigest` (streaming quantiles) directly in Crystal or inside custom aggregate UDFs:

```crystal
require "queryflow-functions"

# Approximate distinct count
hll = QueryFlow::Functions::HyperLogLog.new
["alice", "bob", "alice", "carol"].each { |u| hll.add(u) }
puts "Estimated distinct users: #{hll.estimate.round}"

# Streaming p95 / p99 latency estimation
td = QueryFlow::Functions::TDigest.new(compression: 100.0)
[12.0, 15.5, 18.0, 22.1, 140.0].each { |ms| td.add(ms) }
puts "p95 = #{td.quantile(0.95)}"
```

Both sketches implement `#merge(other)` for lock-free per-partition parallel aggregation and `#reset` for window reuse.
