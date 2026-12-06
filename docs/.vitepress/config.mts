import { defineConfig } from 'vitepress'

const guides = [
  { text: '機能を追加する', link: '/guide/feature' },
  { text: '画面とフォーム', link: '/guide/web' },
  { text: 'APIとデータアクセス', link: '/guide/api' },
  { text: 'ログインと認可', link: '/guide/auth' },
  { text: 'Terraformと配備', link: '/guide/infrastructure' },
]

export default defineConfig({
  lang: 'ja-JP',
  title: 'Aiquis 開発ガイド',
  description: 'Aiquisスターターキットの設計・開発規約・実装ガイド',
  themeConfig: {
    nav: [
      { text: 'はじめに', link: '/' },
      { text: '開発ガイド', link: '/guide/feature' },
      { text: 'リファレンス', link: '/reference/conventions' },
    ],
    sidebar: [
      { text: 'はじめに', items: [
        { text: '概要', link: '/' },
        { text: '最初に読む', link: '/getting-started' },
      ] },
      { text: '開発ガイド', items: guides },
      { text: 'リファレンス', items: [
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
