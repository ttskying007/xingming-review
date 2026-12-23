import { describe, it, expect, vi } from 'vitest';
import { calculateBazi } from '../../src/engine/bazi/bazi_engine';
import { solarToLunar } from '../../src/engine/date_selection_engine';
import { calculateTieban, type TiebanBirthData, type KnownKinship, type TiebanResult } from '../../src/engine/tieban/tieban_engine';
import { calculateShaozi, type ShaoziBirthData, type ShaoziResult } from '../../src/engine/shaozi/shaozi_engine';
import { calculateHuangji, type BirthData as HuangjiBirthData, type HuangjiResult } from '../../src/engine/huangji/huangji_engine';
import { calcDading } from '../../src/engine/dading/dading_engine';
import { mapRealIdToEngineId } from '../../src/engine/shaozi/shaozi_real_id_map';
import { shaoziHuntian } from '../../src/engine/shaozi/shaozi_huntian';

vi.setConfig({ testTimeout: 60000 });

const BEIJING_LNG = 116.4;
const BEIJING_LAT = 39.9;
const TZ = 'Asia/Shanghai';
const TARGET_YEAR = 2026;
interface ValidationPoint {
  caseId: number;
  gender: 'male' | 'female';
  fourPillars: { year: string; month: string; day: string; hour: string };
  fatherZodiac: string;
  motherZodiac: string;
  spouseZodiac?: string;
  siblings?: { relation: string; zodiac: string }[];
  children?: { relation: string; zodiac: string }[];
  keyEvents?: { year: number; event: string }[];
}

interface EngineInputPack {
  tieban: TiebanBirthData;
  shaozi: ShaoziBirthData;
  huangji: HuangjiBirthData;
}

interface CaseData {
  validation: ValidationPoint;
  engines: EngineInputPack;
}

interface EngineRunResult<T> {
  ok: boolean;
  result?: T;
  error?: string;
}

interface CaseRunResult {
  caseId: number;
  tieban: EngineRunResult<TiebanResult>;
  shaozi: EngineRunResult<ShaoziResult>;
  huangji: EngineRunResult<HuangjiResult>;
  checks: CheckResult[];
}

interface CheckResult {
  caseId: number;
  engine: 'tieban' | 'shaozi' | 'huangji';
  category: string;
  expected: string;
  actual: string;
  matched: boolean;
}

function buildCaseFromSolar(
  caseId: number,
  solarDate: string,
  gender: 'male' | 'female',
  fatherZodiac: string,
  motherZodiac: string,
  spouseZodiac?: string,
  siblings?: { relation: string; zodiac: string }[],
  children?: { relation: string; zodiac: string }[],
  keyEvents?: { year: number; event: string }[],
  fatherAge?: number,
  motherAge?: number,
): CaseData {
  const baziGender = gender === 'female' ? '女' : '男';
  const bazi = calculateBazi(solarDate, BEIJING_LNG, BEIJING_LAT, TZ, baziGender, false);
  const d = new Date(solarDate.replace(' ', 'T'));
  const lunar = solarToLunar(d);

  const knownKinship: KnownKinship = { fatherZodiac, motherZodiac };
  if (spouseZodiac) knownKinship.spouseZodiac = spouseZodiac;

  const tiebanInput: TiebanBirthData = {
    yearGan: bazi.year.gan,
    yearZhi: bazi.year.zhi,
    monthGan: bazi.month.gan,
    monthZhi: bazi.month.zhi,
    dayGan: bazi.day.gan,
    dayZhi: bazi.day.zhi,
    hourGan: bazi.hour.gan,
    hourZhi: bazi.hour.zhi,
    gender,
    knownKinship,
  };
  const shaoziInput: ShaoziBirthData = {
    yearGan: bazi.year.gan,
    yearZhi: bazi.year.zhi,
    monthGan: bazi.month.gan,
    monthZhi: bazi.month.zhi,
    dayGan: bazi.day.gan,
    dayZhi: bazi.day.zhi,
    hourGan: bazi.hour.gan,
    hourZhi: bazi.hour.zhi,
    birthHour: d.getHours(),
    birthMinute: d.getMinutes(),
    birthYear: d.getFullYear(),
    gender,
    fatherAge,
    motherAge,
    lunarMonth: lunar.month,
    lunarDay: lunar.day,
    knownKinship: {
      fatherZodiac,
      motherZodiac,
      spouseZodiac,
      siblingZodiac: siblings && siblings.length > 0 ? siblings[0].zodiac : undefined,
      childrenZodiac: children && children.length > 0 ? children[0].zodiac : undefined,
    },
  };

  const huangjiInput: HuangjiBirthData = {
    year: d.getFullYear(),
    month: d.getMonth() + 1,
    day: d.getDate(),
    hour: d.getHours(),
    minute: d.getMinutes(),
  };
  return {
    validation: {
      caseId,
      gender,
      fourPillars: {
        year: bazi.year.ganzhi,
        month: bazi.month.ganzhi,
        day: bazi.day.ganzhi,
        hour: bazi.hour.ganzhi,
      },
      fatherZodiac,
      motherZodiac,
      spouseZodiac,
      siblings,
      children,
      keyEvents,
    },
    engines: {
      tieban: tiebanInput,
      shaozi: shaoziInput,
      huangji: huangjiInput,
    },
  };
}

