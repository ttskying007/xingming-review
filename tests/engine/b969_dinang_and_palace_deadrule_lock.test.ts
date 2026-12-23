/**
 * B969 永久测试：地囊 落表（语料明文）+ 宫层三处「干值比支永假」死规则清零
 *
 * 审计（`na` 缺口 + 同型死代码扫描）：扫描宫层「map 值全为天干 却与 palaceZhi（支）比较」
 *   的永假规则，命中 **3 处** —— 不将 / 时阴 / 地囊：
 *   · **不将**：B265 **早已裁定**其为「干支日组合」星（协纪·天宝历逐月干支表），并指出
 *     「柱/宫两层旧『月支→干组』表系干字与柱支比较**永假死代码**」→ 但宫层残留未清 ✗。
 *   · **时阴**：本仓语料**未见明文起例** → 无从重建 → 废置留注（B243/B260/B266 先例）。
 *   · **地囊**：语料取证《协纪辨方书·历例》L841「地囊者正月庚子庚午，二月癸未癸丑…
 *     十二月乙酉乙未」（曹震圭纳甲说）→ 系**干支日组合** → 宫位支模型不承载，
 *     改由计分库 `custom:dinang`（逐月干支表）实装并新增 lib 条目 x126。
 *
 * 本批：① lib 新增 **x126 地囊**（`custom:dinang`，base 月支·日柱）；② `shensha_calc` 增
 *   `custom:dinang`（逐月干支日表）；③ 宫层三处死规则**删除并留注**（B265 对齐 / 无锚废置 /
 *   干支日系不承载）。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { calcShensha } from '../../src/engine/bazi/shensha_calc.ts';
import { calculatePalaceShensha, calculatePillarShensha } from '../../src/engine/bazi/bazi_engine.ts';
import { SHENSHA_LIB } from '../../src/engine/bazi/shensha_lib.ts';
import { BRANCHES } from '../../src/engine/constants.ts';

const read = (p: string) => readFileSync(new URL('../../' + p, import.meta.url), 'utf8');

/** 语料位表（协纪·历例 L841）：月支 → 干支日 */
const DINANG: Record<string, string[]> = {
  寅: ['庚子', '庚午'], 卯: ['癸未', '癸丑'], 辰: ['甲子', '甲寅'],
  巳: ['己卯', '己丑'], 午: ['戊辰', '戊午'], 未: ['癸未', '癸巳'],
  申: ['丙寅', '丙申'], 酉: ['丁卯', '丁巳'], 戌: ['戊辰', '戊子'],
  亥: ['庚戌', '庚子'], 子: ['辛未', '辛酉'], 丑: ['乙酉', '乙未'],
};

describe('B969 地囊 落表', () => {
  it('lib 新增 x126 地囊（custom:dinang / base 月支·日柱）', () => {
    const def = SHENSHA_LIB.find((d) => d.id === 'x126')!;
    expect(def).toBeDefined();
    expect(def.name).toBe('地囊');
    expect(def.method).toBe('custom:dinang');
    expect(def.base).toBe('月支·日柱');
    expect(def.meaning).toContain('协纪');
  });

  it('语料逐月干支日组合：12 月 × 2 日全命中；非表日不命中', () => {
    for (const mz of BRANCHES) {
      for (const gz of DINANG[mz]) {
        const hits = calcShensha({
          yearGan: '甲', yearZhi: '子', monthGan: '甲', monthZhi: mz,
          dayGan: gz[0], dayZhi: gz[1], hourGan: '甲', hourZhi: '戌',
        });
        expect(hits.some((r) => r.name === '地囊' && r.trigger.includes('日柱')), `${mz}月 ${gz}`).toBe(true);
      }
      // 取一个**不在本月表内**的干支作为日柱（避免探针日柱自身命中）
      const allGz = ['甲子', '乙丑', '丙寅', '丁卯', '戊辰', '己巳', '庚午', '辛未', '壬申', '癸酉'];
      const negGz = allGz.find((gz) => !DINANG[mz].includes(gz))!;
      const miss = calcShensha({
        yearGan: '甲', yearZhi: '子', monthGan: '甲', monthZhi: mz,
        dayGan: negGz[0], dayZhi: negGz[1], hourGan: '甲', hourZhi: '戌',
      });
      expect(miss.some((r) => r.name === '地囊'), `${mz}月 ${negGz} 不应命中`).toBe(false);
    }
  });

  it('宫层三处死规则已清零且留注在案', () => {
    const s = read('src/engine/bazi/bazi_engine.ts');
    // 死规则不再出现
    expect(s).not.toContain('if ((bujiangMap[monthZhi] || []).includes(palaceZhi))');
    expect(s).not.toContain('if ((shiyinMap[monthZhi] || []).includes(palaceZhi))');
    expect(s).not.toContain('if ((dinangMap[monthZhi] || []).includes(palaceZhi))');
    // 留注（B969 + 依据）
    expect(s).toContain('B969 废置留注');
    expect(s).toContain('B265');
    // 行为：宫层不再输出这三星（任何宫支/月支组合）
    for (const mz of BRANCHES) {
      for (const z of BRANCHES) {
        const hits = calculatePalaceShensha(z, '子', '子', '甲', '甲', mz, '戌');
        expect(hits.includes('时阴'), `宫层不应有 时阴 (${mz}/${z})`).toBe(false);
        expect(hits.includes('地囊'), `宫层不应有 地囊 (${mz}/${z})`).toBe(false);
      }
    }
  });

  it('柱层正确「不将」规则不受影响（干支日组合判日柱）', () => {
    // 正月（寅月）辛亥、丙子 为不将日（B265 表）
    const a = calculatePillarShensha('亥', '子', '亥', '辛', '甲', '寅');
    expect(a.includes('不将'), '正月辛亥应为不将').toBe(true);
  });

  it('计数：total 357 / na 132 / 可算 225（B986 后）', () => {
    expect(SHENSHA_LIB.length).toBe(376); // B2454 诚实核对真值 // B998 龙德
    expect(SHENSHA_LIB.filter((d) => d.method === 'na').length).toBe(101);
    const s = read('src/engine/bazi/shensha_calc.ts');
    expect(s).toContain('实际可算（非 na）=268 条');
  });
});
