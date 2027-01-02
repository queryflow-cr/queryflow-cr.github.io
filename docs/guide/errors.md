# Errors & Troubleshooting

QueryFlow builds on Arrow, `sql-parser`, and `object-store`. Because each foundation shard keeps its own exception hierarchy, rescuing errors cleanly means knowing the four root exception types.

## The Four Error Roots

| Root Exception | Raised When | Examples |
|---|---|---|
| `QueryFlow::Error` | Query planning, binding, optimization, execution, or cancellation fails | Missing table/column, unknown SQL function, `CardinalityLimitError`, `QueryCancelledError`, `QueryTimeoutError` |
| `SqlParser::Error` | SQL syntax is invalid | Syntax errors, unexpected tokens |
| `Arrow::Error` | Columnar type, schema, cast, arithmetic, or memory-limit errors occur | `Arrow::MemoryLimitError`, `Arrow::TypeError`, `Arrow::SchemaError`, `Arrow::CastError` |
| `ObjectStore::Error` | Reading/writing local or cloud files fails | `ObjectStore::NotFoundError`, permission or network errors |

<Warning title="Do not assume `rescue QueryFlow::Error` catches everything">
Although `queryflow-common` aliases `Arrow::MemoryLimitError`, `Arrow::TypeError`, `Arrow::SchemaError`, and others under `QueryFlow::*`, those aliases preserve their `Arrow::Error` inheritance. Likewise, `SqlParser::Error` and `ObjectStore::Error` do not inherit from `QueryFlow::Error`.
</Warning>

To handle all query-related failures in an API or CLI boundary, rescue all four roots explicitly:

```crystal
require "queryflow-engine"

QueryFlow::Session.open do |session|
  begin
    puts session.sql_df("SELECT * FROM missing_table").show
  rescue ex : QueryFlow::Error | SqlParser::Error | Arrow::Error | ObjectStore::Error
    puts "Query failed (#{ex.class}): #{ex.message}"
  end
end
```

## Common Errors & How to Fix Them

### `can't declare module dynamically` on `QueryFlow.define_schema`
**Cause:** `QueryFlow.define_schema` was called inside a method or `Session.open do ... end` block.
**Fix:** Move `QueryFlow.define_schema MyRow, ...` to top-level (file or module) scope.

### `Unknown SQL function "UPPER"` (or `LOWER`, `DATE_TRUNC`, `SHA256`, `json_get`)
**Cause:** Standard SQL scalar functions live in `queryflow-functions` and must be registered on the session.
**Fix:** Add `queryflow-functions` to `shard.yml`, `require "queryflow-functions"`, and call `session.register_builtin_functions`.

### `No overload matches 'QueryFlow::Session#register'` when a column is named `name` or `schema`
**Cause:** `Session#register(name, **columns)` uses `name` (and `schema`) as its own parameter names.
**Fix:** Pass the columns as a positional `NamedTuple`:

```crystal skip
session.register("metrics", {name: ["cpu", "mem"], value: [0.42, 0.71]})
```

### `ObjectStore::NotFoundError` after `session.register_object_store`
**Cause:** Passing `"mem://"` or `"s3://"` (with `://`) instead of `"mem"` or `"s3"`. The registry strips `://` during URI lookup.
**Fix:** Register the bare scheme name: `session.register_object_store("mem", store)`.

### `Unsupported external table format` on `CREATE EXTERNAL TABLE ... STORED AS PARQUET`
**Cause:** `queryflow-engine` registers Parquet files via `session.register_parquet(name, uri)`. Automatic SQL `STORED AS PARQUET` / `COPY ... STORED AS PARQUET` handlers are wired up by the [`queryflow` umbrella](/core/umbrella) (or manually via `session.register_external_format`).
**Fix:** Use `session.register_parquet("sales", "sales.parquet")` in `queryflow-engine`, or install the `queryflow` umbrella if you need SQL `STORED AS PARQUET` DDL.

### Queries stay single-threaded even with `-Dexecution_context`
**Cause:** `RuntimeEnv.new` defaults `target_partitions` to `1`.
**Fix:** Open the session with `QueryFlow::Session.open(QueryFlow::RuntimeEnv.default_parallel)` and compile with `-Dexecution_context`.

## Next Steps

- Add custom Crystal functions and data sources in [Extending QueryFlow](/guide/extending).
