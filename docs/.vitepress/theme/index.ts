import type { Theme } from 'vitepress'
import DefaultTheme from 'vitepress/theme'
import ApiCatalog from './components/ApiCatalog.vue'
import ApiShardIndex from './components/ApiShardIndex.vue'
import './custom.css'

export default {
  extends: DefaultTheme,
  enhanceApp({ app }) {
    app.component('ApiCatalog', ApiCatalog)
    app.component('ApiShardIndex', ApiShardIndex)
  },
} satisfies Theme
