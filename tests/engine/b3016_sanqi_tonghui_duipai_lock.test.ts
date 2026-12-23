/**
 * B3016 锁：三命通会「论三奇」（L584-586）对拍 sanqi 实装补注（A 方向通会续扫）
 *
 * 语料锚（《三命通会》docs/gj/sanming_tonghui.html 纯文本行号）：
 * - L585 珞琭子贵人干德论证+「三奇要顺布不欲倒乱 如乙丙丁甲戊庚天干年月日时顺布为吉」
 *   +广录异说「秀气上达反为贵似又不论顺逆」（异说登记不混）。
 * - L586 主文：「凡命遇三奇主人精神异常襟怀卓越好奇尚大博学多能 带天乙贵者勲业超群
 *   带天月二德者防灾不犯 带六仪者才智出类 带三合入局者国家柱石 带官符劫煞者器识宏远
 *   带空亡生旺者脱尘离俗富贵不淫威武不屈 值元辰咸池冲破天罗地网者为无用
 *   论三奇太岁不带而月日时带者孤独」+诗诀五首（乙丙丁神童及第/甲戊庚长生两府名/
 *   无禄无马财中蓄积/三奇须重逢贵/癸壬辛名仙多诞/顺布生复生金殿玉阶）。
 *
 * 对拍定谳（诚实化）：
 * - 顺布义已实装无缺口：sanqiHit triples=[年月日,月日时] 覆盖全部相邻三连顺布窗口，
 *   与「年月日时顺布为吉」一致（L585）。
 * - 「太岁不带而月日时带者孤独」无独立煞名目（通会原文仅散句）→**不立新条**（红线：
 *   规则必须真实不得臆造名目），以 n017/n039/n040 meaning 尾补注记承载（本批）。
 * - 诗诀吉凶叠加（带禄马/长生/贵）属组合语义报告层，不机判不改分——注记面承载。
 */
import { describe, it, expect } from 'vitest';
import { calcShensha, type ShenshaCalcInput } from '../../src/engine/bazi/shensha_calc';
import { SHENSHA_LIB } from '../../src/engine/bazi/shensha_lib';

const mk = (yg: string, mg: string, dg: string, hg: string): ShenshaCalcInput =>
  ({ yearGan: yg, yearZhi: '子', monthGan: mg, monthZhi: '寅', dayGan: dg, dayZhi: '子', hourGan: hg, hourZhi: '子' } as ShenshaCalcInput);

const ids = (r: { id: string }[]) => r.map((x) => x.id);

describe('B3016 三奇顺布义对拍（L585）', () => {
  it('年月日顺布乙丙丁→n017 命中（顺布为吉主口径）', () => {
    expect(ids(calcShensha(mk('乙', '丙', '丁', '甲')))).toContain('n017');
  });
  it('月日时顺布甲戊庚→n039 命中（三连第二窗口）', () => {
    expect(ids(calcShensha(mk('丁', '甲', '戊', '庚')))).toContain('n039');
  });
  it('倒乱（乙丁丙）不命中（三奇要顺布不欲倒乱）', () => {
    const r = ids(calcShensha(mk('乙', '丁', '丙', '甲')));
    expect(r).not.toContain('n017');
  });
});

describe('B3016 通会吉凶注记落库（L586，不立新条红线）', () => {
  const anchor = '太岁（年干）不带而月日时带者孤独';
  it('n017/n039/n040 meaning 均含通会太岁不带孤独注+吉凶叠加注', () => {
    for (const id of ['n017', 'n039', 'n040']) {
      const def = SHENSHA_LIB.find((e) => e.id === id);
      expect(def, id).toBeDefined();
      expect(def!.meaning, id).toContain(anchor);
      expect(def!.meaning, id).toContain('带天乙贵勲业超群');
      expect(def!.meaning, id).toContain('值元辰咸池冲破天罗地网者无用');
      expect(def!.meaning, id).toContain('B3016 对拍补注');
    }
  });

  it('不立新条：库内无「三奇失位/孤独」独立条（臆造名目红线）', () => {
    expect(SHENSHA_LIB.some((e) => e.name.includes('三奇失位'))).toBe(false);
    expect(SHENSHA_LIB.filter((e) => e.name.includes('三奇')).length).toBe(3);
  });

  it('库快照演进对齐（B3016 时点 366/101/7/258 → B3254 现值 376/101/7/268；B3009-B3028 后续批次落表）', () => {
    expect(SHENSHA_LIB.length).toBe(376); // B3254 对齐：366→376
    expect(SHENSHA_LIB.filter((e) => e.method === 'na').length).toBe(101);
    expect(SHENSHA_LIB.filter((e) => e.method.startsWith('alias:')).length).toBe(7);
    expect(SHENSHA_LIB.filter((e) => e.method !== 'na' && !e.method.startsWith('alias:')).length).toBe(268); // B3254 对齐：258→268
  });
});
