# Noindexチェッカー（Chrome拡張機能）

指定したURLのTOPページと、そこからリンクされている同一ドメイン内の下層ページを巡回し、
各ページに `noindex` 指定（`<meta name="robots">` / `<meta name="googlebot">` / `X-Robots-Tag` ヘッダー）
が付いていないかをチェックする Chrome拡張機能（Manifest V3）です。

## ファイル構成

```
chrome-noindex-checker/
├── manifest.json     # 拡張機能の定義（MV3）
├── popup.html         # ポップアップUI
├── popup.js           # ポップアップの表示・操作ロジック
├── background.js      # クロール処理本体（Service Worker）
├── offscreen.html     # HTMLパース専用の非表示ドキュメント
└── offscreen.js        # DOMParserでのnoindex判定・リンク抽出
```

## アーキテクチャ概要

- **popup.js**: URL・巡回深さ・最大ページ数を受け取り、`background.js` に
  `START_CRAWL` メッセージを送るだけ。実際のクロールは行わない。
- **background.js**（Service Worker）: `host_permissions: ["<all_urls>"]` を
  manifest で宣言しているため、拡張機能からのクロスオリジン `fetch()` はCORSの
  制約を受けずに実行できる（ここが「background scriptでCORSを回避する」ポイント）。
  キュー管理・深さ制限・重複除去・並列数制限を行う。
- **offscreen.js**: Service Workerには `DOMParser` が存在しないため、HTMLの
  パース（noindex判定・`<a>`タグのリンク抽出）はオフスクリーンドキュメント
  （`chrome.offscreen` API）に一時的にHTML文字列を渡して処理する。

## Chromeへの読み込み手順（テスト方法）

1. Chromeで `chrome://extensions` を開く。
2. 右上の「デベロッパーモード」をONにする。
3. 「パッケージ化されていない拡張機能を読み込む」をクリックし、この
   `chrome-noindex-checker` フォルダを選択する。
4. 拡張機能一覧に「Noindexチェッカー」が表示されたらツールバーにピン留めする。
5. アイコンをクリックしてポップアップを開き、チェックしたいサイトのURL
   （例: `https://example.com/`）を入力する。
6. 必要なら「巡回の深さ」「最大チェックページ数」を調整し、「チェック開始」を
   クリックする。
7. ステータス欄に現在チェック中のURLが表示され、完了後に結果テーブル
   （URL / 深さ / 判定 / 詳細）が表示される。
8. ポップアップを閉じても background 側でクロールは継続する。再度開くと
   `GET_STATE` で進行状況・結果が復元される（Service Workerが生きていれば）。

## 実装上の注意点・技術的な制限

- **CORSについて**: 通常のWebページ（content script経由）から`fetch`すると
  クロスオリジンのCORSエラーになりやすいが、`host_permissions`を持つ拡張機能
  のbackground（Service Worker）からの`fetch`はCORSの対象外として扱われる。
  本拡張機能はこの仕組みを利用している。
- **Service Workerの休止**: Manifest V3のService Workerは一定時間
  （目安30秒）操作がないとアイドル状態になり停止する。クロール中は
  `fetch`やメッセージ送受信が継続するため通常は維持されるが、非常に大量の
  ページを巡回する場合や、レスポンスが極端に遅いサーバーの場合は途中で
  Service Workerが再起動し、`crawlState`（メモリ上の状態）が失われる可能性
  がある。恒久的な永続化が必要な場合は `chrome.storage.session` などへの
  状態保存を追加することを推奨する。
- **JavaScriptで生成されるページ**: `fetch`で取得できるのはサーバーが返す
  生のHTMLのみ。SPA等でJavaScript実行後にDOMが書き換えられ、`noindex`タグが
  動的に追加/削除されるようなページは、この方式では正しく検出できない
  （本物のブラウザレンダリングが必要なため）。
- **クロール範囲の制限**: 無限クロールを避けるため、
  - 一度訪問した正規化済みURLは`visited`セットでスキップ
  - リンク追跡は`巡回の深さ`（既定3階層）まで
  - 全体で`最大チェックページ数`（既定50）を超えたらキューへの追加を停止
  - 同時実行数は3並列に固定（`CONCURRENCY_LIMIT`）
  という4つの制限を設けている。
- **同一ドメイン判定**: `URL.host`（ホスト名＋ポート）が完全一致するものだけ
  を「同一ドメイン」として巡回する。`www.example.com` と `example.com` は
  別ホストとして扱われる点に注意。
- **`robots.txt`は見ていない**: このツールは各ページのHTML内`meta`タグと
  レスポンスヘッダーのみを見ており、`robots.txt`によるクロール制御は評価
  していない。
- **権限について**: `host_permissions: ["<all_urls>"]`はすべてのサイトへの
  アクセスを許可する強い権限。社内ツールとして配布する場合は、対象ドメインが
  事前に分かっているなら`host_permissions`を該当ドメインのみに絞るか、
  `optional_host_permissions` + `chrome.permissions.request`で実行時に
  ユーザーへ許可を求める方式に変更することを推奨する。
