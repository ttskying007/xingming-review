/**
 * B995：陈旧 chunk（跨部署）自愈 —— 判定与一次性重载
 *
 * 背景（运行日志驱动迭代）：`server/data/client_errors-*.jsonl` 中反复出现
 *   「Cesium 卫星3D加载失败: Failed to fetch dynamically imported module:
 *     https://xm365.top/assets/cesium-integration-<hash>.js」
 * —— 典型成因是**会话期间发生重新部署**，旧 chunk 哈希已 404（浏览器仍持旧 index）。
 * 既有处理：① 懒加载面板由 LazyPanelBoundary 兜住（重试按钮）；② `main.tsx` 有「构建版本守卫」
 * 但**仅在启动时**比对 build-id ✗ ⇒ 会话中途的陈旧 chunk 只能降级报错，无法自愈。
 *
 * 本模块提供**可测**的判定与自愈：
 *   - `isChunkLoadFailure(msg)`：识别动态 import / chunk 加载失败（含各浏览器措辞）；
 *   - `shouldReloadForStaleChunk(msg, opts?)`：在「确为 chunk 失败」且「本构建尚未重载过」时返回 true；
 *   - `reloadOnceForStaleChunk(msg, opts?)`：执行一次性整页重载（默认 `location.reload()`）。
 * 使用处：`main.tsx` 全局 error 监听、`useCesiumScene` 构造失败分支。
 */

const IMPORT_FAILURE_PATTERNS: readonly string[] = [
  'Failed to fetch dynamically imported module',
  'Failed to fetch dynamically imported',
  'dynamically imported module',
  'Importing a module script failed',
  'error loading dynamically imported module',
  'ChunkLoadError',
  'Loading chunk',
];

/** 是否为「动态 import / chunk 加载失败」（跨浏览器措辞归一） */
export function isChunkLoadFailure(message: unknown): boolean {
  const msg = typeof message === 'string' ? message : String(message ?? '');
  if (!msg) return false;
  return IMPORT_FAILURE_PATTERNS.some((p) => msg.includes(p));
}

export interface StaleChunkOptions {
  /** 一次性标记存储（默认 sessionStorage；测试可注入 MemoryStorage） */
  storage?: Pick<Storage, 'getItem' | 'setItem'>;
  /** 当前构建标识（默认取 index.html 的 build-id meta） */
  buildId?: string;
  /** 重载实现（默认 location.reload） */
  reload?: () => void;
}

function currentBuildId(): string {
  try {
    return document.querySelector('meta[name="build-id"]')?.getAttribute('content') ?? '';
  } catch {
    return '';
  }
}

function defaultStorage(): Pick<Storage, 'getItem' | 'setItem'> | null {
  try {
    return typeof sessionStorage !== 'undefined' ? sessionStorage : null;
  } catch {
    return null;
  }
}

const FLAG_PREFIX = 'xmsy_chunk_reload_for_';

/** 是否应因陈旧 chunk 执行一次性重载（同一构建只重载一次，防循环） */
export function shouldReloadForStaleChunk(message: unknown, opts: StaleChunkOptions = {}): boolean {
  if (!isChunkLoadFailure(message)) return false;
  const storage = opts.storage ?? defaultStorage();
  if (!storage) return false;
  const buildId = opts.buildId ?? currentBuildId();
  const flag = FLAG_PREFIX + (buildId || 'unknown');
  try {
    if (storage.getItem(flag)) return false; // 已重载过：不再循环
    return true;
  } catch {
    return false;
  }
}

/** 执行一次性重载；返回是否触发（供调用方决定是否再展示错误提示） */
export function reloadOnceForStaleChunk(message: unknown, opts: StaleChunkOptions = {}): boolean {
  if (!shouldReloadForStaleChunk(message, opts)) return false;
  const storage = opts.storage ?? defaultStorage();
  const buildId = opts.buildId ?? currentBuildId();
  const flag = FLAG_PREFIX + (buildId || 'unknown');
  try {
    storage?.setItem(flag, '1');
  } catch {
    return false;
  }
  const reload = opts.reload ?? (() => { try { location.reload(); } catch { /* 静默 */ } });
  reload();
  return true;
}

/** 陈旧 chunk 场景下的用户提示文案（重载未触发/失败时使用） */
export const STALE_CHUNK_HINT = '检测到页面资源已更新（可能为服务端刚发布新版本），请刷新页面后重试。';
