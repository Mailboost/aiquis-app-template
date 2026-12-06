# APIとデータアクセス

販売管理APIはレイヤードアーキテクチャを採用しています。受注を確定するときのコードは次の順にたどれます。

| 層 | ファイル（apps/api/src 配下） | 担当 |
| --- | --- | --- |
| presentation | presentation/api.ts | Honoルートでセッションを確認し、Zodでバージョンを検証する |
| application | application/sales.ts | 編集権限の確認、下書きから確定への更新、監査記録をまとめる |
| domain | domain/sales.ts | コード・単価・数量・明細数の制約と編集権限を定義する |
| infrastructure | infrastructure/sales-store.ts | 現在の所属を確認し、Prismaで状態・バージョンを条件に更新する |

DB操作はPrisma ClientのモデルAPIを使います。スキーマは `apps/api/prisma/schema.prisma`、生成した差分は `apps/api/prisma/migrations/` で管理します。アプリやジョブに生SQLを書きません。

テストは `apps/api/tests/sales.test.ts` にあります。別組織の商品指定、別プロジェクトへのアクセス、二重確定、確定後の単価保持を実際のPostgreSQLで検証します。[データモデルとAPI一覧](./feature.md)
