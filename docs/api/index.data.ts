import { readManifest, type ApiManifest } from '../.vitepress/api-helpers'

declare const data: ApiManifest
export { data }

export default {
  watch: ['../.api-data/manifest.json'],
  load(): ApiManifest {
    return readManifest()
  },
}
