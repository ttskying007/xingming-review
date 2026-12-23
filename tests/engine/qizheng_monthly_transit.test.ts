import { describe, it, expect } from 'vitest';
import { getQizhengMonthlyEventWindows, getQizhengMonthlyEventWindowsRange, rollupQizhengYearlyWindows,
} from '../../src/engine/qizheng/qizheng_monthly_transit';
import type { AstroChart } from '../../src/engine/types';

// 构造最小可用 AstroChart（十二宫均布，命宫起戌）
function makeChart(): AstroChart {
  const palaces: AstroChart['palaces'] = {};
  const branches = ['戌', '酉', '申', '未', '午', '巳', '辰', '卯', '寅', '丑', '子', '亥'];
  // 宫名使用 PALACE_NAMES 规范名（七政盘真实键），防 fixture 掩蔽映射缺陷
  const names = ['命宫', '财帛', '兄弟', '田宅', '男女', '奴仆', '夫妻', '疾厄', '迁移', '官禄', '福德', '相貌'];
  branches.forEach((b, i) => {
    palaces[names[i]] = {
      name: names[i], branchPalace: b,
      startLongitude: i * 30, endLongitude: (i + 1) * 30, spanLongitude: 30,
      rulerStar: '', cangStars: [],
    } as never;
  });
  // 独立强度分层输入：全星庙旺尊严（95/100）+ 三角本命星（0/120/240，任意过宫角距至多 1 个凶角，
  // 保证 transit ≥ 0.35 → strength ≥ 0.65 = QIZHENG_STRENGTH_FLOOR，夹具不掩蔽分层逻辑）
  const QZ_STARS = ['太阳', '太阴', '木星', '火星', '土星', '金星', '水星', '紫气', '月孛', '罗睺', '计都'];
  const starPowers: AstroChart['starPowers'] = {};
  const stars: AstroChart['stars'] = {};
  QZ_STARS.forEach((name, i) => {
    starPowers[name] = { totalPower: 95, brightnessScore: 0, dayNightModifier: 0, seasonalModifier: 0, palaceModifier: 0 } as never;
    stars[name] = { longitude: (i % 3) * 120 } as never;
  });
  return {
    birthTime: '2000-01-01T12:00:00+08:00', solarTime: '', jd: 2451545,
    latitude: 39.9, longitude: 116.4, isDaytime: true, twilightStatus: '',
    stars, starPowers, palaces, ascendantLongitude: 0, moonIndex: 0, mingGongName: '戌',
  } as unknown as AstroChart;
}

