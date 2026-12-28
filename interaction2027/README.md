# 動格オープンリソース：11人の歩行映像と動格コード

動格（どうかく）は、歩行のように多くの人が日常的に行う同じ動作に現れる、個人固有の特徴です。11人の歩行を共通の黒いマネキンに反映した映像と、それぞれの動格コード（SAT・明急定）、評価軸を作るときに参考にした着目点の代表回答と印象タグのクラスターを公開します。論文「「動格」の表現方法の基礎検討」（インタラクション2027）の公開資料です。

*Walking motions of 11 people, shown on one shared mannequin, with their dōkaku (movement character) codes: SAT and Mei-Kyū-Tei.*

**動くページ：** https://affective-design-lab.github.io/mocopi/interaction2027/

ダウンロードした場合は、`index.html` をブラウザで開くと、11体が並んで動きます。サーバーやインストールは不要です。

| モーション | SAT（略） | SAT | 明急定 |
|---|---|---|---|
| M01 | HEF | H<sub>1</sub>-E<sub>1</sub>-F<sub>2</sub> | 暗○○ |
| M02 | LCB | L<sub>2</sub>-C<sub>1</sub>-B<sub>2</sub> | 暗緩揺 |
| M03 | HET | H<sub>1</sub>-E<sub>1</sub>-T<sub>0</sub> | 明○○ |
| M04 | LAB | L<sub>1</sub>-A<sub>0</sub>-B<sub>1</sub> | ○緩○ |
| M05 | HEB | H<sub>2</sub>-E<sub>2</sub>-B<sub>2</sub> | 明急定 |
| M06 | SAF | S<sub>0</sub>-A<sub>0</sub>-F<sub>1</sub> | ○緩揺 |
| M07 | LCB | L<sub>2</sub>-C<sub>2</sub>-B<sub>2</sub> | ○緩揺 |
| M08 | LCB | L<sub>2</sub>-C<sub>2</sub>-B<sub>1</sub> | 暗緩揺 |
| M09 | HEF | H<sub>2</sub>-E<sub>2</sub>-F<sub>2</sub> | 明○定 |
| M10 | LCF | L<sub>1</sub>-C<sub>1</sub>-F<sub>1</sub> | 暗緩揺 |
| M11 | SCT | S<sub>0</sub>-C<sub>2</sub>-T<sub>0</sub> | 暗緩揺 |

## コードの読み方

- **SAT**：移動の速さ（S：L 遅い／H 速い）、動きの大きさ（A：C 小さい／E 大きい）、姿勢の傾き（T：B 後傾／F 前傾）を、収録データ（BVH）から求めた特徴量で5段階に分けて表します。S<sub>0</sub>・A<sub>0</sub>・T<sub>0</sub>が中間、2が両端です。段階は収録した11人の中での相対的な位置で、各段階の人数がほぼ同じになるように分けています。集団が変わればコードも変わります。簡略コード（例：HEF）は各軸を3区分にまとめたもので、中間の段階はS・A・Tで表します。
- **明急定**：28名の観察者が付けた印象タグから、感情の明暗（明／暗）、動きの緩急（急／緩）、安定感（定／揺）の得点を求め、1文字ずつ表します。○は判定不可、つまり得点の95%信頼区間（回答者単位のブートストラップ、2000回）が0を含んだことを示します。

## 入っているもの

- `focus.html`、`data/focus-representatives.csv`：着目点の分析で参考にした代表回答（4クラスター×20件）
- `impression.html`、`data/impression-clusters.csv`：印象タグの28クラスター（461種類）と、クラスターごとの3軸の得点（`light_dark` 明暗、`slow_quick` 緩急、`stability` 安定感。−1〜+1）
- `index.html`、`app.js`、`style.css`：表示ページ
- `media/`：モーションごとの動画（約5秒、720×960、60fps）と静止画
- `data/motions.js`、`data/dokaku-codes.csv`：動格コード（CSVには明急定の3軸の得点も入っています。`code_*` は判定した文字、`score_*` は論文の表5の得点）
- `tools/render/`：BVHから動画を作ったプログラム（`bash tools/render/render.sh 歩行.bvh 開始秒 出力名`）
- `vendor/`：マネキンの3Dモデル

映像は、実験で回答者に見せたものと同じマネキン・同じ視点・同じ5秒間です。実験では縦長（9:16）で表示しましたが、ここでは3:4に広げています。繰り返しのつなぎ目の前後0.25秒を暗く溶かす処理は実験と同じで、色だけページの背景に合わせています。BVH（毎秒50フレーム）は、フレーム間を補間して60fpsで描いています。

## 公開していないもの

収録したBVH（関節の動きのデータ）、BVHから求めた個人ごとの特徴量、回答者を区別できる形の回答データは、参加者の保護のため公開しません。映像から動きの主を推測したり、特定したりしないでください。

## ライセンス・引用

プログラムはMITライセンスです（`LICENSE`）。3Dモデルには別のライセンスが適用されます（`THIRD_PARTY_NOTICES.md`）。映像は研究と教育の目的で、出典を示して利用してください。個人の識別に使うことや、識別モデルの学習に使うことは認めません。引用情報は `CITATION.cff` にあります。
