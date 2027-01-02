import fs from 'node:fs'
import path from 'node:path'

interface ManifestShard {
  shard: string
  summary: string
}

export default {
  paths() {
    const manifestPath = path.resolve(__dirname, '../public/api-data/manifest.json')
    const raw = JSON.parse(fs.readFileSync(manifestPath, 'utf8'))
    return (raw.shards as ManifestShard[]).map((s) => ({
      params: {
        shard: s.shard,
        title: `${s.shard} API Reference`,
        description: s.summary,
      },
    }))
  },
}