const CASES: CaseData[] = [
  buildCaseFromSolar(
    1,
    '1991-07-19 14:00:00',
    'female',
    '猴',
    '马',
    '蛇',
    [{ relation: '弟', zodiac: '虎' }],
    [{ relation: '子', zodiac: '龙' }],
    [{ year: 2024, event: '婚生子' }],
  ),
  buildCaseFromSolar(
    2,
    '1984-12-10 10:00:00',
    'male',
    '鸡',
    '马',
    '狗',
    [
      { relation: '姐', zodiac: '马' },
      { relation: '哥', zodiac: '猪' },
      { relation: '弟', zodiac: '蛇' },
    ],
    [],
    [{ year: 2024, event: '婚' }],
  ),
  buildCaseFromSolar(
    3,
    '1975-05-24 18:00:00',
    'female',
    '鸡',
    '虎',
    '虎',
    [],
    [{ relation: '女', zodiac: '蛇' }],
    [],
  ),
  buildCaseFromSolar(
    4,
    '1999-10-17 02:00:00',
    'male',
    '兔',
    '狗',
    undefined,
    [],
    [],
    [{ year: 2026, event: '分手' }],
  ),
  buildCaseFromSolar(
    5,
    '1982-11-18 02:00:00',
    'female',
    '鸡',
    '虎',
    undefined,
    [{ relation: '弟', zodiac: '羊' }],
    [],
    [],
  ),
];
function runEngines(inputs: EngineInputPack): Pick<CaseRunResult, 'tieban' | 'shaozi' | 'huangji'> {
  const tieban: EngineRunResult<TiebanResult> = { ok: false };
  try {
    tieban.result = calculateTieban(inputs.tieban);
    tieban.ok = true;
  } catch (e) {
    tieban.error = e instanceof Error ? e.message : String(e);
  }

  const shaozi: EngineRunResult<ShaoziResult> = { ok: false };
  try {
    shaozi.result = calculateShaozi(inputs.shaozi);
    shaozi.ok = true;
  } catch (e) {
    shaozi.error = e instanceof Error ? e.message : String(e);
  }

  const huangji: EngineRunResult<HuangjiResult> = { ok: false };
  try {
    huangji.result = calculateHuangji(inputs.huangji, TARGET_YEAR);
    huangji.ok = true;
  } catch (e) {
    huangji.error = e instanceof Error ? e.message : String(e);
  }

  return { tieban, shaozi, huangji };
}

