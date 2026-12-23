/**
 * B4504 —— 择日「多家庭成员」第一版：**只提示，不改分**
 *
 * 用户要求：「择日、风水都要支持多个家庭人员的八字或属相类的元素资料综合」。
 * 本批只做"可核对的冲煞提示"（六冲/六害/三刑/值太岁/冲太岁）——
 * "谁为主、他人如何加权、冲煞扣多少分"属领域/产品裁定，擅自改分等于改结论（B4410/B4497 教训）。
 *
 * 判据：①属相/年支解析（含"子鼠"/"鼠"两写法、birth 优先、无法解析不猜）；
 * ②六冲/六害/三刑/太岁逐项；③等级 avoid/caution/none；④**引擎接线后 `score` 一位不变**（同一输入有/无家庭成员）；
 * ⑤`familyFit` 随日干支变化（有冲的日子才有 avoid）——反证"永远 none"或"永远 avoid"。
 */
import { describe, it, expect } from 'vitest';
import {
  zodiacToZhi, zhiToZodiac, resolveFamilyMembers, familyDayConflicts, CLASH_MAP, HAI_MAP, XING_MAP,
} from '../../src/engine/family_members';
import { selectDates } from '../../src/engine/date_selection_engine';

describe('B4504 择日多家庭成员（advisory）', () => {
  it('① 属相/年支解析：两写法都认，解析不出不猜', () => {
    expect(zodiacToZhi('子鼠')).toBe('子');
    expect(zodiacToZhi('鼠')).toBe('子');
    expect(zodiacToZhi('午')).toBe('午');
    expect(zodiacToZhi('天马')).toBeNull();
    expect(zhiToZodiac('卯')).toBe('兔');

    const r = resolveFamilyMembers([
      { label: '父亲', zodiac: '龙' },
      { label: '长子', birthDateTime: '1990-05-12 10:30:00' },
      { label: '无效', zodiac: '?' },
    ]);
    expect(r.members.map((m) => m.label)).toEqual(['父亲', '长子']);
    expect(r.members[0]).toMatchObject({ zhi: '辰', zodiac: '龙', source: 'zodiac' });
    expect(r.members[1].source).toBe('birth');
    expect(r.members[1].note).toContain('立春');
    expect(r.skipped).toHaveLength(1);
    expect(r.skipped[0].reason).toContain('既无');
  });

  it('②③ 六冲/六害/三刑/太岁 → 等级', () => {
    const m = (zhi: string, label = zhi) => ({ label, zhi, zodiac: zhiToZodiac(zhi), source: 'zodiac' as const });
    // 日支子冲午
    const clash = familyDayConflicts('甲子', [m('午', '母亲')]);
    expect(clash.level).toBe('avoid');
    expect(clash.hits[0].type).toBe('日冲');
    // 日支子害未
    expect(familyDayConflicts('甲子', [m('未')]).hits[0].type).toBe('日害');
    // 日支子刑卯
    expect(familyDayConflicts('甲子', [m('卯')]).hits[0].type).toBe('日刑');
    // 值太岁 / 冲太岁
    // B4542b：太岁是**年级**条件，仍如实列出但**不参与逐日等级**
    const ts = familyDayConflicts('甲戌', [m('午')], '午');
    expect(ts.hits.some((h) => h.type === '值太岁' && h.yearLevel === true)).toBe(true);
    expect(ts.level, '值太岁不该让每一天都变 avoid').not.toBe('avoid');
    const ts2 = familyDayConflicts('甲戌', [m('子')], '午');
    expect(ts2.hits.some((h) => h.type === '冲太岁' && h.yearLevel === true)).toBe(true);
    expect(ts2.level).not.toBe('avoid');
    // 刑/害 ⇒ caution（不到 avoid）
    expect(familyDayConflicts('甲子', [m('未')]).level).toBe('caution');
    // 无冲 ⇒ none
    expect(familyDayConflicts('甲子', [m('辰')]).level).toBe('none');
  });

  it('②补 映射表自洽（每个支都有冲/害，自刑支自己）', () => {
    for (const z of Object.keys(CLASH_MAP)) expect(CLASH_MAP[CLASH_MAP[z]]).toBe(z);
    for (const z of Object.keys(HAI_MAP)) expect(HAI_MAP[HAI_MAP[z]]).toBe(z);
    for (const z of ['辰', '午', '酉', '亥']) expect(XING_MAP[z]).toEqual([z]);
  });

  it('④ 引擎接线：score 一位不变，只多出 familyFit', () => {
    const start = new Date(2026, 2, 1);
    const end = new Date(2026, 2, 10);
    const base = selectDates({ startDate: start, endDate: end, eventType: 'marriage' });
    const withFam = selectDates({
      startDate: start, endDate: end, eventType: 'marriage',
      familyMembers: [{ label: '父亲', zodiac: '鼠' }, { label: '母亲', zodiac: '马' }],
      taiSuiZhi: '午',
    });
    expect(withFam).toHaveLength(base.length);
    withFam.forEach((d, i) => {
      expect(d.score, `${d.lunarDate} 分数不许被家庭成员影响`).toBe(base[i].score);
      expect(d.ganZhi.day).toBe(base[i].ganZhi.day);
    });
  });

  it('⑤ 反证：familyFit 随日变化（不是恒定 none / 恒定 avoid）', () => {
    const rows = selectDates({
      startDate: new Date(2026, 2, 1), endDate: new Date(2026, 2, 20), eventType: 'marriage',
      familyMembers: [{ label: '父亲', zodiac: '鼠' }],
    });
    const levels = new Set(rows.map((r) => r.familyFit?.level ?? 'undefined'));
    expect(levels.size, `等级应有变化，实得 ${[...levels].join('/')}`).toBeGreaterThan(1);
    expect(rows.every((r) => r.familyFit)).toBe(true);
    // 未提供成员时不该有 familyFit（不造假字段）
    const noFam = selectDates({ startDate: new Date(2026, 2, 1), endDate: new Date(2026, 2, 2), eventType: 'marriage' });
    expect(noFam.every((r) => r.familyFit === undefined)).toBe(true);
  });
});

