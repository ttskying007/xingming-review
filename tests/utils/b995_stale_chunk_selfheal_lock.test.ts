/**
 * B995 永久测试：陈旧 chunk（跨部署）一次性自愈
 *
 * 来源：运行日志 `server/data/client_errors-*.jsonl` 中反复出现
 *   「Cesium 卫星3D加载失败: Failed to fetch dynamically imported module:
 *     https://xm365.top/assets/cesium-integration-<hash>.js」
 * ⇒ 会话中途重新部署导致旧 chunk 404；既有「构建版本守卫」仅在**启动时**比对 build-id，
 *   无法覆盖会话中途的陈旧 chunk ✗。
 *
 * 本批：新增 `src/utils/chunk_reload.ts`（可测的判定 + 一次性重载），并接入
 *   `main.tsx` 全局 error 监听 与 `useCesiumScene` 构造失败分支。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import {
  isChunkLoadFailure,
  shouldReloadForStaleChunk,
  reloadOnceForStaleChunk,
  STALE_CHUNK_HINT,
} from '../../src/utils/chunk_reload.ts';

const read = (p: string) => readFileSync(new URL('../../' + p, import.meta.url), 'utf8');

class MemoryStorage implements Pick<Storage, 'getItem' | 'setItem'> {
  private m = new Map<string, string>();
  getItem(k: string) { return this.m.has(k) ? this.m.get(k)! : null; }
  setItem(k: string, v: string) { this.m.set(k, v); }
}

const CESIUM_ERR = 'Cesium 卫星3D加载失败: Failed to fetch dynamically imported module: https://xm365.top/assets/cesium-integration-C2Ab4mCh.js\nTypeError: Failed to fetch dynamically imported module';

describe('B995 陈旧 chunk 判定', () => {
  it('识别真实日志措辞（含 Cesium 用例）与各浏览器变体', () => {
    expect(isChunkLoadFailure(CESIUM_ERR)).toBe(true);
    expect(isChunkLoadFailure('Failed to fetch dynamically imported module')).toBe(true);
    expect(isChunkLoadFailure('Importing a module script failed.')).toBe(true);
    expect(isChunkLoadFailure('ChunkLoadError: Loading chunk 42 failed.')).toBe(true);
  });

  it('不误判普通错误（网络请求失败/业务错误/空值）', () => {
    expect(isChunkLoadFailure('Error: 网络异常，无法连接分析服务，请稍后重试')).toBe(false);
    expect(isChunkLoadFailure('授权已过期或未登录')).toBe(false);
    expect(isChunkLoadFailure('')).toBe(false);
    expect(isChunkLoadFailure(undefined)).toBe(false);
  });
});

describe('B995 一次性自愈（防循环）', () => {
  it('首次为真、置标记后为假（同构建只重载一次）', () => {
    const storage = new MemoryStorage();
    const opts = { storage, buildId: 'build-A', reload: () => {} };
    expect(shouldReloadForStaleChunk(CESIUM_ERR, opts)).toBe(true);
    expect(reloadOnceForStaleChunk(CESIUM_ERR, opts)).toBe(true);
    expect(shouldReloadForStaleChunk(CESIUM_ERR, opts), '同一构建不得二次重载').toBe(false);
    expect(reloadOnceForStaleChunk(CESIUM_ERR, opts)).toBe(false);
  });

  it('新构建可再次自愈（标记按 buildId 隔离）', () => {
    const storage = new MemoryStorage();
    reloadOnceForStaleChunk(CESIUM_ERR, { storage, buildId: 'build-A', reload: () => {} });
    expect(shouldReloadForStaleChunk(CESIUM_ERR, { storage, buildId: 'build-B' })).toBe(true);
  });

  it('非 chunk 错误不触发重载；无 storage 时不触发（隐私模式安全）', () => {
    const storage = new MemoryStorage();
    expect(reloadOnceForStaleChunk('Error: 网络异常', { storage, buildId: 'b', reload: () => {} })).toBe(false);
    expect(shouldReloadForStaleChunk(CESIUM_ERR, { storage: undefined as never })).toBe(false);
  });

  it('重载实现被真实调用一次', () => {
    const storage = new MemoryStorage();
    let calls = 0;
    reloadOnceForStaleChunk(CESIUM_ERR, { storage, buildId: 'b', reload: () => { calls++; } });
    expect(calls).toBe(1);
  });
});

describe('B995 接线', () => {
  it('main.tsx 全局 error 监听接入自愈（先于降级提示）', () => {
    const s = read('src/main.tsx');
    expect(s).toContain('from "./utils/chunk_reload.ts"');
    expect(s).toContain('reloadOnceForStaleChunk(msg)');
    expect(s).toContain('[StaleChunk]');
  });

  it('useCesiumScene 构造失败分支：先自愈，再按类型给出可操作提示', () => {
    const s = read('src/components/panels/yin/useCesiumScene.ts');
    expect(s).toContain('reloadOnceForStaleChunk');
    expect(s).toContain('STALE_CHUNK_HINT');
    expect(s).toContain('isChunkLoadFailure');
  });

  it('提示文案诚实（说明可能刚发布新版本 + 建议刷新）', () => {
    expect(STALE_CHUNK_HINT).toContain('资源已更新');
    expect(STALE_CHUNK_HINT).toContain('刷新');
  });
});
