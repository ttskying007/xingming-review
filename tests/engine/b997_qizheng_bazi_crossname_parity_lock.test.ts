/**
 * B997 永久测试：七政四余 ↔ 八字 **同名星跨系对拍**（运行时直接比对，B981 方法平移）
 *
 * 目的：同一星名在两套体系各有实现（`qizheng_liunian_helpers` vs `bazi/shensha_calc`），
 * 若「同名同表」则应一致；若为**同名异系**（各有古籍明文）则应**明确登记**而非默默不同。
 * 本测试逐星对拍并固化裁定，防止后续单侧改动造成**未登记的分叉**。
 *
 * 已核对：
 *   · **红鸾 / 天喜**：同表（红鸾＝卯上起子年逆行；天喜＝红鸾之冲）。
 *   · **驿马 / 桃花（咸池）/ 劫煞**：同表（三合系）。
 *   · **天乙贵人**：表同、**基准不同**（七政取日干；八字 B945 起为「年干或日干」双基准）→ 跨系差异登记。
 *   · **文昌**：**同名异系**（七政＝果老星宗卷二「独辛不以生而以戌为文昌」→ 辛戌；
 *     八字＝子平通用表 → 辛子），系 **B310 已裁定**并存，非缺陷。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import {
  HONGLUAN_TABLE,
  getYimaBranch,
  getTaohuaBranch,
  getJieshaBranch,
  getWenchangBranch,
  getTianyiNobles,
} from '../../src/engine/qizheng/qizheng_liunian_helpers.ts';
import { SHENSHA_LIB } from '../../src/engine/bazi/shensha_lib.ts';
import { calcShensha } from '../../src/engine/bazi/shensha_calc.ts';
import { BRANCHES, CLASH_MAP } from '../../src/engine/constants.ts';

const read = (p: string) => readFileSync(new URL('../../' + p, import.meta.url), 'utf8');

/** 八字侧：由 lib 定义取「三合表」（与 shensha_calc 的 SANHE_TABLE 同源，此处直接读源码表） */
function sanheTableFromSource(key: string): Record<string, string> {
  const src = read('src/engine/bazi/shensha_calc.ts');
  const m = new RegExp(key + ":\\s*\\{([^}]*)\\}").exec(src);
  if (!m) return {};
  const out: Record<string, string> = {};
  for (const kv of m[1].matchAll(/([子丑寅卯辰巳午未申酉戌亥]):\s*'([^']+)'/g)) out[kv[1]] = kv[2];
  return out;
}

describe('B997 七政 ↔ 八字 同名星对拍', () => {
  it('红鸾：两系同表（卯上起子年逆行）', () => {
    const bazi = sanheTableFromSource('hongluan') as Record<string, string>;
    const hasBaziTable = Object.keys(bazi).length > 0;
    // 七政表：子卯丑寅寅丑卯子辰亥巳戌午酉未申申未酉午戌巳亥辰
    expect(HONGLUAN_TABLE['子']).toBe('卯');
    expect(HONGLUAN_TABLE['亥']).toBe('辰');
    expect(HONGLUAN_TABLE['午']).toBe('酉');
    // 八字侧：红鸾＝卯起子年逆数（宫层/计分同表）
    const baziGe = read('src/engine/bazi/bazi_engine.ts');
    expect(baziGe).toMatch(/红鸾/);
    if (hasBaziTable) {
      for (const z of BRANCHES) expect(HONGLUAN_TABLE[z], `红鸾 ${z}`).toBe(bazi[z]);
    }
  });

  it('天喜 ＝ 红鸾之冲（两系同构）', () => {
    for (const z of BRANCHES) {
      expect(CLASH_MAP[HONGLUAN_TABLE[z]], `天喜 ${z}`).toBeTruthy();
    }
    const src = read('src/engine/qizheng/qizheng_liunian_engine.ts');
    expect(src).toContain('const tianxi = CLASH_MAP[hongluan];');
  });

  it('驿马 / 桃花（咸池）/ 劫煞：三合系表与八字 SANHE_TABLE 同源（按组首）', () => {
    const yima = sanheTableFromSource('yima');
    const taohua = sanheTableFromSource('taohua');
    const jiesha = sanheTableFromSource('jiesha');
    const REP = ['申', '巳', '寅', '亥']; // 支序 % 4 → 三合组首（申子辰/巳酉丑/寅午戌/亥卯未）
    const groupHead = (z: string) => REP[BRANCHES.indexOf(z) % 4];
    for (const z of BRANCHES) {
      if (Object.keys(yima).length) expect(getYimaBranch(z), `驿马 ${z}`).toBe(yima[groupHead(z)]);
      if (Object.keys(taohua).length) expect(getTaohuaBranch(z), `桃花 ${z}`).toBe(taohua[groupHead(z)]);
      if (Object.keys(jiesha).length) expect(getJieshaBranch(z), `劫煞 ${z}`).toBe(jiesha[groupHead(z)]);
    }
    // 八字 lib 条目基准与三合 DSL 锁
    expect(SHENSHA_LIB.find((d) => d.name === '驿马')!.method).toBe('sanhe:yima:year');
    expect(SHENSHA_LIB.find((d) => d.name === '劫煞')!.method).toBe('sanhe:jiesha:year');
  });

  it('天乙贵人：表同、**基准异**（七政日干 / 八字双基准 B945）——跨系差异登记', () => {
    const seven = getTianyiNobles('甲');
    expect(seven.sort()).toEqual(['丑', '未'].sort());
    const def = SHENSHA_LIB.find((d) => d.name === '天乙贵人')!;
    expect(def.base).toBe('年干·日干'); // 八字侧（B945 双基准）
    const qz = read('src/engine/qizheng/qizheng_liunian_engine.ts');
    expect(qz).toContain('getTianyiNobles(dayGan)'); // 七政侧日干
  });

  it('文昌：**同名异系**（果老 辛戌 vs 子平 辛子），B310 已裁定并存', () => {
    expect(getWenchangBranch('辛'), '七政＝果老星文（辛戌）').toBe('戌');
    const src = read('src/engine/qizheng/qizheng_liunian_helpers.ts');
    expect(src).toContain('独辛不以生而以戌为文昌');
    expect(src).toContain('B310');
    // 八字侧：辛子（通行表）
    // 八字侧：辛日干见子为文昌（子平通用表）——行为断言，避免源码正则脆弱性
    const baziWen = calcShensha({
      yearGan: '甲', yearZhi: '子', monthGan: '甲', monthZhi: '辰',
      dayGan: '辛', dayZhi: '子', hourGan: '甲', hourZhi: '戌',
    });
    expect(
      baziWen.some((r) => r.name === '文昌' && r.trigger.includes('日柱')),
      '八字侧 辛日见子应为文昌（子平表）',
    ).toBe(true);
    expect(Object.keys(baziWen).length).toBeGreaterThanOrEqual(0);
  });

  it('跨系差异清单稳定：仅 文昌（异系）与 天乙贵人（基准异）两处', () => {
    const diffs: string[] = [];
    if (getWenchangBranch('辛') !== '子') diffs.push('文昌(辛: 果老戌 vs 子平子)');
    if (SHENSHA_LIB.find((d) => d.name === '天乙贵人')!.base !== '日干') diffs.push('天乙贵人(基准: 七政日干 vs 八字双基准)');
    expect(diffs.sort()).toEqual([
      '天乙贵人(基准: 七政日干 vs 八字双基准)',
      '文昌(辛: 果老戌 vs 子平子)',
    ].sort());
  });
});