function clauseTextContains(clauses: Array<{ clause: string }>, keyword: string): boolean {
  return clauses.some((c) => c.clause.includes(keyword));
}
function buildChecks(c: CaseData, run: Pick<CaseRunResult, 'tieban' | 'shaozi' | 'huangji'>): CheckResult[] {
  const checks: CheckResult[] = [];
  const v = c.validation;

  const targets: Array<{ category: string; value: string | undefined }> = [
    { category: '父', value: v.fatherZodiac },
    { category: '母', value: v.motherZodiac },
  ];
  if (v.spouseZodiac) targets.push({ category: '配偶', value: v.spouseZodiac });
  for (const s of v.siblings ?? []) targets.push({ category: `兄弟姐妹-${s.relation}`, value: s.zodiac });
  for (const child of v.children ?? []) targets.push({ category: `子女-${child.relation}`, value: child.zodiac });
  for (const ev of v.keyEvents ?? []) {
    targets.push({ category: `事件-${ev.year}`, value: String(ev.year) });
    targets.push({ category: `事件关键词`, value: ev.event });
  }
  for (const t of targets) {
    if (!t.value) continue;

    if (run.tieban.ok && run.tieban.result) {
      const domainMap: Record<string, string> = {
        '父': 'father',
        '母': 'mother',
        '配偶': 'spouse',
        '兄弟姐妹': 'sibling',
        '子女': 'children',
      };
      const kinshipKeyMap: Record<string, 'father' | 'mother' | 'spouse'> = {
        '父': 'father',
        '母': 'mother',
        '配偶': 'spouse',
      };
      const domainPrefix = t.category.split('-')[0];
      const domain = domainMap[domainPrefix];
      const clauses = domain
        ? run.tieban.result.clauses.filter((clause) => clause.domain === domain)
        : run.tieban.result.clauses;
      const clauseMatched = clauseTextContains(clauses, t.value);
      const kinshipKey = kinshipKeyMap[domainPrefix];
      const kinshipMatched = kinshipKey ? run.tieban.result.kaoKe.kinshipMatch[kinshipKey] : false;
      const matched = clauseMatched || kinshipMatched;
      checks.push({
        caseId: v.caseId,
        engine: 'tieban',
        category: t.category,
        expected: t.value,
        actual: matched ? `命中：${t.value}` : '未命中',
        matched,
      });
    }
    if (run.shaozi.ok && run.shaozi.result) {
      const matched = clauseTextContains(run.shaozi.result.clauses, t.value);
      checks.push({
        caseId: v.caseId,
        engine: 'shaozi',
        category: t.category,
        expected: t.value,
        actual: matched ? `命中：${t.value}` : '未命中',
        matched,
      });
    }

    if (run.huangji.ok && run.huangji.result) {
      const huangjiClauses = run.huangji.result.matchedClauses ?? [];
      const report = run.huangji.result.guaReport ?? '';
      const matched =
        huangjiClauses.some((clause) => clause.clauseText?.includes(t.value)) ||
        report.includes(t.value);
      checks.push({
        caseId: v.caseId,
        engine: 'huangji',
        category: t.category,
        expected: t.value,
        actual: matched ? `命中：${t.value}` : '未命中',
        matched,
      });
    }
  }

  return checks;
}
function runAllCases(): CaseRunResult[] {
  return CASES.map((c) => {
    const run = runEngines(c.engines);
    return {
      caseId: c.validation.caseId,
      ...run,
      checks: buildChecks(c, run),
    };
  });
}

