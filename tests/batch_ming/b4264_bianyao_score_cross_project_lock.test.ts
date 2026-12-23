/**
 * B4264 —— 批命提示词的**爻变修正分值**与引擎 `BIAN_YAO_SCORES` 对拍（本批无缺陷，补锁）
 *
 * 提示词：「初爻 ±5, 二爻 ±15, 三爻 ±10, 四爻 ±12, 五爻 ±25, 上爻 -30」
 *          「年度皇极分 = 卦气分 + 爻变修正分（**阴爻变阳加、阳爻变阴减**）」
 * 引擎（`huangji_engine.ts`）：`BIAN_YAO_SCORES = {1:5, 2:15, 3:10, 4:12, 5:25, 6:-30}`；
 *   `getBianYaoEffect()`：上爻(6) 固定 −30；其余按**值年卦该爻实际阴阳**取号（阳爻动→负、阴爻动→正）。
 *
 * 现状：**数值与取号规则都一致**（本批不改产品代码），但这条表此前**没有任何锁**——
 * 属"现在对、以后可能漂"的那一类（B4261 同族）。
 */
import { describe, it, expect } from 'vitest';
import fs from 'fs';

const P = fs.readFileSync('批命/prompts.ts', 'utf8');
const E = fs.readFileSync('src/engine/huangji/huangji_engine.ts', 'utf8');

/** 解析引擎 BIAN_YAO_SCORES 六个值 */
function engineScores(): Record<number, number> {
  const at = E.indexOf('const BIAN_YAO_SCORES');
  expect(at, '找不到 BIAN_YAO_SCORES').toBeGreaterThan(-1);
  const seg = E.slice(at, E.indexOf('};', at));
  const out: Record<number, number> = {};
  for (const m of seg.matchAll(/(\d):\s*(-?\d+)/g)) out[Number(m[1])] = Number(m[2]);
  return out;
}

/** 解析提示词六项：初爻 ±5 / 上爻 -30 */
function promptScores(): Record<number, number> {
  const line = P.split('\n').find((l) => l.includes('爻变修正分值'));
  expect(line, '找不到「爻变修正分值」行').toBeTruthy();
  const names: Record<string, number> = { 初爻: 1, 二爻: 2, 三爻: 3, 四爻: 4, 五爻: 5, 上爻: 6 };
  const out: Record<number, number> = {};
  for (const m of (line as string).matchAll(/(初爻|二爻|三爻|四爻|五爻|上爻)\s*([±+-])\s*(\d+)/g)) {
    out[names[m[1]]] = m[2] === '-' ? -Number(m[3]) : Number(m[3]);
  }
  return out;
}

describe('B4264 批命提示词爻变修正分值 ↔ 皇极引擎对拍', () => {
  it('① 引擎侧：六项分值 = 5/15/10/12/25/-30（上爻固定负）', () => {
    expect(engineScores()).toEqual({ 1: 5, 2: 15, 3: 10, 4: 12, 5: 25, 6: -30 });
  });

  it('② 提示词解析出 6 项，且逐项 == 引擎', () => {
    const p = promptScores();
    const e = engineScores();
    expect(Object.keys(p).length).toBe(6);
    const diffs = [1, 2, 3, 4, 5, 6].filter((k) => p[k] !== e[k]).map((k) => `${k}爻: 引擎=${e[k]} 提示词=${p[k]}`);
    expect(diffs, `爻变分值不一致：${diffs.join('；')}`).toEqual([]);
  });

  it('③ 取号规则两侧一致：阴爻变阳加、阳爻变阴减（引擎注释与提示词都要写明）', () => {
    expect(P).toContain('阴爻变阳加、阳爻变阴减');
    expect(E).toContain('阳爻动 → 阳变阴 → 负值');
    expect(E).toContain('阴爻动 → 阴变阳 → 正值');
  });

  it('④ 上爻必须单列固定负（不是按阴阳取号）——两侧都要有这条', () => {
    expect(E).toContain('if (bianYao === 6) return -30;');
    expect(P).toMatch(/上爻\s*-30/);
  });

  it('⑤ 反证：把提示词二爻改成 ±10（与三爻同值）⇒ 逐项对拍必红', () => {
    const e = engineScores();
    const tampered = { ...promptScores(), 2: 10 };
    const diffs = [1, 2, 3, 4, 5, 6].filter((k) => tampered[k] !== e[k]);
    expect(diffs).toEqual([2]);
  });
});