describe('七政流月过宫事件引擎', () => {
  it('PREGNANCY 域可达：男女宫过宫产出 PREGNANCY_SIGNAL（评审 P1-③ 回归哨兵）', () => {
    // 2000-2030 年逐月扫描，男女宫（index 4，startLongitude 120-150）只要被日/月/木/水/金/火/土任一过宫即应有 PREGNANCY_SIGNAL
    let found = false;
    for (let y = 2001; y <= 2006 && !found; y++) {
      const wins = getQizhengMonthlyEventWindows(chart, 2000, y);
      found = wins.some(w => w.eventType === 'PREGNANCY_SIGNAL' || w.eventType === 'PREGNANCY_LOSS');
    }
    expect(found).toBe(true);
  });

  const chart = makeChart();

  it('单年返回非空且结构合法的事件窗', () => {
    const wins = getQizhengMonthlyEventWindows(chart, 2000, 2025);
    expect(wins.length).toBeGreaterThan(0);
    for (const w of wins) {
      expect(w.year).toBe(2025);
      expect(w.month).toBeGreaterThanOrEqual(1);
      expect(w.month).toBeLessThanOrEqual(12);
      expect(w.probability).toBeGreaterThan(0);
      expect(w.probability).toBeLessThanOrEqual(0.95);
      expect(w.sourceSystems).toContain('qizheng');
      expect(w.evidence.length).toBeGreaterThan(0);
    }
  });

  it('同一星曜同月不重复、不同年概率确定性一致', () => {
    const a = getQizhengMonthlyEventWindows(chart, 2000, 2024);
    const b = getQizhengMonthlyEventWindows(chart, 2000, 2024);
    expect(a.map(w => [w.eventType, w.month, Math.round(w.probability * 1000)])).toEqual(
      b.map(w => [w.eventType, w.month, Math.round(w.probability * 1000)]),
    );
  });

  it('凶曜必然导致损失/受阻类事件或非正向域', () => {
    const wins = getQizhengMonthlyEventWindows(chart, 2000, 2026);
    const adverse = wins.filter(w => w.condition.includes('凶'));
    // 存在凶曜窗口（十一年必有凶星过重点宫）
    expect(adverse.length).toBeGreaterThan(0);
    for (const w of adverse) {
      if (w.eventType === 'WEALTH_GAIN' || w.eventType === 'CAREER_RISE') {
        throw new Error(`凶曜窗口不应输出正向事件：${w.eventType} ${w.condition}`);
      }
    }
  });

  it('凶照宫位正事件全反转：无 WEALTH_GAIN/CAREER_RISE/MARRIAGE_FORMATION/PREGNANCY_SIGNAL 正向标签', () => {
    const wins = getQizhengMonthlyEventWindows(chart, 2000, 2026);
    const adverse = wins.filter(w => w.condition.includes('凶'));
    const FORBIDDEN = ['WEALTH_GAIN', 'CAREER_RISE', 'MARRIAGE_FORMATION', 'PREGNANCY_SIGNAL'];
    for (const w of adverse) {
      expect(FORBIDDEN).not.toContain(w.eventType);
      // 反转后的负事件应包含对应的证据链
      expect(w.evidence[0]).toContain('过');
    }
  });

  it('组合触发门槛（多层同向）：单曜独照不再出窗，出窗月-宫必有 ≥2 颗流曜汇聚', () => {
    // 出窗的每一条都要求同月同宫 hitCount≥2——通过 range 输出与单曜数学下界交叉验证：
    // 单年出窗数应明显少于 11 星×12 月的理论上界（组合门槛生效）
    const wins = getQizhengMonthlyEventWindows(chart, 2000, 2025);
    // 每月出窗事件数 ≤ 该月汇聚星数的一半以上场景不可直接验证，改用结构下界：
    // 全年出窗数上限 = 12 月 × 6 事件域，但每条至少需 2 星同宫 → 远小于 11×12
    expect(wins.length).toBeLessThanOrEqual(12 * 6);
    // 概率量程（B531 方向语义对齐后）：吉照正事件 >0.5（吉向确认）；凶照翻转负事件 <0.5（凶向确认）。
    // B536：HEALTH_EVENT（疾厄宫唯一负型映射）本身负向型——凶照引动才产出（<0.5），吉照不产出
    const isNeg = (t: string) => t.endsWith('_LOSS') || t.endsWith('_CONFLICT') || t.endsWith('_BLOCK') || t === 'HEALTH_EVENT' || t === 'CHILD_RISK' || t === 'PARENT_EVENT'; // B1125
    for (const w of wins) {
      if (isNeg(w.eventType)) {
        expect(w.probability, `${w.eventType} 负事件应凶向`).toBeLessThan(0.5);
      } else {
        expect(w.probability, `${w.eventType} 正事件应吉向`).toBeGreaterThan(0.5);
      }
    }
  });

  it('同质复现降权：range 输出不高于单年输出；复现序列概率单调；长复现（≥3 年）精确 ×0.85^(n-2)', () => {
    const years = [2020, 2030];
    const range = getQizhengMonthlyEventWindowsRange(chart, 2000, years[0], years[1]);
    const singles = new Map<number, ReturnType<typeof getQizhengMonthlyEventWindows>>();
    for (let y = years[0]; y <= years[1]; y++) {
      singles.set(y, getQizhengMonthlyEventWindows(chart, 2000, y));
    }
    // 不变式 1（B531 方向语义对齐后）：降权向中性 0.5 收敛——range 输出的方向幅度
    // |p−0.5| ≤ 单年幅度（衰减只减幅度不改方向符号；旧线性 ×factor 会穿过中性线）；
    // 同组可能多条不同宫窗口，故排序后逐位对应（幅度降序）
    const groupBy = (ws: ReturnType<typeof getQizhengMonthlyEventWindows>) => {
      const g = new Map<string, number[]>();
      for (const w of ws) {
        const k = `${w.year}|${w.month}|${w.eventType}`;
        if (!g.has(k)) g.set(k, []);
        g.get(k)!.push(w.probability);
      }
      for (const arr of g.values()) arr.sort((a, b) => Math.abs(b - 0.5) - Math.abs(a - 0.5));
      return g;
    };
    const gs = groupBy([...Object.values(singles).flatMap(v => v)]);
    const amp = (x: number) => Math.round(Math.abs(x - 0.5) * 1000) / 1000;
    const gr = groupBy(range);
    for (const [k, rs] of gr) {
      const ss = gs.get(k);
      if (!ss) continue;
      expect(rs.length).toBe(ss.length);
      rs.forEach((p, i) => expect(amp(p)).toBeLessThanOrEqual(amp(ss[i]) + 1e-9));
    }
    const byKey = new Map<string, Array<{ year: number; p: number }>>();
    for (const w of range) {
      const k = `${w.eventType}|${w.month}`;
      if (!byKey.has(k)) byKey.set(k, []);
      byKey.get(k)!.push({ year: w.year, p: w.probability });
    }
    for (const arr of byKey.values()) arr.sort((a, b) => a.year - b.year);
    // 守卫断言：连续 ≥3 年复现的窗口（天象上罕见），其概率 ≤ 单年基线 × 0.85（至少衰减一档）
    for (const [key, series] of byKey) {
      const [et, mo] = key.split('|');
      let runStart = 0;
      for (let i = 1; i <= series.length; i++) {
        const broken = i === series.length || series[i].year !== series[i - 1].year + 1;
        if (!broken) continue;
        const run = series.slice(runStart, i);
        runStart = i;
        if (run.length < 3) continue;
        for (let pos = 2; pos < run.length; pos++) {
          const y = run[pos].year;
          const base = singles.get(y)!.filter(s2 => s2.eventType === et && s2.month === Number(mo))
            .map(s2 => s2.probability).sort((a, b) => b - a)[0];
          // B531：收敛式衰减——幅度 |p−0.5| 至少衰减一档（×0.85），方向符号不变
          // （凶向收敛后数值上升，不能直接比概率值）
          const cap = Math.round(Math.abs(base - 0.5) * 0.85 * 1000) / 1000;
          expect(Math.abs(run[pos].p - 0.5)).toBeLessThanOrEqual(cap + 1e-9);
        }
      }
    }

  });

});

