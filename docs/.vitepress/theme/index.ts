import type { Theme } from 'vitepress'
import DefaultTheme from 'vitepress/theme'
import ApiCatalog from './components/ApiCatalog.vue'
import ApiBrowser from './components/ApiBrowser.vue'
import './custom.css'

export default {
  extends: DefaultTheme,
  enhanceApp({ app }) {
    app.component('ApiCatalog', ApiCatalog)
    app.component('ApiBrowser', ApiBrowser)
  },
} satisfies Theme
