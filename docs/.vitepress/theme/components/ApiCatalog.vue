<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { withBase } from 'vitepress'

interface ShardEntry {
  shard: string
  repo: string
  group: string
  subgroup: string
  guide: string
  summary: string
  stats: { types: number; methods: number; constants: number }
  bytes: number
  top_types: string[]
}

interface Manifest {
  generated_at: string
  ref: string
  totals: { shards: number; types: number; methods: number; constants: number; bytes: number }
  shards: ShardEntry[]
}

const manifest = ref<Manifest | null>(null)
const error = ref<string | null>(null)
const query = ref('')
const activeGroup = ref('All')

const groups = [
  'All',
  'QueryFlow Core',
  'QueryFlow Extensions',
  'Foundation: Apache Arrow',
  'Foundation: Object Storage',
  'Foundation: SQL Parser',
]

onMounted(async () => {
  try {
    const res = await fetch(withBase('/api-data/manifest.json'))
    if (!res.ok) throw new Error(`HTTP ${res.status}`)
    manifest.value = await res.json()
  } catch (err) {
    error.value = err instanceof Error ? err.message : String(err)
  }
})

const filtered = computed(() => {
  if (!manifest.value) return []
  const q = query.value.trim().toLowerCase()
  return manifest.value.shards.filter((s) => {
    if (activeGroup.value !== 'All' && s.group !== activeGroup.value) return false
    if (!q) return true
    return (
      s.shard.toLowerCase().includes(q) ||
      s.repo.toLowerCase().includes(q) ||
      s.subgroup.toLowerCase().includes(q) ||
      s.summary.toLowerCase().includes(q) ||
      s.top_types.some((t) => t.toLowerCase().includes(q))
    )
  })
})

const grouped = computed(() => {
  const map = new Map<string, ShardEntry[]>()
  for (const s of filtered.value) {
    const list = map.get(s.group) ?? []
    list.push(s)
    map.set(s.group, list)
  }
  return Array.from(map.entries())
})
</script>

<template>
  <div class="qf-api-catalog">
    <div v-if="manifest" class="qf-api-hero-stats">
      <span><strong>{{ manifest.totals.shards }}</strong> shards</span>
      <span>·</span>
      <span><strong>{{ manifest.totals.types.toLocaleString() }}</strong> types</span>
      <span>·</span>
      <span><strong>{{ manifest.totals.methods.toLocaleString() }}</strong> methods &amp; macros</span>
      <span>·</span>
      <span><strong>{{ manifest.totals.constants.toLocaleString() }}</strong> constants</span>
      <span class="qf-api-gen-note">Generated from <code>crystal docs --format=json</code> ({{ manifest.ref }})</span>
    </div>

    <div class="qf-api-controls">
      <input
        v-model="query"
        type="search"
        class="qf-api-search"
        placeholder="Filter shards by name, capability, or type (e.g. engine, parquet, s3, sql-parser)…"
        aria-label="Filter shards"
      />
      <div class="qf-api-pills">
        <button
          v-for="g in groups"
          :key="g"
          type="button"
          class="qf-api-pill"
          :class="{ active: activeGroup === g }"
          @click="activeGroup = g"
        >
          {{ g.replace('Foundation: ', '') }}
        </button>
      </div>
    </div>

    <div v-if="error" class="qf-api-empty">
      Failed to load API manifest: {{ error }}
    </div>
    <div v-else-if="!manifest" class="qf-api-empty">
      Loading API catalog…
    </div>
    <div v-else-if="grouped.length === 0" class="qf-api-empty">
      No shards match <code>{{ query }}</code>.
    </div>

    <section v-for="[groupName, items] in grouped" :key="groupName" class="qf-api-group">
      <h2>{{ groupName }}</h2>
      <div class="qf-grid">
        <a
          v-for="s in items"
          :key="s.shard"
          class="qf-card qf-api-shard-card"
          :href="withBase(`/api/${s.shard}`)"
        >
          <div class="qf-api-shard-head">
            <span class="qf-card-title">{{ s.shard }}</span>
            <span class="qf-api-badge">{{ s.subgroup }}</span>
          </div>
          <p class="qf-card-desc">{{ s.summary }}</p>
          <div class="qf-api-shard-foot">
            <span>{{ s.stats.types }} types · {{ s.stats.methods }} methods</span>
            <span class="qf-api-open">Browse API →</span>
          </div>
        </a>
      </div>
    </section>
  </div>
</template>
