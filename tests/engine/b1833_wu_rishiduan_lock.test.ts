import { describe, it, expect } from 'vitest';
import { assessWuRishiduan } from '../../src/engine/bazi/bazi_liushi_rishiduan';

/** B1833 六戊日十二时断实装锁（语料：三命通会卷七 L3391~L3645） */

type P = { gan: string; zhi: string };
const mk = (d: P, h: P, m: P, y: P = { gan: '壬', zhi: '子' }): P[] => [y, m, d, h];

describe('B1833 六戊日十二时断 assessWuRishiduan', () => {
  it('1.1 壬子时总纲：妻财俱旺（财旺生官局）', () => {
    const r = assessWuRishiduan(mk({ gan: '戊', zhi: '戌' }, { gan: '壬', zhi: '子' }, { gan: '壬', zhi: '戌' }), '戊', '戌', '壬', '子', '戌');
    expect(r).not.toBeNull();
    expect(r!.dayZhi).toBe('*');
    expect(r!.verdict).toContain('妻财俱旺');
  });

  it('1.2 壬子·戊子 寅卯月禄马朝元显贵', () => {
    const r = assessWuRishiduan(mk({ gan: '戊', zhi: '子' }, { gan: '壬', zhi: '子' }, { gan: '甲', zhi: '寅' }), '戊', '子', '壬', '子', '寅');
    expect(r!.verdict).toContain('禄马朝元显贵');
  });

  it('1.3 壬子·戊午 时日并冲忧伤妻子（恒真条前置）', () => {
    const r = assessWuRishiduan(mk({ gan: '戊', zhi: '午' }, { gan: '壬', zhi: '子' }, { gan: '甲', zhi: '寅' }), '戊', '午', '壬', '子', '寅');
    expect(r!.verdict).toContain('时日并冲忧伤妻子');
  });

  it('1.4 癸丑时总纲：从妻成配偶化火聪明', () => {
    const r = assessWuRishiduan(mk({ gan: '戊', zhi: '子' }, { gan: '癸', zhi: '丑' }, { gan: '甲', zhi: '寅' }), '戊', '子', '癸', '丑', '寅');
    expect(r!.verdict).toContain('从妻成配偶');
  });

  it('1.5 癸丑·戊辰 申子辰财局亦吉', () => {
    const r = assessWuRishiduan(mk({ gan: '戊', zhi: '辰' }, { gan: '癸', zhi: '丑' }, { gan: '壬', zhi: '子' }), '戊', '辰', '癸', '丑', '子');
    expect(r!.verdict).toContain('申子辰财局亦吉');
  });

  it('1.6 甲寅时总纲：身衰鬼旺化鬼为官', () => {
    const r = assessWuRishiduan(mk({ gan: '戊', zhi: '戌' }, { gan: '甲', zhi: '寅' }, { gan: '壬', zhi: '巳' }), '戊', '戌', '甲', '寅', '巳');
    expect(r!.verdict).toContain('身衰鬼旺');
  });

  it('1.7 甲寅·戊午 刃合煞贵（日羊刃时偏官）', () => {
    const r = assessWuRishiduan(mk({ gan: '戊', zhi: '午' }, { gan: '甲', zhi: '寅' }, { gan: '壬', zhi: '子' }), '戊', '午', '甲', '寅', '子');
    expect(r!.verdict).toContain('以刃合煞贵');
  });

  it('1.8 乙卯时总纲：官强身弱', () => {
    const r = assessWuRishiduan(mk({ gan: '戊', zhi: '寅' }, { gan: '乙', zhi: '卯' }, { gan: '壬', zhi: '未' }), '戊', '寅', '乙', '卯', '未');
    expect(r!.verdict).toContain('官强身弱');
  });

  it('1.9 乙卯·戊午 子寅卯辰午未申亥年月俱主贵显', () => {
    const r = assessWuRishiduan(mk({ gan: '戊', zhi: '午' }, { gan: '乙', zhi: '卯' }, { gan: '壬', zhi: '申' }), '戊', '午', '乙', '卯', '申');
    expect(r!.verdict).toContain('俱主贵显');
  });

  it('1.10 丙辰时总纲：官藏财库', () => {
    const r = assessWuRishiduan(mk({ gan: '戊', zhi: '午' }, { gan: '丙', zhi: '辰' }, { gan: '壬', zhi: '子' }), '戊', '午', '丙', '辰', '子');
    expect(r!.verdict).toContain('官藏财库');
  });

  it('1.11 丙辰·戊寅 龙吟虎啸中年大贵', () => {
    const r = assessWuRishiduan(mk({ gan: '戊', zhi: '寅' }, { gan: '丙', zhi: '辰' }, { gan: '壬', zhi: '子' }), '戊', '寅', '丙', '辰', '子');
    expect(r!.verdict).toContain('龙吟虎啸');
  });

  it('1.12 丁巳时总纲：印绶遇禄', () => {
    const r = assessWuRishiduan(mk({ gan: '戊', zhi: '辰' }, { gan: '丁', zhi: '巳' }, { gan: '甲', zhi: '寅' }), '戊', '辰', '丁', '巳', '寅');
    expect(r!.verdict).toContain('印绶遇禄');
  });

  it('1.13 丁巳·戊午 互换禄格（柱无甲乙卯寅）', () => {
    const r = assessWuRishiduan(mk({ gan: '戊', zhi: '午' }, { gan: '丁', zhi: '巳' }, { gan: '壬', zhi: '戌' }), '戊', '午', '丁', '巳', '戌');
    expect(r!.verdict).toContain('互换禄');
  });

  it('1.14 戊午时总纲：刃神重叠', () => {
    const r = assessWuRishiduan(mk({ gan: '戊', zhi: '申' }, { gan: '戊', zhi: '午' }, { gan: '壬', zhi: '子' }), '戊', '申', '戊', '午', '子');
    expect(r!.verdict).toContain('拱贵格'); // 戊申日戊午时语料恒真条'拱贵格'（段总纲格意并入日支条）
  });

  it('1.15 戊午·戊戌 卯午年月官运贵显（大凶恒真条前置）', () => {
    const r = assessWuRishiduan(mk({ gan: '戊', zhi: '戌' }, { gan: '戊', zhi: '午' }, { gan: '乙', zhi: '卯' }), '戊', '戌', '戊', '午', '卯');
    expect(r!.verdict).toContain('官运贵显');
  });

  it('1.16 己未时总纲：羊刃偏官', () => {
    const r = assessWuRishiduan(mk({ gan: '戊', zhi: '子' }, { gan: '己', zhi: '未' }, { gan: '甲', zhi: '寅' }), '戊', '子', '己', '未', '寅');
    expect(r!.verdict).toContain('时日相穿忧伤妻子'); // 戊子日己未时语料恒真条（月支寅不中土气/水木条）
  });

  it('1.17 己未·戊辰 春冬行北运富贵', () => {
    const r = assessWuRishiduan(mk({ gan: '戊', zhi: '辰' }, { gan: '己', zhi: '未' }, { gan: '甲', zhi: '寅' }), '戊', '辰', '己', '未', '寅');
    expect(r!.verdict).toContain('春冬行北运富贵');
  });

  it('1.18 庚申时总纲：食神合禄', () => {
    const r = assessWuRishiduan(mk({ gan: '戊', zhi: '辰' }, { gan: '庚', zhi: '申' }, { gan: '壬', zhi: '戌' }), '戊', '辰', '庚', '申', '戌');
    expect(r!.verdict).toContain('专食合禄'); // 戊辰日庚申时语料恒真条（段总纲格意并入日支条）
  });

  it('1.19 庚申·戊申 身禄同窠富贵两全', () => {
    const r = assessWuRishiduan(mk({ gan: '戊', zhi: '申' }, { gan: '庚', zhi: '申' }, { gan: '壬', zhi: '戌' }), '戊', '申', '庚', '申', '戌');
    expect(r!.verdict).toContain('身禄同窠');
  });

  it('1.20 辛酉时总纲：身败伤官', () => {
    const r = assessWuRishiduan(mk({ gan: '戊', zhi: '午' }, { gan: '辛', zhi: '酉' }, { gan: '壬', zhi: '辰' }), '戊', '午', '辛', '酉', '辰');
    expect(r!.verdict).toContain('身败伤官');
  });

  it('1.21 辛酉·戊子 己酉丑月伤官伤尽武职风宪', () => {
    const r = assessWuRishiduan(mk({ gan: '戊', zhi: '子' }, { gan: '辛', zhi: '酉' }, { gan: '己', zhi: '酉' }), '戊', '子', '辛', '酉', '酉');
    expect(r!.verdict).toContain('伤官伤尽');
  });

  it('1.22 壬戌时总纲：专位逢财', () => {
    const r = assessWuRishiduan(mk({ gan: '戊', zhi: '寅' }, { gan: '壬', zhi: '戌' }, { gan: '壬', zhi: '子' }), '戊', '寅', '壬', '戌', '子');
    expect(r!.verdict).toContain('身居正位见天财');
  });

  it('1.23 壬戌·戊寅 寅午戌辰年月金水运大贵', () => {
    const r = assessWuRishiduan(mk({ gan: '戊', zhi: '寅' }, { gan: '壬', zhi: '戌' }, { gan: '甲', zhi: '寅' }), '戊', '寅', '壬', '戌', '寅');
    expect(r!.verdict).toContain('金水运大贵');
  });

  it('1.24 癸亥时总纲：化火无根（天干化火象）', () => {
    const r = assessWuRishiduan(mk({ gan: '戊', zhi: '午' }, { gan: '癸', zhi: '亥' }, { gan: '壬', zhi: '子' }), '戊', '午', '癸', '亥', '子');
    expect(r!.verdict).toContain('化火');
  });

  it('1.25 癸亥·戊戌 透乙庚丁字清要权贵', () => {
    const r = assessWuRishiduan(mk({ gan: '戊', zhi: '戌' }, { gan: '癸', zhi: '亥' }, { gan: '乙', zhi: '卯' }), '戊', '戌', '癸', '亥', '卯');
    expect(r!.verdict).toContain('乙庚丁字清要权贵');
  });

  it('1.26 非戊日主返回 null', () => {
    const r = assessWuRishiduan(mk({ gan: '丁', zhi: '亥' }, { gan: '壬', zhi: '子' }, { gan: '癸', zhi: '亥' }), '丁', '亥', '壬', '子', '亥');
    expect(r).toBeNull();
  });

  it('1.27 规则总量与 12 时段覆盖（236 条 + quote 语料子串非空）', async () => {
    const mod = await import('../../src/engine/bazi/bazi_liushi_rishiduan');
    const rules = (mod as any).WU_RI_SHIDUAN_RULES as readonly { hourGanZhi: string; quote: string }[];
    expect(rules.length).toBe(236);
    const hours = new Set(rules.map(r => r.hourGanZhi));
    expect(hours.size).toBe(12);
    for (const r of rules) {
      expect(r.quote.length).toBeGreaterThanOrEqual(2);
    }
  });
});
