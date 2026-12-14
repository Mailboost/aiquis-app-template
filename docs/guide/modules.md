# 共通モジュール

`aiquis init` で生成したアプリは、ユーザー管理と販売管理を1つの npm パッケージ `@aiquis/kit` から読み込みます。AIQUIS IdPとの接続、画面、APIルート、Prismaスキーマはプロジェクト側で管理します。

| 変更したいこと | 編集する場所 |
| --- | --- |
| 画面の項目やレイアウト | `apps/web/src/` |
| APIの入力や応答、複数機能の組み合わせ | `apps/api/src/presentation/` と `apps/api/src/modules.ts` |
| 全プロジェクト向けの業務ルール | 配布元の `packages/kit/` |
| 1社向けの受注確定ルール | 取り出した `modules/sales-erp/` |

以下のコマンドは[初回セットアップ](../getting-started.md)で生成したプロジェクトのルートで実行します。

## 在庫照合を追加する

```sh
aiquis add inventory
```

`apps/api/src/modules.ts` に在庫照合APIが登録されます。ログイン後に `POST /api/projects/:id/inventory/availability` に次の形式で送信します。

```json
{ "productId": "商品ID", "onHand": 3 }
```

参加中のプロジェクトで該当商品の確定受注が計5点なら、`demand` は5、`shortage` は2です。下書きは集計対象外です。在庫数は呼び出しごとに指定します。入出庫や引当の記録は扱いません。

## 販売管理だけを取り出す

```sh
aiquis eject sales
```

CLIはプロジェクトが固定している版からソースを取り出し、`apps/api/src/modules.ts` の参照先を切り替えます。展開には `tar` コマンドを使います。

```text
modules/sales-erp/
├── index.ts   # 受注作成・更新・確定
├── domain.ts  # 入力制約・編集権限
└── store.ts   # Prismaでのデータ操作
```

`sales` は `sales-erp` の別名です。`aiquis eject user-management` と、追加済みの `aiquis eject inventory` も使えます。同じモジュールを再度取り出しても、編集したファイルを保持します。変更した参照先と `modules/` を一緒にコミットしてください。

取り出した機能の修正は、以降はプロジェクト側で取り込みます。共通のDB接続やエラー型は引き続き `@aiquis/kit/runtime` を使います。

## 更新する

CLIには共通モジュールの配布元が含まれます。新しい版を使うときは、[インストール手順](../getting-started.md)と同じコマンドでCLIを更新し、用途に応じて次の操作を選びます。

| コマンド | 更新対象 |
| --- | --- |
| `aiquis update` | 標準の3つのSkillsとアプリCI・開発ガイド公開のワークフロー |
| `aiquis update kit` | npmパッケージ `.aiquis/kit.tgz` と `package-lock.json` |

`aiquis update` は `.aiquis/managed.json` のハッシュで変更を検出します。配布元とプロジェクトの両方で同じファイルを変更した場合、書き込み前に停止します。該当ファイルの差分を確認し、変更を統合してください。

パッケージ更新後は依存関係を再インストールし、動作を確認します。

```sh
npm ci
npm run db:generate
npm run typecheck
npm test
npm run build
```

配布元で共通処理を変更したら `packages/kit/package.json` のバージョンを上げ、APIの依存バージョンとロックファイルも揃えます。DBスキーマや画面の変更が必要な場合は、アプリ側に差分を取り込みます。

## 以前に生成したプロジェクト

`.aiquis/managed.json` がない旧版は、別のディレクトリで新しく `aiquis init` を実行し、アプリ固有の変更を比較して移します。旧版で業務処理を改修済みの場合は、先に対応するモジュールを取り出すと比較できます。既存のDB接続設定とマイグレーション履歴を引き継いでください。
