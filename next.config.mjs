/** @type {import('next').NextConfig} */
const nextConfig = {
  // 静的な HTML として書き出す（GitHub Pages に置ける）
  output: 'export',
  // GitHub Pages では https://nog371.github.io/todo-next/ で配信する
  basePath: '/todo-next',
  trailingSlash: true,
};

export default nextConfig;
