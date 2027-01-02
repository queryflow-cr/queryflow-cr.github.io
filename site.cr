# The website of QueryFlow. `crystal run site.cr -- serve` shows it while you write.
require "doctopus"
require "./src/*"

site = Doctopus::Site.new("QueryFlow", url: "https://queryflow.io",
  description: "Embed fast SQL, DataFrames, and live streaming queries directly inside your Crystal application.")
# As with VitePress, which made the site before.
site.trailing_slash = false
site.heading_id { |text| OldAddresses.heading_id(text) }
guides = Doctopus.markdown("docs")
site.pages guides
site.files "public"
site.theme = Theme.new
site.stylesheets << "/fonts/fonts.css"
site.logo = "/logo.svg"
site.icon = "/logo.svg"
site.repository = "https://github.com/queryflow-cr/queryflow"
site.edit_link "https://github.com/queryflow-cr/queryflow-cr.github.io/edit/main"
site.layout("docs") { DocsLayout.new }
site.layout("home") { HomeLayout.new }

site.menu "Guide", "/guide/what-is-queryflow", match: "/guide/"
site.menu "Streaming", "/streaming/"
site.menu "Reference", "/core/engine", match: "/core/"
site.menu "Extensions", "/libraries/"
site.menu "API", "/api/"

site.sidebar "/guide/" do
  section "Start Here" do
    page "/guide/what-is-queryflow"
    page "/guide/getting-started"
    page "/guide/how-it-works"
    page "/guide/choosing-shards"
  end
  section "Working with Data" do
    page "/guide/querying-files"
    page "/guide/sql-and-dataframes"
    page "/guide/reading-results"
  end
  section "Building Applications" do
    page "/guide/memory-and-lifetimes"
    page "/guide/configuration"
    page "/guide/errors"
    page "/guide/extending"
  end
end

site.sidebar "/streaming/" do
  section "Streaming & Live Queries" do
    page "/streaming/"
    page "/streaming/changes-and-views"
    page "/streaming/windows"
    page "/streaming/checkpointing"
  end
end

site.sidebar "/core/" do
  section "Core Reference" do
    page "/core/engine", "SQL & Streaming Engine"
    page "/core/functions", "Built-in Functions & Sketches"
    page "/core/common", "Domain Types"
    page "/core/umbrella", "Full Distribution"
  end
  section "Umbrella Connectivity" do
    page "/core/adbc", "ADBC 1.1.0 Driver & Federation"
    page "/core/flight-sql"
  end
  section "Internals" do
    page "/core/architecture"
  end
  section "API Reference" do
    page "/api/", "Browse all shards"
  end
end

site.sidebar "/libraries/" do
  section "Extensions" do
    page "/libraries/"
  end
  section "Storage & Indexing" do
    page "/libraries/lsm", "LSM Storage"
    page "/libraries/tiered-storage", "Tiered Storage"
    page "/libraries/bloom", "Bloom Filters"
    page "/libraries/vector", "Vector Search"
    page "/libraries/search", "Full-Text Search"
    page "/libraries/geo", "Geospatial & R-Tree"
  end
  section "Connectors & Federation" do
    page "/libraries/connectors", "NDJSON, Globs & CDC"
    page "/libraries/kafka", "Kafka & Redpanda"
    page "/libraries/nats", "NATS & JetStream"
    page "/libraries/db-federation", "SQLite & Postgres Federation"
    page "/libraries/otel", "OpenTelemetry OTLP"
  end
  section "Servers, Protocols & Languages" do
    page "/libraries/pg", "PostgreSQL Wire"
    page "/libraries/http-api", "HTTP / SSE / WS API"
    page "/libraries/live-flight", "Live Flight"
    page "/libraries/promql", "PromQL Engine"
    page "/libraries/substrait", "Substrait Plans"
  end
  section "Clustering & Distribution" do
    page "/libraries/cluster", "SWIM Cluster"
    page "/libraries/distributed", "Distributed Execution"
  end
  section "Observability & Tooling" do
    page "/libraries/metrics", "Metrics, Catalog & Governance"
    page "/libraries/tracing", "Plan Tracing"
    page "/libraries/cli", "SQL CLI & REPL"
  end
  section "Foundation" do
    page "/libraries/foundation", "Arrow, ObjectStore & SQL Parser"
  end
end

reference = add_shards(site)
reference.pages(site)
OldAddresses.each_renamed_type(reference) { |old, new| site.redirect "#{old}.html", new }

examples = site.check_examples(files: "examples")
examples.add("home", HomeLayout::QUERY, output: HomeLayout::RESULT)
examples.add("home-changes", HomeLayout::CHANGES, output: HomeLayout.changes)
examples.add("fragments", Fragments.program(guides), compile_only: true)

site.run
