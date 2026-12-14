# 最初に読む

## プロジェクトを作成する

Node.js 24、npm、Docker Composeを用意します。初回にCLIをインストールし、プロジェクトを置きたいディレクトリで実行します。

```sh
npm install --global https://codeload.github.com/Mailboost/aiquis-app-template/tar.gz/refs/heads/main
aiquis init
cd my-app
```

`aiquis init` は次の2つの機能を1つのプロジェクトに生成します。両方でAIQUIS IdP、組織、プロジェクト、PostgreSQLを共有します。

| 機能 | 内容 |
| --- | --- |
| `user-management` | ログイン、組織・ユーザー・プロジェクト管理、権限、監査ログ |
| `sales-erp` | 取引先と商品マスター、受注の作成・編集・確定、操作履歴 |

生成先は既定で `my-app/` です。`aiquis init customer-portal` のように名前を指定できます。同名のファイルやディレクトリがある場合は処理を中止します。

画面とAPIルートはアプリ側で編集できます。共通の業務処理は `@aiquis/kit` を使います。生成された `.aiquis/` と `package-lock.json` もGitで管理してください。[モジュールを追加・改修・更新する](./guide/modules.md)

## AIQUIS IdPで起動する

CLIは `.env` を作成して `SESSION_SECRET` を自動生成します。リポジトリを直接クローンした場合は `cp .env.example .env` を実行し、32文字以上のランダムな `SESSION_SECRET` を設定します。

AIQUIS IdPにアプリを登録し、リダイレクト先に `http://127.0.0.1:5173/api/auth/callback` を指定します。`.env` に `OIDC_ISSUER`、`OIDC_CLIENT_ID`、`OIDC_CLIENT_SECRET` を設定してから起動します。

```sh
npm ci
docker compose up -d --wait db
npm run db:generate
npm run db:deploy
npm run dev
```

`http://127.0.0.1:5173` を開き、「AIQUIS IdPでログイン」を選びます。初回ログインで個人用の組織とプロジェクトが作成されます。

### ローカルデモを使う場合

IdPの接続設定を省略して試す場合は、上のDB準備まで終えたら `npm run dev:demo` で起動し、「ローカルデモを開く」を選びます。デモはループバック環境専用で、同じローカルDB内で1人のデモユーザーを共有します。初回に取引先と商品が各2件登録されます。

## 取引先登録から受注確定まで試す

1. 左の「取引先 → 取引先を登録」で、取引先コード（例 `C-100`）と名称を入力します。
2. 「商品 → 商品を登録」で、コード `P-100`、商品名「デスクチェア」、販売単価 18,000 円を登録します。
3. 「受注一覧 → 受注を作成」で取引先を選び、デスクチェアを2点入力します。「明細を追加」で複数商品を選べます。「下書きを保存」を押します。
4. 一覧の受注番号を開いて税抜合計 36,000 円を確認し、「受注を確定」を押します。下書きの間は取引先・商品・数量を修正できます。
5. 再読み込みしても伝票は「確定済み」です。「操作履歴」から受注確定の実行者と日時を確認できます。

![販売管理ERPの受注一覧](/images/sales-orders.png)

上部のプロジェクト名から切り替え・新規作成ができます。業務画面はPCでは左サイドバー、スマートフォンでは左上のメニューから開きます。同じ組織の別プロジェクトでも、登録した取引先・商品を選べます。

## チームで販売管理を使う

組織管理者が左の「管理 → ユーザー」でメンバーを追加し、「管理 → 権限」でその人が扱うプロジェクトと役割を設定します。追加に使うIDは、本人がログイン後に右上のアカウントメニューで確認できます。手順は[ユーザー・プロジェクト・組織管理](./common/membership.md)を参照してください。

## 旧版から更新する

既存環境では同じDB接続先とComposeボリュームで `npm ci`、`npm run db:generate`、`npm run db:deploy` を実行して再起動します。既存の組織・プロジェクト・所属を引き継ぎます。旧タスクと旧監査データはDBに保存され、販売データは新しいテーブルから始まります。既存の利用者は業務画面からマスターを登録できます。

管理機能の初回移行時、組織の所属者が1人だけで、その人にプロジェクト編集権限がある場合は、自動で組織管理者に設定されます。その他の既存組織では、DBの運用担当者が初代管理者を既存メンバーから選び、次を実行します。

```sh
npm run admin:bootstrap -w apps/api -- <組織ID> <ユーザーID>
```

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
