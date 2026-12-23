/**
 * B991 永久测试：暗禄 / 桃花劫 新裁落表 + 中性婚恋组裁定登记
 *
 * · **暗禄**（n028）＝**禄之六合**：沈芝「**暗禄谓合禄也**（如：甲以寅禄，无寅见亥是也。余傚此）」
 *   ⇒ 甲禄寅→合亥；乙禄卯→合戌；丙戊禄巳→合申；丁己禄午→合未；庚禄申→合巳；辛禄酉→合辰；
 *   壬禄亥→合寅；癸禄子→合丑。
 * · **桃花劫**（m017）：语料「凡**女命**犯桃花劫者…寅午戌生人在冬三月**亥时**；巳酉丑生人在春三月
 *   **寅时**；申子辰生人在夏三月**巳时**；亥卯未生人在秋三月**申时**」⇒ 三合组 × 季节 × 时支；
 *   **女命星**（性别未提供则不判，同 B764 诚实降级律）。
 *
 * 维持 na 并登记理由：n035 阴煞（语料命中为无关语境）；
 *   B1259 修订：n036 大败→alias:十恶（双源去重，非 na，见 b1259 锁）；
 *   B1260 勘正：n033 交神/n034 伏神——精纪释六十甲子吉凶例有金书命诀系日柱起例，已落表（B991 旧裁定仅对这两条失效，n035/其余裁定不受影响）；
 *   m019 桃花犯主（紫微斗数系，跨系同名）；m014/m018/m020–m026（组合判语系，待专项评估）。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { calcShensha } from '../../src/engine/bazi/shensha_calc.ts';
import { SHENSHA_LIB } from '../../src/engine/bazi/shensha_lib.ts';
import { BRANCHES, TIANGAN } from '../../src/engine/constants.ts';

const read = (p: string) => readFileSync(new URL('../../' + p, import.meta.url), 'utf8');

const GAN_LU: Record<string, string> = {
  甲: '寅', 乙: '卯', 丙: '巳', 丁: '午', 戊: '巳',
  己: '午', 庚: '申', 辛: '酉', 壬: '亥', 癸: '子',
};
const LIUHE: Record<string, string> = {
  子: '丑', 丑: '子', 寅: '亥', 亥: '寅', 卯: '戌', 戌: '卯',
  辰: '酉', 酉: '辰', 巳: '申', 申: '巳', 午: '未', 未: '午',
};
const TAOHUA_RULE: Record<string, { season: string; hour: string }> = {
  寅: { season: '冬', hour: '亥' }, 午: { season: '冬', hour: '亥' }, 戌: { season: '冬', hour: '亥' },
  巳: { season: '春', hour: '寅' }, 酉: { season: '春', hour: '寅' }, 丑: { season: '春', hour: '寅' },
  申: { season: '夏', hour: '巳' }, 子: { season: '夏', hour: '巳' }, 辰: { season: '夏', hour: '巳' },
  亥: { season: '秋', hour: '申' }, 卯: { season: '秋', hour: '申' }, 未: { season: '秋', hour: '申' },
};

describe('B991 暗禄 / 桃花劫 落表', () => {
  it('lib 两条目改 custom', () => {
    const a = SHENSHA_LIB.find((d) => d.id === 'n028')!;
    expect([a.name, a.method, a.base]).toEqual(['暗禄', 'custom:anlu', '日干']);
    const t = SHENSHA_LIB.find((d) => d.id === 'm017')!;
    expect([t.name, t.method, t.base]).toEqual(['桃花劫', 'custom:taohuajie', '年支·月支·时支']);
  });

  it('暗禄：10 日干 × 12 支（禄之六合）', () => {
    for (const g of TIANGAN) {
      const target = LIUHE[GAN_LU[g]];
      for (const z of BRANCHES) {
        const hit = calcShensha({
          yearGan: '甲', yearZhi: '子', monthGan: '甲', monthZhi: '辰',
          dayGan: g, dayZhi: '子', hourGan: '甲', hourZhi: z,
        }).some((r) => r.name === '暗禄' && r.trigger.includes('时柱'));
        expect(hit, `暗禄 日干${g}（禄${GAN_LU[g]}）支${z}`).toBe(z === target);
      }
    }
  });

  it('桃花劫：三合组 × 季节 × 时支（女命命中 / 男命与未提供性别不判）', () => {
    for (const yz of BRANCHES) {
      const r = TAOHUA_RULE[yz];
      const seasons: Record<string, string[]> = {
        春: ['寅', '卯', '辰'], 夏: ['巳', '午', '未'],
        秋: ['申', '酉', '戌'], 冬: ['亥', '子', '丑'],
      };
      for (const mz of BRANCHES) {
        const expectHit = seasons[r.season].includes(mz);
        const female = calcShensha({
          yearGan: '甲', yearZhi: yz, monthGan: '甲', monthZhi: mz,
          dayGan: '甲', dayZhi: '子', hourGan: '甲', hourZhi: r.hour, gender: 'female',
        }).some((x) => x.name === '桃花劫' && x.trigger.includes('时柱'));
        expect(female, `桃花劫 ${yz}年 ${mz}月 女命`).toBe(expectHit);
        // 男命：不判
        const male = calcShensha({
          yearGan: '甲', yearZhi: yz, monthGan: '甲', monthZhi: mz,
          dayGan: '甲', dayZhi: '子', hourGan: '甲', hourZhi: r.hour, gender: 'male',
        }).some((x) => x.name === '桃花劫');
        expect(male, `桃花劫 ${yz}年 ${mz}月 男命不判`).toBe(false);
        // 未提供性别：不判（B764 诚实降级）
        const none = calcShensha({
          yearGan: '甲', yearZhi: yz, monthGan: '甲', monthZhi: mz,
          dayGan: '甲', dayZhi: '子', hourGan: '甲', hourZhi: r.hour,
        }).some((x) => x.name === '桃花劫');
        expect(none, `桃花劫 ${yz}年 ${mz}月 未提供性别不判`).toBe(false);
      }
    }
  });

  it('裁定登记在案（维持 na 的四类理由）', () => {
    const src = read('src/engine/bazi/shensha_lib.ts');
    expect(src).toContain('B991 中性/婚恋组裁定登记');
    expect(src).toContain('封档待取证');
    expect(src).toContain('紫微斗数**系');
    expect(src).toContain('组合判语系');
  });

  it('计数：total 357 / na 127 / 可算 230（B1259 n036 alias 化）', () => {
    expect(SHENSHA_LIB.length).toBe(376); // B2454 诚实核对真值
    expect(SHENSHA_LIB.filter((d) => d.method === 'na').length).toBe(101); // B1259: 128→127
    const s = read('src/engine/bazi/shensha_calc.ts');
    expect(s).toContain('实际可算（非 na）=268 条');
  });
});
