/**
 * D5 次数授权双轨 — 双轨判定与本地扣次缓存纯逻辑（node 直测）
 * 断言：双轨激活判定、缓存 key/读写往返、损坏丢弃、grants 权威重建、本地 bump 兜底。
 * 注：项目测试环境为 node（无 jsdom），按 webgl_detect.test 惯例注入 mock localStorage。
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import {
  isGrantActive,
  quotaCacheKey,
  readQuotaCache,
  writeQuotaCache,
  syncQuotaCache,
  bumpLocalQuota,
  type QuotaCache,
} from '../../src/utils/licenseDualTrack';

/** 构造假 localStorage（仅实现本模块用到的三个方法） */
function installFakeStorage(): {
  getItem: (k: string) => string | null;
  setItem: (k: string, v: string) => void;
  removeItem: (k: string) => void;
  store: Map<string, string>;
} {
  const store = new Map<string, string>();
  const storage = {
    getItem: (k: string) => (store.has(k) ? store.get(k)! : null),
    setItem: (k: string, v: string) => { store.set(k, v); },
    removeItem: (k: string) => { store.delete(k); },
  };
  (globalThis as any).localStorage = storage;
  return { ...storage, store };
}

describe('isGrantActive（D2 双轨激活判定）', () => {
  const NOW = 1_752_000_000_000;

  it('时间轨：未过期 → true', () => {
    expect(isGrantActive({ expiresAt: NOW + 86_400_000 }, NOW)).toBe(true);
  });

  it('时间轨：已过期 → false', () => {
    expect(isGrantActive({ expiresAt: NOW - 1 }, NOW)).toBe(false);
  });

  it('次数轨：剩余 > 0 → true（expiresAt 为 0 不参与时间判定）', () => {
    expect(isGrantActive({ expiresAt: 0, quota: 10, used: 3 }, NOW)).toBe(true);
  });

  it('次数轨：次数耗尽（used === quota）→ false', () => {
    expect(isGrantActive({ expiresAt: 0, quota: 10, used: 10 }, NOW)).toBe(false);
  });

  it('次数轨：used 缺省按 0 计（新发次数码未使用）', () => {
    expect(isGrantActive({ expiresAt: 0, quota: 5 }, NOW)).toBe(true);
  });

  it('双轨并存：任一轨有效即可用（两条独立轨分别判定，D2）', () => {
    // 时间轨：未到期有效（次数轨即使耗尽，放行由 hasModule 的 some 遍历实现）
    expect(isGrantActive({ expiresAt: NOW + 1000 }, NOW)).toBe(true);
    // 次数轨：未用完有效（时间已到期的次数轨不参与时间判定——次数轨 expiresAt 恒为 0）
    expect(isGrantActive({ expiresAt: NOW - 1, quota: 3, used: 1 }, NOW)).toBe(true);
    // 单条同时带 quota 与未来 expiresAt 在数据模型中不存在（mergeGrants 次数轨恒 expiresAt: 0）→ 按次数轨判定
    expect(isGrantActive({ expiresAt: NOW + 1000, quota: 1, used: 1 }, NOW)).toBe(false);
  });
});

describe('quotaCacheKey / read / write（xmsy_local_quota_<deviceId>）', () => {
  const DEVICE = 'device-abc-123';
  const origStorage = (globalThis as any).localStorage;

  beforeEach(() => {
    installFakeStorage();
  });

  afterEach(() => {
    vi.restoreAllMocks();
    if (origStorage === undefined) delete (globalThis as any).localStorage;
    else (globalThis as any).localStorage = origStorage;
  });

  it('key 命名：xmsy_local_quota_<deviceId>', () => {
    expect(quotaCacheKey(DEVICE)).toBe(`xmsy_local_quota_${DEVICE}`);
  });

  it('读写往返：写后读回同构', () => {
    const cache: QuotaCache = { bazi: { used: 2, quota: 10, ts: 1_752_000_000_000 } };
    writeQuotaCache(DEVICE, cache, (globalThis as any).localStorage);
    expect(readQuotaCache(DEVICE, (globalThis as any).localStorage)).toEqual(cache);
  });

  it('无 storage（node 原生无 localStorage）→ read 返回空、write 静默 no-op', () => {
    delete (globalThis as any).localStorage;
    expect(readQuotaCache(DEVICE, null)).toEqual({});
    expect(() => writeQuotaCache(DEVICE, { bazi: { used: 1, quota: 5, ts: 1 } }, null)).not.toThrow();
  });

  it('损坏 JSON → 返回空（静默丢弃）', () => {
    (globalThis as any).localStorage.setItem(quotaCacheKey(DEVICE), '{not-json');
    expect(readQuotaCache(DEVICE, (globalThis as any).localStorage)).toEqual({});
  });

  it('结构非法（缺 used/quota 数字）→ 该条丢弃', () => {
    (globalThis as any).localStorage.setItem(
      quotaCacheKey(DEVICE),
      JSON.stringify({ bazi: { used: 'x', quota: 10 }, ziwei: { used: 1, quota: 5, ts: 9 } }),
    );
    expect(readQuotaCache(DEVICE, (globalThis as any).localStorage)).toEqual({
      ziwei: { used: 1, quota: 5, ts: 9 },
    });
  });
});

