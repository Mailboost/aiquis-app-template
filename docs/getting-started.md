# 最初に読む

## 販売管理ERPを起動する

Node.js 24とDocker Composeを用意し、リポジトリのルートから実行します。

```sh
cp .env.example .env
npm ci
docker compose up -d --wait db
npm run db:generate
npm run db:deploy
npm run dev:demo
```

`http://127.0.0.1:5173` を開き、「ローカルデモを開く」を選びます。初回のデモ登録時には取引先と商品が各2件作成されます。

## 取引先登録から受注確定まで試す

1. 左の「取引先 → 取引先を登録」で、取引先コード（例 `C-100`）と名称を入力します。
2. 「商品 → 商品を登録」で、コード `P-100`、商品名「デスクチェア」、販売単価 18,000 円を登録します。
3. 「受注一覧 → 受注を作成」で取引先を選び、デスクチェアを2点入力します。「明細を追加」で複数商品を選べます。「下書きを保存」を押します。
4. 一覧の受注番号を開いて税抜合計 36,000 円を確認し、「受注を確定」を押します。下書きの間は取引先・商品・数量を修正できます。
5. 再読み込みしても伝票は「確定済み」です。「操作履歴」から受注確定の実行者と日時を確認できます。

![販売管理ERPの受注一覧](/images/sales-orders.png)

上部のプロジェクト名から切り替え・新規作成ができます。業務画面はPCでは左サイドバー、スマートフォンでは左上のメニューから開きます。同じ組織の別プロジェクトでも、登録した取引先・商品を選べます。

## 旧版から更新する

既存環境では同じDB接続先とComposeボリュームで `npm ci`、`npm run db:generate`、`npm run db:deploy` を実行して再起動します。既存の組織・プロジェクト・所属を引き継ぎます。旧タスクと旧監査データはDBに保存され、販売データは新しいテーブルから始まります。既存の利用者は業務画面からマスターを登録できます。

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

Terraformは設計段階です。最初の機能を担当する場合は、[販売管理の設計ガイド](./guide/feature.md)から、利用者の操作と実装箇所を対応させてください。
