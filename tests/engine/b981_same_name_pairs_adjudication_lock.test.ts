/**
 * B981 永久测试：宫层↔目录「同名星」五对裁定锁
 *
 * 背景（B980 后余项：宫层有·目录无的「同名异系」候选）：逐个对拍实际规则，裁定为两类 ——
 *
 * **A. 用字差异（同表同规则 → 应视为同一星，仅名称不同）**
 *   ① **月杀（宫层）↔ 月煞（lib x027）**：同表（寅午戌→丑 / 亥卯未→戌 / 申子辰→未 / 巳酉丑→辰）。
 *   ② **的杀（宫层）↔ 的煞（lib x026）**：同表（子午卯酉→巳 / 寅申巳亥→酉 / 辰戌丑未→丑；
 *      宫层张果的杀诗与 lib《三命通会》主文口径一致）；lib 另含**日支**基准（双基准，较宫层宽）。
 *
 * **B. 同名异源（规则不同 → 两说并存，不合并）**
 *   ③ **解神（宫层，月支表）↔ 天解 / 地解（lib，年支系）**：前者月系、后者年支系（B966 已落表）。
 *   ④ **大煞（宫层，果老系）↔ 大杀（lib x062，协纪三合旺位）**：**B918 已登记同名异源**。
 *   ⑤ **唐符（宫层，年干表）↔ 飞刃（lib x022，日干冲羊刃）**：**B944 已登记**——位表逐位相同、
 *      基准不同（年干 vs 日干），属同名异源并存。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { calcShensha } from '../../src/engine/bazi/shensha_calc.ts';
import { calculatePalaceShensha } from '../../src/engine/bazi/bazi_engine.ts';
import { SHENSHA_LIB } from '../../src/engine/bazi/shensha_lib.ts';
import { BRANCHES } from '../../src/engine/constants.ts';

const read = (p: string) => readFileSync(new URL('../../' + p, import.meta.url), 'utf8');

const DISHA: Record<string, string> = {
  子: '巳', 午: '巳', 卯: '巳', 酉: '巳',
  寅: '酉', 申: '酉', 巳: '酉', 亥: '酉',
  辰: '丑', 戌: '丑', 丑: '丑', 未: '丑',
};
const YUESHA: Record<string, string> = {
  寅: '丑', 卯: '戌', 辰: '未', 巳: '辰', 午: '丑', 未: '戌',
  申: '未', 酉: '辰', 戌: '丑', 亥: '戌', 子: '未', 丑: '辰',
};

describe('B981 A 用字差异（同表同规则）', () => {
  it('① 月杀（宫层）≡ 月煞（lib）：12 月支逐位同表', () => {
    for (const mz of BRANCHES) {
      const target = YUESHA[mz];
      const palace = calculatePalaceShensha(target, '子', '子', '甲', '甲', mz, '戌');
      expect(palace.includes('月杀'), `宫层 月杀 月${mz} → ${target}`).toBe(true);
      const lib = calcShensha({
        yearGan: '甲', yearZhi: '子', monthGan: '甲', monthZhi: mz,
        dayGan: '甲', dayZhi: '子', hourGan: '甲', hourZhi: target,
      }).some((r) => r.name === '月煞' && r.trigger.includes('时柱'));
      expect(lib, `lib 月煞 月${mz} → ${target}`).toBe(true);
    }
    // 两名称在各自面各表一处（用字差异，非同表双推）
    expect(SHENSHA_LIB.find((d) => d.name === '月煞')).toBeTruthy();
    expect(SHENSHA_LIB.find((d) => d.name === '月杀')).toBeUndefined();
  });

  it('② 的杀（宫层）≡ 的煞（lib）：三组表逐位一致（宫层年支；lib 含日支双基准）', () => {
    for (let i = 0; i < 12; i++) {
      const yz = BRANCHES[i];
      const target = DISHA[yz];
      expect(
        calculatePalaceShensha(target, yz, '子', '甲', '甲', '辰', '戌').includes('的杀'),
        `宫层 的杀 年${yz} → ${target}`,
      ).toBe(true);
      const lib = calcShensha({
        yearGan: '甲', yearZhi: yz, monthGan: '甲', monthZhi: '辰',
        dayGan: '甲', dayZhi: '子', hourGan: '甲', hourZhi: target,
      }).some((r) => r.name === '的煞' && r.trigger.includes('时柱'));
      expect(lib, `lib 的煞 年${yz} → ${target}`).toBe(true);
    }
    // lib 条为双基准；宫层为年支单基准（宽窄差异已在案）
    const def = SHENSHA_LIB.find((d) => d.name === '的煞')!;
    expect(def.base).toBe('年支·日支');
    expect(def.meaning).toContain('破禄');
  });
});

describe('B981 B 同名异源（并存不合并）', () => {
  it('③ 解神（宫层月系）与 天解/地解（lib 年支系）规则不同', () => {
    const eng = read('src/engine/bazi/bazi_engine.ts');
    expect(eng).toContain('jieshenMap'); // 月支表（月系解神）
    expect(eng).toContain('if (idx === (10 - yIdx + 12) % 12) list.push("天解")'); // 年支系（B966 对齐后由 custom 落表）
    expect(SHENSHA_LIB.find((d) => d.name === '天解')!.method).toBe('custom:tianjie');
    expect(SHENSHA_LIB.find((d) => d.name === '地解')!.method).toBe('custom:dijie');
    expect(SHENSHA_LIB.find((d) => d.name === '解神')).toBeUndefined(); // 月系解神未入目录（同名异系）
  });

  it('④ 大煞（宫层果老系）与 大杀（lib 协纪三合旺位）同名异源（B918 在案）', () => {
    const def = SHENSHA_LIB.find((d) => d.name === '大杀')!;
    expect(def.method).toBe('custom:dasha');
    expect(def.meaning).toContain('同名异源');
    const eng = read('src/engine/bazi/bazi_engine.ts');
    expect(eng).toContain('大煞即飞廉'); // 宫层果老系注记
  });

  it('⑤ 唐符（宫层年干）与 飞刃（lib 日干冲羊刃）位表同位、基准异（B944 在案）', () => {
    const def = SHENSHA_LIB.find((d) => d.name === '飞刃')!;
    expect(def.base).toBe('日干');
    // 宫层唐符为年干系：年干甲 → 酉
    expect(calculatePalaceShensha('酉', '子', '子', '甲', '甲', '辰', '戌')).toContain('唐符');
    expect(calculatePalaceShensha('酉', '子', '子', '甲', '乙', '辰', '戌')).not.toContain('唐符');
  });
});
