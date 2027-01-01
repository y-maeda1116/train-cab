# でんしゃ うんてん (train-cab)

電車の運転席から、自分で電車を走らせる、子ども向けのブラウザあそびです。
スマホとタブレットで遊べます。ホーム画面に置けて、一度開けば電波がなくても動きます。

点数・時間制限・ゲームオーバーはありません。広告・解析・外部との通信もありません。

## あそびかた

横向きの画面がおすすめです（縦向きでも遊べます）。

| さわるところ | できること |
|---|---|
| 右の赤いレバー | 上へ動かすと進み、下へ動かすと止まります。つまみをぽんと押すだけでも、進む・止まるが切り替わります |
| 左の黄色いボタン | 押している間、警笛が鳴ります |
| 右上のまるいボタン | 音を消す・出す |

- レバーは、先に触った指だけを追います。手のひらや別の指が当たっても動きません。
- 音は、最初に画面を触ったときから鳴ります。iPhone・iPad で鳴らないときは、消音モードを確かめてください。

### ホーム画面に置く

- iPhone・iPad (Safari): 共有ボタン → 「ホーム画面に追加」
- Android (Chrome): メニュー → 「ホーム画面に追加」

子どもに渡すときは、iPhone・iPad の「アクセスガイド」や Android の「アプリ画面の固定」を使うと、ほかの画面へ移りません。

## 開発のしかた

Node.js 24 以上が必要です。

```bash
npm ci
npm run dev          # 開発サーバー (Service Worker は登録しません)

npm run typecheck
npm run lint
npm test             # 単体テスト
npm run build        # dist/ に出力
npm run preview      # dist/ を配信して確認 (Service Worker が動きます)

npx playwright install chromium   # 初回だけ
npm run e2e          # ブラウザでのテスト (先に npm run build が必要)
```

### 構成

```
src/
├── main.ts          # 入口。起動と Service Worker の登録
├── app.ts           # 画面の組み立てと、1 コマごとの進行
├── controls.ts      # 指の操作 (レバー・警笛・誤操作よけ)
├── lever.ts         # レバーの動きの決まり
├── drive.ts         # 速さの計算
├── course.ts        # 線路の形と、景色の並び
├── quality.ts       # 描くのが追いつかない端末で、画面の細かさを下げる
├── audio.ts         # 音 (WebAudio で作る)
├── scene.ts         # 景色の並べ方
├── gl/              # WebGL2 の描画と、立体の組み立て
├── world/           # 線路・街・田んぼ・林・空の部品
├── storage.ts       # localStorage の安全な読み書き
└── sw-register.ts   # Service Worker の登録と更新
test/                # 単体テスト (Vitest + jsdom)
e2e/                 # ブラウザでのテスト (Playwright。オフライン動作を含む)
assets/icon.svg      # アイコンの元絵 (public/ の PNG はここから書き出す)
vite-plugin-sw.ts    # ビルド時に sw.js を生成する
```

### 景色の描き方

ライブラリは使わず、WebGL2 で描いています。

- 景色の部品（長さ 48m）は、まっすぐな線路に沿って作ってあります。起動のときに全部作り、走っている間は並べ直すだけです。
- 線路のカーブと坂は、距離から計算した「曲がりの表」を頂点シェーダーに渡して、描くときに曲げます。

景色を足すときは、`src/world/scenery.ts` に部品を作り、`src/course.ts` の `ROUTE` に並べます。

### 素材について

車両・景色・音・アイコンは、すべてこのリポジトリのコードで作ったオリジナルです。実在の鉄道や、ほかのゲームの素材は使っていません。

## 公開

`main` に入ると、GitHub Actions が GitHub Pages へ公開します。遊んでいる途中で新しい版が届いても、画面は変わりません。画面を閉じた（隠した）ときに入れ替わります。

## ライセンス

MIT
