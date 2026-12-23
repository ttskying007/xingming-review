/**
 * B268 神煞补建对拍测试 — 福星贵人 / 学堂 / 词馆 / 流霞
 *
 * 语料锚：
 * - 福星贵人：《神峰通考》L81726 与《三命通会》L178315 双源逐字同歌：
 *   「甲丙相邀入虎乡，更逢鼠穴最高强。戊申己未丁宜亥，乙癸逢牛福禄昌。庚趂马头辛到巳，壬骑龙背喜非常」
 *   （神峰本作「戊申己未丁亥遇」）。通会明文「是以年论」→ 岁干查四柱支。
 * - 学堂/词馆：《三命通会》L85966「长生乃学堂之正位如金命见辛巳金长生在巳辛巳纳音又属金是也，
 *   临官乃词馆正位如金命见壬申金临官在申壬申纳音又属金是也余以类推」；
 *   《蓝台妙选》L9341 自生格全表（金辛巳自生/木己亥自生/水甲申自生/火丙寅自生/土戊申自生）互证；
 *   《神峰通考》L122984「木生人得庚寅为正」词馆互证。
 * - 流霞：《神峰通考》L83664 凶神类单源：「甲鸡乙犬丙羊加，丁是猴乡戊见蛇，己马庚龙辛逐兔，壬猪癸虎是流霞」。
 *   男主他乡死女主产后亡。无第二源→按 B236 先例只安放不计分（score 0）。
 */
import { describe, it, expect } from 'vitest';
import { calcShensha, type ShenshaCalcInput, type ShenshaResult } from '../../src/engine/bazi/shensha_calc';

function input(p: { y: [string, string]; m: [string, string]; d: [string, string]; h: [string, string] }): ShenshaCalcInput {
  return {
    yearGan: p.y[0], yearZhi: p.y[1],
    monthGan: p.m[0], monthZhi: p.m[1],
    dayGan: p.d[0], dayZhi: p.d[1],
    hourGan: p.h[0], hourZhi: p.h[1],
  } as ShenshaCalcInput;
}

function hasName(r: ShenshaResult[], name: string, dim: string): boolean {
  return r.some((x) => x.name === name && x.dim === dim);
}
function findName(r: ShenshaResult[], name: string): ShenshaResult | undefined {
  return r.find((x) => x.name === name);
}

// ───────────────────────── 福星贵人（岁干查支） ─────────────────────────

describe('B268 福星贵人（神峰通考+三命通会双源歌诀对拍）', () => {
  // 十干全对拍：年干 X，命局含歌诀支 → 命中
  const cases: Array<{ y: [string, string]; zhi: string; hit: boolean }> = [
    { y: ['甲', '寅'], zhi: '寅', hit: true },   // 甲→虎乡寅
    { y: ['甲', '子'], zhi: '子', hit: true },   // 甲→鼠穴子
    { y: ['丙', '寅'], zhi: '寅', hit: true },   // 丙→虎乡寅
    { y: ['丙', '子'], zhi: '子', hit: true },   // 丙→鼠穴子
    { y: ['戊', '申'], zhi: '申', hit: true },   // 戊→猴（申）
    { y: ['己', '未'], zhi: '未', hit: true },   // 己→未
    { y: ['丁', '亥'], zhi: '亥', hit: true },   // 丁→亥
    { y: ['乙', '丑'], zhi: '丑', hit: true },   // 乙→牛（丑）
    { y: ['癸', '丑'], zhi: '丑', hit: true },   // 癸→牛（丑）
    { y: ['庚', '午'], zhi: '午', hit: true },   // 庚→马头（午）
    { y: ['辛', '巳'], zhi: '巳', hit: true },   // 辛→巳
    { y: ['壬', '辰'], zhi: '辰', hit: true },   // 壬→龙背（辰）
    // 负断言：非歌诀支不命中（年支避开目标支，防自命中干扰）
    { y: ['甲', '戌'], zhi: '戌', hit: false },  // 甲不取戌
    { y: ['戊', '辰'], zhi: '午', hit: false },  // 戊只取申（柱午非其位）
    { y: ['庚', '戌'], zhi: '申', hit: false },  // 庚只取午
    { y: ['壬', '戌'], zhi: '卯', hit: false },  // 壬只取辰
  ];
  for (const c of cases) {
    it(`年干${c.y[0]} 命见${c.zhi} → ${c.hit ? '命中' : '不命中'}`, () => {
      const r = calcShensha(input({
        y: c.y, m: ['丁', '卯'] as [string, string],
        d: ['戊', '戌'] as [string, string], h: ['辛', '卯'] as [string, string],
      }));
      expect(hasName(r, '福星贵人', 'natal')).toBe(c.hit);
    });
  }

  it('跨柱查支：年干甲、支在日柱亦命中（含同柱）', () => {
    const r = calcShensha(input({
      y: ['甲', '戌'], m: ['丙', '子'] as [string, string],
      d: ['戊', '辰'] as [string, string], h: ['庚', '午'] as [string, string],
    }));
    // 月支子 → 甲鼠穴，跨柱命中
    expect(hasName(r, '福星贵人', 'natal')).toBe(true);
    expect(findName(r, '福星贵人')!.trigger).toContain('月柱');
  });

  it('三命通会明文「是以年论」：日干不入歌诀查法（负断言锁定）', () => {
    // 年干庚（→午）不居午；日干甲（若按日干查则寅/子，子居年支）——年干查法应不命中
    const r = calcShensha(input({
      y: ['庚', '辰'], m: ['丙', '戌'] as [string, string],
      d: ['甲', '子'] as [string, string], h: ['乙', '丑'] as [string, string],
    }));
    expect(hasName(r, '福星贵人', 'natal')).toBe(false);
  });

  it('三命通会例：韩魏公 戊申庚申庚辰庚辰（岁干戊→申，年月两柱皆命中）', () => {
    const r = calcShensha(input({
      y: ['戊', '申'], m: ['庚', '申'] as [string, string],
      d: ['庚', '辰'] as [string, string], h: ['庚', '辰'] as [string, string],
    }));
    expect(hasName(r, '福星贵人', 'natal')).toBe(true);
  });
});

