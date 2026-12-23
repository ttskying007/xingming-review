/**
 * B294 八字精纪单源杀补建对拍测试：头戴杀/离祖杀/戟锋杀/伏尸杀（两式）
 *
 * 语料锚：docs/gj/txt/wuxing_jingji.txt 凶杀集中区：
 * - 头戴杀（精纪 @123215 引玉门关集）：「寅午戍人在辰，巳酉丑人在未，申子辰人在戍，
 *   亥卯未人在丑，生日生时犯之，损妻破业」——杀位＝三合局五行冠带位（火冠带辰/金冠带未/
 *   水土冠带戌/木冠带丑，十二宫位自洽互证）；「戍」为戌形讹（OCR 照录注记，B265 先例）；
 *   通会「头戴」仅拱禄语境异义（@191273）→单源 score 0（B236 先例）。
 * - 离祖杀（精纪 @121936 引紫虚）：「禄后一辰时若遇，定离祖业自营家，元辰寡宿如相併，
 *   大似青松生生石涯」——甲禄寅→卯/乙禄卯→辰/丙戊禄巳→午/丁己禄午→未/庚禄申→酉/
 *   辛禄酉→戌/壬禄亥→子/癸禄子→丑，时柱遇之；通会零出现→单源 score 0。
 * - 戟锋杀（精纪 @124146 引沉芝源髓）：「正月起甲，二月乙，三月戊甲，四月丙，五月丁，
 *   六月己，七月庚，八月甲辛，九月戊甲，十月壬，十一月癸，十二月己，甲日时带两重者至凶，
 *   更与悬针相见，定主决配及伤残之凶」——三月/九月「戊甲」存疑照录（B265 律）；
 *   「甲两重+悬针」加重条件语义注记不做复合判定（红线 2）。
 * - 伏尸杀（精纪 @124276 引广录）：「庚戌见甲戌，主不善终」——「见」=其余柱；
 *   又伏尸杀（@124288 引理愚歌）：「甲辰午时，甲午酉时，惟此二命有之」——日柱干支+时支组合系。
 * 甄别裁定（本批台账同步）：
 * - 三战杀同位不入：精纪 @120771 八字金书自名「三刑杀」（三刑+自刑支集），B277 离乡杀先例；
 * - defer 不入：吞餤杀（生肖歌义理破译无明文）/鬼门关（破译不稳，通会系小儿关煞语境）/暗金杀
 *   （五言歌 OCR 破译不明）/的杀（起例不明「寅卯相逢」无主语）/返本杀（死绝併来时判定抽象）/
 *   浮沉杀·流血神（需命宫输入，B276 先例）。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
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

/** 语料原文直证 */
const CORPUS = readFileSync('docs/gj/txt/wuxing_jingji.txt', 'utf-8').replace(/\r/g, '');

describe('B294 头戴杀 x115（三合局冠带位·日时犯之）', () => {
  const MAP: Record<string, string> = {
    寅: '辰', 戌: '辰', 午: '辰', 巳: '未', 酉: '未', 丑: '未',
    申: '戌', 子: '戌', 辰: '戌', 亥: '丑', 卯: '丑', 未: '丑',
  };
  for (const [yz, target] of Object.entries(MAP)) {
    it(`${yz}人见${target}命中（位置=时柱）`, () => {
      const r = calcShensha(mk(['甲', yz], ['丙', '子'], ['戊', '子'], ['庚', target]));
      expect(hit(r, 'x115'), `${yz}人${target}位应命中头戴杀`).toBe(true);
    });
  }
  it('冠带位自洽：杀位=三合局五行冠带位（火辰/金未/水土戌/木丑）', () => {
    expect(MAP['午']).toBe('辰'); // 火冠带辰
    expect(MAP['酉']).toBe('未'); // 金冠带未
    expect(MAP['子']).toBe('戌'); // 水土冠带戌（水土同宫）
    expect(MAP['卯']).toBe('丑'); // 木冠带丑
  });
  it('月柱犯位不触发（原文限「生日生时犯之」）', () => {
    const r = calcShensha(mk(['甲', '寅'], ['丙', '辰'], ['戊', '子'], ['庚', '午']));
    expect(hit(r, 'x115')).toBe(false);
  });
  it('年柱犯位不触发', () => {
    const r = calcShensha(mk(['甲', '戌'], ['丙', '子'], ['戊', '子'], ['庚', '午']));
    expect(hit(r, 'x115')).toBe(false);
  });
  it('日柱犯位触发', () => {
    const r = calcShensha(mk(['甲', '寅'], ['丙', '子'], ['戊', '辰'], ['庚', '午']));
    expect(hit(r, 'x115')).toBe(true);
    expect(hitsOf(r, 'x115')[0].trigger).toContain('日柱');
  });
  it('score=0（精纪单源 B236 先例不计分）', () => {
    const r = calcShensha(mk(['甲', '寅'], ['丙', '子'], ['戊', '辰'], ['庚', '午']));
    expect(scoreOf(r, 'x115')).toBe(0);
  });
});

