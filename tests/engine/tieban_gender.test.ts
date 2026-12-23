import { describe, expect, it, vi } from 'vitest';
import { calculateTieban, calculateTiebanWithKinship, clauseGender } from '../../src/engine/tieban/tieban_engine';
import { runTieban } from '../../src/engine/runners/tieban_runner';
import { getAllTiebanClauses } from '../../src/engine/tieban/tieban_clause_index';
import type { BaziChart } from '../../src/engine/bazi/bazi_engine';

vi.setConfig({ testTimeout: 120000 });

// ═══════════════════════════════════════════════════════════
// Task 5.2：铁板条文性别过滤（gender 字段接线条文匹配）
// 设计：clauseGender 纯函数识别"女命/男命"专属条文；
// 主 clauses 与 yearlyClauses 在 gender 已知时排除异性专属条文。
// 全库分布（grep 实证）：含"女命"字样 15 条——女命专属 13 条
// （destiny 7492 / annual 8214/8954 / special 12071 等皇极天书）、
// 双性 14177、例外 8184（一胞二女命，非命主称谓，带 id 不标记）；
// 全库无 male 专属条文——male 分支为防御性设计。
// ═══════════════════════════════════════════════════════════

// ── 8 组代表性四柱（与 tieban_kinship.test.ts 同源）──
const PILLARS: Array<{
  name: string; yearGan: string; yearZhi: string;
  monthGan: string; monthZhi: string;
  dayGan: string; dayZhi: string;
  hourGan: string; hourZhi: string;
}> = [
  { name: '甲子丙寅丁酉丙午', yearGan: '甲', yearZhi: '子', monthGan: '丙', monthZhi: '寅', dayGan: '丁', dayZhi: '酉', hourGan: '丙', hourZhi: '午' },
  { name: '庚午甲申壬辰乙巳', yearGan: '庚', yearZhi: '午', monthGan: '甲', monthZhi: '申', dayGan: '壬', dayZhi: '辰', hourGan: '乙', hourZhi: '巳' },
  { name: '乙卯丁亥己未癸酉', yearGan: '乙', yearZhi: '卯', monthGan: '丁', monthZhi: '亥', dayGan: '己', dayZhi: '未', hourGan: '癸', hourZhi: '酉' },
  { name: '戊辰戊午丙寅壬辰', yearGan: '戊', yearZhi: '辰', monthGan: '戊', monthZhi: '午', dayGan: '丙', dayZhi: '寅', hourGan: '壬', hourZhi: '辰' },
  { name: '壬申壬寅庚午戊寅', yearGan: '壬', yearZhi: '申', monthGan: '壬', monthZhi: '寅', dayGan: '庚', dayZhi: '午', hourGan: '戊', hourZhi: '寅' },
  { name: '甲子己巳丙午庚寅', yearGan: '甲', yearZhi: '子', monthGan: '己', monthZhi: '巳', dayGan: '丙', dayZhi: '午', hourGan: '庚', hourZhi: '寅' },
  { name: '丙子庚寅辛卯丁酉', yearGan: '丙', yearZhi: '子', monthGan: '庚', monthZhi: '寅', dayGan: '辛', dayZhi: '卯', hourGan: '丁', hourZhi: '酉' },
  { name: '戊午癸亥甲辰丙寅', yearGan: '戊', yearZhi: '午', monthGan: '癸', monthZhi: '亥', dayGan: '甲', dayZhi: '辰', hourGan: '丙', hourZhi: '寅' },
];

// ── 真实触发组合（quality 复审实测）：流年多次命中 8954"女命操持"──
const TRIGGER_PILLARS = {
  name: '癸辰己子癸巳庚寅', yearGan: '癸', yearZhi: '辰', monthGan: '己', monthZhi: '子',
  dayGan: '癸', dayZhi: '巳', hourGan: '庚', hourZhi: '寅',
};
const TRIGGER_BIRTH_YEAR = 1985;

const femaleExclusive = (text: string, id?: number) => clauseGender(text, id) === 'female';
const maleExclusive = (text: string, id?: number) => clauseGender(text, id) === 'male';