describe('syncQuotaCache（服务端权威重建）', () => {
  afterEach(() => {
    delete (globalThis as any).localStorage;
  });

  it('从 grants 次数轨重建：时间轨跳过、旧缓存被覆盖、ts 刷新', () => {
    installFakeStorage();
    writeQuotaCache('dev1', { bazi: { used: 9, quota: 10, ts: 111 } }, (globalThis as any).localStorage);
    syncQuotaCache(
      [
        { module: 'bazi', expiresAt: 0, quota: 10, used: 2 },
        { module: 'ziwei', expiresAt: 1_752_000_000_000 },
      ],
      'dev1',
      (globalThis as any).localStorage,
    );
    expect(readQuotaCache('dev1', (globalThis as any).localStorage)).toEqual({
      bazi: { used: 2, quota: 10, ts: expect.any(Number) },
    });
  });

  it('grants 无次数轨 → 清空缓存', () => {
    installFakeStorage();
    writeQuotaCache('dev1', { bazi: { used: 1, quota: 5, ts: 1 } }, (globalThis as any).localStorage);
    syncQuotaCache([{ module: 'bazi', expiresAt: 1_752_000_000_000 }], 'dev1', (globalThis as any).localStorage);
    expect(readQuotaCache('dev1', (globalThis as any).localStorage)).toEqual({});
  });
});

describe('bumpLocalQuota（核心 API 成功后本地兜底 used+1）', () => {
  const FAMILY: Record<string, readonly string[]> = { fengshui: ['fs_yang', 'fs_yin', 'fs_tools'] };

  afterEach(() => {
    delete (globalThis as any).localStorage;
  });

  it('缓存存在该模块次数轨记录 → used+1 且更新 ts', () => {
    installFakeStorage();
    writeQuotaCache('dev1', { bazi: { used: 3, quota: 10, ts: 100 } }, (globalThis as any).localStorage);
    bumpLocalQuota('bazi', 'dev1', (globalThis as any).localStorage);
    expect(readQuotaCache('dev1', (globalThis as any).localStorage).bazi).toMatchObject({ used: 4, quota: 10 });
  });

  it('家族轨覆盖：请求 fs_yang 命中 fengshui 轨（缓存键为授权轨模块名）', () => {
    installFakeStorage();
    writeQuotaCache('dev1', { fengshui: { used: 3, quota: 10, ts: 100 } }, (globalThis as any).localStorage);
    bumpLocalQuota('fs_yang', 'dev1', (globalThis as any).localStorage, FAMILY);
    expect(readQuotaCache('dev1', (globalThis as any).localStorage).fengshui).toMatchObject({ used: 4 });
  });

  it('多轨并存只扣第一个可用（与服务端 consumeModuleCount findIndex 一致）', () => {
    installFakeStorage();
    writeQuotaCache(
      'dev1',
      { fengshui: { used: 5, quota: 10, ts: 100 }, fs_yang: { used: 1, quota: 5, ts: 100 } },
      (globalThis as any).localStorage,
    );
    bumpLocalQuota('fs_yang', 'dev1', (globalThis as any).localStorage, FAMILY);
    const cache = readQuotaCache('dev1', (globalThis as any).localStorage);
    expect(cache.fengshui.used).toBe(6);
    expect(cache.fs_yang.used).toBe(1);
  });

  it('缓存无覆盖记录 → no-op', () => {
    installFakeStorage();
    writeQuotaCache('dev1', { ziwei: { used: 1, quota: 5, ts: 100 } }, (globalThis as any).localStorage);
    bumpLocalQuota('bazi', 'dev1', (globalThis as any).localStorage);
    expect(readQuotaCache('dev1', (globalThis as any).localStorage)).toEqual({
      ziwei: { used: 1, quota: 5, ts: 100 },
    });
  });

  it('次数已耗尽 → 不再上溢（保持 used === quota）', () => {
    installFakeStorage();
    writeQuotaCache('dev1', { bazi: { used: 10, quota: 10, ts: 100 } }, (globalThis as any).localStorage);
    bumpLocalQuota('bazi', 'dev1', (globalThis as any).localStorage);
    expect(readQuotaCache('dev1', (globalThis as any).localStorage).bazi).toMatchObject({ used: 10 });
  });
});
