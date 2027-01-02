<script setup lang="ts">
import { computed, ref } from 'vue'
import { withBase } from 'vitepress'

export interface ShardTypeSummary {
  id: string
  slug: string
  kind: string
  summary: string
  members: number
  nested: number
}

export interface ShardIndexData {
  shard: string
  repo: string
  group: string
  guide: string
  summary: string
  ref: string
  stats: { types: number; methods: number; constants: number }
  types: ShardTypeSummary[]
}

const props = defineProps<{ shardData: ShardIndexData }>()

const search = ref('')
const kindFilter = ref('all')

const availableKinds = computed(() => {
  const set = new Set<string>()
  for (const t of props.shardData.types) set.add(t.kind)
  return ['all', ...['module', 'class', 'struct', 'enum', 'alias', 'annotation', 'lib'].filter((k) => set.has(k))]
})

const filtered = computed(() => {
  const q = search.value.trim().toLowerCase()
  return props.shardData.types.filter((t) => {
    if (kindFilter.value !== 'all' && t.kind !== kindFilter.value) return false
    if (!q) return true
    return t.id.toLowerCase().includes(q) || t.summary.toLowerCase().includes(q)
  })
})

function kindShort(kind: string): string {
  switch (kind) {
    case 'module': return 'M'
    case 'class': return 'C'
    case 'struct': return 'S'
    case 'enum': return 'E'
    case 'alias': return 'A'
    case 'annotation': return '@'
    default: return 'T'
  }
}
</script>

<template>
  <div class="qf-api-shard-index">
    <div class="qf-api-header">
      <div class="qf-api-header-top">
        <div>
          <div class="qf-api-kicker">
            <a :href="withBase('/api/')">API Reference</a>
            <span>/</span>
            <span>{{ shardData.group }}</span>
          </div>
          <h1 class="qf-api-title">{{ shardData.shard }}</h1>
          <p class="qf-api-summary">{{ shardData.summary }}</p>
        </div>
        <div class="qf-api-actions">
          <a v-if="shardData.guide" class="qf-chip" :href="withBase(shardData.guide)">Guide &amp; Examples</a>
          <a
            class="qf-chip"
            :href="`https://github.com/${shardData.repo}`"
            target="_blank"
            rel="noopener noreferrer"
          >
            GitHub ↗
          </a>
        </div>
      </div>
      <div class="qf-api-header-meta">
        <span><strong>{{ shardData.stats.types }}</strong> types</span>
        <span>·</span>
        <span><strong>{{ shardData.stats.methods }}</strong> methods &amp; macros</span>
        <span>·</span>
        <span><strong>{{ shardData.stats.constants }}</strong> constants</span>
        <span>·</span>
        <span><code>{{ shardData.repo }}</code> ({{ shardData.ref }})</span>
      </div>
    </div>

    <div class="qf-api-controls">
      <input
        v-model="search"
        type="search"
        class="qf-api-search"
        :placeholder="`Filter ${shardData.types.length} types in ${shardData.shard}…`"
        aria-label="Filter types"
      />
      <div v-if="availableKinds.length > 2" class="qf-api-pills">
        <button
          v-for="k in availableKinds"
          :key="k"
          type="button"
          class="qf-api-pill"
          :class="{ active: kindFilter === k }"
          @click="kindFilter = k"
        >
          {{ k }}
        </button>
      </div>
    </div>

    <div v-if="filtered.length === 0" class="qf-api-empty">
      No types match <code>{{ search }}</code>.
    </div>

    <div class="qf-api-type-cards">
      <a
        v-for="t in filtered"
        :key="t.id"
        class="qf-card qf-api-type-card"
        :href="withBase(`/api/${shardData.shard}/${t.slug}`)"
      >
        <div class="qf-api-type-card-head">
          <span class="qf-kind-tag" :class="`kind-${t.kind}`">{{ kindShort(t.kind) }}</span>
          <span class="qf-api-type-card-name" :title="t.id">{{ t.id }}</span>
        </div>
        <p v-if="t.summary" class="qf-card-desc qf-api-clamp">{{ t.summary }}</p>
        <div class="qf-api-type-card-foot">
          <span>{{ t.kind }}</span>
          <span v-if="t.members > 0">· {{ t.members }} members</span>
          <span v-if="t.nested > 0">· {{ t.nested }} nested</span>
        </div>
      </a>
    </div>
  </div>
</template>
