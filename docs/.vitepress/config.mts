import fs from 'node:fs'
import path from 'node:path'
import { defineConfig, type DefaultTheme } from 'vitepress'

function buildApiSidebar(): DefaultTheme.SidebarItem[] {
  const manifestPath = path.resolve(__dirname, '../public/api-data/manifest.json')
  if (!fs.existsSync(manifestPath)) {
    return [{ text: 'API Reference', items: [{ text: 'All Shards', link: '/api/' }] }]
  }
  const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8')) as {
    shards: { shard: string; group: string }[]
  }
  const groups = new Map<string, DefaultTheme.SidebarItem[]>()
  for (const s of manifest.shards) {
    const list = groups.get(s.group) ?? []
    list.push({ text: s.shard, link: `/api/${s.shard}` })
    groups.set(s.group, list)
  }

  const sidebar: DefaultTheme.SidebarItem[] = [
    {
      text: 'API Reference',
      items: [{ text: 'All 56 Shards', link: '/api/' }],
    },
  ]

  for (const [groupName, items] of groups.entries()) {
    sidebar.push({
      text: groupName,
      collapsed: groupName !== 'QueryFlow Core',
      items,
    })
  }
  return sidebar
}

export default defineConfig({
  title: 'QueryFlow',
  description: 'Embed fast SQL, DataFrames, and live streaming queries directly inside your Crystal application.',
  cleanUrls: true,
  lastUpdated: true,

  transformPageData(pageData) {
    if (pageData.params?.title) {
      pageData.title = pageData.params.title
    }
    if (pageData.params?.description) {
      pageData.description = pageData.params.description
    }
  },

  head: [
    ['link', { rel: 'icon', type: 'image/svg+xml', href: '/logo.svg' }],
    ['meta', { name: 'theme-color', content: '#7E5BFF' }],
    ['meta', { property: 'og:title', content: 'QueryFlow — Embedded SQL & Streaming Query Engine for Crystal' }],
    ['meta', { property: 'og:description', content: 'Run SQL and DataFrame queries over Crystal arrays, CSV, Parquet, and live streams — with optional extensions when you need them.' }],
  ],

  themeConfig: {
    logo: '/logo.svg',
    siteTitle: 'QueryFlow',

    nav: [
      { text: 'Guide', link: '/guide/what-is-queryflow', activeMatch: '^/guide/' },
      { text: 'Streaming', link: '/streaming/', activeMatch: '^/streaming/' },
      { text: 'Reference', link: '/core/engine', activeMatch: '^/core/' },
      { text: 'Extensions', link: '/libraries/', activeMatch: '^/libraries/' },
      { text: 'API', link: '/api/', activeMatch: '^/api/' },
    ],

    sidebar: {
      '/guide/': [
        {
          text: 'Start Here',
          items: [
            { text: 'What is QueryFlow?', link: '/guide/what-is-queryflow' },
            { text: 'Getting Started', link: '/guide/getting-started' },
            { text: 'How Queries Work', link: '/guide/how-it-works' },
            { text: 'Choosing Shards', link: '/guide/choosing-shards' },
          ],
        },
        {
          text: 'Working with Data',
          items: [
            { text: 'Querying Files & Cloud Storage', link: '/guide/querying-files' },
            { text: 'SQL & DataFrames', link: '/guide/sql-and-dataframes' },
            { text: 'Reading Results & Typed Rows', link: '/guide/reading-results' },
          ],
        },
        {
          text: 'Building Applications',
          items: [
            { text: 'Memory & Resource Lifetimes', link: '/guide/memory-and-lifetimes' },
            { text: 'Configuration & Parallelism', link: '/guide/configuration' },
            { text: 'Errors & Troubleshooting', link: '/guide/errors' },
            { text: 'Extending QueryFlow', link: '/guide/extending' },
          ],
        },
      ],

      '/streaming/': [
        {
          text: 'Streaming & Live Queries',
          items: [
            { text: 'Your First Live Query', link: '/streaming/' },
            { text: 'Changes, Retractions & Views', link: '/streaming/changes-and-views' },
            { text: 'Event Time & Windows', link: '/streaming/windows' },
            { text: 'Checkpointing & External Streams', link: '/streaming/checkpointing' },
          ],
        },
      ],

      '/core/': [
        {
          text: 'Core Reference',
          items: [
            { text: 'SQL & Streaming Engine', link: '/core/engine' },
            { text: 'Built-in Functions & Sketches', link: '/core/functions' },
            { text: 'Domain Types (queryflow-common)', link: '/core/common' },
            { text: 'Full Distribution (queryflow)', link: '/core/umbrella' },
          ],
        },
        {
          text: 'Umbrella Connectivity',
          items: [
            { text: 'ADBC 1.1.0 Driver & Federation', link: '/core/adbc' },
            { text: 'Arrow Flight & Flight SQL', link: '/core/flight-sql' },
          ],
        },
        {
          text: 'Internals',
          items: [
            { text: 'Architecture & Execution', link: '/core/architecture' },
          ],
        },
        {
          text: 'Generated Crystal API',
          items: [
            { text: 'Browse All 56 Shards →', link: '/api/' },
          ],
        },
      ],

      '/libraries/': [
        {
          text: 'Extensions',
          items: [
            { text: 'Choosing an Extension', link: '/libraries/' },
          ],
        },
        {
          text: 'Storage & Indexing',
          collapsed: true,
          items: [
            { text: 'LSM Storage (queryflow-lsm)', link: '/libraries/lsm' },
            { text: 'Tiered Storage (queryflow-tiered-storage)', link: '/libraries/tiered-storage' },
            { text: 'Bloom Filters (queryflow-bloom)', link: '/libraries/bloom' },
            { text: 'Vector Search (queryflow-vector)', link: '/libraries/vector' },
            { text: 'Full-Text Search (queryflow-search)', link: '/libraries/search' },
            { text: 'Geospatial & R-Tree (queryflow-geo)', link: '/libraries/geo' },
          ],
        },
        {
          text: 'Connectors & Federation',
          collapsed: true,
          items: [
            { text: 'NDJSON, Globs & CDC (queryflow-connectors)', link: '/libraries/connectors' },
            { text: 'Kafka & Redpanda (queryflow-kafka)', link: '/libraries/kafka' },
            { text: 'NATS & JetStream (queryflow-nats)', link: '/libraries/nats' },
            { text: 'SQLite & Postgres Federation (queryflow-db-federation)', link: '/libraries/db-federation' },
            { text: 'OpenTelemetry OTLP (queryflow-otel)', link: '/libraries/otel' },
          ],
        },
        {
          text: 'Servers, Protocols & Languages',
          collapsed: true,
          items: [
            { text: 'PostgreSQL Wire (queryflow-pg)', link: '/libraries/pg' },
            { text: 'HTTP / SSE / WS API (queryflow-http-api)', link: '/libraries/http-api' },
            { text: 'Live Flight (queryflow-live-flight)', link: '/libraries/live-flight' },
            { text: 'PromQL Engine (queryflow-promql)', link: '/libraries/promql' },
            { text: 'Substrait Plans (queryflow-substrait)', link: '/libraries/substrait' },
          ],
        },
        {
          text: 'Clustering & Distribution',
          collapsed: true,
          items: [
            { text: 'SWIM Cluster (queryflow-cluster)', link: '/libraries/cluster' },
            { text: 'Distributed Execution (queryflow-distributed)', link: '/libraries/distributed' },
          ],
        },
        {
          text: 'Observability & Tooling',
          collapsed: true,
          items: [
            { text: 'Metrics, Catalog & Governance (queryflow-metrics)', link: '/libraries/metrics' },
            { text: 'Plan Tracing (queryflow-tracing)', link: '/libraries/tracing' },
            { text: 'SQL CLI & REPL (queryflow-cli)', link: '/libraries/cli' },
          ],
        },
        {
          text: 'Foundation',
          collapsed: true,
          items: [
            { text: 'Arrow, ObjectStore & SQL Parser', link: '/libraries/foundation' },
          ],
        },
      ],

      '/api/': buildApiSidebar(),
    },

    socialLinks: [
      { icon: 'github', link: 'https://github.com/queryflow-cr/queryflow' },
    ],

    search: {
      provider: 'local',
    },

    outline: {
      level: [2, 3],
    },

    footer: {
      message: 'Released under the MIT License. Ecosystem orgs: queryflow-cr · arrow-cr · object-store-cr · sql-parser-cr',
      copyright: 'QueryFlow Contributors',
    },
  },
})
