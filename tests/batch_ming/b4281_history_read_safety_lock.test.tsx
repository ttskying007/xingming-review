// @vitest-environment jsdom
/**
 * B4281 —— 历史读取裸 `JSON.parse` ⇒ 坏数据时**首屏直接崩**（且无法自救）
 *
 * 现场：
 *  ① `useState(() => JSON.parse(localStorage.getItem(HISTORY) || '[]'))` —— 坏 JSON 在**首次渲染**抛错，
 *     整页白屏；用户连"清空历史"的入口都进不去（死锁）。
 *  ② 历史回放 `setCandles(h.candles); setMetadata(h.metadata)` —— 老记录缺字段时，`LifeChart`
 *     或后续 `meta.pillars.map` 崩。
 *
 * 处置：`批命/utils/local_json.ts` 的 `readJsonSafe()`（永不抛）/ `isHistoryRecordLike()` / `sanitizeHistoryRecords()`；
 * App 初始 state 改用它，回放前先校验。
 */
import { describe, it, expect, beforeEach } from 'vitest';
import fs from 'fs';
import { readJsonSafe, isHistoryRecordLike, sanitizeHistoryRecords } from '../../批命/utils/local_json.ts';

const APP = fs.readFileSync('批命/App.tsx', 'utf8');

describe('B4281 历史读取安全', () => {
  beforeEach(() => localStorage.clear());

  it('① readJsonSafe：坏 JSON / 空值 / null storage 都不抛，返回 fallback', () => {
    localStorage.setItem('bad', '{not json');
    expect(readJsonSafe(localStorage, 'bad', [])).toEqual([]);
    expect(readJsonSafe(localStorage, 'missing', ['x'])).toEqual(['x']);
    expect(readJsonSafe(null, 'k', 42)).toBe(42);
    localStorage.setItem('ok', JSON.stringify({ a: 1 }));
    expect(readJsonSafe(localStorage, 'ok', {})).toEqual({ a: 1 });
  });

  it('② 结构校验：缺 candles/analysis/metadata.pillars 一律不合格', () => {
    const good = { candles: [], analysis: 'x', metadata: { pillars: [] } };
    expect(isHistoryRecordLike(good)).toBe(true);
    expect(isHistoryRecordLike({ ...good, candles: 'nope' })).toBe(false);
    expect(isHistoryRecordLike({ ...good, analysis: undefined })).toBe(false);
    expect(isHistoryRecordLike({ candles: [], analysis: '', metadata: {} })).toBe(false);
    expect(isHistoryRecordLike(null)).toBe(false);
    expect(isHistoryRecordLike('str')).toBe(false);
  });

  it('③ 批量过滤：坏记录被计数丢弃，好记录保持原顺序', () => {
    const rows = [
      { id: 'a', candles: [], analysis: '1', metadata: { pillars: [] } },
      { id: 'bad1' },
      { id: 'b', candles: [], analysis: '2', metadata: { pillars: [] } },
      null,
    ];
    const r = sanitizeHistoryRecords<{ id: string }>(rows);
    expect(r.records.map((x) => x.id)).toEqual(['a', 'b']);
    expect(r.dropped).toBe(2);
    expect(sanitizeHistoryRecords('nope').records).toEqual([]);
  });

  it('④ App 已改：初始 state 不再裸 JSON.parse，且会过滤并留痕', () => {
    expect(APP).not.toMatch(/useState<HistoryRecord\[\]>\(\(\) => JSON\.parse\(localStorage\.getItem\(STORAGE_KEYS\.HISTORY\)/);
    expect(APP).toContain('readJsonSafe<unknown>(localStorage, STORAGE_KEYS.HISTORY, [])');
    expect(APP).toContain('sanitizeHistoryRecords<HistoryRecord>(raw)');
    expect(APP).toContain("console.warn('[history] 已过滤结构不完整的历史记录'");
  });

  it('⑤ App 已改：回放前校验，不合格直接跳过（不 setCandles）', () => {
    expect(APP).toContain("if (!isHistoryRecordLike(h)) { console.warn('[history] 该记录结构不完整，已跳过'); return; }");
    expect(APP).toContain('setEvents(h.events || [])');
  });

  it('⑥ 反证：把坏 JSON 放进真实 localStorage，readJsonSafe 仍返回 fallback（可重现首屏不崩）', () => {
    localStorage.setItem('lifeKline_history_list', '[{"id":');
    const v = readJsonSafe<unknown>(localStorage, 'lifeKline_history_list', []);
    expect(v).toEqual([]);
    // 旧写法会抛
    expect(() => JSON.parse(localStorage.getItem('lifeKline_history_list') as string)).toThrow();
  });
});
