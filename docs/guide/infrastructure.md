# Terraformと配備

AWSとAzureの両方のTerraform定義をスターターに含め、派生アプリは配備先を選ぶ方針です。Webのビルド成果物とAPIコンテナイメージは共通にします。現在は配備設計の段階です。

| 選択するもの | AWS | Azure |
| --- | --- | --- |
| ステージング環境 | `infra/aws/environments/staging/` | `infra/azure/environments/staging/` |
| 本番環境 | `infra/aws/environments/production/` | `infra/azure/environments/production/` |
| 同じクラウド内で共有する定義 | `infra/aws/modules/` | `infra/azure/modules/` |

## 変更から適用まで

Web配信、API実行環境、DB接続、ログ、実行権限、シークレットの参照を各クラウドの定義で管理します。例えばAzureのstagingだけの値なら、その環境のルートに置きます。共有モジュールを変える場合は、同じモジュールを使うproductionへの差分も確認します。

CIでは両クラウドの定義を静的検証します。実環境のplanでは対象アカウントまたはサブスクリプションを確認し、アプリ・クラウド・環境に対応するstateを使用します。本番applyは承認済みのplanを対象にします。採用サービスや実際のデプロイコマンドはインフラ実装時に追加します。
