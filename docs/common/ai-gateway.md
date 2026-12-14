# AI Gateway

受注詳細で「AIで受注確認メールを下書き」を押すと、商品名・数量・税抜単価を使って文案を作成します。取引先名やメールアドレスは渡しません。文案は画面で確認し、必要に応じてコピーしてください。自動送信や受注更新は行いません。

## 接続設定

1. ERPで利用する組織とプロジェクトを決めます。ログイン後の `GET /api/projects` で `org.id` と `id` を確認します。以下は設定例です。
2. AIQUIS IdPの接続アプリにERPを登録し、次の設定でJWTの発行を許可します。マルチ環境の場合はIssuerに環境パスも含めてください。

```dotenv
AI_GATEWAY_CLIENTS=https://idp.example.com|example-app
OAUTH_AUDIENCE=aiquis-ai-gateway
```

3. [Gatewayの接続設定](https://github.com/Mailboost/aiquis-ai-gateway/blob/main/docs/setup.md)で、同じIssuerとAudienceを指定します。既存の `ROUTES` の対象ルートに下表の値を設定します。モデル・上限・プロバイダーの鍵はGatewayで管理します。

```dotenv
OAUTH_ISSUER=https://idp.example.com
OAUTH_AUDIENCE=aiquis-ai-gateway
```

| ルートの項目 | 値 |
| --- | --- |
| org | ERPの組織ID |
| project | ERPのプロジェクトID |
| purpose | order-draft |
| clientId | ERPの接続アプリのClient ID（例では example-app） |

4. ERPのサーバー環境に既存のログイン設定とGatewayの接続先を設定し、各サービスを再起動します。接続先はパスを含まないオリジンです。ローカル開発では `http://127.0.0.1:3200` も使用できます。

```dotenv
OIDC_ISSUER=https://idp.example.com
OIDC_CLIENT_ID=example-app
OIDC_CLIENT_SECRET=<ERPのクライアントシークレット>
SESSION_SECRET=<32文字以上のランダムな値>
AI_GATEWAY_URL=https://gateway.example.com
```

`AI_GATEWAY_URL` を空にするとボタンは表示されません。設定すると編集者に表示されます。実際に利用できる組織とプロジェクトはGatewayのルート設定で制限します。

## 認証とリクエスト

ブラウザーはERPのセッションを使い、`POST /api/projects/:id/orders/:order/email-draft` に保存済みのバージョン番号（例 `{"version":1}`）を送ります。

- ERPは毎回、組織・プロジェクトの所属、編集権限、受注の所属とバージョンを検証します。
- ERPサーバーは `client_credentials` と `scope=ai.invoke` でIdPから5分間有効なJWTを取得します。期限の30秒前から次の呼び出し時に更新します。トークンをブラウザーには渡しません。
- Gatewayの `/v1/chat/completions` にJWTと明細を送り、組織・プロジェクト・用途・実行者IDをヘッダーで伝えます。JWTの主体はERPです。実行者IDはログイン中のユーザーからERPが決定します。
- 成功時は `draft` とGatewayの `requestId` が返ります。失敗時は自動再送しません。409は受注の変更、429は利用上限、502は接続や生成の失敗、503は未設定、504はタイムアウトを示します。