describe('B4504b 11 流派择日（comprehensiveSelection）也接家庭成员', () => {
  it('⑥ 只多 familyFit，avgScore/排名不变', async () => {
    const { comprehensiveSelection } = await import('../../src/engine/date_selection/index');
    const ctxBase = {
      ownerBazi: {
        year: { stem: '庚', branch: '午' }, month: { stem: '辛', branch: '巳' },
        day: { stem: '丁', branch: '丑' }, hour: { stem: '乙', branch: '巳' },
      },
      sitting: '子' as never, facing: '午' as never, eventType: '开业' as never,
      yearRange: [2026, 2026], monthRange: [3, 4],
    };
    const a = comprehensiveSelection(ctxBase as never);
    const b = comprehensiveSelection({ ...ctxBase, familyMembers: [{ label: '父亲', zodiac: '鼠' }], taiSuiZhi: '午' } as never);
    expect(b.candidates.length).toBe(a.candidates.length);
    b.candidates.forEach((c: any, i: number) => {
      expect(c.score).toBe(a.candidates[i].score);
      expect(c.date).toBe(a.candidates[i].date);
    });
    // 有成员 ⇒ 每个候选都有 familyFit；无成员 ⇒ 一个都没有
    expect(b.candidates.every((c: any) => c.familyFit)).toBe(true);
    expect(a.candidates.every((c: any) => c.familyFit === undefined)).toBe(true);
    // 必须**用该候选日自己的日干支**算（独立复算比对，防"拿同一干支套所有日"）
    const { dayGanZhi } = await import('../../src/engine/date_selection_engine');
    const { resolveFamilyMembers, familyDayConflicts } = await import('../../src/engine/family_members');
    const fam = resolveFamilyMembers([{ label: '父亲', zodiac: '鼠' }]);
    for (const c of b.candidates.slice(0, 5) as any[]) {
      const gz = dayGanZhi(new Date(`${c.date}T12:00:00`));
      const expectFit = familyDayConflicts(gz, fam.members, '午');
      expect(c.familyFit.level).toBe(expectFit.level);
      expect(c.familyFit.hits.length).toBe(expectFit.hits.length);
    }
  });
});

describe('B4504c 面板接线（源码级）', () => {
  it('⑦ 择日面板：有成员编辑区、把成员传进 ctx、并渲染 familyFit', () => {
    const src = require('node:fs').readFileSync('src/components/panels/FengshuiOpenDatePanel.tsx', 'utf8');
    expect(src).toContain('data-testid="zeri_family_block"');
    expect(src).toContain('zeri_family_row_');
    expect(src).toContain('familyMembers: familyMembers');
    expect(src).toContain('taiSuiZhi: taiSuiZhiForYear(targetYear)');
    expect(src).toContain('data-testid="zeri_family_fit"');
    // 文案必须明说"不改评分"，避免用户以为冲煞已经算进分数
    expect(src).toContain('不改变日课评分');
  });
});