describe('B294 离祖杀 x116（禄后一辰时遇）', () => {
  const MAP: Record<string, string> = {
    甲: '卯', 乙: '辰', 丙: '午', 戊: '午', 丁: '未', 己: '未',
    庚: '酉', 辛: '戌', 壬: '子', 癸: '丑',
  };
  for (const [yg, target] of Object.entries(MAP)) {
    it(`${yg}年人时支${target}命中`, () => {
      const r = calcShensha(mk([yg, '子'], ['丙', '寅'], ['戊', '午'], ['庚', target]));
      expect(hit(r, 'x116'), `${yg}年禄后一辰=${target}应命中`).toBe(true);
    });
  }
  it('禄位本身（前位）不触发：甲年寅时', () => {
    const r = calcShensha(mk(['甲', '子'], ['丙', '寅'], ['戊', '午'], ['庚', '寅']));
    expect(hit(r, 'x116')).toBe(false);
  });
  it('禄后二辰不触发：甲年辰时', () => {
    const r = calcShensha(mk(['甲', '子'], ['丙', '寅'], ['戊', '午'], ['庚', '辰']));
    expect(hit(r, 'x116')).toBe(false);
  });
  it('日柱犯位不触发（原文限「时若遇」）', () => {
    const r = calcShensha(mk(['甲', '子'], ['丙', '寅'], ['戊', '卯'], ['庚', '午']));
    expect(hit(r, 'x116')).toBe(false);
  });
  it('score=0（精纪单源不计分）', () => {
    const r = calcShensha(mk(['甲', '子'], ['丙', '寅'], ['戊', '午'], ['庚', '卯']));
    expect(scoreOf(r, 'x116')).toBe(0);
  });
});

describe('B294 戟锋杀 x117（月支查干组·四柱干见之）', () => {
  it('寅月甲组：年干甲命中', () => {
    const r = calcShensha(mk(['甲', '子'], ['丙', '寅'], ['戊', '辰'], ['庚', '午']));
    expect(hit(r, 'x117')).toBe(true);
  });
  it('酉月甲辛双组：辛命中', () => {
    const r = calcShensha(mk(['乙', '丑'], ['丁', '酉'], ['辛', '巳'], ['庚', '午']));
    expect(hit(r, 'x117')).toBe(true);
  });
  it('戌月戊甲双组：戊命中', () => {
    const r = calcShensha(mk(['乙', '丑'], ['丙', '戌'], ['戊', '辰'], ['庚', '午']));
    expect(hit(r, 'x117')).toBe(true);
  });
  it('子月癸组：时干癸命中', () => {
    const r = calcShensha(mk(['乙', '丑'], ['丙', '子'], ['戊', '辰'], ['癸', '亥']));
    expect(hit(r, 'x117')).toBe(true);
  });
  it('未月己组：月干己命中（月柱自坐）', () => {
    const r = calcShensha(mk(['乙', '丑'], ['己', '未'], ['戊', '辰'], ['庚', '午']));
    expect(hit(r, 'x117')).toBe(true);
  });
  it('组外干不触发：寅月乙丙戊庚无甲', () => {
    const r = calcShensha(mk(['乙', '子'], ['丙', '寅'], ['戊', '辰'], ['庚', '午']));
    expect(hit(r, 'x117')).toBe(false);
  });
  it('卯月乙组负例：寅月干表不含乙', () => {
    const r = calcShensha(mk(['乙', '子'], ['丙', '寅'], ['戊', '辰'], ['庚', '午']));
    expect(hit(r, 'x117')).toBe(false); // 乙在卯月才犯，寅月非
  });
  it('score=0（精纪单源不计分；甲两重+悬针加重作语义注记）', () => {
    const r = calcShensha(mk(['甲', '子'], ['甲', '寅'], ['戊', '辰'], ['庚', '午']));
    expect(scoreOf(r, 'x117')).toBe(0);
  });
});