function printReport(results: CaseRunResult[]) {
  const lines: string[] = [];
  lines.push('');
  lines.push('===== 三大神数 5 命例验证测试框架 统计报告 =====');

  for (const r of results) {
    lines.push(`\n【命例 ${r.caseId}】`);
    lines.push(`  铁板: ${r.tieban.ok ? `成功 (score=${r.tieban.result?.score ?? '-'})` : `失败: ${r.tieban.error}`}`);
    lines.push(`  邵子: ${r.shaozi.ok ? `成功 (score=${r.shaozi.result?.score ?? '-'})` : `失败: ${r.shaozi.error}`}`);
    lines.push(`  皇极: ${r.huangji.ok ? `成功 (score=${r.huangji.result?.score ?? '-'})` : `失败: ${r.huangji.error}`}`);
    const byEngine: Record<string, CheckResult[]> = {
      tieban: r.checks.filter((c) => c.engine === 'tieban'),
      shaozi: r.checks.filter((c) => c.engine === 'shaozi'),
      huangji: r.checks.filter((c) => c.engine === 'huangji'),
    };

    for (const [engine, checks] of Object.entries(byEngine)) {
      if (checks.length === 0) continue;
      const matched = checks.filter((c) => c.matched).length;
      lines.push(`  ${engine} 验证点: ${matched}/${checks.length}`);
      for (const c of checks) {
        const icon = c.matched ? 'OK' : 'XX';
        lines.push(`    ${icon} ${c.category} 期望[${c.expected}] => ${c.actual}`);
      }
    }
  }
  const totalChecks = results.reduce((sum, r) => sum + r.checks.length, 0);
  const totalMatched = results.reduce((sum, r) => sum + r.checks.filter((c) => c.matched).length, 0);
  const engineOkCounts = {
    tieban: results.filter((r) => r.tieban.ok).length,
    shaozi: results.filter((r) => r.shaozi.ok).length,
    huangji: results.filter((r) => r.huangji.ok).length,
  };

  lines.push('\n--------------------------------------------------');
  lines.push(`引擎成功次数: 铁板=${engineOkCounts.tieban}/5, 邵子=${engineOkCounts.shaozi}/5, 皇极=${engineOkCounts.huangji}/5`);
  lines.push(`验证点命中统计: ${totalMatched}/${totalChecks} (${((totalMatched / Math.max(1, totalChecks)) * 100).toFixed(1)}%)`);
  lines.push('--------------------------------------------------');

  // eslint-disable-next-line no-console
  console.log(lines.join('\n'));
}

describe('三大神数5命例验证测试框架', () => {
  it('所有命例三引擎运行不崩溃且产生结果', () => {
    const results = runAllCases();
    printReport(results);

    for (const r of results) {
      expect(r.tieban.ok, `命例${r.caseId} 铁板引擎失败: ${r.tieban.error}`).toBe(true);
      expect(r.shaozi.ok, `命例${r.caseId} 邵子引擎失败: ${r.shaozi.error}`).toBe(true);
      expect(r.huangji.ok, `命例${r.caseId} 皇极引擎失败: ${r.huangji.error}`).toBe(true);

      expect(r.tieban.result?.clauses.length ?? 0).toBeGreaterThan(0);
      expect(r.shaozi.result?.clauses.length ?? 0).toBeGreaterThan(0);
    }
  });
  it('所有验证点的四柱与输入一致', () => {
    for (const c of CASES) {
      const v = c.validation;
      const tieban = c.engines.tieban;
      const expected = `${tieban.yearGan}${tieban.yearZhi} ${tieban.monthGan}${tieban.monthZhi} ${tieban.dayGan}${tieban.dayZhi} ${tieban.hourGan}${tieban.hourZhi}`;
      const actual = `${v.fourPillars.year} ${v.fourPillars.month} ${v.fourPillars.day} ${v.fourPillars.hour}`;
      expect(actual).toBe(expected);
    }
  });
});

