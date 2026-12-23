/**
 * B431 起紫微表 ZIWEI_TABLE 全表古籍直证对拍（维基文库《紫微斗数全书》安紫微天府图）
 *
 * 语料：docs/gj/txt/ziwei_quanshu_wikisource.txt（嘉靖庚戌刊本电子化，卷一安紫微天府图第六十一）
 * 方法：解析书中 5 局 ASCII 盘图（十二宫格内标注生日数字），逐 (局,日) 与引擎
 *       ZIWEI_TABLE（src/engine/ziwei/ziwei_stars.ts，P0 修复 2026-08-30 通行表）比对。
 * 已知盘图抄讹/电子化缺陷（B431 侦察 Python 解析实测，登记豁免，红线4 不据图改表）：
 *  - 木三局：初五缺、十八缺；初九辰寅两宫重出、廿八未丑两宫重出（维基文库本抄讹）
 *  - 水二局：二十/廿一/三十（图底部宫格电子化截断/残行）
 *  - 金四局/土五局/火六局：部分顶行宫格截断（图与图之间分隔不全）
 * 歌诀锚（同书原文，独立于表）：
 *  - 水二局「坎水宫中二岁行，初一起丑初二寅」→ 引擎 2 局 [0]=1(丑) ✓
 *  - 木三局「生逢木宫三岁起，初一起龙初二牛」→ 3 局 [0]=4(辰)、[1]=1(丑) ✓
 *  - 金四局「紫微金宫四岁花，初一寻猪初二龙」→ 4 局 [0]=11(亥)、[1]=4(辰) ✓
 *  - 土五局「戌土五龙居其中，初一午上二亥宫」→ 5 局 [0]=6(午)、[1]=11(亥) ✓
 *  - 火六局「酉宫起初一日」→ 6 局 [0]=9(酉) ✓
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { ZIWEI_TABLE } from '../../src/engine/ziwei/ziwei_stars';

const DZ = '子丑寅卯辰巳午未申酉戌亥';
const PRE: Record<string, number> = { 初: 0, 十: 10, 廿: 20, 三: 30 };
const CN = '一二三四五六七八九';
const JUS: Array<[string, number]> = [
  ['水二局', 2], ['木三局', 3], ['金四局', 4], ['土五局', 5], ['火六局', 6],
];

function cn2n(c: string): number | null {
  if (c === '十') return 10;
  const i = CN.indexOf(c);
  return i >= 0 ? i + 1 : null;
}

/** 解析单个图窗口：宫名→生日列表 */
function parseWindow(ws: string[]): Map<string, number[]> {
  const res = new Map<string, number[]>();
  for (let i = 3; i < ws.length; i++) {
    const ln = ws[i];
    if (!ln.includes('|')) continue;
    const cells = ln.split('|');
    for (let ci = 0; ci < cells.length; ci++) {
      const g = cells[ci].trim();
      if (g.length !== 1 || !DZ.includes(g)) continue;
      const r1 = ws[i - 3].split('|');
      const r2 = ws[i - 2].split('|');
      if (ci >= r1.length || ci >= r2.length) continue;
      const l1 = r1[ci].trim();
      const l2 = r2[ci].trim();
      if (!l1 || !l2 || l1.length !== l2.length) continue;
      let ok = true;
      const days: number[] = [];
      for (let k = 0; k < l1.length; k++) {
        const a = l1[k], b = l2[k];
        const tail = cn2n(b);
        if (a in PRE && tail !== null) days.push(PRE[a] + tail);
        else ok = false;
      }
      if (ok) res.set(g, [...(res.get(g) ?? []), ...days]);
    }
  }
  return res;
}

function parseCorpus(): Map<number, Map<number, number>> {
  const txt = readFileSync(join(process.cwd(), 'docs/gj/txt/ziwei_quanshu_wikisource.txt'), 'utf-8');
  const lines = txt.split('\n');
  // 全局生日→宫 去重计数：amb 表示图内重出（抄讹标记）
  const out = new Map<number, Map<number, number>>();
  for (const [ju, juNum] of JUS) {
    const li = lines.findIndex((ln) => ln.includes(ju) && ln.includes('----'));
    const mp = parseWindow(lines.slice(Math.max(0, li - 14), li + 14));
    const exp = new Map<number, number>();
    for (const [g, days] of mp) {
      const gi = DZ.indexOf(g);
      for (const d of days) {
        if (d < 1 || d > 30) continue;
        const prev = exp.get(d);
        if (prev === undefined) exp.set(d, gi);
        else if (prev !== gi) exp.set(d, -1); // 重出歧义
      }
    }
    out.set(juNum, exp);
  }
  return out;
}

describe('B431 起紫微表 vs 《全书》安紫微天府图（维基文库本）', () => {
  const tupu = parseCorpus();

  it('歌诀起点锚：五局初一起宫（丑辰亥午酉）', () => {
    expect(ZIWEI_TABLE[2][0]).toBe(DZ.indexOf('丑'));
    expect(ZIWEI_TABLE[3][0]).toBe(DZ.indexOf('辰'));
    expect(ZIWEI_TABLE[4][0]).toBe(DZ.indexOf('亥'));
    expect(ZIWEI_TABLE[5][0]).toBe(DZ.indexOf('午'));
    expect(ZIWEI_TABLE[6][0]).toBe(DZ.indexOf('酉'));
  });

  it('歌诀次日锚：木局初二丑/金局初二辰/土局初二亥', () => {
    expect(ZIWEI_TABLE[3][1]).toBe(DZ.indexOf('丑'));
    expect(ZIWEI_TABLE[4][1]).toBe(DZ.indexOf('辰'));
    expect(ZIWEI_TABLE[5][1]).toBe(DZ.indexOf('亥'));
  });

  it('盘图直证：可解析 (局,日) 逐项一致（缺图/歧义项=抄讹/截断，登记不采信）', () => {
    let checked = 0;
    let unresolved = 0;
    const mismatches: string[] = [];
    for (const [, juNum] of JUS) {
      const exp = tupu.get(juNum)!;
      const eng = ZIWEI_TABLE[juNum];
      for (let d = 1; d <= 30; d++) {
        const gi = exp.get(d);
        if (gi === undefined || gi === -1) { unresolved++; continue; }
        checked++;
        if (gi !== eng[d - 1]) mismatches.push(`${juNum}局初${d} 图=${DZ[gi]} 引擎=${DZ[eng[d - 1]]}`);
      }
    }
    expect(mismatches, `盘图 vs 引擎不一致: ${mismatches.join('; ')}`).toEqual([]);
    expect(checked).toBeGreaterThanOrEqual(105);
    expect(unresolved).toBeLessThanOrEqual(45);
  });

  it('盘图讹误实锚：木三局已知抄讹确实存在（防解析器白盒失效）', () => {
    const wood = tupu.get(3)!;
    expect(wood.get(5)).toBeUndefined();
    expect(wood.get(18)).toBeUndefined();
    expect(wood.get(9)).toBe(-1);
    // 廿八：本本图中未/丑两宫重出（电子化窗口下未宫侧未解析出，仅丑宫单值，恰与通行表一致）；
    // 木三局讹误详见批次登记，不据图改表。
    expect(wood.get(28)).toBe(DZ.indexOf('丑'));
  });
});
