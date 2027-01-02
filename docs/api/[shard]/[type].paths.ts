import { buildSlugMap, readManifest, readShardDoc, renderTypePageMarkdown } from '../../.vitepress/api-helpers'

export default {
  paths() {
    const manifest = readManifest()
    const routes: { params: Record<string, string>; content: string }[] = []

    for (const entry of manifest.shards) {
      const doc = readShardDoc(entry.shard)
      const slugMap = buildSlugMap(doc.types)

      for (const t of doc.types) {
        const slug = slugMap.get(t.id)!
        routes.push({
          params: {
            shard: doc.shard,
            type: slug,
            title: `${t.id} — ${doc.shard}`,
            description: `${t.kind} ${t.id} in ${doc.shard}`,
          },
          content: renderTypePageMarkdown(doc, t, slugMap),
        })
      }
    }

    return routes
  },
}