describe('B4505 风水侧（坐山 × 家庭成员）advisory', () => {
  it('⑧ 坐山支：同支=坐太岁(caution)、相冲=avoid、无涉=none、干维=unjudged', async () => {
    const { resolveFamilyMembers, familySittingConflicts } = await import('../../src/engine/family_members');
    const m = (zodiac: string, label = zodiac) => resolveFamilyMembers([{ label, zodiac }]).members;
    expect(familySittingConflicts('子', m('鼠', '父')).level).toBe('caution');
    expect(familySittingConflicts('子', m('马', '母')).level).toBe('avoid');
    expect(familySittingConflicts('子', m('龙')).level).toBe('none');
    // 干维不判（不硬编属相）
    const gh = familySittingConflicts('艮', m('鼠'));
    expect(gh.level).toBe('unjudged');
    expect(gh.sittingZhi).toBeNull();
    expect(gh.note).toContain('干维');
    // 明说"不改评分"
    expect(familySittingConflicts('子', m('马')).note).toContain('不改风水评分');
  });

  it('⑨ 阳宅引擎：overallScore 不变，只多 familyFit', async () => {
    const { analyzeYangHouse } = await import('../../src/engine/fengshui/yang/index');
    const base = { sitting: '子', facing: '午', floor: 5, moveInYear: 2020, ownerBirthYear: 1990, gender: 'male' as const };
    const a: any = analyzeYangHouse(base as never);
    const b: any = analyzeYangHouse({ ...base, familyMembers: [{ label: '母', zodiac: '马' }] } as never);
    expect(b.overallScore).toBe(a.overallScore);
    expect(a.familyFit).toBeUndefined();
    expect(b.familyFit.level).toBe('avoid');
    expect(b.familyFit.hits[0].label).toBe('母');
    // 流派结果也不许被影响
    expect(b.results.map((r: any) => r.score)).toEqual(a.results.map((r: any) => r.score));
  });
});

describe('B4505b 阳宅面板接线（源码级）', () => {
  it('⑩ 有成员条、传进 hook、并渲染 familyFit（含"不改评分"文案）', () => {
    const panel = require('node:fs').readFileSync('src/components/panels/FengshuiYangPanel.tsx', 'utf8');
    const hook = require('node:fs').readFileSync('src/components/panels/yang/useYangDerived.ts', 'utf8');
    expect(panel).toContain('data-testid="yang_family_bar"');
    expect(panel).toContain('data-testid="yang_family_add"');
    expect(panel).toContain('data-testid="yang_family_fit"');
    expect(panel).toContain('不改评分');
    expect(panel).toContain('familyMembers: familyMembers');
    expect(hook).toContain('familyMembers?: Array<{ label?: string; birthDateTime?: string; zodiac?: string }>');
    expect(hook).toContain('familyMembers: familyMembers && familyMembers.length ? familyMembers : undefined');
  });
});

describe('B4506 阴宅侧：坐山 × 家庭成员（advisory）', () => {
  it('⑪ 引擎接线：familyFit 由坐山与成员推出，且不改 overallScore', () => {
    const fs = require('node:fs');
    const yin = fs.readFileSync('src/engine/fengshui/yin/index.ts', 'utf8');
    const types = fs.readFileSync('src/engine/fengshui/types.ts', 'utf8');
    // 接线：解析成员 → 算坐山冲煞 → 只拼进报告（不参与 score）
    expect(yin).toContain('resolveFamilyMembers(input.familyMembers)');
    // B4579 起多传一个 `familyYin.skipped`（资料不全的成员也要出现在 familyFit 里）
    expect(yin).toMatch(/familySittingConflicts\(sittingMountainName, familyYin\.members, familyYin\.skipped\)/);
    expect(yin).toMatch(/\.\.\.\(familyFitYin \? \{ familyFit: familyFitYin \} : \{\}\)/);
    // 不许把 familyFit 掺进分数链路（反证：两个评分变量附近不得出现 familyFit 计算）
    expect(yin).not.toMatch(/passageAdjustedScore\s*[+\-][^\n]*family/i);
    expect(types).toContain('familyMembers?: Array<{ label?: string; birthDateTime?: string; zodiac?: string');
    expect(types).toMatch(/familyFit\?: import\('\.\.\/family_members\.ts'\)\.FamilySittingFit/);
  });

  it('⑫ 干维坐山（如「艮」）⇒ unjudged，且文案明说不判', async () => {
    const { resolveFamilyMembers, familySittingConflicts } = await import('../../src/engine/family_members');
    const members = resolveFamilyMembers([{ label: '父', zodiac: '马' }]).members;
    const r = familySittingConflicts('艮', members);
    expect(r.level).toBe('unjudged');
    expect(r.hits).toHaveLength(0);
    expect(r.note).toContain('干维');
  });
});

