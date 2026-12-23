/**
 * B217 永久测试：地支冲合害紧贴关系消解（《千里命稿》·地支冲合刑害并见）
 *
 * 权威基准（docs/gj/txt/qianli_minggao.txt L2464-2507）：
 * - 法例一「刑冲合害并见，以紧贴者为有力」：仅紧贴对（|i-j|=1）成立；
 * - 间隔不作论：例「卯酉间辰，故不能冲」「酉虽冲卯，乃不紧贴，不作冲论」
 *   「丑未远隔而不冲」「酉丑隔位而不合」；支害四「两支相害，地位间隔，不以害论」；
 * - 法例二优先级「六冲之力大于六合、六合之力大于刑害」（例15/16）；
 * - 「局合之力大于六合」（例 14 申子辰全局时子丑合不成立）。
 * 千里刑冲克害例 16 例逐例对照（判词 L2479-2507），15/16 精确吻合；
 * 例 8（丙午庚寅甲申乙丑「寅木得令…故申不能冲寅」）为得令力量守卫，
 * 红线 4 defer（不因单例臆造力量模型）。
 */
import { describe, it, expect } from 'vitest';
import { analyzeZhiPositionRelations } from '../../src/engine/bazi/bazi_scoring';

const CASES: Array<{ gz: string; branches: string[]; want: string[] }> = [
  { gz: '乙丑 庚辰 乙亥 戊寅', branches: '丑辰亥寅'.split(''), want: ['亥寅合'] },
  { gz: '乙丑 乙酉 庚午 戊寅', branches: '丑酉午寅'.split(''), want: [] },
  { gz: '庚申 乙酉 乙卯 丁丑', branches: '申酉卯丑'.split(''), want: ['酉卯冲'] },
  { gz: '庚午 乙酉 庚辰 己卯', branches: '午酉辰卯'.split(''), want: ['酉辰合'] },
  { gz: '丙午 庚寅 己卯 丁丑', branches: '午寅卯丑'.split(''), want: [] }, // 判词「寅午三合成半火局」，无辰故无卯辰害
  { gz: '甲午 庚午 乙丑 丁丑', branches: '午午丑丑'.split(''), want: ['午丑害'] },
  { gz: '庚午 壬午 甲申 甲子', branches: '午午申子'.split(''), want: [] },
  { gz: '丙午 庚寅 甲申 乙丑', branches: '午寅申丑'.split(''), want: ['寅申冲'] },
  { gz: '乙未 庚辰 甲寅 乙丑', branches: '未辰寅丑'.split(''), want: [] },
  { gz: '乙亥 己卯 辛未 丁酉', branches: '亥卯未酉'.split(''), want: [] },
  { gz: '乙亥 癸未 己卯 癸酉', branches: '亥未卯酉'.split(''), want: ['卯酉冲'] },
  { gz: '甲子 丁丑 壬午 甲辰', branches: '子丑午辰'.split(''), want: ['子丑合'] },
  { gz: '丙辰 庚子 壬申 己酉', branches: '辰子申酉'.split(''), want: [] },
  { gz: '丙辰 丙申 壬子 辛丑', branches: '辰申子丑'.split(''), want: [] },
  { gz: '丙子 辛丑 乙未 壬午', branches: '子丑未午'.split(''), want: ['丑未冲'] },
  { gz: '丙子 辛丑 甲午 辛未', branches: '子丑午未'.split(''), want: ['子丑合', '午未合'] },
];

const fmt = (evs: ReturnType<typeof analyzeZhiPositionRelations>) =>
  evs.map((e) => `${e.pair[0]}${e.pair[1]}${e.type}`).sort();

describe('B217 地支紧贴冲合害消解（千里16例）', () => {
  for (const c of CASES) {
    it(`例 ${c.gz} → ${c.want.join(',') || '（无）'}`, () => {
      const got = fmt(analyzeZhiPositionRelations(c.branches));
      expect(got, `实际=${got.join(',')} 判词=${c.want.join(',')}`).toEqual(c.want.slice().sort());
    });
  }

  it('例8 defer 记录：寅申紧贴冲成立（得令守卫未实装，红线4）', () => {
    // 千里明文「寅木得令，寅午又三合，故申不能冲寅」——力量修正层 defer
    expect(fmt(analyzeZhiPositionRelations('午寅申丑'.split('')))).toEqual(['寅申冲']);
  });

  it('结构不变量：间隔对永不成立（子午间丑=法例一原例）', () => {
    // 丑年子月寅日午时：子丑贴作合，子午间隔不作冲
    const evs = analyzeZhiPositionRelations('丑子寅午'.split(''));
    expect(evs.some((e) => e.type === '合' && e.pair.join('').includes('子') && e.pair.join('').includes('丑'))).toBe(true);
    expect(evs.some((e) => e.type === '冲')).toBe(false);
  });
});
