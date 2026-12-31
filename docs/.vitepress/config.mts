import { defineConfig } from 'vitepress'

export default defineConfig({
  title: 'QueryFlow',
  description: 'A streaming-first, extensible columnar SQL query engine and modular database framework in Crystal.',
  cleanUrls: true,
  lastUpdated: true,

  head: [
    ['link', { rel: 'icon', type: 'image/svg+xml', href: '/logo.svg' }],
    ['meta', { name: 'theme-color', content: '#7E5BFF' }],
    ['meta', { property: 'og:title', content: 'QueryFlow — Columnar SQL & Streaming Database Framework in Crystal' }],
    ['meta', { property: 'og:description', content: 'Modular Apache DataFusion-inspired query engine, streaming SQL runtime, and database toolkit in Crystal.' }],
  ],

  themeConfig: {
    logo: '/logo.svg',
    siteTitle: 'QueryFlow',

    nav: [
      { text: 'Guide', link: '/guide/getting-started' },
      { text: 'Core', link: '/core/umbrella' },
      { text: 'Libraries', link: '/libraries/' },
      {
        text: 'Ecosystem',
        items: [
          { text: 'queryflow-cr (GitHub)', link: 'https://github.com/queryflow-cr' },
          { text: 'arrow-cr (Apache Arrow)', link: 'https://github.com/arrow-cr' },
          { text: 'object-store-cr', link: 'https://github.com/object-store-cr' },
          { text: 'sql-parser-cr', link: 'https://github.com/sql-parser-cr' },
        ],
      },
    ],

    sidebar: [
      {
        text: 'Guide',
        items: [
          { text: 'What is QueryFlow?', link: '/guide/what-is-queryflow' },
          { text: 'Getting Started', link: '/guide/getting-started' },
          { text: 'Architecture & Execution', link: '/guide/architecture' },
        ],
      },
      {
        text: 'Core',
        items: [
          { text: 'Umbrella Distribution (queryflow)', link: '/core/umbrella' },
          { text: 'Domain Types (queryflow-common)', link: '/core/common' },
          { text: 'SQL & Streaming Engine (queryflow-engine)', link: '/core/engine' },
          { text: 'Functions & Sketches (queryflow-functions)', link: '/core/functions' },
        ],
      },
      {
        text: 'Additional Libraries',
        items: [
          { text: 'All Libraries Overview', link: '/libraries/' },
          { text: 'Foundation Shards (Arrow, ObjectStore, SQL)', link: '/libraries/foundation' },
        ],
      },
      {
        text: 'Storage & Indexing',
        collapsed: false,
        items: [
          { text: 'LSM Storage (queryflow-lsm)', link: '/libraries/lsm' },
          { text: 'Tiered Storage (queryflow-tiered-storage)', link: '/libraries/tiered-storage' },
          { text: 'Bloom Filters (queryflow-bloom)', link: '/libraries/bloom' },
          { text: 'Vector & HNSW (queryflow-vector)', link: '/libraries/vector' },
          { text: 'Full-Text Search (queryflow-search)', link: '/libraries/search' },
          { text: 'Geospatial & R-Tree (queryflow-geo)', link: '/libraries/geo' },
        ],
      },
      {
        text: 'Connectors & Federation',
        collapsed: false,
        items: [
          { text: 'Streaming & CDC (queryflow-connectors)', link: '/libraries/connectors' },
          { text: 'Kafka & Redpanda (queryflow-kafka)', link: '/libraries/kafka' },
          { text: 'NATS & JetStream (queryflow-nats)', link: '/libraries/nats' },
          { text: 'DB Federation (queryflow-db-federation)', link: '/libraries/db-federation' },
          { text: 'OpenTelemetry OTLP (queryflow-otel)', link: '/libraries/otel' },
        ],
      },
      {
        text: 'Protocols, APIs & Languages',
        collapsed: false,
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
        collapsed: false,
        items: [
          { text: 'SWIM Cluster (queryflow-cluster)', link: '/libraries/cluster' },
          { text: 'Distributed Execution (queryflow-distributed)', link: '/libraries/distributed' },
        ],
      },
      {
        text: 'Observability & Tooling',
        collapsed: false,
        items: [
          { text: 'Metrics & Catalog (queryflow-metrics)', link: '/libraries/metrics' },
          { text: 'Plan Tracing (queryflow-tracing)', link: '/libraries/tracing' },
          { text: 'SQL CLI & REPL (queryflow-cli)', link: '/libraries/cli' },
        ],
      },
    ],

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
      message: 'Released under the MIT License.',
      copyright: 'QueryFlow Contributors',
    },
  },
})
