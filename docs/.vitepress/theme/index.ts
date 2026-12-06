import DefaultTheme from 'vitepress/theme'
import { h } from 'vue'
import ArticleActions from './ArticleActions.vue'

export default {
  extends: DefaultTheme,
  Layout: () => h(DefaultTheme.Layout, null, {
    'doc-before': () => h(ArticleActions),
  }),
}
