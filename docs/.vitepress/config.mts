import fs from 'node:fs'
import path from 'node:path'
import { defineConfig, type DefaultTheme } from 'vitepress'
import { API_DATA_DIR, buildSlugMap, readManifest, readShardDoc } from './api-helpers'

function buildApiSidebars(): Record<string, DefaultTheme.SidebarItem[]> {
  const manifestPath = path.join(API_DATA_DIR, 'manifest.json')
  if (!fs.existsSync(manifestPath)) {
    return {
      '/api/': [{ text: 'API Reference', items: [{ text: 'All Shards', link: '/api/' }] }],
    }
  }

  const manifest = readManifest()
  const result: Record<string, DefaultTheme.SidebarItem[]> = {}

  // Catalog sidebar at /api/
  const groups = new Map<string, DefaultTheme.SidebarItem[]>()
  for (const s of manifest.shards) {
    const list = groups.get(s.group) ?? []
    list.push({ text: s.shard, link: `/api/${s.shard}/` })
    groups.set(s.group, list)
  }

  const catalogSidebar: DefaultTheme.SidebarItem[] = [
    {
      text: 'API Reference',
      items: [{ text: `All ${manifest.shards.length} Shards`, link: '/api/' }],
    },
  ]
  for (const [groupName, items] of groups.entries()) {
    catalogSidebar.push({
      text: groupName,
      collapsed: groupName !== 'QueryFlow Core',
      items,
    })
  }
  result['/api/'] = catalogSidebar

  // Per-shard scoped sidebars at /api/<shard>/
  for (const entry of manifest.shards) {
    const doc = readShardDoc(entry.shard)
    const slugMap = buildSlugMap(doc.types)

    // Group types by top-level or 2-segment namespace when a shard is large
    const useSubgroups = doc.types.length > 35
    const byNs = new Map<string, DefaultTheme.SidebarItem[]>()

    for (const t of doc.types) {
      const slug = slugMap.get(t.id)!
      const parts = t.id.split('::')
      const nsKey = useSubgroups
        ? parts.length >= 3
          ? `${parts[0]}::${parts[1]}`
          : parts[0]
        : 'Types'
      const label = useSubgroups && parts.length >= 3 ? parts.slice(2).join('::') : t.id
      const list = byNs.get(nsKey) ?? []
      list.push({ text: label, link: `/api/${doc.shard}/${slug}` })
      byNs.set(nsKey, list)
    }

    const navItems: DefaultTheme.SidebarItem[] = [
      { text: '← All Shards', link: '/api/' },
      { text: `${doc.shard} Overview`, link: `/api/${doc.shard}/` },
    ]
    if (doc.guide) {
      navItems.push({ text: 'Guide & Examples', link: doc.guide })
    }

    const shardSidebar: DefaultTheme.SidebarItem[] = [
      { text: doc.shard, items: navItems },
    ]

    const nsEntries = Array.from(byNs.entries()).sort((a, b) => a[0].localeCompare(b[0]))
    for (const [ns, items] of nsEntries) {
      shardSidebar.push({
        text: ns,
        collapsed: useSubgroups && nsEntries.length > 3,
        items,
      })
    }

    result[`/api/${doc.shard}/`] = shardSidebar
  }

  return result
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
          text: 'API Reference',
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

      ...buildApiSidebars(),
    },

    socialLinks: [
      { icon: 'github', link: 'https://github.com/queryflow-cr/queryflow' },
    ],

    search: {
      provider: 'local',
      options: {
        miniSearch: {
          searchOptions: {
            boostDocument(documentId) {
              if (documentId.startsWith('/guide/')) return 3.0
              if (documentId.startsWith('/streaming/')) return 2.5
              if (documentId.startsWith('/core/')) return 2.0
              if (documentId.startsWith('/libraries/')) return 1.5
              if (documentId.startsWith('/api/')) return 0.3
              return 1.0
            },
          },
        },
      },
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
