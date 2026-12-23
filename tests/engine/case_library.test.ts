/**
 * C3/E1 — 命例库核心测试（安星码 / 导入管线 / seed 初始化 / 双轨同步合并）
 *
 * 纯逻辑直测（case_library 导出函数），浏览器依赖以内存 mock 隔离：
 *  - localStorage：内存 Map mock（node 环境无浏览器 Storage）
 *  - fetch：全局 stub，兜底防抖推送触发的真实网络请求
 *  - licenseStore：vi.mock 拦截 getAuthToken 动态 import，返回固定 token
 * 不触碰 process.env、不落盘。
 */

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';

// getAuthToken 动态 import('../../src/stores/licenseStore') → mock 返回登录 token
vi.mock('../../src/stores/licenseStore', () => ({
  useLicenseStore: { getState: () => ({ token: 'test-login-token' }) },
}));

import {
  addCase,
  importCases,
  ensureSeedCases,
  generateStarCode,
  parseStarCode,
  searchCases,
  getCasesByTag,
  syncCaseLibrary,
  type BirthCase,
} from '../../src/engine/case_library.ts';
import { SEED_CASES } from '../../src/data/seed_cases.ts';

// ============ 内存 localStorage ============

let memStore = new Map<string, string>();

function installLocalStorageMock(): void {
  memStore = new Map<string, string>();
  (globalThis as Record<string, unknown>).localStorage = {
    getItem: (k: string) => memStore.get(k) ?? null,
    setItem: (k: string, v: string) => void memStore.set(k, v),
    removeItem: (k: string) => void memStore.delete(k),
    clear: () => memStore.clear(),
    key: (i: number) => Array.from(memStore.keys())[i] ?? null,
    get length() { return memStore.size; },
  };
}

/** 兜底 fetch：防抖推送触发的 syncCaseLibrary 不得发出真实网络请求 */
function installFetchStub(): void {
  vi.stubGlobal('fetch', vi.fn(async () => ({
    ok: true,
    status: 200,
    json: async () => ({ server: [], deletedIds: [], conflicts: [], serverUpdatedAt: 0 }),
  })));
}

function makeCase(over: Partial<BirthCase> = {}): BirthCase {
  return {
    id: `c_${Math.random().toString(36).slice(2, 10)}`,
    name: '测试命例',
    gender: 'male',
    birthYear: 1990,
    birthMonth: 6,
    birthDay: 15,
    birthHour: 4,
    tags: ['测试'],
    source: 'user',
    createdAt: 1000,
    updatedAt: 1000,
    ...over,
  };
}

// ============ 安星码 ============

describe('case_library: 安星码', () => {
  it('generateStarCode 输出 YY月干DD时支性别 六位格式', () => {
    const c = makeCase({ birthYear: 1986, birthMonth: 2, birthDay: 15, birthHour: 4, gender: 'male' });
    // 月干按月序直取天干（MONTH_TIANGAN：1月→甲、2月→乙…），非五虎遁
    expect(generateStarCode(c)).toBe('86乙15辰M');
  });

  it('parseStarCode 往返一致（年份按 >50 → 19xx 换算）', () => {
    const c = makeCase({ birthYear: 1986, birthMonth: 2, birthDay: 15, birthHour: 4, gender: 'male' });
    const code = generateStarCode(c);
    const fields = parseStarCode(code);
    expect(fields.birthYear).toBe(1986);
    expect(fields.birthMonth).toBe(2);
    expect(fields.birthDay).toBe(15);
    expect(fields.birthHour).toBe(4);
    expect(fields.gender).toBe('male');
  });

  it('非法安星码抛错（年份/月份/日期/时辰无效）', () => {
    expect(() => parseStarCode('XX甲15辰M')).toThrow(/年份无效/);
    expect(() => parseStarCode('86?15辰M')).toThrow(/月份字符/);
    expect(() => parseStarCode('86甲32辰M')).toThrow(/日期无效/);
  });
});

// ============ 导入管线 ============

describe('case_library: 导入管线 importCases', () => {
  beforeEach(() => {
    installLocalStorageMock();
    installFetchStub();
  });
  afterEach(() => vi.unstubAllGlobals());

  it('合法 JSON 数组导入：自动补安星码、notesHtml 透传、返回导入清单', () => {
    const json = JSON.stringify([
      { name: '甲日寅月', gender: 'male', birthYear: 1986, birthMonth: 2, birthDay: 15, birthHour: 4,
        notes: '摘要', notesHtml: '<p>富文本<strong>备注</strong></p>', tags: ['千里命稿'], source: 'book' },
    ]);
    const { cases, skipped } = importCases(json);
    expect(skipped).toBe(0);
    expect(cases).toHaveLength(1);
    expect(cases[0].notesHtml).toBe('<p>富文本<strong>备注</strong></p>');
    expect(cases[0].starCode).toBeTruthy();
    expect(cases[0].source).toBe('book');
    // 已持久化，可搜索
    expect(searchCases('甲日寅月')).toHaveLength(1);
    expect(getCasesByTag('千里命稿')).toHaveLength(1);
  });

  it('缺必填字段行跳过并计数，不阻断其余行导入', () => {
    const json = JSON.stringify([
      { name: '缺出生年月', gender: 'male' },
      { name: '正常行', gender: 'female', birthYear: 1992, birthMonth: 8, birthDay: 15, birthHour: 4 },
    ]);
    const { cases, skipped } = importCases(json);
    expect(skipped).toBe(1);
    expect(cases).toHaveLength(1);
    expect(cases[0].name).toBe('正常行');
  });

  it('非 JSON / 顶层结构非法抛错', () => {
    expect(() => importCases('{不是JSON')).toThrow(/JSON 格式无效/);
    expect(() => importCases(JSON.stringify({ foo: 1 }))).toThrow(/数据格式不正确/);
  });

  it('id 与存量冲突时自动重建新 id，不覆盖存量行', () => {
    const first = addCase({ name: '存量命例', gender: 'male', birthYear: 1988, birthMonth: 4, birthDay: 15, birthHour: 4 });
    const json = JSON.stringify([
      { id: first.id, name: '同名新导入', gender: 'female', birthYear: 1994, birthMonth: 6, birthDay: 15, birthHour: 4 },
    ]);
    const { cases } = importCases(json);
    expect(cases).toHaveLength(1);
    expect(cases[0].id).not.toBe(first.id);
    expect(searchCases('存量命例')).toHaveLength(1);
    expect(searchCases('同名新导入')).toHaveLength(1);
  });
});