// ───────────────────────── 学堂 / 词馆（年命纳音） ─────────────────────────

describe('B268 学堂词馆（三命通会长生/临官正位+蓝台妙选自生表对拍）', () => {
  // 十组合全对拍：年命纳音五行 X，柱见 X 学堂/词馆组合 → 命中
  const xt: Array<[string, string, string, string]> = [
    // 年柱（定年命纳音）, 命中学堂组合, 学堂纳音名, 五行
    ['甲', '子', '辛巳', '金'],   // 海中金命 → 学堂辛巳（白蜡金）
    ['戊', '辰', '己亥', '木'],   // 大林木命 → 学堂己亥（平地木）
    ['甲', '申', '甲申', '水'],   // 泉中水命 → 学堂甲申（自坐，蓝台「水甲申自生」）
    ['丙', '寅', '丙寅', '火'],   // 炉中火命 → 学堂丙寅（自坐）
    ['戊', '申', '戊申', '土'],   // 大驿土命 → 学堂戊申（自坐）
  ];
  for (const [yg, yz, combo, wx] of xt) {
    it(`${wx}命（${yg}${yz}）见${combo} → 学堂命中`, () => {
      const r = calcShensha(input({
        y: [yg, yz], m: ['丙', '子'] as [string, string],
        d: [combo[0], combo[1]] as [string, string], h: ['庚', '午'] as [string, string],
      }));
      expect(hasName(r, '学堂', 'natal')).toBe(true);
      expect(findName(r, '学堂')!.trigger).toContain('日柱');
    });
  }

  const cg: Array<[string, string, string, string]> = [
    ['甲', '子', '壬申', '金'],   // 金命 → 词馆壬申
    ['戊', '辰', '庚寅', '木'],   // 木命 → 词馆庚寅（神峰「木生人得庚寅为正」）
    ['甲', '申', '癸亥', '水'],   // 水命 → 词馆癸亥
    ['丙', '寅', '乙巳', '火'],   // 火命 → 词馆乙巳
    ['戊', '申', '丁亥', '土'],   // 土命 → 词馆丁亥
  ];
  for (const [yg, yz, combo, wx] of cg) {
    it(`${wx}命（${yg}${yz}）见${combo} → 词馆命中`, () => {
      const r = calcShensha(input({
        y: [yg, yz], m: ['丙', '子'] as [string, string],
        d: [combo[0], combo[1]] as [string, string], h: ['庚', '午'] as [string, string],
      }));
      expect(hasName(r, '词馆', 'natal')).toBe(true);
    });
  }

  it('负断言：金命见乙巳（覆灯火）非学堂——纳音不属本命不取', () => {
    const r = calcShensha(input({
      y: ['甲', '子'], m: ['丙', '子'] as [string, string],
      d: ['乙', '巳'] as [string, string], h: ['庚', '午'] as [string, string],
    }));
    expect(hasName(r, '学堂', 'natal')).toBe(false);
  });

  it('负断言：金命见辛卯（松柏木）非学堂——干合支非长生位不取', () => {
    const r = calcShensha(input({
      y: ['甲', '子'], m: ['丙', '子'] as [string, string],
      d: ['辛', '卯'] as [string, string], h: ['庚', '午'] as [string, string],
    }));
    expect(hasName(r, '学堂', 'natal')).toBe(false);
  });

  it('负断言：火命（甲戌山头火）见辛巳柱——年命为基准，柱纳音金不反查', () => {
    const r = calcShensha(input({
      y: ['甲', '戌'], m: ['丙', '子'] as [string, string],
      d: ['辛', '巳'] as [string, string], h: ['庚', '午'] as [string, string],
    }));
    expect(hasName(r, '学堂', 'natal')).toBe(false);
    expect(hasName(r, '词馆', 'natal')).toBe(false);
  });

  it('三车一览例：壬申年（剑锋金）见甲申时真词馆，金命词馆壬申亦成立', () => {
    const r = calcShensha(input({
      y: ['壬', '申'], m: ['戊', '申'] as [string, string],
      d: ['甲', '辰'] as [string, string], h: ['壬', '申'] as [string, string],
    }));
    expect(hasName(r, '词馆', 'natal')).toBe(true);
  });
});

