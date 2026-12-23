/**
 * B291 八字年支凶杀补建对拍测试：无成杀/阴杀/阳杀/真亡杀
 *
 * 语料锚：五行精纪凶杀集中区（docs/gj/txt/wuxing_jingji.txt）：
 * - 无成杀（精纪单源 @120883）：「寅午戌巳位不堪出巳酉丑未位不须有申子辰卯上不须慿
 *   亥卯未子上何处是」——寅午戌→巳/巳酉丑→未/申子辰→卯/亥卯未→子；原文未系断语，
 *   杀名即义主谋事无成。通会零出现→B236 先例 score 0。
 * - 阴杀（精纪单源 @121217）：「子午人在午丑未人在辰寅申人在寅卯酉人在子辰戌人在戌
 *   巳亥人在申，君子掌刑杀之任，小人性多淫密，好行阴谋，宜为僧道」。寅申→寅为本命支
 *   自见（原文如此照录）。通会「阴煞」两处（@418253 四阴煞变注/@463397 继善篇癸日干巳）
 *   均非起例→单源 score 0。
 * - 阳杀（精纪单源 @121279）：「寅申人在戌卯酉人在子辰戌人在寅巳亥在辰子午人在午
 *   丑未人在申，君子主钱谷重任，小人多陷刑狱」→单源 score 0。
 * - 真亡杀（精纪单源 @123057）：「寅午戌人见葵已、癸亥 巳酉丑人见丙申、丙寅 申子辰人
 *   见丁亥、丁巳 亥卯未人见壬寅、壬申」——「葵已」为癸巳形讹（OCR 照录注记）→单源 score 0。
 * 甄别不入（与既有条目同位，B277 离乡杀先例）：天罡杀=大耗/岁破同位（本命冲辰）、
 * 龙杀=命前+1（太阳位）、虎杀=命后-1（病符位）、墓杀=华盖位、害气杀=亡神位、
 * 死气杀=命前+4（官符位）。取证全文见 docs/古籍取证_B291候选_八字年支凶杀.md。
 */
import { describe, it, expect } from 'vitest';
import { calcShensha, type ShenshaCalcInput, type ShenshaResult } from '../../src/engine/bazi/shensha_calc';
import { SHENSHA_LIB } from '../../src/engine/bazi/shensha_lib';

function mk(y: [string, string], m: [string, string], d: [string, string], h: [string, string]): ShenshaCalcInput {
  return {
    yearGan: y[0], yearZhi: y[1], monthGan: m[0], monthZhi: m[1],
    dayGan: d[0], dayZhi: d[1], hourGan: h[0], hourZhi: h[1],
  } as ShenshaCalcInput;
}

const hit = (r: ShenshaResult[], id: string): boolean => r.some((x) => x.id === id);
const hitsOf = (r: ShenshaResult[], id: string): ShenshaResult[] => r.filter((x) => x.id === id);
const scoreOf = (r: ShenshaResult[], id: string): number | undefined => r.find((x) => x.id === id)?.score;

/** 避免干扰支的月份支：丑（无成杀位为未、阴杀位辰、阳杀位申、真亡杀组巳酉丑） */
const SAFE_MZ = '丑';

describe('B291 无成杀 x111（三合组杀位）', () => {
  const MAP: Record<string, string> = {
    寅: '巳', 午: '巳', 戌: '巳', 巳: '未', 酉: '未', 丑: '未',
    申: '卯', 子: '卯', 辰: '卯', 亥: '子', 卯: '子', 未: '子',
  };
  for (const [yz, target] of Object.entries(MAP)) {
    it(`${yz}人见${target}命中（位置=日柱）`, () => {
      const r = calcShensha(mk(['甲', yz], ['丙', SAFE_MZ], ['戊', target], ['庚', '午']));
      expect(hit(r, 'x111'), `${yz}人${target}位应命中无成杀`).toBe(true);
    });
  }
  it('非杀位不命中', () => {
    const r = calcShensha(mk(['甲', '子'], ['丙', '寅'], ['戊', '午'], ['庚', '申']));
    expect(hit(r, 'x111')).toBe(false);
  });
  it('score=0（精纪单源 B236 先例不计分）', () => {
    const r = calcShensha(mk(['甲', '子'], ['丙', SAFE_MZ], ['戊', '卯'], ['庚', '午']));
    expect(scoreOf(r, 'x111')).toBe(0);
  });
});