/** 最小 BaziChart mock（含 calculateTiebanWithKinship 所需字段，与 tieban_kinship.test.ts 同源） */
function buildMockBazi(pillars: {
  yearGan: string; yearZhi: string;
  monthGan: string; monthZhi: string;
  dayGan: string; dayZhi: string;
  hourGan: string; hourZhi: string;
}): BaziChart {
  const makePillar = (gan: string, zhi: string) => ({
    gan, zhi, ganzhi: gan + zhi, elementGan: gan, elementZhi: zhi, nayin: '', shensha: [],
  });
  return {
    year: makePillar(pillars.yearGan, pillars.yearZhi),
    month: makePillar(pillars.monthGan, pillars.monthZhi),
    day: makePillar(pillars.dayGan, pillars.dayZhi),
    hour: makePillar(pillars.hourGan, pillars.hourZhi),
    luckDirection: '顺', luckStartAge: 5,
  } as unknown as BaziChart;
}

// ═══════════════════════════════════════════════════════════
//  1. clauseGender 纯函数
// ═══════════════════════════════════════════════════════════

describe('clauseGender 纯函数（Task 5.2）', () => {
  it('含"女命"的条文标记为 female', () => {
    expect(clauseGender('造化天然成女命，夫榮子秀福綿綿。')).toBe('female');
  });

  it('含"男命"的条文标记为 male', () => {
    expect(clauseGender('男命逢之运程顺遂，建功立业显门庭。')).toBe('male');
  });

  it('同时含"男命"与"女命"的双性条文返回 null（不按单一性别过滤）', () => {
    expect(clauseGender('男命逢之多顺利，女命见此主儿郎。')).toBeNull();
  });

  it('中性条文（不含称谓）返回 null', () => {
    expect(clauseGender('開門似水，信哉磨磷。')).toBeNull();
  });

  it('人物描述（如"雖一女子，女中丈夫"）不误判为女命专属', () => {
    expect(clauseGender('雖一女子，女中丈夫。')).toBeNull();
    expect(clauseGender('男子不齊，出為英豪。')).toBeNull();
    expect(clauseGender('奇男子，非常之人。')).toBeNull();
  });

  it('8184"一胞二女命"（双女之命，非命主称谓）带 id 时不标记为 female（质量复审修复）', () => {
    expect(clauseGender('一胞二女命，招兩度紅鸞。', 8184)).toBeNull();
    // 不带 id 时仍按子串识别（旧签名兼容语义）；所有内部调用点均传 id
    expect(clauseGender('一胞二女命，招兩度紅鸞。')).toBe('female');
  });

  it('真实女命专属条文带 id 仍标记 female（例外表不误放）', () => {
    expect(clauseGender('造化天然成女命，夫榮子秀福綿綿。', 7492)).toBe('female');
    expect(clauseGender('女命操持，有丈夫之度。', 8954)).toBe('female');
  });
});

// ═══════════════════════════════════════════════════════════
//  2. 全库条文扫描（数据层不变量）
// ═══════════════════════════════════════════════════════════

describe('铁板全库性别条文分布（Task 5.2）', () => {
  it('库中存在女命专属条文，且全部含"女命"字样', () => {
    const all = getAllTiebanClauses();
    const femaleClauses = all.filter(c => clauseGender(c.clause, c.id) === 'female');
    expect(femaleClauses.length).toBeGreaterThan(0);
    for (const c of femaleClauses) {
      expect(c.clause).toContain('女命');
    }
  });

  it('双性条文 14177 不标记为单一性别', () => {
    const all = getAllTiebanClauses();
    const c = all.find(x => x.id === 14177);
    expect(c).toBeDefined();
    expect(clauseGender(c!.clause, c!.id)).toBeNull();
  });

  it('人物描述条文（1633/7140/7332/14448）不被误标', () => {
    const all = getAllTiebanClauses();
    for (const id of [1633, 7140, 7332, 14448]) {
      const c = all.find(x => x.id === id);
      expect(c, `条文 ${id} 应存在`).toBeDefined();
      expect(clauseGender(c!.clause, c!.id)).toBeNull();
    }
  });

  it('8184（一胞二女命）在数据层带 id 时不计入女命专属（质量复审修复）', () => {
    const all = getAllTiebanClauses();
    const c = all.find(x => x.id === 8184);
    expect(c).toBeDefined();
    expect(clauseGender(c!.clause, c!.id)).toBeNull();
    // 全库扫描口径与引擎过滤一致：女命专属集合不含 8184
    const femaleClauses = all.filter(x => clauseGender(x.clause, x.id) === 'female');
    expect(femaleClauses.some(x => x.id === 8184)).toBe(false);
  });
});

