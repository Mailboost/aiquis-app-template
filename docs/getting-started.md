# 最初に読む

## ドキュメントを開く

[GitHub Pagesの開発ガイド](https://mailboost.github.io/aiquis-app-template/)では、検索とサイドバーを使えます。手元で記事を編集してプレビューする場合は、リポジトリ直下から以下を実行し、ターミナルに表示されるローカルURLを開きます。

```sh
npm --prefix docs ci
npm --prefix docs run dev
```

記事は `docs/` 以下のMarkdownです。記事の追加時には `docs/.vitepress/config.mts` のサイドバーに登録し、`npm --prefix docs run build` でリンクとビルドを確認します。

## アプリの設計を読む

| 場所 | 担当 |
| --- | --- |
| `apps/web/` | React画面。同一オリジンの `/api` を呼ぶ |
| `apps/api/` | HTTP、セッション、業務操作、PostgreSQLへの永続化 |
| `apps/worker/` | 非同期ジョブが必要になった時点で追加 |
| `infra/aws/`・`infra/azure/` | 配備先ごとのTerraform |
| `.agents/skills/` | Web・API・Terraformの作業手順 |

上のアプリ・インフラの配置は初版の設計です。最初の機能を担当する場合は、[項目登録の設計例](./guide/feature.md)から、利用者の操作と実装箇所を対応させてください。
