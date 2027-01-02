<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { withBase } from 'vitepress'
import { renderCrystalDoc } from '../utils/renderDoc'

interface ApiLoc {
  f?: string
  l?: number
  u?: string
}

interface ApiMethod {
  id: string
  name: string
  sig?: string
  abstract?: boolean
  doc?: string
  summary?: string
  loc?: ApiLoc
}

interface ApiConst {
  name: string
  value: string
  doc?: string
}

interface ApiType {
  id: string
  name: string
  kind: string
  ns?: string
  abstract?: boolean
  alias?: boolean
  aliased?: string
  enum?: boolean
  super?: string
  ancestors?: string[]
  includes?: string[]
  extends?: string[]
  subclasses?: string[]
  included_by?: string[]
  doc?: string
  locs?: ApiLoc[]
  consts?: ApiConst[]
  ctors?: ApiMethod[]
  cm?: ApiMethod[]
  im?: ApiMethod[]
  macros?: ApiMethod[]
  children?: string[]
}

interface ShardDoc {
  shard: string
  repo: string
  group: string
  subgroup: string
  guide: string
  summary: string
  ref: string
  generated_at: string
  stats: { types: number; methods: number; constants: number }
  types: ApiType[]
}

const props = defineProps<{ shard: string }>()

const data = ref<ShardDoc | null>(null)
const loading = ref(true)
const error = ref<string | null>(null)

const search = ref('')
const kindFilter = ref('all')
const memberFilter = ref('')
const selectedId = ref<string | null>(null)
const selectedMember = ref<string | null>(null)
const searchInput = ref<HTMLInputElement | null>(null)

const typeMap = computed(() => {
  const map = new Map<string, ApiType>()
  if (data.value) {
    for (const t of data.value.types) map.set(t.id, t)
  }
  return map
})

const selectedType = computed(() => {
  if (!selectedId.value) return null
  return typeMap.value.get(selectedId.value) ?? null
})