// ============ seed 初始化（C3：千里命稿示范案例） ============

describe('case_library: seed 初始化 ensureSeedCases', () => {
  beforeEach(() => {
    installLocalStorageMock();
    installFetchStub();
  });
  afterEach(() => vi.unstubAllGlobals());

  it('首次初始化写入 SEED_CASES 全量（41 条，source=book、tag 千里命稿、安星码补全）', () => {
    ensureSeedCases();
    const lib = JSON.parse(memStore.get('xmsy_case_library') ?? 'null') as { cases: BirthCase[] };
    expect(lib.cases).toHaveLength(SEED_CASES.length);
    expect(SEED_CASES.length).toBeGreaterThanOrEqual(30); // 计划 C3 要求 30-50 条
    const first = lib.cases.find((c) => c.id === 'book-qianli-001');
    expect(first?.source).toBe('book');
    expect(first?.tags).toContain('千里命稿');
    expect(first?.starCode).toBeTruthy();
    expect(first?.notes).toContain('断语');
  });

  it('二次调用幂等：标记已存在直接跳过，不重复写入', () => {
    ensureSeedCases();
    ensureSeedCases();
    const lib = JSON.parse(memStore.get('xmsy_case_library') ?? 'null') as { cases: BirthCase[] };
    expect(lib.cases).toHaveLength(SEED_CASES.length);
  });

  it('用户删除后不再复活（标记机制：后续初始化不恢复已删行）', () => {
    ensureSeedCases();
    // 用户删除 book-qianli-001
    const lib = JSON.parse(memStore.get('xmsy_case_library') ?? 'null') as { cases: BirthCase[] };
    const kept = lib.cases.filter((c) => c.id !== 'book-qianli-001');
    memStore.set('xmsy_case_library', JSON.stringify({ ...lib, cases: kept }));
    ensureSeedCases(); // 标记已存在 → 直接跳过
    const after = JSON.parse(memStore.get('xmsy_case_library') ?? 'null') as { cases: BirthCase[] };
    expect(after.cases).toHaveLength(SEED_CASES.length - 1);
    expect(after.cases.find((c) => c.id === 'book-qianli-001')).toBeUndefined();
  });
});

// ============ 双轨同步（C2：updatedAt 后者胜合并） ============

describe('case_library: 双轨同步 syncCaseLibrary', () => {
  beforeEach(() => {
    installLocalStorageMock();
    vi.unstubAllGlobals();
  });
  afterEach(() => vi.unstubAllGlobals());

  it('网络失败 → error 降级本地（本地数据不变）', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => {
      throw new Error('network down');
    }));
    addCase({ name: '离线命例', gender: 'male', birthYear: 1990, birthMonth: 6, birthDay: 15, birthHour: 4 });
    const state = await syncCaseLibrary();
    expect(state).toBe('error');
    expect(searchCases('离线命例')).toHaveLength(1);
  });

  it('服务端新行合并：updatedAt 后者胜，覆盖本地同 id 旧行', async () => {
    const localRow = addCase({ name: '本地旧版', gender: 'male', birthYear: 1990, birthMonth: 6, birthDay: 15, birthHour: 4 });
    const serverNewer = { ...localRow, name: '服务端新版', updatedAt: localRow.updatedAt + 1000 };
    const serverOnly = makeCase({ id: 'server_only_1', name: '服务端独有', updatedAt: Date.now() + 5000 });
    vi.stubGlobal('fetch', vi.fn(async () => ({
      ok: true,
      status: 200,
      json: async () => ({
        server: [serverNewer, serverOnly],
        deletedIds: [],
        conflicts: [],
        serverUpdatedAt: Date.now(),
      }),
    })));
    const state = await syncCaseLibrary();
    expect(state).toBe('synced');
    const cases = searchCases('');
    expect(cases.find((c) => c.id === localRow.id)?.name).toBe('服务端新版');
    expect(cases.find((c) => c.id === 'server_only_1')?.name).toBe('服务端独有');
  });

  it('deletedIds 下发：本地对应行被删除', async () => {
    const doomed = addCase({ name: '将被服务端删除', gender: 'female', birthYear: 1992, birthMonth: 8, birthDay: 15, birthHour: 4 });
    vi.stubGlobal('fetch', vi.fn(async () => ({
      ok: true,
      status: 200,
      json: async () => ({ server: [], deletedIds: [doomed.id], conflicts: [], serverUpdatedAt: Date.now() }),
    })));
    await syncCaseLibrary();
    expect(searchCases('将被服务端删除')).toHaveLength(0);
  });
});
