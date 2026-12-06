# Aiquis 開発ガイド

Aiquisの認証基盤を使う業務アプリを作るチーム向けのドキュメントです。画面、API、データベース、クラウドの設計を、ひとつの項目登録機能を例に説明します。

**現在利用できるもの**はこのドキュメントとリポジトリの3つのSkillsです。Web、API、Terraformは設計段階です。各ガイドの操作例・API例は、初版を実装するときの設計例です。

## 目的から探す

| やりたいこと | 読むページ |
| --- | --- |
| 初めてリポジトリを開く | [最初に読む](./getting-started.md) |
| ログインした利用者の項目登録を実装する | [機能を追加する](./guide/feature.md) |
| フォームを作り、保存後に一覧を更新する | [画面とフォーム](./guide/web.md) |
| 業務ロジックとDBアクセスの置き場所を決める | [APIとデータアクセス](./guide/api.md) |
| Aiquis IdPと接続し、本人のデータだけを返す | [ログインと認可](./guide/auth.md) |
| AWS・Azureの環境構成を確認する | [Terraformと配備](./guide/infrastructure.md) |
| PRをレビューする、Codexに依頼する | [開発規約](./reference/conventions.md)・[Skills](./reference/skills.md) |

## 共通機能

| 設計ガイド | 扱うこと |
| --- | --- |
| [ユーザー・プロジェクト・組織管理](./common/membership.md) | 利用者が所属する組織、参加するプロジェクト、参加から離脱まで |
| [権限管理](./common/permissions.md) | プロジェクトごとの役割、APIでの操作・データ範囲の判定 |
| [監査ログ](./common/audit.md) | 承認や役割変更の履歴、記録内容と閲覧権限 |
