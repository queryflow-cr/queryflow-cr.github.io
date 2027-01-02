# The shards by what they're for. Every list of shards on the site comes from
# here.
def add_shards(site : Doctopus::Site) : Doctopus::API::Reference
  site.reference "/api", title: "API Reference", description: "Every public type and method of QueryFlow and the shards it is built on." do
    group "QueryFlow Core", "Sessions, SQL, DataFrames and streaming. Most programs need nothing else." do
      shard "queryflow-engine", "Plans and runs SQL and DataFrame queries over arrays, files, lakehouse tables and live streams.", ref: "main"
      shard "queryflow-functions", "SQL functions for strings, dates, math, JSON, Variant, hashing and time series, and two approximate sketches.", ref: "main"
      shard "queryflow-common", "Errors, changelog operations, scalar values and table names which all QueryFlow shards share.", ref: "main"
      shard "queryflow", "All QueryFlow shards behind one `require`, with an ADBC driver and Arrow Flight SQL services.", ref: "main"
    end
    group "Storage & Indexing", "Keep rows on disk, and find them without reading everything." do
      shard "queryflow-lsm", "Tables and streaming checkpoints on local disk, with a write-ahead log and an LSM tree.", ref: "main"
      shard "queryflow-tiered-storage", "Recent rows in memory, older ones in Parquet or Vortex files with skip indexes.", ref: "main"
      shard "queryflow-bloom", "Bloom filters, zone maps and bitmap indexes, which skip batches and speed up joins.", ref: "main"
      shard "queryflow-vector", "Exact and approximate nearest-neighbor search, and SQL functions for vector distances.", ref: "main"
      shard "queryflow-search", "Full-text search with BM25 ranking and Lucene queries, from Crystal or SQL.", ref: "main"
      shard "queryflow-geo", "Geometries, geohashes, a spatial index and `ST_*` functions.", ref: "main"
    end
    group "Connectors & Federation", "Read from, and write to, other systems." do
      shard "queryflow-connectors", "Compressed and growing NDJSON, folders with Hive partitions, Debezium changes, SSE and WebSockets.", ref: "main"
      shard "queryflow-kafka", "Kafka and Redpanda topics as tables, and a sink to write results back.", ref: "main"
      shard "queryflow-nats", "NATS subjects and JetStream consumers as tables, and a sink to publish results.", ref: "main"
      shard "queryflow-db-federation", "SQLite and PostgreSQL tables, with as much of each query as possible run by the database.", ref: "main"
      shard "queryflow-otel", "Receives OpenTelemetry logs, metrics, traces and profiles, and makes tables of them.", ref: "main"
    end
    group "Servers, Protocols & Languages", "Let other programs send queries to yours." do
      shard "queryflow-pg", "Answers PostgreSQL clients, such as `psql`, drivers and BI tools.", ref: "main"
      shard "queryflow-http-api", "SQL and PromQL over HTTP, server-sent events and WebSockets.", ref: "main"
      shard "queryflow-live-flight", "Sends changes of live queries over Arrow Flight, and lets clients resume where they stopped.", ref: "main"
      shard "queryflow-promql", "Parses and evaluates PromQL over any table of metrics, and answers Grafana.", ref: "main"
      shard "queryflow-substrait", "Writes query plans as Substrait Protobuf messages, and reads them back.", ref: "main"
    end
    group "Clustering & Distribution", "Spread queries over several machines." do
      shard "queryflow-cluster", "Finds the members of a cluster by gossip, routes keys to them, and coordinates leases.", ref: "main"
      shard "queryflow-distributed", "Splits queries into stages and runs them on workers over Arrow Flight.", ref: "main"
    end
    group "Observability & Tooling", "See what queries do, control who runs them, and try them out." do
      shard "queryflow-metrics", "`EXPLAIN ANALYZE`, `system.*` tables, authentication, quotas, audit logs and alerting rules.", ref: "main"
      shard "queryflow-tracing", "Measures each operator of a query, and exports spans, graphs and flame graphs.", ref: "main"
      shard "queryflow-cli", "An interactive SQL shell, and a formatter for tables.", ref: "main"
    end
    group "Apache Arrow: Arrays & Schemas", "Columns in memory outside of the garbage collector." do
      shard "arrow", "The core Arrow shards behind one `require`: buffers, schemas, arrays, kernels and the C interface."
      shard "arrow-buffer", "Aligned buffers, memory pools with limits, and validity bitmaps."
      shard "arrow-schema", "Data types, fields and schemas."
      shard "arrow-array", "Arrays, builders, record batches and streams of batches."
    end
    group "Apache Arrow: Compute Kernels", "Operations on whole columns." do
      shard "arrow-arith", "Arithmetic, bitwise and boolean operations, and sums, minimums and maximums."
      shard "arrow-cast", "Casts between all types, strict or not."
      shard "arrow-ord", "Comparisons, including `IS DISTINCT FROM`."
      shard "arrow-select", "Takes, filters, merges, compacts and concatenates arrays."
      shard "arrow-predicate", "Filters as data, for file formats and tables to evaluate early."
      shard "arrow-row", "Encodes rows as bytes which hash and sort like the values."
      shard "arrow-stats", "Collects statistics of columns, and uses them to skip data."
    end
    group "Apache Arrow: File Formats", "Read and write columns." do
      shard "arrow-parquet", "Apache Parquet, with all encodings, page indexes, Bloom filters and encryption."
      shard "arrow-vortex", "Vortex, with its cascading encodings and zone maps."
      shard "arrow-orc", "Apache ORC, with pruning by statistics and Bloom filters."
      shard "arrow-avro", "Apache Avro files and messages, and a client for schema registries."
      shard "arrow-ipc", "Arrow's own stream and file format, also known as Feather."
      shard "arrow-variant", "The binary Variant type of Parquet and Iceberg for semi-structured values."
      shard "arrow-file", "The interface that the file formats have in common."
      shard "arrow-dataset", "Scans of many Parquet files, and what the lakehouse formats share."
    end
    group "Apache Arrow: Lakehouse Tables", "Tables with transactions made of files." do
      shard "arrow-delta", "Delta Lake tables: commits, checkpoints, time travel and vacuum."
      shard "arrow-iceberg", "Apache Iceberg tables, and a client and server for REST catalogs."
      shard "arrow-ducklake", "DuckLake tables, which can be shared with DuckDB."
    end
    group "Apache Arrow: Interchange", "Exchange columns with other programs and languages." do
      shard "arrow-ffi", "The C Data and C Stream interfaces, which share arrays without a copy."
      shard "arrow-flight", "An Arrow Flight server and client, with HTTP/2 and gRPC."
      shard "arrow-flight-sql", "The messages, server interface and client of Flight SQL."
      shard "arrow-adbc", "The ADBC interface for databases, and a client for drivers written in C."
    end
    group "Object Storage", "Files on disk, in memory and in the cloud." do
      shard "object-store", "One interface to read and write objects, with stores for local files, memory and HTTP."
      shard "object-store-s3", "Amazon S3, MinIO and Cloudflare R2."
      shard "object-store-gcs", "Google Cloud Storage."
      shard "object-store-azure", "Azure Blob Storage."
    end
    group "SQL Parser", "Turns SQL into a syntax tree." do
      shard "sql-parser", "Parses ANSI, PostgreSQL and streaming SQL. Dialects can be added."
    end
    group "Algorithms", "Data structures used by the shards above. None of them knows about queries." do
      shard "lsm", "A key-value store in an LSM tree, used by `queryflow-lsm`."
      shard "fulltext", "An inverted index with BM25 ranking, used by `queryflow-search`."
      shard "trigram", "A skip index for searching parts of words, used by `fulltext`."
      shard "hnsw", "An approximate nearest-neighbor index, used by `queryflow-vector`."
      shard "ivf", "Exact, quantized and inverted-file vector indexes, used by `queryflow-vector`."
      shard "vector-distance", "Distances between vectors, and ways to quantize them."
      shard "geo", "Geometries, their text and binary formats, and predicates, used by `queryflow-geo`."
      shard "geohash", "Encodes and decodes geohashes, and finds their neighbors."
      shard "rtree", "An index for boxes and points in a plane."
      shard "bloom-filter", "Classic and split-block Bloom filters, used by `lsm`."
      shard "hyperloglog", "Estimates how many distinct values there are."
      shard "tdigest", "Estimates quantiles of a stream."
      shard "consistent-hash", "Assigns keys to nodes, used by `queryflow-cluster`."
      shard "lru-cache", "Caches limited by entries or bytes."
      shard "xxhash", "The XXH64 hash function."
    end
    group "Compression", "Used by the file formats." do
      shard "zstd", "Bindings to Zstandard, with pooled contexts."
      shard "snappy", "Snappy in Crystal, without a C library."
    end
  end
end

# Groups of shards with a guide each, which add something to a session.
EXTENSIONS = ["Storage & Indexing", "Connectors & Federation", "Servers, Protocols & Languages",
              "Clustering & Distribution", "Observability & Tooling"]

private GUIDES = {
  "queryflow-engine"    => "/core/engine",
  "queryflow-functions" => "/core/functions",
  "queryflow-common"    => "/core/common",
  "queryflow"           => "/core/umbrella",
}

# The guide which is about *shard*.
def guide_for(site : Doctopus::Site, shard : Doctopus::API::Shard) : Doctopus::Page?
  path = GUIDES[shard.name]? || begin
    extension = shard.name.lchop?("queryflow-")
    return if extension.nil? && shard.repository.to_s.matches?(/\/(algo|compress)-cr\//)
    extension ? "/libraries/#{extension}" : "/libraries/foundation"
  end
  site.page?(path) || raise Doctopus::Error.new("There is no guide at #{path} for #{shard.name}, see src/shards.cr")
end
