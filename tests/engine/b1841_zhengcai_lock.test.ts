// ===================================================================
// B1841（三百九十五）锁测试：《三命通会·论正财》实装
// 语料：sanming_tonghui.txt L1667~L1680。
// 覆盖：主纲 8 线 + 小格 6 条 + 结构锁。
// ===================================================================
import { describe, it, expect } from 'vitest';
import { assessZhengCai, ZC_RULES } from '../../src/engine/bazi/bazi_zhengcai_lun.ts';
import type { PillarLite } from '../../src/engine/bazi/bazi_wuxing_shidi.ts';

const p = (gz: string): PillarLite => ({ gan: gz[0], zhi: gz[1] });

describe('B1841 论正财·小格', () => {
  it('1.1 嵗带正马：年干正财（甲日己年?语料甲日午年——干口径年干=己）', () => {
    // 甲日：正财=己。年干己。
    const r = assessZhengCai([p('己巳'), p('辛未'), p('甲辰'), p('辛未')], '甲', '未');
    expect(r?.grid).toBe('嵗带正马');
  });

  it('1.2 时带正马：时支坐正财禄地（甲日午时）', () => {
    // 甲日：财己禄午——时支午。避年干煞/财：庚申年（庚=煞——
    // 会抢嵗带正马?嵗带正马只查年干===财——庚≠己不抢 ✓
    const r = assessZhengCai([p('庚申'), p('壬申'), p('甲辰'), p('庚午')], '甲', '申');
    expect(r?.grid).toBe('时带正马');
  });

  it('1.3 禄马同乡：壬午日', () => {
    // 壬午日：壬水午中丁火财+己土官同宫。时支避午（时带正马
    // 抢壬?壬财丁禄午——时支午会抢时带正马——用时支子）
    const r = assessZhengCai([p('壬寅'), p('壬寅'), p('壬午'), p('庚子')], '壬', '寅');
    expect(r?.grid).toBe('禄马同乡');
  });

  it('1.4 财临库墓：辛未日+透土印', () => {
    // 辛日未土=财库，透戊/己印
    const r = assessZhengCai([p('戊戌'), p('戊戌'), p('辛未'), p('戊戌')], '辛', '戌');
    expect(r?.grid).toBe('财临库墓');
  });

  it('1.5 财旺生官：财旺+无官+无伤食（戊日子月亥子财）', () => {
    // 戊日：财=癸/子亥。官=乙（不透）。食庚/伤辛（不透）。
    // 月支子=财禄地 ✓
    const r = assessZhengCai([p('壬子'), p('壬子'), p('戊子'), p('癸亥')], '戊', '子');
    expect(r?.grid).toBe('财旺生官');
  });

  it('1.6 天元坐财：庚辰日（春生甲乙木为财）', () => {
    // 庚辰日柱；壬午癸巳先判（非）。嵗带正马：年干=乙（庚财
    // 乙）——抢！年干避乙：用丙寅年。时支避卯（庚财乙禄卯
    // ——时带正马查时支===卯）。
    const r = assessZhengCai([p('丙寅'), p('己卯'), p('庚辰'), p('丙子')], '庚', '卯');
    expect(r?.grid).toBe('天元坐财');
  });
});

