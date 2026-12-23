/**
 * B3985 — 紫微宫名索引兜 0（= 命宫）：4 处事件规则 + 五虎遁起干 + 对宫 + 太极点
 *
 * ```ts
 * const offset = PALACE_INDEX[palaceName] ?? 0;                 // 未列出的宫名 ⇒ 当命宫
 * const natalIdx = mod(mingGong - (PALACE_INDEX[name] ?? 0), 12);
 * const startIdx = wuhuDunStart[yearGan] ?? 0;                  // 未知年干 ⇒ 甲（宫干四化全错）
 * const duigong = DUIGONG[palaceIndex] ?? 0;                    // 对宫 ⇒ 子宫（三方四正变形）
 * const taijiNameIdx = PALACE_INDEX[targetPalace] ?? 0;          // 太极点 ⇒ 命宫
 * ```
 * 关键发现：规则数据用的是**缩写**（`命`/`财`/`官`），而 `PALACE_INDEX` 的键是**全名**（`命宫`/`财帛`）。
 * 旧写法的 `0` 恰好等于“命宫”，于是缩写在“看起来能跑”的同时，把**所有未列出的缩写都当命宫**。
 *
 * 处置：新增 `palaceIndexOrThrow()`（直查 → 缩写映射 → 补「宫」→ 仍无则报错），4 处事件规则改用它；
 * 五虎遁起干 / 对宫 / 太极点三处缺表一律抛错。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { getFlowPalaceIndex } from '../../src/engine/ziwei/ziwei_event_rules';
import { calculateZiweiChart } from '../../src/engine/ziwei/ziwei_engine';
import { getSanFangSiZheng } from '../../src/engine/ziwei/ziwei_palace_config';

const ER = fs.readFileSync('src/engine/ziwei/ziwei_event_rules.ts', 'utf8');
const FS_ = fs.readFileSync('src/engine/ziwei/ziwei_flying_star.ts', 'utf8');
const PC = fs.readFileSync('src/engine/ziwei/ziwei_palace_config.ts', 'utf8');
const PT = fs.readFileSync('src/engine/ziwei/ziwei_palace_transform.ts', 'utf8');
const code = (s: string) =>
  s.split(String.fromCharCode(10)).filter((l) => !l.trim().startsWith('//') && !l.trim().startsWith('*')).join(String.fromCharCode(10));

describe('B3985 紫微宫索引兜底', () => {
  it('锁1：五处不再有 `?? 0` 的宫名/起干/对宫兜底', () => {
    expect(code(ER).includes('PALACE_INDEX[name] ?? 0')).toBe(false);
    expect(code(ER).includes('PALACE_INDEX[palaceName] ?? 0')).toBe(false);
    expect(code(ER).includes('PALACE_INDEX[trigger.palace] ?? 0')).toBe(false);
    expect(code(FS_).includes('wuhuDunStart[yearGan] ?? 0')).toBe(false);
    expect(code(PC).includes('DUIGONG[palaceIndex] ?? 0')).toBe(false);
    expect(code(PT).includes('PALACE_INDEX[targetPalace] ?? 0')).toBe(false);
  });

  it('锁2（行为）：缩写归一化 —— 「命」与「命宫」同值，「财」= 财帛（不再全落命宫）', () => {
    // 真实盘 + 完整流年上下文（getFlowPalaceIndex 会走流年/流月命宫链路）
    const chart = calculateZiweiChart({
      lunarYear: 1990, lunarMonth: 6, lunarDay: 20, hour: 10,
      yearGan: '庚', yearZhi: '午', gender: 'male',
    } as never);
    const ctx = { chart, liunianGan: '甲', liunianZhi: '子', lunarMonth: 3 } as never;
    // 同一 ctx 下，不同宫名必须给出不同偏移（若都落 0，两者相等）
    const ming = getFlowPalaceIndex(ctx, '命宫');
    const cai = getFlowPalaceIndex(ctx, '财帛');
    expect(ming).not.toBe(cai);
    expect(getFlowPalaceIndex(ctx, '命')).toBe(ming);
    expect(getFlowPalaceIndex(ctx, '财')).toBe(cai);
    // 未知宫名 ⇒ 报错（不再静默当命宫）
    expect(() => getFlowPalaceIndex(ctx, '这不是宫名')).toThrow(/不在十二宫表内/);
  });

  it('锁3（行为）：对宫与三方四正 —— 合法宫仍正确，越界索引报错', () => {
    for (let i = 0; i < 12; i++) {
      const s = getSanFangSiZheng(i);
      expect(s[0]).toBe(i);
      expect(s).toContain((i + 6) % 12); // 对宫
    }
    expect(() => getSanFangSiZheng(99)).toThrow(/对宫定位失败/);
  });

  it('锁4：缩写映射表覆盖十二宫常见简称（防“归一化”只覆盖一半）', () => {
    expect(ER).toContain('PALACE_SHORT_ALIAS');
    for (const k of ['命', '兄', '夫', '子', '财', '疾', '迁', '官', '田', '福', '父']) {
      expect(ER).toMatch(new RegExp(`${k}: '[^']+宫?'`));
    }
  });
});
