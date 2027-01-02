class HomeLayout < Doctopus::Layouts::Plain
  # Both programs are checked like those in the guides.
  QUERY = <<-'CR'
    require "queryflow-engine"

    QueryFlow::Session.open do |session|
      session.register("sales",
        region: ["east", "west", "east", "north"],
        amount: [10.0, 25.0, 15.0, 40.0],
      )

      puts session.sql_df(<<-SQL).show
        SELECT region, SUM(amount) AS revenue, COUNT(*) AS orders
        FROM sales
        GROUP BY region
        ORDER BY revenue DESC, region
      SQL
    end

    CR

  RESULT = <<-TEXT
    +--------+---------+--------+
    | region | revenue | orders |
    +--------+---------+--------+
    | north  | 40.0    | 1      |
    | east   | 25.0    | 2      |
    | west   | 25.0    | 1      |
    +--------+---------+--------+

    TEXT

  LIVE_QUERY = <<-SQL
    SELECT region, SUM(amount) AS total, COUNT(*) AS orders
    FROM orders
    GROUP BY region
    EMIT CHANGES
    SQL

  # What is sent to the live query, each with the changes that it causes.
  EVENTS = [
    { {"east", 10.0}, [{"+I", "east", 10.0, 1}] },
    { {"east", 25.0}, [{"-U", "east", 10.0, 1}, {"+U", "east", 35.0, 2}] },
    { {"west", 15.0}, [{"+I", "west", 15.0, 1}] },
  ]

  CHANGES = <<-CR
    require "queryflow-engine"

    QueryFlow::Session.open do |session|
      schema = Arrow::Schema.new([
        Arrow::Field.new("region", Arrow::DataType::Utf8View, nullable: false),
        Arrow::Field.new("amount", Arrow::DataType::Float64, nullable: false),
      ])
      events = Channel(QueryFlow::StreamMessage).new(8)
      session.register_stream("orders", schema, events)
      spawn do
        #{EVENTS.map(&.first)}.each do |region, amount|
          events.send Arrow::RecordBatch.new(schema, [
            Arrow::Utf8ViewArray.from_values([region], pool: session.memory_pool),
            Arrow::Float64Array.from_values([amount], pool: session.memory_pool),
          ] of Arrow::ColumnArray)
        end
        events.send QueryFlow::EndOfStream.new
      end
      session.each_batch(session.sql(#{LIVE_QUERY.inspect})) do |batch|
        ops = batch.ops.not_nil!
        batch.row_count.times do |row|
          change = QueryFlow::ChangelogOp.from_value(ops.raw_value(row)).tag
          region = batch["region"].as(Arrow::Utf8ViewArray)[row]
          total = batch["total"].as(Arrow::Float64Array)[row]
          puts "\#{change} \#{region} \#{total} \#{batch["orders"].as(Arrow::Int64Array)[row]}"
        end
      end
    end
    CR

  # What `CHANGES` prints.
  def self.changes : String
    EVENTS.flat_map(&.last).join { |change| "#{change.join(' ')}\n" }
  end

  styles do
    main "max-width: 78rem; padding: clamp(2.5rem, 7vw, 5.5rem) clamp(1rem, 3vw, 2rem) 5rem"
    actions "margin-left: auto"
    title <<-CSS
      margin: 0; max-width: 11em; font-size: clamp(2.5rem, 7vw, 5rem); font-weight: 800; line-height: 1;
      letter-spacing: -0.035em; text-wrap: balance;
      CSS
    opening "position: relative"
    mark <<-CSS
      position: absolute; top: -1.5rem; right: 0; width: 21rem; height: auto;
      @media (width < 64rem) { display: none }
      CSS
    lead "max-width: 38rem; margin: 1.5rem 0; font-size: 1.1875rem; line-height: 1.55"
    links "display: flex; flex-wrap: wrap; align-items: center; gap: 0.75rem 1.5rem; margin: 0 0 clamp(2.5rem, 5vw, 4rem); font-weight: 600"
    start <<-CSS
      padding: 0.625rem 1.25rem; border-radius: var(--radius); background: #6540e6; color: #fff; text-decoration: none;
      &:hover { background: #5230c9 }
      CSS
    # The program, and beside it what it prints.
    run <<-CSS
      & figure { margin: 0 }
      @media (min-width: 64rem) {
        display: grid; grid-template-columns: minmax(0, 1fr) auto;
        & > figure:first-child { border-right: 0; border-bottom: 1px solid var(--line); border-radius: var(--radius) 0 0 var(--radius) }
        & > div { display: grid }
        & > figure + div > figure { padding: 1rem 1rem 0; border-radius: 0 var(--radius) var(--radius) 0 }
      }
      CSS
    part "margin-top: clamp(4rem, 9vw, 7rem)"
    heading "margin: 0 0 1rem; max-width: 22em; font-size: clamp(1.625rem, 3.4vw, 2.375rem); font-weight: 750; line-height: 1.12; letter-spacing: -0.02em; text-wrap: balance"
    intro "max-width: 42rem; margin: 0 0 2rem"
    live <<-CSS
      display: grid; gap: 1.5rem 3rem; align-items: start;
      & > * { min-width: 0 }
      & figure { margin: 0 }
      @media (min-width: 64rem) { grid-template-columns: 5fr 6fr }
      CSS
    changes <<-CSS
      width: 100%; border-collapse: collapse; font-size: 0.9375rem; font-variant-numeric: tabular-nums;
      & :is(th, td) { padding: 0.5rem 0.75rem; text-align: left; vertical-align: top; border-bottom: 1px solid var(--line) }
      & thead th { font-weight: 600; color: var(--muted) }
      & tbody th { font-weight: 500 }
      CSS
    change "background: var(--result); &:is(td) { border-color: var(--result-line) } & code { color: var(--result-text); font-weight: 600 }"
    removed "& span { text-decoration: line-through; color: var(--muted) }"
    terms <<-CSS
      margin: 0; border-top: 1px solid var(--line);
      & > div { display: grid; gap: 0.25rem 3rem; padding: 1rem 0; border-bottom: 1px solid var(--line) }
      & dt { font-weight: 650; color: var(--heading) }
      & dd { margin: 0; max-width: 46rem }
      @media (min-width: 48rem) { & > div { grid-template-columns: 14rem minmax(0, 1fr) } }
      CSS
    groups <<-CSS
      columns: 26rem 2; column-gap: 4rem;
      & section { break-inside: avoid; margin-bottom: 2.5rem }
      & h3 { margin: 0 0 0.25rem; font-size: 1.1875rem; font-weight: 700 }
      & p { margin: 0; color: var(--muted) }
      & ul { margin: 1rem 0 0; padding: 0; list-style: none }
      & li { padding: 0.5rem 0; border-top: 1px solid var(--line); line-height: 1.5 }
      & li a { display: block; font: 600 0.875rem/1.6 var(--font-code) }
      CSS
  end

  def main_content
    opening
    live
    sources
    shards
    expectations
  end

  def page_footer
    render Footer.new
  end

  private def opening : Nil
    header class: styles.opening do
      h1 "SQL inside your Crystal program", class: styles.title
      p <<-TEXT, class: styles.lead
        QueryFlow runs SQL and DataFrame queries over your collections, files and live streams of data. It is a shard, so
        you run no database server.
        TEXT
      p class: styles.links do
        a "Get started", href: link_to("/guide/getting-started"), class: styles.start
        a "What is QueryFlow?", href: link_to("/guide/what-is-queryflow")
      end
      img src: link_to("/logo.svg"), alt: "", width: 512, height: 512, class: styles.mark
    end
    div class: styles.run do
      content Doctopus::Markdown::CodeBlock.new(QUERY, "crystal")
      content Doctopus::Markdown::CodeBlock.new(RESULT, "text", {"title" => "Output"})
    end
  end

  private def live : Nil
    section class: styles.part do
      h2 "The same SQL keeps running while data arrives", class: styles.heading
      p class: styles.intro do
        text "Add "
        code "EMIT CHANGES"
        text <<-TEXT
           and a query no longer waits for the end of its input. Each event gives you the rows which changed. An update first
          takes back the old row, then adds the new one.
          TEXT
      end
      div class: styles.live do
        div do
          content Doctopus::Markdown::CodeBlock.new("#{LIVE_QUERY}\n", "sql")
          p do
            a "Your first live query", href: link_to("/streaming/")
            text " has the whole program. Windows, watermarks, joins and materialized views build on this."
          end
        end
        changes
      end
    end
  end

  private def changes : Nil
    table class: styles.changes do
      thead do
        tr do
          th "Order", scope: "col"
          th "Changes to the result", scope: "col", colspan: 2
        end
      end
      tbody do
        EVENTS.each do |event, rows|
          rows.each_with_index do |(operation, region, total, orders), index|
            tr do
              th("#{event[0]}, #{event[1]}", scope: "row", rowspan: rows.size) if index == 0
              td(class: styles.change) { code operation }
              td class: [styles.change, operation == "-U" ? styles.removed : nil] do
                span "#{region}, total #{total}, #{orders} #{orders == 1 ? "order" : "orders"}"
              end
            end
          end
        end
      end
    end
  end

  private def sources : Nil
    section class: styles.part do
      h2 "What you can query", class: styles.heading
      dl class: styles.terms do
        term "In your program", "Arrays, Arrow record batches, channels, and any source which you write a table provider for.", "/guide/extending", "Write your own"
        term "Files", "CSV, NDJSON, Parquet, Vortex, ORC, Avro and Arrow IPC.", "/guide/querying-files", "Query files"
        term "Lakehouse tables", "Delta Lake, Apache Iceberg and DuckLake.", "/guide/querying-files", "Query tables"
        term "Object storage", "Amazon S3, Google Cloud Storage and Azure Blob Storage, with a shard for each.", "/libraries/foundation", "Set up a store"
        term "Brokers and databases", "Kafka, NATS, SQLite, PostgreSQL and OpenTelemetry, with a shard for each.", "/libraries/", "Choose an extension"
      end
    end
  end

  private def term(title : String, description : String, path : String, label : String) : Nil
    div do
      dt title
      dd do
        text description
        text " "
        a label, href: link_to(path)
      end
    end
  end

  private def shards : Nil
    section class: styles.part do
      h2 "Start with the engine, add what you need", class: styles.heading
      p class: styles.intro do
        code "queryflow-engine"
        text " is enough for most programs, and "
        code "queryflow-functions"
        text " adds more SQL functions. Everything else is a shard of its own."
      end
      div class: styles.groups do
        site.references.first.groups.each { |group| shard_group(group) if EXTENSIONS.includes?(group.title) }
      end
    end
  end

  private def shard_group(group : Doctopus::API::Group) : Nil
    section do
      h3 group.title
      p group.summary
      ul do
        group.shards.each do |shard|
          li do
            a shard.name, href: link_to(guide_for(site, shard).try(&.path) || shard.path)
            content shard.summary_nodes
          end
        end
      end
    end
  end

  private def expectations : Nil
    section class: styles.part do
      h2 "Before you choose it", class: styles.heading
      dl class: styles.terms do
        term "It is young", "The queryflow shards have no versions yet, so you follow their main branch, and their APIs can change.", "/guide/getting-started", "Install"
        term "It is for analysis", "For many small transactions with locks and foreign keys, use PostgreSQL or SQLite. QueryFlow can query both.", "/libraries/db-federation", "Federation"
        term "It is mostly Crystal", "Zstandard and OpenSSL are the system libraries that the engine needs.", "/guide/getting-started", "Requirements"
      end
    end
  end
end
