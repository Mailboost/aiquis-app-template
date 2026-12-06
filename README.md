# aiquis-app-template

Aiquisの認証基盤を使うWebアプリ向けのTypeScriptスターターキットです。1つのリポジトリでWeb画面とAPIを開発し、アプリごとにAWSまたはAzureを選んで配備する構成を目指します。

**現在は設計段階です。** 以下は初版の実装方針です。動作確認済みの起動・テスト・デプロイ手順は、各機能の実装と合わせて追加します。

## 開発ドキュメント

[GitHub Pagesで開発ガイドを読む](https://mailboost.github.io/aiquis-app-template/)

[リポジトリ内の目次](docs/index.md)から、[機能追加の設計例](docs/guide/feature.md)、[認証・認可](docs/guide/auth.md)、[開発規約](docs/reference/conventions.md)を参照できます。検索付きサイトをローカルで開く手順は[最初に読む](docs/getting-started.md)にあります。

## 技術スタック

### フロントエンド（`apps/web`）

| 用途 | 採用技術 |
| --- | --- |
| 言語・UI | TypeScript、React 19 |
| 開発サーバー・ビルド | Vite |
| 画面ルーティング | TanStack Router |
| APIデータの取得・キャッシュ | TanStack Query |
| UI部品・テーマ | Astryx |
| レイアウト・スタイリング | Tailwind CSS |

### バックエンド（`apps/api`）

**レイヤードアーキテクチャ**を採用します。HTTPリクエストはプレゼンテーション層で検証し、アプリケーション層のユースケースに渡します。業務ルールはドメイン層に置き、DBアクセスと外部IdPとの通信はインフラストラクチャ層で実装します。

| 用途 | 採用技術 |
| --- | --- |
| 言語・ランタイム | TypeScript、Node.js |
| HTTP API | Hono |
| リクエストの入力検証 | Zod |
| ORM・マイグレーション | Prisma |
| データベース | PostgreSQL |
| 認証 | Aiquis IdP（OpenID Connect） |

### 開発環境

- **npm workspaces** で各アプリの依存関係と共通コマンドを管理します。
- **Docker Compose** でローカル開発用のPostgreSQLを起動します。

### Lint・CI

- **Oxlint** でフロントエンドとバックエンドのコードを静的解析します。
- **GitHub Actions** でPRごとにLint、型チェック、テスト、ビルドを実行します。

### インフラ

- **Terraform** でAWS・Azureのリソースを定義します。配備先に応じて `infra/aws/` または `infra/azure/` を使います。

## アプリケーション開発規約

- **生SQLを使わない。** API・ワーカーのDB操作にはPrisma ClientのモデルAPIを使います。手書きのSQL、`$queryRaw`・`$executeRaw`（Unsafe版を含む）、DBドライバによる直接実行は禁止します。スキーマ変更は `schema.prisma` に記述し、Prisma Migrateが生成したSQLはマイグレーション履歴としてコミットします。
- **独自CSSを書かない。** UI部品とテーマにはAstryx、配置・余白・レスポンシブ対応にはTailwind CSSのユーティリティを使います。`styles.css` はライブラリとテーマの読み込み用です。独自セレクタ、CSS Modules、CSS-in-JS、JSXの `style` による個別指定は禁止します。
- **APIの入口で入力を検証する。** パス・クエリ・リクエスト本文はHonoのルートでZodを使って検証し、検証済みの値をユースケースへ渡します。
- **データへのアクセス権はAPIで確認する。** 利用者の識別には検証済みのセッションを使い、利用者別データの取得・更新・削除条件に所有者を含めます。
- **業務ルールはドメイン層に置く。** 認証済みの利用者が実行できる業務操作をユースケースで組み立て、Prismaや外部サービスとの通信はインフラストラクチャ層に置きます。

## ディレクトリ構成

以下は実装時の構成案です。`apps/worker/` は非同期処理や定期ジョブが必要になった時点で追加します。

```text
aiquis-app-template/
├── docs/                            # 開発ガイド・リファレンス（VitePress）
├── apps/
│   ├── web/                         # フロントエンド
│   │   ├── src/
│   │   │   ├── routes/              # TanStack Routerの画面ルート
│   │   │   ├── components/          # Astryxを使うUI部品
│   │   │   ├── main.tsx             # Reactのエントリーポイント
│   │   │   └── styles.css           # Tailwind CSS・Astryxのテーマ
│   │   ├── index.html
│   │   ├── vite.config.ts
│   │   ├── tsconfig.json
│   │   └── package.json
│   ├── api/                         # バックエンド
│   │   ├── src/
│   │   │   ├── presentation/        # Honoルート・ZodによるHTTP入力検証
│   │   │   ├── application/         # ユースケース
│   │   │   ├── domain/              # 業務ルール
│   │   │   ├── infrastructure/      # Prisma・Aiquis IdPとの通信
│   │   │   └── index.ts             # APIのエントリーポイント
│   │   ├── prisma/
│   │   │   ├── schema.prisma
│   │   │   └── migrations/
│   │   ├── tsconfig.json
│   │   └── package.json
│   └── worker/                      # ジョブ追加時に作成
├── infra/
│   ├── aws/
│   │   ├── environments/
│   │   │   ├── staging/
│   │   │   └── production/
│   │   └── modules/
│   └── azure/
│       ├── environments/
│       │   ├── staging/
│       │   └── production/
│       └── modules/
├── .agents/skills/                  # 派生アプリに引き継ぐCodexスキル
│   ├── aiquis-web/
│   ├── aiquis-api/
│   └── aiquis-terraform/
├── .github/workflows/               # アプリCI・Terraformの検証と適用
├── .env.example                     # 環境変数の設定例
├── .node-version                    # 開発・CIのNode.jsバージョン
├── .oxlintrc.json
├── compose.yaml                     # ローカルのPostgreSQL
├── package.json                     # npm workspaces・共通コマンド
├── package-lock.json
└── README.md
```

Webは同一オリジンの `/api` を呼び、ローカル開発時はViteからHonoに転送します。

## Skills

対象の作業に応じてCodexがスキルを選びます。明示する場合は、依頼文に次の名前を含めます。

| スキル | 依頼例 |
| --- | --- |
| [$aiquis-web](.agents/skills/aiquis-web/SKILL.md) | 項目一覧に登録フォームを追加し、保存後に一覧を更新して |
| [$aiquis-api](.agents/skills/aiquis-api/SKILL.md) | ログイン中の利用者の項目だけを返すAPIを追加して |
| [$aiquis-terraform](.agents/skills/aiquis-terraform/SKILL.md) | Azureのstaging向けTerraform変更を検証して |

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

両クラウドのTerraform定義を同梱します。同じWebビルド成果物とAPIコンテナイメージを使い、配備先に応じて `infra/aws/` または `infra/azure/` を選びます。

各クラウドの定義はWeb配信、APIの実行環境、DB接続、実行権限、シークレット参照、ログを扱います。Terraformのstateは派生アプリ・クラウド・環境ごとに分けます。CIでは両クラウドの定義を検証し、環境にアクセスする `plan` と `apply` は対象を明示して実行します。本番の `apply` は承認後に実行する方針です。