describe('B294 伏尸杀 x118（年柱庚戌他柱见甲戌）', () => {
  it('年柱庚戌+时柱甲戌命中', () => {
    const r = calcShensha(mk(['庚', '戌'], ['丙', '子'], ['戊', '辰'], ['甲', '戌']));
    expect(hit(r, 'x118')).toBe(true);
    expect(hitsOf(r, 'x118')[0].trigger).toContain('时柱');
  });
  it('年柱庚戌+月柱甲戌命中', () => {
    const r = calcShensha(mk(['庚', '戌'], ['甲', '戌'], ['戊', '辰'], ['庚', '午']));
    expect(hit(r, 'x118')).toBe(true);
  });
  it('年柱庚戌无甲戌不触发', () => {
    const r = calcShensha(mk(['庚', '戌'], ['丙', '子'], ['戊', '辰'], ['庚', '午']));
    expect(hit(r, 'x118')).toBe(false);
  });
  it('年柱非庚戌（辛戌）见甲戌不触发', () => {
    const r = calcShensha(mk(['辛', '戌'], ['丙', '子'], ['戊', '辰'], ['甲', '戌']));
    expect(hit(r, 'x118')).toBe(false);
  });
  it('score=0（精纪引广录单源不计分）', () => {
    const r = calcShensha(mk(['庚', '戌'], ['丙', '子'], ['戊', '辰'], ['甲', '戌']));
    expect(scoreOf(r, 'x118')).toBe(0);
  });
});

describe('B294 又伏尸杀 x119（甲辰日午时/甲午日酉时二命）', () => {
  it('甲辰日午时命中（理愚歌原文例一）', () => {
    const r = calcShensha(mk(['庚', '戌'], ['丙', '子'], ['甲', '辰'], ['庚', '午']));
    expect(hit(r, 'x119')).toBe(true);
    expect(hitsOf(r, 'x119')[0].trigger).toContain('时柱');
  });
  it('甲午日酉时命中（理愚歌原文例二）', () => {
    const r = calcShensha(mk(['庚', '戌'], ['丙', '子'], ['甲', '午'], ['癸', '酉']));
    expect(hit(r, 'x119')).toBe(true);
  });
  it('甲辰日酉时不触发', () => {
    const r = calcShensha(mk(['庚', '戌'], ['丙', '子'], ['甲', '辰'], ['癸', '酉']));
    expect(hit(r, 'x119')).toBe(false);
  });
  it('甲午日午时不触发', () => {
    const r = calcShensha(mk(['庚', '戌'], ['丙', '子'], ['甲', '午'], ['庚', '午']));
    expect(hit(r, 'x119')).toBe(false);
  });
  it('score=0（精纪引理愚歌单源不计分）', () => {
    const r = calcShensha(mk(['庚', '戌'], ['丙', '子'], ['甲', '辰'], ['庚', '午']));
    expect(scoreOf(r, 'x119')).toBe(0);
  });
});

describe('B294 结构完整性', () => {
  it('SHENSHA_LIB 新增 x115-x119 五条目，id 唯一，score 均 0', () => {
    const ids = ['x115', 'x116', 'x117', 'x118', 'x119'];
    for (const id of ids) {
      const e = SHENSHA_LIB.find((d) => d.id === id);
      expect(e, id).toBeDefined();
      expect(e!.score).toBe(0);
      expect(e!.category).toBe('xiong');
    }
    expect(new Set(SHENSHA_LIB.map((d) => d.id)).size).toBe(SHENSHA_LIB.length);
  });

  it('语料原文直证（CRLF 归一；章名后换行不连断）', () => {
    expect(CORPUS).toContain('玉门关集有头戴杀云：寅午戍人在辰，巳酉丑人在未，申子辰人在戍，亥卯未人在丑');
    expect(CORPUS).toContain('禄后一辰时若遇，定离祖业自营家');
    expect(CORPUS).toContain('戟锋杀，正月起甲，二月乙，三月戊甲');
    expect(CORPUS).toContain('庚戌见甲戌，主不善终');
    expect(CORPUS).toContain('甲辰午时，甲午酉时，惟此二命有之');
  });

  it('三战杀同位不入：八字金书自名三刑杀（甄别佐证）', () => {
    expect(CORPUS).toContain('八字金书作三刑杀');
    expect(SHENSHA_LIB.find((d) => d.name === '三战杀')).toBeUndefined();
  });

  it('defer 组负断言：吞餤杀/暗金杀/的杀/返本杀未实装；鬼门关/浮沉同名异系已存（c011 小儿关煞/x088 年支浮沉）不动', () => {
    for (const n of ['吞餤杀', '暗金杀', '的杀', '返本杀', '浮沉杀']) {
      expect(SHENSHA_LIB.find((d) => d.name === n), n).toBeUndefined();
    }
    // 同名异系并行确认（B239/B261 先例）：既有条目非本批语义
    expect(SHENSHA_LIB.find((d) => d.name === '鬼门关')?.id).toBe('c011');
    expect(SHENSHA_LIB.find((d) => d.name === '浮沉')?.id).toBe('x088');
  });
});
