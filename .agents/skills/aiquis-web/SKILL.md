---
name: aiquis-web
description: Aiquis派生アプリでReact画面、フォーム、ルート、APIデータの取得や更新を実装するときに使う。
---

# Web画面を変更する

対象画面のURLから `apps/web` のTanStack Routerルートを探す。初期構築ではルートに対応する画面を作り、既存画面の変更時はその画面のルーティング規則に合わせる。

- ボタンや入力欄は導入済みのAstryxのコンポーネントから選ぶ。余白や配置はTailwind CSSで指定し、色は使用中のテーマに合わせる。
- 独自CSS（独自セレクタ、CSS Modules、CSS-in-JS、JSXの `style` 指定）は追加しない。`styles.css` はTailwind CSS・Astryxとそのテーマの読み込みに使う。
- 一覧の読み込みにはTanStack Queryを使う。追加・編集後は対応する一覧のquery keyを更新または無効化する。読み込み中、空、取得失敗の各状態で操作できる内容を確認する。
- APIは同一オリジンの `/api` 経由で呼ぶ。リクエスト形式と成功・失敗時の応答はHono側の対象ルートで確認する。未認証時はアプリのログイン導線につなぐ。

フォーム変更は実際の画面から送信し、再読み込み後の表示まで確認する。開発コマンドは現在のworkspaceのpackage.jsonを参照する。
