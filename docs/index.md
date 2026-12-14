# AIQUIS 開発ガイド

AIQUISの認証基盤を使う業務アプリを作るチーム向けのドキュメントです。画面、API、データベース、クラウドの設計を、販売管理ERPを例に説明します。

Web・API・PostgreSQLを使った販売管理ERPと3つのSkillsを利用できます。AI Gatewayで受注確認メールを下書きできます。AWS・AzureのTerraformは設計案です。

## 目的から探す

| やりたいこと | 読むページ |
| --- | --- |
| 初めてリポジトリを開く | [最初に読む](./getting-started.md) |
| 共通機能を追加・改修・更新する | [共通モジュール](./guide/modules.md) |
| 受注の下書き・確定の実装をたどる | [販売管理の設計](./guide/feature.md) |
| フォームを作り、保存後に一覧を更新する | [画面とフォーム](./guide/web.md) |
| 業務ロジックとDBアクセスの置き場所を決める | [APIとデータアクセス](./guide/api.md) |
| AIQUIS IdPと接続し、参加プロジェクトの受注を返す | [ログインと認可](./guide/auth.md) |
| AWS・Azureの環境構成を確認する | [Terraformと配備](./guide/infrastructure.md) |
| PRをレビューする、Codexに依頼する | [開発規約](./reference/conventions.md)・[Skills](./reference/skills.md) |

## 共通機能

| 設計ガイド | 扱うこと |
| --- | --- |
| [ユーザー・プロジェクト・組織管理](./common/membership.md) | 利用者が所属する組織、参加するプロジェクト、参加から離脱まで |
| [権限管理](./common/permissions.md) | プロジェクトごとの役割、APIでの操作・データ範囲の判定 |
| [監査ログ](./common/audit.md) | 承認や役割変更の履歴、記録内容と閲覧権限 |
| [AI Gateway](./common/ai-gateway.md) | AIの利用権限、モデル呼び出し、上限と利用記録 |