describe('B291 阴杀 x112（十二支直查表）', () => {
  const MAP: Record<string, string> = {
    子: '午', 午: '午', 丑: '辰', 未: '辰', 寅: '寅', 申: '寅',
    卯: '子', 酉: '子', 辰: '戌', 戌: '戌', 巳: '申', 亥: '申',
  };
  for (const [yz, target] of Object.entries(MAP)) {
    it(`${yz}人见${target}命中（位置=时柱）`, () => {
      const r = calcShensha(mk(['甲', yz], ['丙', SAFE_MZ], ['戊', '辰'], ['庚', target]));
      expect(hit(r, 'x112'), `${yz}人${target}位应命中阴杀`).toBe(true);
    });
  }
  it('寅申人年柱本命支自见成立（原文照录：寅申人在寅，四柱任见含年柱）', () => {
    const r = calcShensha(mk(['甲', '寅'], ['丙', SAFE_MZ], ['戊', '辰'], ['庚', '午']));
    expect(hit(r, 'x112')).toBe(true); // 年柱本命支寅即杀位自坐
    expect(hitsOf(r, 'x112')[0].trigger).toContain('年柱');
    const r2 = calcShensha(mk(['甲', '寅'], ['丙', SAFE_MZ], ['戊', '辰'], ['庚', '寅']));
    expect(hitsOf(r2, 'x112').some((x) => x.trigger.includes('时柱'))).toBe(true);
  });
  it('非杀位不命中 + score=0', () => {
    const r = calcShensha(mk(['甲', '子'], ['丙', '戌'], ['戊', '辰'], ['庚', '寅']));
    expect(hit(r, 'x112')).toBe(false);
    const r2 = calcShensha(mk(['甲', '子'], ['丙', SAFE_MZ], ['戊', '辰'], ['庚', '午']));
    expect(scoreOf(r2, 'x112')).toBe(0);
  });
});

describe('B291 阳杀 x113（十二支直查表）', () => {
  const MAP: Record<string, string> = {
    寅: '戌', 申: '戌', 卯: '子', 酉: '子', 辰: '寅', 戌: '寅',
    巳: '辰', 亥: '辰', 子: '午', 午: '午', 丑: '申', 未: '申',
  };
  for (const [yz, target] of Object.entries(MAP)) {
    it(`${yz}人见${target}命中（位置=月柱）`, () => {
      const r = calcShensha(mk(['甲', yz], ['戊', target], ['壬', '辰'], ['庚', '午']));
      expect(hit(r, 'x113'), `${yz}人${target}位应命中阳杀`).toBe(true);
    });
  }
  it('非杀位不命中', () => {
    const r = calcShensha(mk(['甲', '子'], ['丙', '寅'], ['戊', '辰'], ['庚', '丑']));
    expect(hit(r, 'x113')).toBe(false);
  });
});

describe('B291 真亡杀 x114（三合组两组干支表）', () => {
  const GROUPS: Record<string, string[]> = {
    寅: ['癸巳', '癸亥'], 戌: ['癸巳', '癸亥'], 午: ['癸巳', '癸亥'],
    巳: ['丙申', '丙寅'], 酉: ['丙申', '丙寅'], 丑: ['丙申', '丙寅'],
    申: ['丁亥', '丁巳'], 子: ['丁亥', '丁巳'], 辰: ['丁亥', '丁巳'],
    亥: ['壬寅', '壬申'], 卯: ['壬寅', '壬申'], 未: ['壬寅', '壬申'],
  };
  for (const [yz, gzs] of Object.entries(GROUPS)) {
    it(`${yz}人见${gzs.join('/')}命中（干支在日柱）`, () => {
      const r = calcShensha(mk(['甲', yz], ['丙', SAFE_MZ], [gzs[0][0], gzs[0][1]], ['庚', '午']));
      expect(hit(r, 'x114'), `${yz}人${gzs[0]}应命中真亡杀`).toBe(true);
    });
  }
  it('同组第二支（如寅午戌人见癸亥）亦命中', () => {
    const r = calcShensha(mk(['甲', '午'], ['丙', SAFE_MZ], ['癸', '亥'], ['庚', '午']));
    expect(hitsOf(r, 'x114').length).toBeGreaterThanOrEqual(1);
  });
  it('同支不同干不命中（丁亥表用癸亥不命中——干支全查）', () => {
    const r = calcShensha(mk(['甲', '子'], ['丙', SAFE_MZ], ['癸', '亥'], ['庚', '午']));
    expect(hit(r, 'x114')).toBe(false);
  });
  it('跨组干支不命中（寅人见丙申非本组表）', () => {
    const r = calcShensha(mk(['甲', '寅'], ['丙', SAFE_MZ], ['丙', '申'], ['庚', '午']));
    expect(hit(r, 'x114')).toBe(false);
  });
  it('score=0（精纪单源 B236 先例）', () => {
    const r = calcShensha(mk(['甲', '子'], ['丙', SAFE_MZ], ['丁', '亥'], ['庚', '午']));
    expect(scoreOf(r, 'x114')).toBe(0);
  });
});

describe('B291 结构与同位甄别注记', () => {
  it('四杀条目存在且 category=xiong、score=0', () => {
    for (const id of ['x111', 'x112', 'x113', 'x114']) {
      const d = SHENSHA_LIB.find((x) => x.id === id);
      expect(d, `${id} 存在`).toBeTruthy();
      expect(d!.category).toBe('xiong');
      expect(d!.score).toBe(0);
    }
  });
  it('天罡杀=大耗同位（年支+6 冲辰）、死气杀=官符同位（年支+4）——甄别不入实录', () => {
    // 佐证性注记测试：引擎 offset 系已覆盖同位神煞，本批不重复实装
    const dahao = SHENSHA_LIB.find((x) => x.id === 'x007');
    const guanfu = SHENSHA_LIB.find((x) => x.id === 'x005');
    expect(dahao!.method).toContain('offset:6:year');
    expect(guanfu!.method).toContain('offset:4:year');
  });
});
