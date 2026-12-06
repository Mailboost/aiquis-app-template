import { readFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { defineConfig } from 'vitepress'

const guides = [
  { text: '機能を追加する', link: '/guide/feature' },
  { text: '画面とフォーム', link: '/guide/web' },
  { text: 'APIとデータアクセス', link: '/guide/api' },
  { text: 'ログインと認可', link: '/guide/auth' },
  { text: 'Terraformと配備', link: '/guide/infrastructure' },
]

const commonFeatures = [
  { text: 'ユーザー・プロジェクト・組織管理', link: '/common/membership' },
  { text: '権限管理', link: '/common/permissions' },
  { text: '監査ログ', link: '/common/audit' },
  { text: 'AI Gateway（設計案）', link: '/common/ai-gateway' },
]

export default defineConfig({
  lang: 'ja-JP',
  appearance: { initialValue: 'dark' },
  async transformPageData(page, { siteConfig }) {
    const source = await readFile(resolve(siteConfig.srcDir, page.relativePath), 'utf8')
    return { frontmatter: { ...page.frontmatter, markdownSource: source } }
  },
  title: 'Aiquis 開発ガイド',
  description: 'Aiquisスターターキットの設計・開発規約・実装ガイド',
  themeConfig: {
    nav: [
      { text: 'はじめに', link: '/' },
      { text: '開発ガイド', items: guides },
      { text: '共通機能', items: commonFeatures },
      { text: 'リファレンス', items: [
        { text: '開発規約', link: '/reference/conventions' },
        { text: 'Skills', link: '/reference/skills' },
      ] },
    ],
    sidebar: [
      { text: 'はじめに', items: [
        { text: '概要', link: '/' },
        { text: '最初に読む', link: '/getting-started' },
      ] },
      { text: '開発ガイド', collapsed: false, items: guides },
      { text: '共通機能', collapsed: false, items: commonFeatures },
      { text: 'リファレンス', collapsed: false, items: [
        { text: '開発規約', link: '/reference/conventions' },
        { text: 'Skills', link: '/reference/skills' },
      ] },
    ],
    search: {
      provider: 'local',
      options: {
        translations: {
          button: { buttonText: '検索', buttonAriaLabel: 'ドキュメントを検索' },
          modal: {
            displayDetails: '詳細を表示',
            resetButtonTitle: '検索をクリア',
            backButtonTitle: '検索を閉じる',
            noResultsText: '該当するページがありません',
            footer: { selectText: '選択', navigateText: '移動', closeText: '閉じる' },
          },
        },
      },
    },
    outline: { label: 'このページの内容' },
    docFooter: { prev: '前へ', next: '次へ' },
    sidebarMenuLabel: '目次',
    returnToTopLabel: '先頭へ戻る',
  },
})
