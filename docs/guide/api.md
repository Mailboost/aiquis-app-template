# APIとデータアクセス

販売管理APIはレイヤードアーキテクチャを採用しています。受注を確定するときのコードは次の順にたどれます。

| 層 | ファイル（配布元リポジトリ） | 担当 |
| --- | --- | --- |
| presentation | apps/api/src/presentation/api.ts | Honoルートでセッションを確認し、Zodでバージョンを検証する |
| application | packages/kit/sales-erp/index.ts | 編集権限の確認、下書きから確定への更新、監査記録をまとめる |
| domain | packages/kit/sales-erp/domain.ts | コード・単価・数量・明細数の制約と編集権限を定義する |
| infrastructure | packages/kit/sales-erp/store.ts | 現在の所属を確認し、Prismaで状態・バージョンを条件に更新する |

生成したプロジェクトでは `apps/api/src/modules.ts` が参照先を決めます。標準の販売管理は `@aiquis/kit/sales-erp`、取り出した後は `modules/sales-erp/` に上記3ファイルがあります。[共通モジュール](./modules.md)

DB操作はPrisma ClientのモデルAPIを使います。スキーマは `apps/api/prisma/schema.prisma`、生成した差分は `apps/api/prisma/migrations/` で管理します。アプリやジョブに生SQLを書きません。

テストは `apps/api/tests/sales.test.ts` にあります。別組織の商品指定、別プロジェクトへのアクセス、二重確定、確定後の単価保持を実際のPostgreSQLで検証します。[データモデルとAPI一覧](./feature.md)
