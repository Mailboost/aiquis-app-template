# aiquis-app-template

AIQUISの認証基盤を使う販売管理ERPのスターターキットです。組織で取引先・商品マスターを共有し、プロジェクトごとに受注を作成・確定します。明細には販売時の商品名、数量、税抜単価を保存します。

サイドバーの「管理」から、組織・ユーザー・プロジェクト・権限を管理できます。[メンバー追加と権限設定の手順](docs/common/membership.md)

任意で[AI Gatewayを接続](docs/common/ai-gateway.md)すると、受注詳細から確認メールの文案を作成できます。

![販売管理ERPの受注一覧](docs/public/images/sales-orders.png)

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

## 共通モジュールを使う

`aiquis init` は画面とAPIルートをアプリにコピーし、ユーザー管理と販売管理の業務処理を npm パッケージ `@aiquis/kit` から読み込みます。生成したプロジェクトのルートで、必要な操作を選びます。

| コマンド | 操作 |
| --- | --- |
| `aiquis add inventory` | 手元の在庫数を確定受注数と照合するAPIを追加 |
| `aiquis eject sales` | 販売管理を `modules/sales-erp/` に取り出してAPIの参照を切り替える |
| `aiquis update` | CLIが管理するSkillsとGitHub Actionsを更新 |
| `aiquis update kit` | インストール済みCLIが提供する版に共通パッケージを更新 |

取り出したモジュールはプロジェクト側で管理します。配布形式、更新手順、個別改修の扱いは[共通モジュールの使い方](docs/guide/modules.md)を参照してください。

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
| 認証 | AIQUIS IdP（OpenID Connect） |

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

Web・API・CIは実装済みです。Terraformは設計段階です。`apps/worker/` は非同期処理や定期ジョブが必要になった時点で追加します。

```text
aiquis-app-template/
├── docs/                            # 開発ガイド・リファレンス（VitePress）
├── apps/
│   ├── web/                         # フロントエンド
│   │   ├── src/
│   │   │   ├── administration.tsx   # ユーザー・組織・プロジェクト・権限
│   │   │   ├── sales.tsx            # 受注一覧・マスター・操作履歴
│   │   │   ├── order-form.tsx       # 取引先・商品明細の入力
│   │   │   ├── dialog.tsx           # 共通ダイアログ
│   │   │   ├── client.ts            # API呼び出し・表示型
│   │   │   ├── main.tsx             # Reactのエントリーポイント
│   │   │   └── styles.css           # Tailwind CSS・Astryxのテーマ
│   │   ├── index.html
│   │   ├── vite.config.ts
│   │   ├── tsconfig.json
│   │   └── package.json
│   ├── api/                         # バックエンド
│   │   ├── src/
│   │   │   ├── presentation/        # Honoルート・ZodによるHTTP入力検証
│   │   │   ├── modules.ts           # 共通モジュールと個別改修の参照先
│   │   │   ├── infrastructure/      # Prisma・AIQUIS IdPとの通信
│   │   │   └── index.ts             # APIのエントリーポイント
│   │   ├── prisma/
│   │   │   ├── schema.prisma
│   │   │   └── migrations/
│   │   ├── tsconfig.json
│   │   └── package.json
│   └── worker/                      # ジョブ追加時に作成
├── .aiquis/                         # init で生成。配布パッケージと管理ファイルのハッシュ
├── modules/                         # eject で取り出したモジュール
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

配布元リポジトリでは `packages/kit/` に共通モジュール、`cli/` に生成・更新コマンドを置きます。Webは同一オリジンの `/api` を呼び、ローカル開発時はViteからHonoに転送します。

## Skills

対象の作業に応じてCodexがスキルを選びます。明示する場合は、依頼文に次の名前を含めます。

| スキル | 依頼例 |
| --- | --- |
| [$aiquis-web](.agents/skills/aiquis-web/SKILL.md) | 項目一覧に登録フォームを追加し、保存後に一覧を更新して |
| [$aiquis-api](.agents/skills/aiquis-api/SKILL.md) | ログイン中の利用者の項目だけを返すAPIを追加して |
| [$aiquis-terraform](.agents/skills/aiquis-terraform/SKILL.md) | Azureのstaging向けTerraform変更を検証して |

## 販売管理の操作

1. 左の「取引先」「商品」でコードと名称を登録します。商品には販売単価（円・税抜）を設定します。
2. 「受注一覧 → 受注を作成」で取引先を選び、商品と数量を入力して下書きを保存します。
3. 受注番号から明細・金額を確認し、「受注を確定」を押します。確定済みの伝票は読み取り専用です。「操作履歴」には登録・更新・確定を行った人と日時が残ります。

[データモデル・API・確定ルール](docs/guide/feature.md) · [操作手順](docs/getting-started.md)

## AIQUIS IdPとの連携

認証には [Mailboost/aiquis-idp](https://github.com/Mailboost/aiquis-idp#readme) のOpenID Connectを使います。派生アプリを作るときは、環境ごとに次の設定が必要です。

1. 対象環境のIdP管理画面でアプリを登録し、アプリ側のコールバックURLを登録します。
2. IdPのIssuer URL、クライアントID、クライアントシークレットをAPIに設定します。シークレットはサーバー側で保管します。
3. APIはAuthorization Code + PKCE（S256）でログインを完了し、保護対象のリクエストごとにセッションを確認します。利用者はIssuerと `sub` の組み合わせで識別します。

接続先となるIdPに `${APP_ORIGIN}/api/auth/callback` を登録し、`.env` に `OIDC_ISSUER`、`OIDC_CLIENT_ID`、`OIDC_CLIENT_SECRET` と32文字以上のランダムな `SESSION_SECRET` を設定します。ローカルのHTTP Issuerは開発時のループバック接続だけに使用できます。アプリのセッション有効期間は1時間です。

## 開発とCI

マイグレーション済みのテスト用PostgreSQLを `DATABASE_URL` に設定し、`npm run lint`、`npm run typecheck`、`npm test`、`npm run build` を実行します。GitHub Actionsでも同じチェックを実行します。`npm start` はビルド済みのWebとAPIを同一オリジンで配信します（既定は127.0.0.1:3100）。本番ではHTTPSの `APP_ORIGIN`、`NODE_ENV=production`、IdP設定を指定します。

## AWS・Azureへの配備

Terraformは今後の実装範囲です。両クラウドの定義を同梱する設計です。同じWebビルド成果物とAPIコンテナイメージを使い、配備先に応じて `infra/aws/` または `infra/azure/` を選びます。

各クラウドの定義はWeb配信、APIの実行環境、DB接続、実行権限、シークレット参照、ログを扱います。Terraformのstateは派生アプリ・クラウド・環境ごとに分けます。CIでは両クラウドの定義を検証し、環境にアクセスする `plan` と `apply` は対象を明示して実行します。本番の `apply` は承認後に実行する方針です。
