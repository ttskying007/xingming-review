/**
 * B3964 — 奇门：时支缺表兜「寅」（驿马）、宫位/月令五行兜「土」（旺衰 60% 权重 + 门迫 -50 分）
 *
 * ```ts
 * function calculateMaXing(hourZhi) { return maMap[hourZhi] ?? "寅"; }     // 未知时支 ⇒ 马在寅
 * const palaceWx = PALACE_WUXING[i] ?? '土';                              // 越界宫 ⇒ 土 ⇒ 假的「门迫 -50 分」
 * const palaceWx = PALACE_WUXING[palaceIdx] ?? '土';                       // 旺衰 60% 权重按土
 * function getMonthWuxingFromZhi(zhi) { return zhiWuxing[zhi] ?? '土'; }   // 月支缺表 ⇒ 土
 * function getWuxingWangShuai(a, b) { …; return '死'; }                    // 两侧任一空 ⇒ 落到「死」
 * ```
 * 五处叠起来：一个时支/月支不明的盘，会得到「马星在寅 + 用神休囚 + 门迫凶格 -50」。
 *
 * 处置：四处缺表改空串；`getWuxingWangShuai` 任一侧缺 ⇒ **null（未判定）**；
 * `isYongshenWang` 返回 `boolean | null`，`isWang` 契约随之放宽；断语写「旺衰未判定」且不给吉凶方向；
 * 门迫在宫五行缺表时**跳过该宫**（不产出假凶格）；面板显示「未判定」（灰）。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { generateQimenChart, analyzeYongshen } from '../../src/engine/qimen/qimen_engine';

const SRC = fs.readFileSync('src/engine/qimen/qimen_engine.ts', 'utf8');
const UI = fs.readFileSync('src/components/panels/QimenPanel.tsx', 'utf8');
const code = (s: string) =>
  s.split(String.fromCharCode(10)).filter((l) => !l.trim().startsWith('//') && !l.trim().startsWith('*')).join(String.fromCharCode(10));

describe('B3964 奇门兜底', () => {
  it('锁1：源码不再有寅/土兜底', () => {
    const c = code(SRC);
    expect(c.includes('maMap[hourZhi] ?? "寅"')).toBe(false);
    expect(c.includes("PALACE_WUXING[i] ?? '土'")).toBe(false);
    expect(c.includes("PALACE_WUXING[palaceIdx] ?? '土'")).toBe(false);
    expect(c.includes("zhiWuxing[zhi] ?? '土'")).toBe(false);
    expect(c).toContain('function getWuxingWangShuai(targetWx: string, monthWx: string): \'旺\' | \'相\' | \'休\' | \'囚\' | \'死\' | null');
    expect(c).toContain('isWang: boolean | null');
  });

  it('锁2（行为）：合法盘马星仍落十二支之一，用神旺衰仍是布尔', () => {
    const chart = generateQimenChart({ year: 2024, month: 5, day: 12, hour: 10 });
    expect(['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥']).toContain(chart.maXing);
    const r = analyzeYongshen(chart, '财运');
    expect(typeof r.isWang).toBe('boolean');
    expect(r.analysis).toContain('用神');
  });

  it('锁3（行为）：月令/宫位五行未解析 ⇒ 旺衰 null + 断语明示不判定（不给吉凶方向）', () => {
    const chart = generateQimenChart({ year: 2024, month: 5, day: 12, hour: 10 });
    // 抹掉月干支（月令五行不可解析）
    const broken = { ...chart, monthGanZhi: '' } as typeof chart;
    const r = analyzeYongshen(broken, '财运');
    expect(r.isWang).toBeNull();
    expect(r.analysis).toContain('旺衰未判定');
    expect(r.analysis).not.toContain('前景看好');
    expect(r.analysis).not.toContain('阻力较大');
  });

  it('锁4：面板对 null 显示「未判定」，不再当成「休囚 ✗」', () => {
    expect(UI).toContain('未判定');
    expect(UI).toContain('result.isWang === null');
    expect(UI).not.toContain('{result.isWang ? "旺相 ✓" : "休囚 ✗"}');
  });
});
