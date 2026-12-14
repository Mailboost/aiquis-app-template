---
name: aiquis-api
description: AIQUIS派生アプリのHono API、Zod入力検証、Prismaによるデータ操作、aiquis-idpとのログイン連携を実装するときに使う。
---

# APIと認証を変更する

バックエンドはレイヤードアーキテクチャを採用する。`apps/api/src/presentation/` にHonoルート、`infrastructure/` にIdP連携を置く。業務処理は `apps/api/src/modules.ts` から参照先をたどる。配布元の共通実装は `packages/kit/<機能>/` にあり、販売管理では `index.ts` にユースケース、`domain.ts` に業務ルール、`store.ts` にDB操作を置く。派生アプリ固有の変更は `aiquis eject <機能>` で取り出した `modules/<機能>/` に加える。Prismaスキーマとマイグレーションは `apps/api/prisma/` に置く。公開するパス・入力・ステータスコード・レスポンスをWeb側の呼び出しと揃える。

- JSON、クエリ、パスパラメータはルートの入口でZodを使って検証し、検証済みの値をユースケースに渡す。
- 利用者別データでは、検証済みセッションから得た利用者を検索・更新条件に含める。認証連携ではIssuerと `sub` の組み合わせを識別子にする。
- OIDCを変更するときは対象IdPのDiscoveryと登録済みコールバックを確認する。コード交換とクライアントシークレットの管理はAPIで行い、Authorization Code + PKCE（S256）を使う。連携仕様は [aiquis-idp](https://github.com/Mailboost/aiquis-idp#readme) を参照する。
- DB操作にはPrisma ClientのモデルAPIを使う。手書きSQL、Prismaのraw系メソッド、DBドライバの直接実行は禁止する。Prisma Migrateの生成SQLはマイグレーション履歴に含める。
- DB構造が変わる場合はPrismaスキーマと対応するマイグレーションを一緒に更新し、ローカルのPostgreSQLで適用を確認する。

利用者別の読み書きを変更したら、本人の成功に加え、未ログイン時と別の利用者からのアクセスでも期待する結果になるか確認する。