// ═══════════════════════════════════════════════════════════
//  3. 集成不变量：calculateTieban 性别过滤
// ═══════════════════════════════════════════════════════════

describe('calculateTieban 性别过滤（Task 5.2）', () => {
  it('gender="male"：主 clauses 与 yearlyClauses 均不含女命专属条文', () => {
    for (const p of PILLARS) {
      const r = calculateTieban({ ...p, birthYear: 1980, gender: 'male' });
      for (const c of r.clauses) expect(femaleExclusive(c.clause, c.id), `男盘输出女命条文 ${c.id}`).toBe(false);
      for (const y of r.yearlyClauses ?? []) {
        if (y.clause) expect(femaleExclusive(y.clause, y.clauseId ?? undefined), `男盘流年输出女命条文 ${y.clauseId}`).toBe(false);
      }
    }
  });

  it('gender="female"：主 clauses 与 yearlyClauses 均不含男命专属条文', () => {
    for (const p of PILLARS) {
      const r = calculateTieban({ ...p, birthYear: 1980, gender: 'female' });
      for (const c of r.clauses) expect(maleExclusive(c.clause, c.id), `女盘输出男命条文 ${c.id}`).toBe(false);
      for (const y of r.yearlyClauses ?? []) {
        if (y.clause) expect(maleExclusive(y.clause, y.clauseId ?? undefined), `女盘流年输出男命条文 ${y.clauseId}`).toBe(false);
      }
    }
  });

  it('不传 gender 时输出是超集：性别过滤只删不加', () => {
    for (const p of PILLARS) {
      const base = calculateTieban({ ...p, birthYear: 1980 });
      const male = calculateTieban({ ...p, birthYear: 1980, gender: 'male' });
      const female = calculateTieban({ ...p, birthYear: 1980, gender: 'female' });

      const baseIds = new Set(base.clauses.map(c => c.id));
      for (const id of male.clauses.map(c => c.id)) expect(baseIds.has(id), `male 输出条文 ${id} 不在超集中`).toBe(true);
      for (const id of female.clauses.map(c => c.id)) expect(baseIds.has(id), `female 输出条文 ${id} 不在超集中`).toBe(true);

      // 流年同样只删不加（置空保留：male/female 的 clauseId 命中要么相同要么为 null）
      const baseYearIds = new Set((base.yearlyClauses ?? []).map(y => y.clauseId));
      for (const y of male.yearlyClauses ?? []) {
        expect(baseYearIds.has(y.clauseId), `male 流年条文 ${y.clauseId} 不在超集中`).toBe(true);
      }
      for (const y of female.yearlyClauses ?? []) {
        expect(baseYearIds.has(y.clauseId), `female 流年条文 ${y.clauseId} 不在超集中`).toBe(true);
      }
    }
  });

  it('yearlyClauses 性别过滤置空保留，序列长度不变（质量复审修复：不"跳年"）', () => {
    // 真实触发组合：流年命中 8954"女命操持"
    const base = calculateTieban({ ...TRIGGER_PILLARS, birthYear: TRIGGER_BIRTH_YEAR });
    const femaleHits = (base.yearlyClauses ?? []).filter(y => y.clause && femaleExclusive(y.clause, y.clauseId ?? undefined));
    expect(femaleHits.length).toBeGreaterThan(0); // 自证真实触发

    const male = calculateTieban({ ...TRIGGER_PILLARS, birthYear: TRIGGER_BIRTH_YEAR, gender: 'male' });
    expect(male.yearlyClauses).toBeDefined();
    // 长度不变：被过滤条目置空保留而非删除
    expect(male.yearlyClauses!.length).toBe(base.yearlyClauses!.length);
    // 该年被置空：clause/clauseId 为 null
    for (const y of male.yearlyClauses ?? []) {
      if (y.clause === null) expect(y.clauseId).toBeNull();
    }
    // 男盘流年不含任何女命专属条文
    for (const y of male.yearlyClauses ?? []) {
      if (y.clause) expect(femaleExclusive(y.clause, y.clauseId ?? undefined), `男盘流年输出女命条文 ${y.clauseId}`).toBe(false);
    }
  });

  it('calculateTiebanWithKinship gender 透传：主盘与流年均不含女命专属条文（主流程接线）', () => {
    const bazi = buildMockBazi({ yearGan: '甲', yearZhi: '子', monthGan: '丙', monthZhi: '寅', dayGan: '丁', dayZhi: '酉', hourGan: '丙', hourZhi: '午' });
    const r = calculateTiebanWithKinship(bazi, { birthYear: 1980, gender: 'male' });
    for (const c of r.clauses) expect(femaleExclusive(c.clause, c.id), `男盘输出女命条文 ${c.id}`).toBe(false);
    for (const y of r.yearlyClauses ?? []) {
      if (y.clause) expect(femaleExclusive(y.clause, y.clauseId ?? undefined), `男盘流年输出女命条文 ${y.clauseId}`).toBe(false);
    }
  });

  it('runTieban gender 透传：runner 层传递 gender 至引擎（processor 主流程接线）', () => {
    const bazi = buildMockBazi({ yearGan: '庚', yearZhi: '午', monthGan: '甲', monthZhi: '申', dayGan: '壬', dayZhi: '辰', hourGan: '乙', hourZhi: '巳' });
    const base = runTieban(bazi, new Date('1980-06-01'));
    const male = runTieban(bazi, new Date('1980-06-01'), { gender: 'male' });
    expect(male.tiebanResult).toBeDefined();
    const maleIds = new Set((male.tiebanResult?.clauses ?? []).map(c => c.id));
    const baseIds = new Set((base.tiebanResult?.clauses ?? []).map(c => c.id));
    // 只删不加：male 输出是不传 gender 的子集
    for (const id of maleIds) expect(baseIds.has(id), `male 输出条文 ${id} 不在超集中`).toBe(true);
    // 主流程接线生效：male 版本无女命专属条文
    for (const c of male.tiebanResult?.clauses ?? []) {
      expect(femaleExclusive(c.clause, c.id), `男盘输出女命条文 ${c.id}`).toBe(false);
    }
  });
});

