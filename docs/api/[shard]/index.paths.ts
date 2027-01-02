import { buildSlugMap, memberCount, readManifest, readShardDoc } from '../../.vitepress/api-helpers'

function firstSentence(doc?: string): string {
  if (!doc) return ''
  const para = doc.split(/\n\s*\n/)[0] ?? ''
  return para.replace(/```[\s\S]*?```/g, '').replace(/[#`*[\]]/g, '').replace(/\s+/g, ' ').trim().slice(0, 180)
}

export default {
  paths() {
    const manifest = readManifest()
    return manifest.shards.map((entry) => {
      const doc = readShardDoc(entry.shard)
      const slugMap = buildSlugMap(doc.types)
      return {
        params: {
          shard: doc.shard,
          title: `${doc.shard} API Reference`,
          description: doc.summary,
          shardData: {
            shard: doc.shard,
            repo: doc.repo,
            group: doc.group,
            guide: doc.guide,
            summary: doc.summary,
            ref: doc.ref,
            stats: doc.stats,
            types: doc.types.map((t) => ({
              id: t.id,
              slug: slugMap.get(t.id)!,
              kind: t.kind,
              summary: firstSentence(t.doc),
              members: memberCount(t),
              nested: t.children?.length ?? 0,
            })),
          },
        },
      }
    })
  },
}