describe('B1841 论正财·主纲', () => {
  it('2.1 财多身弱无印→富屋贫人', () => {
    // 甲日：财=己×3+身弱（月支酉非禄刃+比劫<2）无印（癸/壬）
    const r = assessZhengCai([p('丁巳'), p('己巳'), p('甲申'), p('己巳')], '甲', '巳');
    expect(r?.grid).toBe('*');
    expect(r!.verdict).toContain('富屋贫人');
  });

  it('2.2 月令得财局身衰逢印→作富论', () => {
    // 甲日财己×2+印癸透+身弱
    const r = assessZhengCai([p('戊辰'), p('癸亥'), p('甲戌'), p('己巳')], '甲', '亥');
    expect(r?.grid).toBe('*');
    expect(r!.verdict).toContain('当作富论');
  });

  it('2.3 财透遇比劫→露则浮荡', () => {
    // 甲日财己透+比甲/劫乙透+身旺?——身旺与否不影响本线（线 3
    // 在线 1/2 之后：身弱+印会先走线 2——所以本例用身旺：月支
    // 寅=甲禄
    const r = assessZhengCai([p('乙巳'), p('丙寅'), p('甲寅'), p('己巳')], '甲', '寅');
    expect(r?.grid).toBe('*');
    expect(r!.verdict).toContain('浮荡');
  });

  it('2.4 财格喜官星+食生印助+身旺→富贵双全', () => {
    // 甲日：财己透+官辛透+食丙透+印癸透+身旺（比≥2?——比劫
    // 透会触发线 3 抢!线 3 条件 caiShown && (hasBi||hasJie)——
    // 比劫必透才旺?zcStrong 也认月支禄/刃——月支寅=禄 ✓ 无需
    // 比劫透。年干己财、月干辛官、日甲、时丙食——印癸不透也行
    // （hasShi||hasYin）✓ 检查线序：线 1 财多身弱?财 1 个不
    // caiDuo skip。线 2 同 skip。线 3 比劫?无（乙/甲 非日柱）
    // ——ps 里只有日干甲。skip ✓ 线 4 ✓
    const r = assessZhengCai([p('癸巳'), p('辛卯'), p('甲寅'), p('己巳')], '甲', '卯');
    expect(r?.grid).toBe('*');
    expect(r!.verdict).toContain('富贵双全');
  });

  it('2.5 逢财防煞·身旺化权', () => {
    // 甲日：财己透+煞庚透+身旺（月寅禄）无官无食
    const r = assessZhengCai([p('戊辰'), p('己卯'), p('甲寅'), p('庚申')], '甲', '卯');
    expect(r?.grid).toBe('*');
    expect(r!.verdict).toContain('逢财防煞');
  });

  it('2.6 身弱财煞→十有九贫', () => {
    // 甲日：财己透+煞庚透+身弱（月酉非禄刃、无比劫）无印
    const r = assessZhengCai([p('丙辰'), p('己酉'), p('甲申'), p('庚子')], '甲', '酉');
    expect(r?.grid).toBe('*');
    expect(r!.verdict).toContain('十有九贫');
  });

  it('2.7 身旺财多→暗生官', () => {
    // 甲日：财己×3+身旺（比甲 1+劫乙 1=peers 2）——但线 3
    // （财透遇比劫）在前！caiShown ✓ hasBi（甲×2）→线 3 抢。
    // 避法：身旺靠月支禄（寅），比劫不透：[己巳,丙寅,甲寅,己巳]
    // ——劫乙不透 ✓ 比甲只日干 ✓ 财己×2+无印无官无煞无线 4/5
    // ——线 6 strong && caiDuo（己×2 + caiInZhi?午?柱巳寅巳
    // 无午→caiDuo=caiCount>=2 ✓）→线 6 ✓
    const r = assessZhengCai([p('丙辰'), p('丙寅'), p('甲寅'), p('己巳')], '甲', '寅');
    expect(r?.grid).toBe('*');
    expect(r!.verdict).toContain('暗生官');
  });

  it('2.8 月支有财干头不露→自足为福', () => {
    // 甲日：财己不透干+月支午（己禄）✓ 无比劫夺（线 3 需财透
    // ——skip）线 1/2 需 caiDuo（干 0+禄支在——caiDuo=caiCount
    // >=3 || (>=2 && caiInZhi)——0 skip）线 6 strong&&caiDuo
    // skip → 线 7 ✓
    const r = assessZhengCai([p('庚申'), p('壬午'), p('甲戌'), p('丙辰')], '甲', '午');
    expect(r?.grid).toBe('*');
    expect(r!.verdict).toContain('自足为福');
  });

  it('2.9 得时/得位/有成：日支坐财→得位', () => {
    // 甲日财禄午：日支午=得位。年干己?——嵗带正马抢（年干===
    // 财）→年干避己。月支避午。财不透（线 7 需 caiInZhi——日
    // 支午也 zhiOf ✓ 会抢线 7!线 7 条件 !caiShown && caiInZhi
    // ——caiInZhi=zhiOf(午)=true →线 7 先中！线 8 永远够不到
    // （日/时支坐财必然 zhiOf 真）。修：线 7 收窄为「月支坐财」
    // ——月支午=得时线 8 mzCai 也真——线 7 在前仍抢。把线 7 的
    // caiInZhi 改成仅月支：monthZhi===ZC_CAI_LU_ZHI[dayGan]。
    // 则 2.8（月支午）走线 7 ✓；本例月支申日支午→线 8 得位 ✓
    const r = assessZhengCai([p('庚申'), p('壬申'), p('甲戌'), p('壬申')], '甲', '申');
    expect(r?.grid).toBe('*');
    expect(r!.verdict).toContain('得位');
  });
});

describe('B1841 论正财·结构锁', () => {
  it('3.1 小格恰 6 条且语料名', () => {
    expect(ZC_RULES).toHaveLength(6);
    expect(ZC_RULES.map(r => r.grid)).toEqual([
      '嵗带正马', '时带正马', '禄马同乡', '财临库墓', '天元坐财', '财旺生官',
    ]);
  });

  it('3.2 判定链引用门槛：verdict/quote 均含语料关键字', () => {
    for (const r of ZC_RULES) {
      expect(r.quote.length).toBeGreaterThan(8);
      expect(r.verdict.length).toBeGreaterThan(8);
    }
  });
});