function parseHash() {
  if (typeof window === 'undefined') return
  const raw = decodeURIComponent(window.location.hash.replace(/^#/, ''))
  if (!raw) {
    selectedId.value = null
    selectedMember.value = null
    return
  }
  const slashIdx = raw.indexOf('/')
  if (slashIdx >= 0) {
    selectedId.value = raw.slice(0, slashIdx)
    selectedMember.value = raw.slice(slashIdx + 1)
  } else {
    selectedId.value = raw
    selectedMember.value = null
  }
}

function selectType(id: string | null, member: string | null = null) {
  selectedId.value = id
  selectedMember.value = member
  memberFilter.value = ''
  if (typeof window !== 'undefined') {
    const hash = id ? `#${encodeURIComponent(id)}${member ? `/${encodeURIComponent(member)}` : ''}` : ''
    window.history.replaceState(null, '', hash || window.location.pathname)
    if (member) {
      requestAnimationFrame(() => {
        const el = document.getElementById(`m-${member}`)
        el?.scrollIntoView({ behavior: 'smooth', block: 'start' })
      })
    } else {
      const detail = document.getElementById('qf-api-detail-top')
      detail?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    }
  }
}

async function loadShard(shard: string) {
  loading.value = true
  error.value = null
  data.value = null
  search.value = ''
  kindFilter.value = 'all'
  memberFilter.value = ''
  try {
    const res = await fetch(withBase(`/api-data/${shard}.json`))
    if (!res.ok) throw new Error(`HTTP ${res.status}`)
    data.value = await res.json()
    parseHash()
    // Default to first type if small shard and no hash selected? Keep overview when no hash so progressive disclosure shines!
  } catch (err) {
    error.value = err instanceof Error ? err.message : String(err)
  } finally {
    loading.value = false
  }
}

function onKeyDown(e: KeyboardEvent) {
  if (e.key === '/' && document.activeElement?.tagName !== 'INPUT' && document.activeElement?.tagName !== 'TEXTAREA') {
    e.preventDefault()
    searchInput.value?.focus()
  }
}

onMounted(() => {
  loadShard(props.shard)
  window.addEventListener('hashchange', parseHash)
  window.addEventListener('keydown', onKeyDown)
})

onBeforeUnmount(() => {
  window.removeEventListener('hashchange', parseHash)
  window.removeEventListener('keydown', onKeyDown)
})

watch(() => props.shard, (next) => loadShard(next))

const availableKinds = computed(() => {
  if (!data.value) return ['all']
  const set = new Set<string>()
  for (const t of data.value.types) set.add(t.kind)
  return ['all', ...['module', 'class', 'struct', 'enum', 'alias', 'annotation', 'lib'].filter((k) => set.has(k))]
})

interface SearchMatch {
  type: ApiType
  matchedMethod?: string
}

const filteredTypes = computed<SearchMatch[]>(() => {
  if (!data.value) return []
  const q = search.value.trim().toLowerCase()
  const out: SearchMatch[] = []
  for (const t of data.value.types) {
    if (kindFilter.value !== 'all' && t.kind !== kindFilter.value) continue
    if (!q) {
      out.push({ type: t })
      continue
    }
    if (t.id.toLowerCase().includes(q) || t.name.toLowerCase().includes(q)) {
      out.push({ type: t })
      continue
    }
    // Also match method/macro names inside the type
    const allM = [...(t.ctors ?? []), ...(t.cm ?? []), ...(t.im ?? []), ...(t.macros ?? [])]
    const hit = allM.find((m) => m.name.toLowerCase().includes(q))
    if (hit) {
      out.push({ type: t, matchedMethod: hit.name })
    }
  }
  return out
})

const topLevelTypes = computed(() => {
  if (!data.value) return []
  // Prefer types whose namespace is not another type in this shard, or top 24 types with most methods
  const top = data.value.types.filter((t) => !t.ns || !typeMap.value.has(t.ns))
  if (top.length >= 4) return top.slice(0, 36)
  return [...data.value.types]
    .sort((a, b) => memberTotal(b) - memberTotal(a))
    .slice(0, 24)
})

function memberTotal(t: ApiType): number {
  return (t.ctors?.length ?? 0) + (t.cm?.length ?? 0) + (t.im?.length ?? 0) + (t.macros?.length ?? 0)
}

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

function filterList(list?: ApiMethod[]): ApiMethod[] {
  if (!list) return []
  const q = memberFilter.value.trim().toLowerCase()
  if (!q) return list
  return list.filter(
    (m) => m.name.toLowerCase().includes(q) || (m.sig?.toLowerCase().includes(q) ?? false) || (m.doc?.toLowerCase().includes(q) ?? false),
  )
}

function filterConsts(list?: ApiConst[]): ApiConst[] {
  if (!list) return []
  const q = memberFilter.value.trim().toLowerCase()
  if (!q) return list
  return list.filter((c) => c.name.toLowerCase().includes(q) || c.value.toLowerCase().includes(q))
}

const breadcrumbs = computed(() => {
  if (!selectedType.value) return []
  const parts = selectedType.value.id.split('::')
  const acc: { label: string; id: string; clickable: boolean }[] = []
  let cur = ''
  for (let i = 0; i < parts.length; i++) {
    cur = cur ? `${cur}::${parts[i]}` : parts[i]
    acc.push({ label: parts[i], id: cur, clickable: i < parts.length - 1 && typeMap.value.has(cur) })
  }
  return acc
})

function typeDepth(id: string): number {
  return Math.min(id.split('::').length - 1, 4)
}
</script>

<template>
  <div class="qf-api-browser">
    <div v-if="loading" class="qf-api-empty">Loading API reference for <code>{{ shard }}</code>…</div>
    <div v-else-if="error" class="qf-api-empty">Could not load API data for <code>{{ shard }}</code>: {{ error }}</div>
    <template v-else-if="data">
      <!-- Shard Header -->
      <div class="qf-api-header">
        <div class="qf-api-header-top">
          <div>
            <div class="qf-api-kicker">
              <a :href="withBase('/api/')">API Reference</a>
              <span>/</span>
              <span>{{ data.group }}</span>
            </div>
            <h1 class="qf-api-title">{{ data.shard }}</h1>
            <p class="qf-api-summary">{{ data.summary }}</p>
          </div>
          <div class="qf-api-actions">
            <a v-if="data.guide" class="qf-chip" :href="withBase(data.guide)">Guide &amp; Examples</a>
            <a
              class="qf-chip"
              :href="`https://github.com/${data.repo}`"
              target="_blank"
              rel="noopener noreferrer"
            >
              GitHub ↗
            </a>
          </div>
        </div>
        <div class="qf-api-header-meta">
          <span><strong>{{ data.stats.types }}</strong> types</span>
          <span>·</span>
          <span><strong>{{ data.stats.methods }}</strong> methods &amp; macros</span>
          <span>·</span>
          <span><strong>{{ data.stats.constants }}</strong> constants</span>
          <span>·</span>
          <span><code>{{ data.repo }}</code> ({{ data.ref }})</span>
        </div>
      </div>

      <!-- Two-pane layout -->
      <div class="qf-api-layout">
        <!-- Left Type Tree -->
        <aside class="qf-api-sidebar">
          <div class="qf-api-sidebar-controls">
            <input
              ref="searchInput"
              v-model="search"
              type="search"
              class="qf-api-search qf-api-search-sm"
              placeholder="Filter types &amp; methods (press /)…"
              aria-label="Filter types and methods"
            />
            <div v-if="availableKinds.length > 2" class="qf-api-kind-pills">
              <button
                v-for="k in availableKinds"
                :key="k"
                type="button"
                class="qf-api-kind-pill"
                :class="{ active: kindFilter === k }"
                @click="kindFilter = k"
              >
                {{ k }}
              </button>
            </div>
          </div>

          <div class="qf-api-type-list">
            <button
              type="button"
              class="qf-api-type-item qf-api-overview-item"
              :class="{ active: !selectedType }"
              @click="selectType(null)"
            >
              <span class="qf-kind-tag kind-overview">∑</span>
              <span class="qf-api-type-label">Shard Overview</span>
            </button>

            <button
              v-for="match in filteredTypes"
              :key="match.type.id"
              type="button"
              class="qf-api-type-item"
              :class="{ active: selectedId === match.type.id }"
              :style="{ paddingLeft: search ? '0.6rem' : `${0.6 + typeDepth(match.type.id) * 0.7}rem` }"
              @click="selectType(match.type.id)"
            >
              <span class="qf-kind-tag" :class="`kind-${match.type.kind}`">{{ kindShort(match.type.kind) }}</span>
              <span class="qf-api-type-label" :title="match.type.id">
                {{ search ? match.type.id : match.type.name }}
                <small v-if="match.matchedMethod" class="qf-api-match-hint">#{{ match.matchedMethod }}</small>
              </span>
            </button>

            <div v-if="filteredTypes.length === 0" class="qf-api-empty-sm">
              No matching symbols.
            </div>
          </div>
        </aside>

        <!-- Right Detail Pane -->
        <main id="qf-api-detail-top" class="qf-api-detail">
          <!-- Overview Mode -->
          <template v-if="!selectedType">
            <div class="qf-api-overview">
              <h2>Key Types in <code>{{ data.shard }}</code></h2>
              <p class="qf-api-muted">
                Select any type from the sidebar or below to inspect its constructors, methods, constants, and source links.
              </p>

              <div class="qf-api-type-cards">
                <button
                  v-for="t in topLevelTypes"
                  :key="t.id"
                  type="button"
                  class="qf-card qf-api-type-card"
                  @click="selectType(t.id)"
                >
                  <div class="qf-api-type-card-head">
                    <span class="qf-kind-tag" :class="`kind-${t.kind}`">{{ kindShort(t.kind) }}</span>
                    <span class="qf-api-type-card-name">{{ t.id }}</span>
                  </div>
                  <p v-if="t.doc" class="qf-card-desc qf-api-clamp">{{ t.doc.split('\n\n')[0].replace(/[#`*]/g, '') }}</p>
                  <div class="qf-api-type-card-foot">
                    <span>{{ t.kind }}</span>
                    <span v-if="memberTotal(t) > 0">· {{ memberTotal(t) }} members</span>
                    <span v-if="t.children?.length">· {{ t.children.length }} nested</span>
                  </div>
                </button>
              </div>
            </div>
          </template>

          <!-- Type Detail Mode -->
          <template v-else>
            <div class="qf-api-breadcrumbs">
              <button type="button" class="qf-api-crumb" @click="selectType(null)">{{ data.shard }}</button>
              <template v-for="c in breadcrumbs" :key="c.id">
                <span class="qf-api-crumb-sep">::</span>
                <button
                  v-if="c.clickable"
                  type="button"
                  class="qf-api-crumb"
                  @click="selectType(c.id)"
                >
                  {{ c.label }}
                </button>
                <span v-else class="qf-api-crumb-cur">{{ c.label }}</span>
              </template>
            </div>

            <div class="qf-api-type-header">
              <div class="qf-api-type-title-row">
                <span class="qf-kind-pill" :class="`kind-${selectedType.kind}`">
                  {{ selectedType.abstract ? `abstract ${selectedType.kind}` : selectedType.kind }}
                </span>
                <h2>{{ selectedType.id }}</h2>
              </div>
              <div v-if="selectedType.locs?.length" class="qf-api-source-links">
                <a
                  v-for="(loc, idx) in selectedType.locs"
                  :key="idx"
                  :href="loc.u"
                  target="_blank"
                  rel="noopener noreferrer"
                  class="qf-api-source-link"
                >
                  {{ loc.f }}:{{ loc.l }} ↗
                </a>
              </div>
            </div>

            <!-- Alias definition -->
            <div v-if="selectedType.alias && selectedType.aliased" class="qf-api-alias-box">
              <code>alias {{ selectedType.name }} = {{ selectedType.aliased }}</code>
            </div>

            <!-- Relations (superclass, includes, subclasses, nested) -->
            <div
              v-if="selectedType.super || selectedType.includes?.length || selectedType.extends?.length || selectedType.subclasses?.length || selectedType.included_by?.length"
              class="qf-api-relations"
            >
              <div v-if="selectedType.super" class="qf-api-rel-row">
                <strong>Superclass:</strong>
                <button
                  v-if="typeMap.has(selectedType.super)"
                  type="button"
                  class="qf-api-rel-chip"
                  @click="selectType(selectedType.super!)"
                >
                  {{ selectedType.super }}
                </button>
                <code v-else>{{ selectedType.super }}</code>
              </div>
              <div v-if="selectedType.includes?.length" class="qf-api-rel-row">
                <strong>Includes:</strong>
                <template v-for="m in selectedType.includes" :key="m">
                  <button v-if="typeMap.has(m)" type="button" class="qf-api-rel-chip" @click="selectType(m)">{{ m }}</button>
                  <code v-else>{{ m }}</code>
                </template>
              </div>
              <div v-if="selectedType.extends?.length" class="qf-api-rel-row">
                <strong>Extends:</strong>
                <template v-for="m in selectedType.extends" :key="m">
                  <button v-if="typeMap.has(m)" type="button" class="qf-api-rel-chip" @click="selectType(m)">{{ m }}</button>
                  <code v-else>{{ m }}</code>
                </template>
              </div>
              <div v-if="selectedType.subclasses?.length" class="qf-api-rel-row">
                <strong>Subclasses:</strong>
                <template v-for="s in selectedType.subclasses.slice(0, 12)" :key="s">
                  <button v-if="typeMap.has(s)" type="button" class="qf-api-rel-chip" @click="selectType(s)">{{ s }}</button>
                  <code v-else>{{ s }}</code>
                </template>
                <span v-if="selectedType.subclasses.length > 12" class="qf-api-muted">+{{ selectedType.subclasses.length - 12 }} more</span>
              </div>
              <div v-if="selectedType.included_by?.length" class="qf-api-rel-row">
                <strong>Included by:</strong>
                <template v-for="s in selectedType.included_by.slice(0, 12)" :key="s">
                  <button v-if="typeMap.has(s)" type="button" class="qf-api-rel-chip" @click="selectType(s)">{{ s }}</button>
                  <code v-else>{{ s }}</code>
                </template>
                <span v-if="selectedType.included_by.length > 12" class="qf-api-muted">+{{ selectedType.included_by.length - 12 }} more</span>
              </div>
            </div>

            <!-- Type Docstring -->
            <div v-if="selectedType.doc" class="qf-api-doc" v-html="renderCrystalDoc(selectedType.doc)" />

            <!-- Member filter (shown when type has many members) -->
            <div v-if="memberTotal(selectedType) + (selectedType.consts?.length ?? 0) > 6" class="qf-api-member-bar">
              <input
                v-model="memberFilter"
                type="search"
                class="qf-api-search qf-api-search-sm"
                :placeholder="`Filter members of ${selectedType.name}…`"
              />
            </div>

            <!-- Nested Types -->
            <section v-if="selectedType.children?.length" class="qf-api-section">
              <h3>Nested Types ({{ selectedType.children.length }})</h3>
              <div class="qf-api-nested-grid">
                <button
                  v-for="cid in selectedType.children"
                  :key="cid"
                  type="button"
                  class="qf-api-rel-chip"
                  @click="selectType(cid)"
                >
                  <span
                    v-if="typeMap.get(cid)"
                    class="qf-kind-tag"
                    :class="`kind-${typeMap.get(cid)!.kind}`"
                  >{{ kindShort(typeMap.get(cid)!.kind) }}</span>
                  {{ typeMap.get(cid)?.name ?? cid }}
                </button>
              </div>
            </section>

            <!-- Constants / Enum Members -->
            <section v-if="filterConsts(selectedType.consts).length" class="qf-api-section">
              <h3>{{ selectedType.enum ? 'Enum Values' : 'Constants' }} ({{ filterConsts(selectedType.consts).length }})</h3>
              <div class="qf-api-member-list">
                <div v-for="c in filterConsts(selectedType.consts)" :key="c.name" class="qf-api-member">
                  <div class="qf-api-sig">
                    <code><strong>{{ c.name }}</strong> = {{ c.value }}</code>
                  </div>
                  <div v-if="c.doc" class="qf-api-doc qf-api-doc-sm" v-html="renderCrystalDoc(c.doc)" />
                </div>
              </div>
            </section>

            <!-- Constructors -->
            <section v-if="filterList(selectedType.ctors).length" class="qf-api-section">
              <h3>Constructors ({{ filterList(selectedType.ctors).length }})</h3>
              <div class="qf-api-member-list">
                <div
                  v-for="m in filterList(selectedType.ctors)"
                  :id="`m-${m.id}`"
                  :key="m.id"
                  class="qf-api-member"
                  :class="{ highlighted: selectedMember === m.id }"
                >
                  <div class="qf-api-sig-row">
                    <div class="qf-api-sig">
                      <code><span class="qf-kw">def</span> <strong>.{{ m.name }}</strong>{{ m.sig ?? '' }}</code>
                    </div>
                    <a v-if="m.loc?.u" :href="m.loc.u" target="_blank" rel="noopener noreferrer" class="qf-api-source-link">source ↗</a>
                  </div>
                  <div v-if="m.doc" class="qf-api-doc qf-api-doc-sm" v-html="renderCrystalDoc(m.doc)" />
                </div>
              </div>
            </section>

            <!-- Class Methods -->
            <section v-if="filterList(selectedType.cm).length" class="qf-api-section">
              <h3>Class Methods ({{ filterList(selectedType.cm).length }})</h3>
              <div class="qf-api-member-list">
                <div
                  v-for="m in filterList(selectedType.cm)"
                  :id="`m-${m.id}`"
                  :key="m.id"
                  class="qf-api-member"
                  :class="{ highlighted: selectedMember === m.id }"
                >
                  <div class="qf-api-sig-row">
                    <div class="qf-api-sig">
                      <span v-if="m.abstract" class="qf-abs-pill">abstract</span>
                      <code><span class="qf-kw">def</span> <strong>.{{ m.name }}</strong>{{ m.sig ?? '' }}</code>
                    </div>
                    <a v-if="m.loc?.u" :href="m.loc.u" target="_blank" rel="noopener noreferrer" class="qf-api-source-link">source ↗</a>
                  </div>
                  <div v-if="m.doc" class="qf-api-doc qf-api-doc-sm" v-html="renderCrystalDoc(m.doc)" />
                </div>
              </div>
            </section>

            <!-- Instance Methods -->
            <section v-if="filterList(selectedType.im).length" class="qf-api-section">
              <h3>Instance Methods ({{ filterList(selectedType.im).length }})</h3>
              <div class="qf-api-member-list">
                <div
                  v-for="m in filterList(selectedType.im)"
                  :id="`m-${m.id}`"
                  :key="m.id"
                  class="qf-api-member"
                  :class="{ highlighted: selectedMember === m.id }"
                >
                  <div class="qf-api-sig-row">
                    <div class="qf-api-sig">
                      <span v-if="m.abstract" class="qf-abs-pill">abstract</span>
                      <code><span class="qf-kw">def</span> <strong>#{{ m.name }}</strong>{{ m.sig ?? '' }}</code>
                    </div>
                    <a v-if="m.loc?.u" :href="m.loc.u" target="_blank" rel="noopener noreferrer" class="qf-api-source-link">source ↗</a>
                  </div>
                  <div v-if="m.doc" class="qf-api-doc qf-api-doc-sm" v-html="renderCrystalDoc(m.doc)" />
                </div>
              </div>
            </section>

            <!-- Macros -->
            <section v-if="filterList(selectedType.macros).length" class="qf-api-section">
              <h3>Macros ({{ filterList(selectedType.macros).length }})</h3>
              <div class="qf-api-member-list">
                <div
                  v-for="m in filterList(selectedType.macros)"
                  :id="`m-${m.id}`"
                  :key="m.id"
                  class="qf-api-member"
                  :class="{ highlighted: selectedMember === m.id }"
                >
                  <div class="qf-api-sig-row">
                    <div class="qf-api-sig">
                      <code><span class="qf-kw">macro</span> <strong>{{ m.name }}</strong>{{ m.sig ?? '' }}</code>
                    </div>
                    <a v-if="m.loc?.u" :href="m.loc.u" target="_blank" rel="noopener noreferrer" class="qf-api-source-link">source ↗</a>
                  </div>
                  <div v-if="m.doc" class="qf-api-doc qf-api-doc-sm" v-html="renderCrystalDoc(m.doc)" />
                </div>
              </div>
            </section>
          </template>
        </main>
      </div>
    </template>
  </div>
</template>
