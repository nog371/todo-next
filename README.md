# やること（TODOリスト）

期限と優先度つきのTODOアプリです。Next.js（App Router、TypeScript）で作っています。

## 使い方

```sh
npm install
npm run dev     # 開発サーバー http://localhost:3000/todo-next/
npm run build   # 静的サイトを out/ に書き出す
```

`next.config.mjs` で `output: 'export'`、`basePath: '/todo-next'` にしています。`out/` の中身を GitHub Pages に置くと https://nog371.github.io/todo-next/ で動きます。`main` にプッシュすると GitHub Actions（`.github/workflows/deploy.yml`）が自動でビルド・公開します。

## できること

- タスクの追加（期限・優先度つき）、編集（ダブルクリックでも可）、削除
- 丸をクリックすると完了になり、「済」の印が押されます
- 絞り込み：未完了 / 今日まで（期限切れを含む） / すべて / 完了
- 並び替え：期限が近い順 / 優先度順 / 新しい順
- 検索、完了済みの一括削除、削除の「元に戻す」
- キーボード：`N` で新規入力、`/` で検索、編集中は `Enter` で保存、`Esc` で取消

データはブラウザの localStorage（`todo.tasks.v1`）に保存します。

## ファイル構成

| パス | 内容 |
|---|---|
| `app/layout.tsx` | ページ全体の枠、フォント（next/font） |
| `app/page.tsx` | トップページ |
| `app/globals.css` | スタイル |
| `components/TodoApp.tsx` | アプリ本体（クライアントコンポーネント） |
| `lib/todo.ts` | 型、日付処理、保存、絞り込み・並び替え |