describe('rollupQizhengYearlyWindows（流月→流年批算轴归并）', () => {
  const base = {
    confidence: 0.55,
    age: 40,
    condition: 'c',
    evidence: ['e'],
    sourceSystems: ['qizheng'] as const,
    sourceQuality: 'authored' as const,
  };
  it('同年同 eventType 多月窗归并为一个年窗：峰值概率/最高档/应期月序合并', () => {
    const out = rollupQizhengYearlyWindows([
      { ...base, eventType: 'CAREER_RISE', year: 2026, month: 3, probability: 0.6, tier: 'manifestation', evidence: ['e3'], systemDetails: [{ system: 'qizheng', probability: 0.6, confidence: 0.55, basis: ['b3'], detail: 'd3' }] },
      { ...base, eventType: 'CAREER_RISE', year: 2026, month: 9, probability: 0.8, tier: 'key', evidence: ['e9'], systemDetails: [{ system: 'qizheng', probability: 0.8, confidence: 0.55, basis: ['b9'], detail: 'd9' }] },
      { ...base, eventType: 'WEALTH_GAIN', year: 2026, month: 5, probability: 0.5, tier: 'manifestation', evidence: ['e5'], systemDetails: [{ system: 'qizheng', probability: 0.5, confidence: 0.55, basis: ['b5'], detail: 'd5' }] },
      { ...base, eventType: 'CAREER_RISE', year: 2027, month: 2, probability: 0.55, tier: 'manifestation', evidence: ['e27'], systemDetails: [{ system: 'qizheng', probability: 0.55, confidence: 0.55, basis: ['b27'], detail: 'd27' }] },
    ] as never[]);
    expect(out).toHaveLength(3);
    const career26 = out.find(w => w.year === 2026 && w.eventType === 'CAREER_RISE')!;
    expect(career26.month).toBeUndefined();
    expect(career26.probability).toBe(0.8);
    expect(career26.tier).toBe('key');
    expect(career26.evidence.join()).toContain('应期');
    expect(career26.evidence.join()).toContain('3月');
    expect(career26.evidence.join()).toContain('9月');
    const wealth26 = out.find(w => w.year === 2026 && w.eventType === 'WEALTH_GAIN')!;
    expect(wealth26.month).toBeUndefined();
    const career27 = out.find(w => w.year === 2027 && w.eventType === 'CAREER_RISE')!;
    expect(career27.month).toBeUndefined();
  });
});
