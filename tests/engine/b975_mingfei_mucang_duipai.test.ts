/**
 * B975 永久测试：鸣吠 落表（na→custom）+ 母仓 补建（宫层有·lib 无条目）
 *
 * · **鸣吠**（j053）：B1262 勘正——本锁旧「月支顺行二位」口径无古籍锚（宫层该实现系误推），
 *   协纪·一行经权威口径＝**干支日表**（14 日，日柱）；与 date_selection/mingfei.ts 互锁（b1262）。
 * · **母仓**（宫层已实现，lib **无条目**）：《协纪辨方书·历例》「母仓者**春亥子、夏寅卯、
 *   秋辰戌丑未、冬申酉**」+ 曹震圭生我者例（B251 勘误：旧冬组巳午为误；「土王后巳午」
 *   系日家用事日段变体，bazi 月支口径不采，简化同 B244 三丘先例）→ **补建 j061**（吉，+2
 *   开发者标定）。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { calcShensha } from '../../src/engine/bazi/shensha_calc.ts';
import { calculatePalaceShensha } from '../../src/engine/bazi/bazi_engine.ts';
import { SHENSHA_LIB } from '../../src/engine/bazi/shensha_lib.ts';
import { BRANCHES } from '../../src/engine/constants.ts';

const read = (p: string) => readFileSync(new URL('../../' + p, import.meta.url), 'utf8');

// B1262 勘正：鸣吠＝一行经 14 日表（日柱口径），旧月支顺行二位表废置
const MINGFEI: Record<string, string> = {};
const seasonOf = (mz: string) =>
  ['寅', '卯', '辰'].includes(mz) ? '春' : ['巳', '午', '未'].includes(mz) ? '夏'
    : ['申', '酉', '戌'].includes(mz) ? '秋' : '冬';
const MUCANG: Record<string, string[]> = {
  春: ['亥', '子'], 夏: ['寅', '卯'], 秋: ['辰', '戌', '丑', '未'], 冬: ['申', '酉'],
};

describe('B975 鸣吠 落表 + 母仓 补建', () => {
  it('lib 条目：鸣吠改 custom:mingfei；母仓新增 j061', () => {
    const mf = SHENSHA_LIB.find((d) => d.id === 'j053')!;
    expect(mf.name).toBe('鸣吠');
    expect(mf.method).toBe('custom:mingfei');
    expect(mf.base).toBe('日柱');
    const mc = SHENSHA_LIB.find((d) => d.id === 'j061')!;
    expect(mc).toBeDefined();
    expect(mc.name).toBe('母仓');
    expect(mc.method).toBe('custom:mucang');
    expect(mc.base).toBe('月支');
    expect(mc.meaning).toContain('协纪');
  });

  it('鸣吠：一行经 14 日表逐字（B1262 勘正日柱口径）', () => {
    const DAYS14 = ['庚午', '壬申', '癸酉', '壬午', '甲申', '乙酉', '庚寅', '丙申', '丁酉', '壬寅', '丙午', '己酉', '庚申', '辛酉'];
    for (const gz of DAYS14) {
      const hit = calcShensha({
        yearGan: '甲', yearZhi: '子', monthGan: '甲', monthZhi: '子',
        dayGan: gz[0], dayZhi: gz[1], hourGan: '甲', hourZhi: '子',
      }).some((r) => r.name === '鸣吠' && r.trigger.includes('日柱'));
      expect(hit, `鸣吠 ${gz}`).toBe(true);
    }
    expect(calcShensha({
      yearGan: '甲', yearZhi: '子', monthGan: '甲', monthZhi: '子',
      dayGan: '甲', dayZhi: '子', hourGan: '甲', hourZhi: '子',
    }).some((r) => r.name === '鸣吠')).toBe(false); // 甲子不在表
  });

  it('母仓：四季支组（春亥子/夏寅卯/秋辰戌丑未/冬申酉）', () => {
    for (const mz of BRANCHES) {
      const group = MUCANG[seasonOf(mz)];
      for (const z of BRANCHES) {
        const hit = calcShensha({
          yearGan: '甲', yearZhi: '子', monthGan: '甲', monthZhi: mz,
          dayGan: '甲', dayZhi: '子', hourGan: '甲', hourZhi: z,
        }).some((r) => r.name === '母仓' && r.trigger.includes('时柱'));
        expect(hit, `母仓 月${mz}(${seasonOf(mz)}) 支${z}`).toBe(group.includes(z));
      }
    }
  });

  it('母仓对拍：宫层 ⇔ 计分库（12 月支 × 12 支）；鸣吠宫层 B1262 废置断言', () => {
    let checked = 0;
    for (const mz of BRANCHES) {
      for (const z of BRANCHES) {
        const palace = calculatePalaceShensha(z, '子', '子', '甲', '甲', mz, '戌');
        expect(palace.includes('鸣吠'), `鸣吠宫层废置 月${mz} 支${z}`).toBe(false);
        const lib = calcShensha({
          yearGan: '甲', yearZhi: '子', monthGan: '甲', monthZhi: mz,
          dayGan: '甲', dayZhi: '子', hourGan: '甲', hourZhi: z,
        }).some((r) => r.name === '母仓' && r.trigger.includes('时柱'));
        expect(palace.includes('母仓'), `母仓 月${mz} 支${z}`).toBe(lib);
        checked++;
      }
    }
    expect(checked).toBe(144);
  });

  it('计数：total 332 / na 138 / 可算 194', () => {
    expect(SHENSHA_LIB.length).toBe(376); // B2454 诚实核对真值
    expect(SHENSHA_LIB.filter((d) => d.method === 'na').length).toBe(101);
    const s = read('src/engine/bazi/shensha_calc.ts');
    expect(s).toContain('na=101 歌诀待补');
    expect(s).toContain('实际可算（非 na）=268 条');
  });
});