// ═══════════════════════════════════════════════════════════
//  4. 防御性扫描：未来条文/公式变化时自动激活
// ═══════════════════════════════════════════════════════════

describe('性别过滤防御性扫描（Task 5.2）', () => {
  it('扫描主盘与代表性流年：所有女命命中在 male 版本中被排除（含真实触发自证）', () => {
    const hits: Array<{ p: (typeof PILLARS)[number]; birthYear: number | undefined; clauseId: number }> = [];

    // 主 clauses：8 组四柱（不传 birthYear，跳过 yearly 生成）
    for (const p of PILLARS) {
      const base = calculateTieban(p);
      for (const c of base.clauses) {
        if (femaleExclusive(c.clause, c.id)) hits.push({ p, birthYear: undefined, clauseId: c.id });
      }
    }
    // 流年：8 组 × 3 个代表出生年 + 真实触发组合（TRIGGER_PILLARS × 1985）
    for (const p of PILLARS) {
      for (const y of [1900, 1950, 2000]) {
        const base = calculateTieban({ ...p, birthYear: y });
        for (const yc of base.yearlyClauses ?? []) {
          if (yc.clause && femaleExclusive(yc.clause, yc.clauseId ?? undefined)) hits.push({ p, birthYear: y, clauseId: yc.clauseId ?? 0 });
        }
      }
    }
    {
      const base = calculateTieban({ ...TRIGGER_PILLARS, birthYear: TRIGGER_BIRTH_YEAR });
      for (const yc of base.yearlyClauses ?? []) {
        if (yc.clause && femaleExclusive(yc.clause, yc.clauseId ?? undefined)) hits.push({ p: TRIGGER_PILLARS, birthYear: TRIGGER_BIRTH_YEAR, clauseId: yc.clauseId ?? 0 });
      }
    }

    // 自证扫描有效：真实触发组合保证 hits 非空（防未来回归时测试空转）
    expect(hits.length).toBeGreaterThan(0);

    // male 版本必须排除全部命中条文
    for (const h of hits.slice(0, 20)) {
      const male = calculateTieban({ ...h.p, birthYear: h.birthYear, gender: 'male' });
      expect(male.clauses.some(c => c.id === h.clauseId), `男盘仍输出女命条文 ${h.clauseId}`).toBe(false);
      if (h.birthYear !== undefined) {
        expect((male.yearlyClauses ?? []).some(y => y.clauseId === h.clauseId), `男盘流年仍输出女命条文 ${h.clauseId}`).toBe(false);
      }
    }
  });
});
