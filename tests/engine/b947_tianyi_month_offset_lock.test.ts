/**
 * B947 永久测试：天医 同名异系并存锁（B628；纠本批一次误改）
 *
 * 审计起点（全星种扫描余项第 3 项「月系星表对拍」）：天医在显示面与计分库逐月不一致 ——
 *   - 柱层 `tianyiMedMap2` / 宫层 `tianyiMedMap`：**协纪·历例**「正月起戌顺行十二辰」
 *     （寅月→戌）→ 属**果老流年月神系**（B239/B246 已裁定，守门见
 *     `tests/engine/bazi_guolao_liunian_duipai.test.ts` 月神八条对拍）。
 *   - 计分库 j021：`offset:11:month`（**月支后一辰**，寅月→丑）→ 属**八字命理系**
 *     （B453 三源裁定：易卦网/八字派/阐微堂 + 通会通行文本）。
 *
 * **本批自纠**：曾按「三面一致」把 lib 改成协纪表（offset:8），随即被 `bazi_fude_deadcode_duipai`
 * 的天医断言拦截并回退；随后又试图把柱层/宫层改成八字系，被 `bazi_guolao_liunian_duipai`
 * 的月神对拍拦截。结论：**二者是同名异系（B628 不混装），各自表体正确，两说并存**，
 * 不得为追求表面一致互相覆盖 —— 本测试即固化该结论（双向锁 body 表 + 注记）。
 *
 * 同批对拍结论：月煞 / 天巫 / 福德 / 五富 / 血忌 显示面 ⇔ 计分库**逐月一致 ✓**
 * （此前扫描差值为探针方法学假阳性）。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import {
  calculatePillarShensha,
  calculatePalaceShensha,
} from '../../src/engine/bazi/bazi_engine.ts';
import { calcShensha } from '../../src/engine/bazi/shensha_calc.ts';
import { SHENSHA_LIB } from '../../src/engine/bazi/shensha_lib.ts';
import { BRANCHES } from '../../src/engine/constants.ts';

/** 协纪历例系（果老流年月神）：正月起戌顺行 */
const XIEJI_TABLE: Record<string, string> = {
  寅: '戌', 卯: '亥', 辰: '子', 巳: '丑', 午: '寅', 未: '卯',
  申: '辰', 酉: '巳', 戌: '午', 亥: '未', 子: '申', 丑: '酉',
};
/** 八字系（B453）：月支后一辰 */
const BAZI_TABLE: Record<string, string> = {
  寅: '丑', 卯: '寅', 辰: '卯', 巳: '辰', 午: '巳', 未: '午',
  申: '未', 酉: '申', 戌: '酉', 亥: '戌', 子: '亥', 丑: '子',
};

const byName = (arr: string[], name: string) => arr.includes(name);

describe('B947 天医 同名异系并存', () => {
  it('计分库 j021 保持 B453 八字系口径（offset:11:month = 月支后一辰）', () => {
    const def = SHENSHA_LIB.find((d) => d.id === 'j021')!;
    expect(def.name).toBe('天医');
    expect(def.method).toBe('offset:11:month');
  });

  it('柱层/宫层保持 B246/B239 果老月神系口径（协纪历例：正月起戌顺行）', () => {
    const src = readFileSync(new URL('../../src/engine/bazi/bazi_engine.ts', import.meta.url), 'utf8');
    expect(src).toContain('"寅": "戌", "卯": "亥", "辰": "子", "巳": "丑"');
    // 两处（柱层 tianyiMedMap2 / 宫层 tianyiMedMap）均须带同名异系注记
    expect(src.match(/同名异表/g)?.length ?? 0).toBeGreaterThanOrEqual(1);
    expect(src).toContain('同名异系');
  });

  it('两系各自逐月自洽：果老月神系 12 月（柱层 ⇔ 宫层）＝协纪表', () => {
    for (const monthZhi of BRANCHES) {
      const expectZhi = XIEJI_TABLE[monthZhi];
      const p = BRANCHES.filter((z) => byName(calculatePillarShensha(z, '子', '午', '甲', '甲', monthZhi), '天医'));
      const g = BRANCHES.filter((z) => byName(calculatePalaceShensha(z, '子', '午', '甲', '甲', monthZhi, '戌'), '天医'));
      expect(p, `柱层 月${monthZhi}`).toEqual([expectZhi]);
      expect(g, `宫层 月${monthZhi}`).toEqual([expectZhi]);
    }
  });

  it('八字系逐月自洽：计分库 12 月 ＝ 月支后一辰（B453）', () => {
    for (const monthZhi of BRANCHES) {
      const lib = BRANCHES.filter((z) =>
        calcShensha({
          yearGan: '甲', yearZhi: z, monthGan: '甲', monthZhi,
          dayGan: '甲', dayZhi: '午', hourGan: '甲', hourZhi: '戌',
        }).some((r) => r.name === '天医' && r.trigger.includes('年柱')));
      expect(lib, `计分库 月${monthZhi}`).toEqual([BAZI_TABLE[monthZhi]]);
    }
  });

  it('B453 守门复核：寅月日柱丑（八字系）计分命中，戌柱不命中', () => {
    const hit = calcShensha({
      yearGan: '甲', yearZhi: '子', monthGan: '甲', monthZhi: '寅',
      dayGan: '甲', dayZhi: '丑', hourGan: '甲', hourZhi: '戌',
    });
    expect(hit.some((r) => r.name === '天医' && r.trigger.includes('日柱'))).toBe(true);
    const miss = calcShensha({
      yearGan: '甲', yearZhi: '子', monthGan: '甲', monthZhi: '寅',
      dayGan: '甲', dayZhi: '戌', hourGan: '甲', hourZhi: '戌',
    });
    expect(miss.some((r) => r.name === '天医' && r.trigger.includes('日柱'))).toBe(false);
  });
});
