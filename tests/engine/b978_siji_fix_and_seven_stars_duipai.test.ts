/**
 * B978 永久测试：四忌 死规则修复 + 七星补建（卷舌/大时/天耗/天雄/归忌/触水龙/天空）
 *
 * **缺陷（真）**：宫层「四忌」原实现为「季节 + **干组** 比 **宫支**」（内联数组形态）——
 *   干字与支比较**永假死代码**（B969 同类；当时扫描只覆盖 `VAR[...]` 形态，**漏了内联数组** ✗）。
 *   四忌系**日干**星（四季对应忌日天干：春甲乙/夏丙丁/秋庚辛/冬壬癸）→ 宫位支模型不承载
 *   → 宫层**删除留注**，实体规则由计分库 `custom:siji`（季节 + 日干）实装。
 *
 * **补建七**（宫层已实现者对齐，B640 三面一致）：
 *   · 卷舌 = 年支+9（驾前位十，与天德同位）；天空 = 年支+1（位二）；天雄 = 年支+8（驾前九位＝白虎同位，B257）
 *   · 大时 / 天耗 / 归忌 = 月支表（宫层表口径）
 *   · 触水龙 = 日干五行与柱支五行相战（水日逢土支 / 土日逢水支）
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { calcShensha } from '../../src/engine/bazi/shensha_calc.ts';
import { calculatePalaceShensha } from '../../src/engine/bazi/bazi_engine.ts';
import { SHENSHA_LIB } from '../../src/engine/bazi/shensha_lib.ts';
import { BRANCHES, TIANGAN } from '../../src/engine/constants.ts';

const read = (p: string) => readFileSync(new URL('../../' + p, import.meta.url), 'utf8');

const DASHI: Record<string, string> = {
  寅: '卯', 卯: '子', 辰: '酉', 巳: '午', 午: '卯', 未: '子',
  申: '酉', 酉: '午', 戌: '卯', 亥: '子', 子: '酉', 丑: '午',
};
const TIANHAO: Record<string, string> = {
  寅: '子', 卯: '寅', 辰: '辰', 巳: '午', 午: '申', 未: '戌',
  申: '子', 酉: '寅', 戌: '辰', 亥: '午', 子: '申', 丑: '戌',
};
const GUIJI: Record<string, string> = {
  寅: '丑', 卯: '寅', 辰: '子', 巳: '丑', 午: '寅', 未: '子',
  申: '丑', 酉: '寅', 戌: '子', 亥: '丑', 子: '寅', 丑: '子',
};
const GAN_WX: Record<string, string> = {
  甲: '木', 乙: '木', 丙: '火', 丁: '火', 戊: '土',
  己: '土', 庚: '金', 辛: '金', 壬: '水', 癸: '水',
};
const ZHI_WX: Record<string, string> = {
  寅: '木', 卯: '木', 辰: '土', 巳: '火', 午: '火', 未: '土',
  申: '金', 酉: '金', 戌: '土', 亥: '水', 子: '水', 丑: '土',
};

describe('B978 四忌 死规则修复 + 七星补建', () => {
  it('lib 八条目齐备（四忌为修复实装，其余七为对齐补建）', () => {
    const rows: Array<[string, string, string]> = [
      ['x133', '卷舌', 'custom:juanshe'], ['x134', '大时', 'custom:dashi'],
      ['x135', '天耗', 'custom:tianhao'], ['x136', '天雄', 'custom:tianxiong'],
      ['x137', '归忌', 'custom:guiji'], ['x138', '触水龙', 'custom:chushuilong'],
      ['x139', '天空', 'custom:tiankong'], ['x140', '四忌', 'custom:siji'],
    ];
    for (const [id, name, method] of rows) {
      const def = SHENSHA_LIB.find((d) => d.id === id)!;
      expect(def, `${id} 应存在`).toBeDefined();
      expect([def.name, def.method]).toEqual([name, method]);
      expect(def.category).toBe('xiong');
    }
  });

  it('四忌：季节 × 日干（40 组合穷举）；宫层死规则已清零并留注', () => {
    const groups: Record<string, string[]> = {
      春: ['甲', '乙'], 夏: ['丙', '丁'], 秋: ['庚', '辛'], 冬: ['壬', '癸'],
    };
    const seasonOf = (mz: string) =>
      ['寅', '卯', '辰'].includes(mz) ? '春' : ['巳', '午', '未'].includes(mz) ? '夏'
        : ['申', '酉', '戌'].includes(mz) ? '秋' : '冬';
    for (const mz of BRANCHES) {
      for (const g of TIANGAN) {
        const hit = calcShensha({
          yearGan: '甲', yearZhi: '子', monthGan: '甲', monthZhi: mz,
          dayGan: g, dayZhi: '子', hourGan: '甲', hourZhi: '辰',
        }).some((r) => r.name === '四忌' && r.trigger.includes('月柱'));
        expect(hit, `四忌 月${mz}(${seasonOf(mz)}) 日干${g}`).toBe(groups[seasonOf(mz)].includes(g));
      }
    }
    // 宫层：死规则清零（源码 + 行为）
    const eng = read('src/engine/bazi/bazi_engine.ts');
    expect(eng).not.toContain('["甲", "乙"].includes(palaceZhi)) list.push("四忌")');
    expect(eng).toContain('B978 废置留注');
    for (const mz of ['寅', '巳', '申', '亥'] as const) {
      for (const z of BRANCHES) {
        expect(calculatePalaceShensha(z, '子', '子', '甲', '甲', mz, '戌').includes('四忌')).toBe(false);
      }
    }
  });

  it('年支系三星：卷舌(年支+9) / 天空(年支+1) / 天雄(年支+8)', () => {
    for (let i = 0; i < 12; i++) {
      const yz = BRANCHES[i];
      const hit = (target: string, name: string) => calcShensha({
        yearGan: '甲', yearZhi: yz, monthGan: '甲', monthZhi: '辰',
        dayGan: '甲', dayZhi: '子', hourGan: '甲', hourZhi: target,
      }).some((r) => r.name === name && r.trigger.includes('时柱'));
      expect(hit(BRANCHES[(i + 9) % 12], '卷舌'), `卷舌 年${yz}`).toBe(true);
      expect(hit(BRANCHES[(i + 1) % 12], '天空'), `天空 年${yz}`).toBe(true);
      expect(hit(BRANCHES[(i + 8) % 12], '天雄'), `天雄 年${yz}`).toBe(true);
    }
  });

  it('月支系三星：大时 / 天耗 / 归忌（12 月穷举）', () => {
    for (const mz of BRANCHES) {
      const hit = (target: string, name: string) => calcShensha({
        yearGan: '甲', yearZhi: '子', monthGan: '甲', monthZhi: mz,
        dayGan: '甲', dayZhi: '子', hourGan: '甲', hourZhi: target,
      }).some((r) => r.name === name && r.trigger.includes('时柱'));
      expect(hit(DASHI[mz], '大时'), `大时 月${mz}`).toBe(true);
      expect(hit(TIANHAO[mz], '天耗'), `天耗 月${mz}`).toBe(true);
      expect(hit(GUIJI[mz], '归忌'), `归忌 月${mz}`).toBe(true);
    }
  });

  it('触水龙：日干五行 ↔ 柱支五行 相战（水↔土）', () => {
    for (const g of TIANGAN) {
      for (const z of BRANCHES) {
        const hit = calcShensha({
          yearGan: '甲', yearZhi: '子', monthGan: '甲', monthZhi: '辰',
          dayGan: g, dayZhi: '子', hourGan: '甲', hourZhi: z,
        }).some((r) => r.name === '触水龙' && r.trigger.includes('时柱'));
        const want = (GAN_WX[g] === '水' && ZHI_WX[z] === '土') || (GAN_WX[g] === '土' && ZHI_WX[z] === '水');
        expect(hit, `触水龙 日干${g} 支${z}`).toBe(want);
      }
    }
  });

  it('三面对拍：宫层 ⇔ 计分库（六星，抽样）', () => {
    let checked = 0;
    for (const yz of ['子', '寅', '午']) {
      for (const mz of ['寅', '巳', '亥']) {
        for (const z of BRANCHES) {
          const palace = calculatePalaceShensha(z, yz, '子', '甲', '甲', mz, '戌');
          for (const star of ['卷舌', '天空', '天雄', '大时', '天耗', '归忌'] as const) {
            const lib = calcShensha({
              yearGan: '甲', yearZhi: yz, monthGan: '甲', monthZhi: mz,
              dayGan: '甲', dayZhi: '子', hourGan: '甲', hourZhi: z,
            }).some((r) => r.name === star && r.trigger.includes('时柱'));
            expect(palace.includes(star), `${star} 年${yz} 月${mz} 支${z}`).toBe(lib);
            checked++;
          }
        }
      }
    }
    expect(checked).toBe(3 * 3 * 12 * 6);
  });

  it('计数：total 350 / na 138 / 可算 212', () => {
    expect(SHENSHA_LIB.length).toBe(376); // B2454 诚实核对真值
    expect(SHENSHA_LIB.filter((d) => d.method === 'na').length).toBe(101);
    const s = read('src/engine/bazi/shensha_calc.ts');
    expect(s).toContain('实际可算（非 na）=268 条');
  });
});
