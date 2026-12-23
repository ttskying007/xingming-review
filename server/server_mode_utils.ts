/**
 * 服务端运行模式与静态缓存纯函数（独立模块，避免测试 import server.ts 触发 app.listen）。
 */

/**
 * isDev 判定（评审后抽为纯函数，可单测）：
 * NODE_ENV=production 时强制生产模式（不受启动脚本名影响）；
 * 否则仅当通过 tsx server.ts（argv 以 server.ts 结尾）启动时为开发模式。
 */
export function isDevMode(argv1: string | undefined, nodeEnv: string | undefined): boolean {
  return nodeEnv !== "production" && (argv1?.endsWith("server.ts") ?? false);
}

/**
 * 静态资源 hash 判定（评审 S3 抽为纯函数，可单测）：
 * 构建产物文件名含内容 hash（如 index-C8qaix63.js）；非 hash 资源（index.html/sw.js）返回 false。
 * Windows 下 filePath 可能是反斜杠路径，统一归一化为正斜杠再判断。
 */
export function isHashedAsset(filePath: string): boolean {
  const normalized = filePath.split(/[\\/]/).join("/");
  // 命中 hash 文件模式 或 位于 /assets/ 目录（Vite 产物 assets 下均为 hash 命名）
  return /\/[^/]*-[A-Za-z0-9_-]{8,}\.[^/]+$/.test(normalized) || normalized.includes("/assets/");
}

/**
 * B2531：公网 HTTPS 站点 dev 模式硬防御判定（纯函数，可单测）。
 * 背景：用户站点 https://xm365.top 以 tsx server.ts（dev）经 HTTPS 反代对外——
 * vite dev client/HMR ws:// 在 HTTPS 页面被 Mixed Content 阻断 + 按需编译致页面极慢 + .ts 源 502。
 * 规则：isDev 且 APP_URL 以 https:// 开头 且 dist/index.html 在案 → 强制生产（返回 true）。
 * dist 缺失时返回 false（无法降级，由启动横幅高危警告引导构建）。
 */
export function shouldForceProductionForPublicHttps(
  isDev: boolean,
  appUrl: string | undefined,
  distIndexExists: boolean,
): boolean {
  if (!isDev) return false;
  if (!/^https:\/\//i.test(String(appUrl || ''))) return false;
  return distIndexExists;
}