describe('B4508 阴宅面板：家庭成员条 + 徽标（源码级）', () => {
  it('⑬ 面板/hook 接线（含"不改评分"文案）', () => {
    const fs = require('node:fs');
    const panel = fs.readFileSync('src/components/panels/FengshuiYinPanel.tsx', 'utf8');
    const hook = fs.readFileSync('src/components/panels/yin/useYinAnalysis.ts', 'utf8');
    expect(panel).toContain('data-testid="yin_family_bar"');
    expect(panel).toContain('data-testid="yin_family_add"');
    expect(panel).toContain('data-testid="yin_family_fit"');
    expect(panel).toContain('不改评分');
    expect(panel).toContain('familyMembers: familyMembers');
    expect(hook).toContain('familyMembers?: Array<{ label?: string; birthDateTime?: string; zodiac?: string }>');
    expect(hook).toContain('...(familyMembers && familyMembers.length ? { familyMembers } : {})');
  });
});

describe('B4542 合家小结（summarizeFamilyFit）', () => {
  it('汇总天数/建议另择/按成员计数，且明写不改分', async () => {
    const { summarizeFamilyFit, familyDayConflicts, resolveFamilyMembers } = await import('../../src/engine/family_members');
    const members = resolveFamilyMembers([{ label: '父', zodiac: '鼠' }, { label: '母', zodiac: '马' }]).members;
    const fits = ['甲子', '乙卯', '丙午', '丁丑'].map((gz) => familyDayConflicts(gz, members));
    const s = summarizeFamilyFit(fits);
    expect(s.total).toBe(4);
    expect(s.withConflict).toBeGreaterThan(0);
    expect(s.byMember.length).toBeGreaterThan(0);
    expect(s.note).toContain('候选日');
    // 反证：全无冲煞时 note 必须换一种说法（不能恒定同一句）
    const clean = summarizeFamilyFit([familyDayConflicts('甲子', resolveFamilyMembers([{ label: '父', zodiac: '辰' }]).members)]);
    expect(clean.note).not.toBe(s.note);
    expect(clean.withConflict).toBe(0);
  });

  it('空输入 ⇒ 明确说"未提供可解析成员"（不编数字）', async () => {
    const { summarizeFamilyFit } = await import('../../src/engine/family_members');
    const s = summarizeFamilyFit([]);
    expect(s.total).toBe(0);
    expect(s.note).toContain('未提供');
  });

  it('面板接线：合家小结行存在（testid）', async () => {
    const fs = await import('node:fs');
    const src = fs.readFileSync('src/components/panels/FengshuiOpenDatePanel.tsx', 'utf8');
    expect(src).toContain('data-testid="zeri_family_summary"');
    expect(src).toContain('summarizeFamilyFit(fits)');
    expect(src).toContain('不改日课评分');
  });
});

describe('B4542b 年级（太岁）不许把"每天"都判成建议另择', () => {
  it('2026(太岁午) + 属相鼠：15 天里不该出现 15 天 avoid；年级提示单列', async () => {
    const { familyDayConflicts, resolveFamilyMembers, summarizeFamilyFit } = await import('../../src/engine/family_members');
    const members = resolveFamilyMembers([{ label: '父', zodiac: '鼠' }]).members;
    const gzs = ['甲子', '乙丑', '丙寅', '丁卯', '戊辰', '己巳', '庚午', '辛未'];
    const fits = gzs.map((g) => familyDayConflicts(g, members, '午'));
    expect(fits.every((f) => f.hits.some((h) => h.type === '冲太岁' && h.yearLevel))).toBe(true);
    const s = summarizeFamilyFit(fits);
    expect(s.avoid, '太岁不是日级否决').toBeLessThan(fits.length);
    expect(s.yearWarnings.some((y) => y.type === '冲太岁')).toBe(true);
    expect(s.note).toContain('按年不按日');
    // 反证：若把 yearLevel 去掉，就会退回"全部 avoid"
    const asDay = fits.map((f) => ({ ...f, hits: f.hits.map((h) => ({ ...h, yearLevel: false })) }));
    const naive = asDay.filter((f) => f.hits.some((h) => h.type === '冲太岁')).length;
    expect(naive).toBe(fits.length);
  });
});
