# aiquis-app-template

Aiquisの認証基盤を使うWebアプリ向けのTypeScriptスターターキットです。1つのリポジトリでWeb画面とAPIを開発し、アプリごとにAWSまたはAzureを選んで配備する構成を目指します。

**現在は設計段階です。** 以下は初版の実装方針です。動作確認済みの起動・テスト・デプロイ手順は、各機能の実装と合わせて追加します。

## アプリの構成

| 配置 | 役割 | 採用技術 |
| --- | --- | --- |
| `apps/web/` | 画面、ルーティング、APIデータの取得とキャッシュ | React 19、Vite、TanStack Router、TanStack Query |
| `apps/api/` | 認証、入力検証、データの読み書き | Node.js、Hono、Zod、Prisma、PostgreSQL |
| `apps/worker/` | 非同期処理や定期実行。最初のジョブが必要になった時点で追加 | Node.js |
| `infra/aws/`、`infra/azure/` | クラウド別のインフラ定義 | Terraform |
| `.github/workflows/` | アプリとインフラの自動チェック | GitHub Actions |

依存関係はルートのnpm workspacesで管理します。UI部品とテーマにはAstryx、配置や余白にはTailwind CSSを使います。Webは同一オリジンの `/api` を呼び、ローカル開発時はViteからHonoに転送します。

## 初版のサンプル

ログインした利用者が項目を登録し、自分の一覧を再表示できる画面を用意します。フォームから送った値をHonoで受け取り、Zodで検証し、Prisma経由でPostgreSQLに保存します。利用者はAPI側でセッションから特定します。

## Aiquis IdPとの連携

認証には [Mailboost/aiquis-idp](https://github.com/Mailboost/aiquis-idp#readme) のOpenID Connectを使います。派生アプリを作るときは、環境ごとに次の設定が必要です。

1. 対象環境のIdP管理画面でアプリを登録し、アプリ側のコールバックURLを登録します。
2. IdPのIssuer URL、クライアントID、クライアントシークレットをAPIに設定します。シークレットはサーバー側で保管します。
3. APIはAuthorization Code + PKCE（S256）でログインを完了し、保護対象のリクエストごとにセッションを確認します。利用者はIssuerと `sub` の組み合わせで識別します。

## 開発とCI

ローカルのPostgreSQLはDocker Composeで起動する方針です。Node.jsのバージョン、環境変数の例、マイグレーション手順をリポジトリに含めます。アプリのPRではGitHub Actionsで依存関係を復元し、Oxlint、TypeScriptの型チェック、テスト、ビルドを実行します。

## AWS・Azureへの配備

両クラウドのTerraform定義を同梱します。同じWebビルド成果物とAPIコンテナイメージを使い、配備先に応じて次のディレクトリを選びます。

```text
infra/
├── aws/
│   ├── environments/{staging,production}/
│   └── modules/
└── azure/
    ├── environments/{staging,production}/
    └── modules/
```

各クラウドの定義はWeb配信、APIの実行環境、DB接続、実行権限、シークレット参照、ログを扱います。Terraformのstateは派生アプリ・クラウド・環境ごとに分けます。CIでは両クラウドの定義を検証し、環境にアクセスする `plan` と `apply` は対象を明示して実行します。本番の `apply` は承認後に実行する方針です。
