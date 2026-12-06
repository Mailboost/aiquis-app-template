# 最初に読む

## TODOアプリを起動する

Node.js 24とDocker Composeを用意し、リポジトリのルートから実行します。

```sh
cp .env.example .env
npm ci
docker compose up -d --wait db
npm run db:generate
npm run db:deploy
npm run dev:demo
```

`http://127.0.0.1:5173` を開いて「ローカルデモを開く」を選びます。カードを「未着手」から「進行中」へドラッグし、「表」に切り替えると同じ状態を確認できます。カードを開いて状態を選ぶこともできます。「更新履歴」には変更したタスク・実行者・日時が表示されます。

![TODOアプリのボード](/images/todo-board.png)

別のプロジェクトを開くには、左サイドバーから名前を選びます。「プロジェクト」の横の「＋」で新しく作成できます。スマートフォンでは画面右上のメニューから同じ一覧を開けます。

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

Terraformは設計段階です。最初の機能を担当する場合は、[タスク管理の実装ガイド](./guide/feature.md)から、利用者の操作と実装箇所を対応させてください。
