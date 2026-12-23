// @vitest-environment jsdom
/**
 * B4283 —— 枚举型设置 `as any` 直接信 localStorage（非法值静默降级）
 *
 * 现场：`theme` / `timeFrame` 的初始 state 都是
 *   `useState(() => (localStorage.getItem(KEY) as any) || 'dark' | 'dayun')`
 * 一旦存的是历史版本写过的别的值（或手工改坏），就会：
 *   - `theme` 落进"非 dark"分支 ⇒ 整套样式走浅色，但没有任何提示；
 *   - `timeFrame` 非法 ⇒ `generateLifeCandles` 里三条 `if/else if` 全不命中，`timeFrameInstruction` 为空串，
 *     **提示词静默退化**（用户以为排的是流年，其实什么粒度要求都没发）。
 *
 * 处置：`local_json.ts` 增 `readEnumSafe()`（白名单校验 + 非法值回退 + `onInvalid` 留痕）与
 * `readTextSafe()`（trim + 长度上限）；App 的 theme/timeFrame/lastInput 全部改走它们。
 */
import { describe, it, expect, beforeEach } from 'vitest';
import fs from 'fs';
import { readEnumSafe, readTextSafe } from '../../批命/utils/local_json.ts';

const APP = fs.readFileSync('批命/App.tsx', 'utf8');

describe('B4283 设置项读取安全', () => {
  beforeEach(() => localStorage.clear());

  it('① readEnumSafe：合法值原样返回', () => {
    localStorage.setItem('k', 'year');
    expect(readEnumSafe(localStorage, 'k', ['dayun', 'year', 'month'] as const, 'dayun')).toBe('year');
  });

  it('② readEnumSafe：非法/空/缺失 → fallback，且非法时回调一次', () => {
    const seen: string[] = [];
    localStorage.setItem('bad', 'week');
    expect(readEnumSafe(localStorage, 'bad', ['dayun', 'year'] as const, 'dayun', (r) => seen.push(r))).toBe('dayun');
    expect(seen).toEqual(['week']);
    localStorage.setItem('empty', '');
    expect(readEnumSafe(localStorage, 'empty', ['dayun'] as const, 'dayun')).toBe('dayun');
    expect(readEnumSafe(localStorage, 'missing', ['dayun'] as const, 'dayun')).toBe('dayun');
    expect(readEnumSafe(null, 'x', ['a'] as const, 'a')).toBe('a');
  });

  it('③ readTextSafe：trim、空串回退、超长截断', () => {
    localStorage.setItem('t', '  全命局深度扫描  ');
    expect(readTextSafe(localStorage, 't', 'fb')).toBe('全命局深度扫描');
    localStorage.setItem('blank', '   ');
    expect(readTextSafe(localStorage, 'blank', 'fb')).toBe('fb');
    localStorage.setItem('long', 'x'.repeat(50));
    expect(readTextSafe(localStorage, 'long', 'fb', 10)).toHaveLength(10);
  });

  it('④ App 已改：theme/timeFrame 走白名单校验并留痕，lastInput 走 readTextSafe', () => {
    expect(APP).not.toMatch(/localStorage\.getItem\(STORAGE_KEYS\.THEME\) as any/);
    expect(APP).not.toMatch(/localStorage\.getItem\(STORAGE_KEYS\.TIMEFRAME\) as any/);
    expect(APP).toContain("readEnumSafe<'dark' | 'light'>(localStorage, STORAGE_KEYS.THEME, ['dark', 'light'], 'dark'");
    expect(APP).toContain("readEnumSafe<TimeFrame>(localStorage, STORAGE_KEYS.TIMEFRAME, ['dayun', 'year', 'month'], 'dayun'");
    expect(APP).toContain("console.warn('[settings] 非法主题值，已回退 dark'");
    expect(APP).toContain("console.warn('[settings] 非法时间粒度，已回退 dayun'");
    expect(APP).toContain('readTextSafe(localStorage, STORAGE_KEYS.INPUT');
  });

  it('⑤ 反证：非法 timeFrame 在旧写法下会"原样进入"业务（演示差异）', () => {
    localStorage.setItem('tf', 'week');
    const oldWay = (localStorage.getItem('tf') as any) || 'dayun';
    expect(oldWay).toBe('week'); // 旧写法：非法值带进业务
    expect(readEnumSafe(localStorage, 'tf', ['dayun', 'year', 'month'] as const, 'dayun')).toBe('dayun');
  });
});