// ───────────────────────── 流霞（神峰单源，只安放不计分） ─────────────────────────

describe('B268 流霞（神峰通考凶神类单源歌诀对拍）', () => {
  const cases: Array<[string, string, string]> = [
    // 年干, 生肖支, 支名
    ['甲', '酉', '鸡'], ['乙', '戌', '犬'], ['丙', '未', '羊'], ['丁', '申', '猴'],
    ['戊', '巳', '蛇'], ['己', '午', '马'], ['庚', '辰', '龙'], ['辛', '卯', '兔'],
    ['壬', '亥', '猪'], ['癸', '寅', '虎'],
  ];
  for (const [gan, zhi, animal] of cases) {
    it(`年干${gan}（${animal}）见${zhi} → 流霞命中`, () => {
      const r = calcShensha(input({
        y: [gan, zhi], m: ['丁', '卯'] as [string, string],
        d: ['戊', '戌'] as [string, string], h: ['辛', '卯'] as [string, string],
      }));
      expect(hasName(r, '流霞', 'natal')).toBe(true);
    });
  }

  it('负断言：甲年见卯不命中', () => {
    const r = calcShensha(input({
      y: ['甲', '戌'], m: ['丁', '卯'] as [string, string],
      d: ['戊', '辰'] as [string, string], h: ['庚', '午'] as [string, string],
    }));
    expect(hasName(r, '流霞', 'natal')).toBe(false);
  });

  it('单源不计分（B236 先例）：score === 0', () => {
    const r = calcShensha(input({
      y: ['甲', '酉'], m: ['丁', '卯'] as [string, string],
      d: ['戊', '戌'] as [string, string], h: ['辛', '卯'] as [string, string],
    }));
    expect(findName(r, '流霞')!.score).toBe(0);
  });
});

// ───────────────────────── 三奇注记（B268 冠名分歧核验） ─────────────────────────

describe('B268 三奇冠名分歧注记核验（行为不变）', () => {
  it('乙丙丁年月日顺排命中 n017（三车一览「天上三奇乙丙丁」序）', () => {
    const r = calcShensha(input({
      y: ['乙', '巳'], m: ['丙', '戌'] as [string, string],
      d: ['丁', '未'] as [string, string], h: ['庚', '子'] as [string, string],
    }));
    expect(hasName(r, '三奇', 'natal')).toBe(true);
  });

  it('逆排（丁丙乙）不命中——三奇要顺不欲倒乱', () => {
    const r = calcShensha(input({
      y: ['丁', '未'], m: ['丙', '戌'] as [string, string],
      d: ['乙', '巳'] as [string, string], h: ['庚', '子'] as [string, string],
    }));
    expect(hasName(r, '三奇', 'natal')).toBe(false);
  });
});