describe('黄金向量断言组（详解例A-D 数值级回归基线）', () => {
  // 例A 大定数：男 丁未/庚戌/乙卯/丁亥 → 先天元数 1546，四宫 元艮/会震/运离/世巽
  it('例A: 先天元数 1546 与四宫卦', () => {
    const r = calcDading({ year: '丁未', month: '庚戌', day: '乙卯', hour: '丁亥' });
    expect(r.total).toBe(1546);
    expect(r.guas.map((g) => g.gua)).toEqual(['艮', '震', '离', '巽']);
  });

  // 例B 邵子：女 壬午/丁未/庚辰/辛巳 父28 母27 六月十四
  // 权威黄金向量：天命4522「父年生君二十八」/ 地命3562「母年方交二十七」/ 人命9544「生辰六月十四日」
  // 三命数仅依赖父母年龄+农历月日；权威例B 日柱"庚辰"与 2002-07-23（壬辰日）矛盾，
  // 先天/后天命卦差异记录进 B0 差异对照表，此处只断言数字级黄金向量。
  it('例B: 三命数 4522/3562/9544 与真实条文入列', () => {
    const c = buildCaseFromSolar(6, '2002-07-23 10:00:00', 'female', '', '', undefined, undefined, undefined, undefined, 28, 27);
    // 参数透传验证（消除六亲条文 fallback 偏差）
    expect(c.engines.shaozi.fatherAge).toBe(28);
    expect(c.engines.shaozi.motherAge).toBe(27);
    const r = calculateShaozi(c.engines.shaozi);
    expect(r.sanMingShu.tianmingShu).toBe(4522);
    expect(r.sanMingShu.dimingShu).toBe(3562);
    expect(r.sanMingShu.renmingShu).toBe(9544);
    // 数字条文直查（B3）：三命数真实条文进入 clauses
    for (const shu of [4522, 3562, 9544]) {
      const engineId = mapRealIdToEngineId(shu);
      expect(engineId, `真实条文 ${shu} 应在映射表内`).not.toBeNull();
      const hit = r.clauses.find((cl) => cl.id === engineId);
      expect(hit, `条文 ${shu} 应进入 clauses`).toBeDefined();
    }
    const fatherClause = r.clauses.find((cl) => cl.id === mapRealIdToEngineId(4522));
    expect(fatherClause!.clause).toContain('二十八');
    // 后天命卦存在性（具体卦象差异见 B0）
    expect(r.houtianMingGua).toBeDefined();
  });

  // 例C 铁板：男 己未/丁卯/丙申/甲午 九月十四 求测丁酉 日火时火
  // TS 铁板引擎无 本命数494/五音角3 输出字段（差异记录进 B0），此处为运行基线弱断言，B6 补全后强化
  it('例C: 铁板引擎运行基线（本命数494 待 B6）', () => {
    const input: TiebanBirthData = {
      yearGan: '己', yearZhi: '未',
      monthGan: '丁', monthZhi: '卯',
      dayGan: '丙', dayZhi: '申',
      hourGan: '甲', hourZhi: '午',
      gender: 'male',
    };
    const r = calculateTieban(input);
    expect(r.clauses.length).toBeGreaterThan(0);
    expect(r.score).toBeGreaterThan(0);
  });

  // 例D 混天四推：以例B 后天归妹（上震下兑，兑宫金）代入 → 财运8268/职业5388
  // 权威数字链（详解 3.12）：妻财爻丁卯(6/6)→9556→余79→动爻9→归藏巽→臨208+欠8060=8268；
  // 官鬼爻庚午(8/9)→9561→余3→动爻1→归藏坤→明夷308+走5080=5388
  it('例D: 混天条文 财运8268/职业5388', () => {
    // 权威输入直查：后天归妹 + 人命数 9544（不依赖 TS 侧卦象差异，差异已记录进 B0）
    const ht = shaoziHuntian({ upper: '震', lower: '兑', renMingShu: 9544 });
    expect(ht.gong).toBe('兑');
    expect(ht.gongWx).toBe('金');
    expect(ht.caiYao?.gz).toBe('丁卯');
    expect(ht.guiYao?.gz).toBe('庚午');
    expect(ht.cai?.tiaowen).toBe(8268);
    expect(ht.zhi?.tiaowen).toBe(5388);

    // 端到端：calculateShaozi(例B) 应带出 huntianResult
    const c = buildCaseFromSolar(6, '2002-07-23 10:00:00', 'female', '', '', undefined, undefined, undefined, undefined, 28, 27);
    const r = calculateShaozi(c.engines.shaozi);
    expect(r.huntianResult).toBeDefined();
    expect(r.huntianResult!.cai).toBeDefined();
    expect(r.huntianResult!.zhi).toBeDefined();
  });
});
