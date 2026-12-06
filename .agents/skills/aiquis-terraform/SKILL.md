---
name: aiquis-terraform
description: AIQUIS派生アプリのAWS・Azure向けTerraform定義、環境別state、インフラ用GitHub Actionsを作成・変更・検証するときに使う。
---

# Terraformの変更を検証する

対象クラウドと環境を依頼内容または対象ファイルから特定する。環境の入口は `infra/<aws|azure>/environments/<staging|production>/`。クラウド固有の再利用部分は同じクラウドの `modules/` に置く。

1. 対象環境から参照されるモジュール、変数、backendを調べる。共有モジュールを変えるときは、同じモジュールを使う他の環境も確認する。
2. 変更範囲で `terraform fmt -check -recursive` を実行する。静的な検証は、対象のルートモジュールごとに `terraform init -backend=false` と `terraform validate` を使う。
3. 実環境のplanを求められた場合は、対象アカウントまたはサブスクリプションと、アプリ・クラウド・環境に対応するstateを確認してから、その環境のbackendで初期化する。plan結果には作成・変更・削除の対象を記載する。
4. 適用の依頼がある場合は、確認したplanを対象環境で適用する。本番はプロジェクトの承認付きワークフローを使う。

CI変更では静的検証と実環境のplan・applyの実行条件を個別に確認する。選択したクラウド・環境に対応する資格情報だけをそのジョブに渡す。
