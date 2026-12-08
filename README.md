# birthday-log（誕生日メモ）

誕生日と命日を記録し、次の誕生日・命日が近い順に「あと○日」を表示する静的Webアプリです。

- 本体は `index.html` 1ファイル（外部ライブラリなし・ビルド不要）
- PWA 対応: ホーム画面に追加でき、一度開けば電波がなくても動きます（`manifest.webmanifest` / `sw.js` / `icons/`）
  - アイコンの画像を差し替えたら、`sw.js` の `CACHE` の番号を上げてください（同じファイル名だと古い画像が返り続けます）
- データはブラウザの localStorage に保存（端末内のみ）
- 種別は「人」「ペット」のほか、自分で入力することもできます
- 命日は任意。登録すると誕生日は「生まれて○年」、命日は「亡くなって○年」で表示します
- 登録した内容はあとから編集できます（命日の追記など）
- 2月29日生まれ（没）は、うるう年以外は2月28日として扱います
- スマホ幅（375px）対応
- バックアップ: 登録データを JSON ファイルに書き出し、読み込めます。読み込みでは今のデータを残し、同じデータは上書きします（内容は検証し、不正なものは読み込みません）

公開URL: https://birthday-log.tomu-ai.dev/

## 配信（Cloudflare Workers）

静的ファイルを配信するだけの Worker です（`wrangler.jsonc`）。入口はカスタムドメインだけで、workers.dev / Preview URL は無効にしています。

- `tools/build-site.mjs` が、公開するファイル（`index.html`・`manifest.webmanifest`・`sw.js`・`icons/`）だけを `dist/` に集めます。新しいファイルを公開するときは、ここの一覧に足してください
- `_headers` は CSP などのテンプレートです。`index.html` のインラインの script / style の SHA-256 はビルドのたびに計算して `dist/_headers` に差し込むので、`index.html` を編集してもハッシュを手で直す必要はありません
- ビルドは `wrangler dev` / `wrangler deploy` の前に自動で走ります

```
npx wrangler dev      # ローカルで確認（http://127.0.0.1:8787/）
npx wrangler deploy   # 本番に公開
```

URL が変わると localStorage は引き継がれません（保存先はドメインごとに分かれるため）。別の URL から移るときは、元の URL で「書き出す」、新しい URL で「読み込む」を使ってください。

## テスト

日付計算と入力の検証は `index.html` の `<script id="core">` にまとめてあり、Node（18 以降）でテストできます。

```
node --test
```

`<script id="core">` の中ではブラウザ専用の API（`document` / `localStorage` など）を使わないでください。テストが読み込めなくなります。
