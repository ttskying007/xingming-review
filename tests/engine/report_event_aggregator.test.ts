import { describe, it, expect } from 'vitest';
import { collectReportEventWindows, baziEventWindowsFromChart } from '../../src/engine/cross_system/report_event_aggregator';
import { calculateZiweiChart } from '../../src/engine/ziwei/ziwei_engine';
import { calculateBazi } from '../../src/engine/bazi/bazi_engine.ts';
import type { FullXMSYReport } from '../../src/engine/types';

describe('报告事件聚合器（多系同窗印证输入）', () => {
  it('无结果字段时返回空', () => {
    const out = collectReportEventWindows({} as FullXMSYReport);
    expect(out).toEqual([]);
  });

  it('有神数结果时聚合对应体系（年级窗口无 month）', () => {
    // 用最小 fixture：仅 tiebanResult 携带 flow 级结构
    const fake = {
      tiebanResult: {
        yearlyClauses: [
          { year: 2024, age: 33, clauseId: 123, clause: '娶妻纳采，家宅安宁', domain: '婚姻', formula: 'x', confidence: 0.7 },
          { year: 2025, age: 34, clauseId: 124, clause: '财源进益，利市三倍', domain: '财运', formula: 'x', confidence: 0.6 },
        ],
      },
    } as unknown as FullXMSYReport;
    const out = collectReportEventWindows(fake);
    const tieban = out.find(e => e.system === 'tieban');
    expect(tieban).toBeDefined();
    expect(tieban!.events.length).toBeGreaterThan(0);
    for (const w of tieban!.events) {
      expect(w.sourceSystems).toContain('tieban');
      expect(w.month).toBeUndefined();
    }
  });

  it('聚合输出结构：system + events 键合法', () => {
    const fake = {
      tiebanResult: { yearlyClauses: [{ year: 2024, age: 33, clauseId: 123, clause: '娶妻纳采', domain: '婚姻', formula: 'x', confidence: 0.7 }] },
      shaoziResult: { yearlyClauses: [{ year: 2024, age: 33, clauseId: 456, clause: '升职加官', subcategory: '仕途', matchMethod: 'exact', liunianTaixuan: 5, domain: '仕途', formula: 'x', confidence: 0.8 }] },
    } as unknown as FullXMSYReport;
    const out = collectReportEventWindows(fake);
    const sysNames = out.map(e => e.system);
    expect(sysNames).toContain('tieban');
    expect(sysNames).toContain('shaozi');
  });

  it('大定仅聚合最近 maxDadingYears 年', () => {
    const flow = [];
    for (let i = 0; i < 84; i++) {
      flow.push({ age: i + 1, year: 1984 + i, gz: '甲子', gua: '乾', gong: '元', n: i, stage: 'x', rel: 'x', qi: 'x', qixie: 'x', yjYear: 'x', yjWhy: 'x', shaJi: [], shaXiong: [], level: '平', tips: ['娶妻纳采'], clause: '娶妻纳采，家宅安宁', ciText: '娶妻纳采，家宅安宁', steps: [] });
    }
    const fake = { dadingResult: { flow } } as unknown as FullXMSYReport;
    const out = collectReportEventWindows(fake, 40);
    const dading = out.find(e => e.system === 'dading');
    const years = dading!.events.map(w => w.year);
    const now = new Date().getFullYear();
    expect(Math.min(...years)).toBeGreaterThanOrEqual(now - 40);
  });

  it('ziwei 分支：真实 ZiweiChart 经 buildZiweiMonthlyEvents 产出系统条目', () => {
    const chart = calculateZiweiChart({
      lunarYear: 1984, lunarMonth: 3, lunarDay: 15, hour: 5,
      yearGan: '甲', yearZhi: '子', gender: 'male', ziweiMode: 'sanhe',
    });
    const fake = { ziweiChart: chart } as unknown as FullXMSYReport;
    const out = collectReportEventWindows(fake);
    const ziwei = out.find(e => e.system === 'ziwei');
    expect(ziwei).toBeDefined();
    // 近 3 年紫微事件应非空（正常命盘必有事件命中）
    expect(ziwei!.events.length).toBeGreaterThan(0);
    for (const w of ziwei!.events) {
      expect(w.sourceSystems).toContain('ziwei');
      // 流月不独立判事件：主轴年窗不落 month，应期在 detail 叙述
      expect(w.month).toBeUndefined();
      expect(w.systemDetails[0].detail).toContain('应期');
    }
  }, 30_000);

  it('批次 A 回归哨兵：qizheng/ziwei 主轴窗覆盖年份跨度 >= 30 年', () => {
    // 最小可用七政盘（构造同 tests/engine/qizheng_monthly_transit.test.ts makeChart：
    // 全星庙旺 95 + 三角本命星，保证逐月 transit ≥ FLOOR，每年稳定出窗）
    const qzPalaces: Record<string, unknown> = {};
    const branches = ['戌', '酉', '申', '未', '午', '巳', '辰', '卯', '寅', '丑', '子', '亥'];
    const names = ['命宫', '财帛', '兄弟', '田宅', '男女', '奴仆', '夫妻', '疾厄', '迁移', '官禄', '福德', '相貌'];
    branches.forEach((b, i) => {
      qzPalaces[names[i]] = {
        name: names[i], branchPalace: b,
        startLongitude: i * 30, endLongitude: (i + 1) * 30, spanLongitude: 30,
        rulerStar: '', cangStars: [],
      };
    });
    const QZ_STARS = ['太阳', '太阴', '木星', '火星', '土星', '金星', '水星', '紫气', '月孛', '罗睺', '计都'];
    const qzStars: Record<string, unknown> = {};
    const qzPowers: Record<string, unknown> = {};
    QZ_STARS.forEach((name, i) => {
      qzPowers[name] = { totalPower: 95, brightnessScore: 0, dayNightModifier: 0, seasonalModifier: 0, palaceModifier: 0 };
      qzStars[name] = { longitude: (i % 3) * 120 };
    });
    const qzChart = {
      birthTime: '2000-01-01T12:00:00+08:00', solarTime: '', jd: 2451545,
      latitude: 39.9, longitude: 116.4, isDaytime: true, twilightStatus: '',
      stars: qzStars, starPowers: qzPowers, palaces: qzPalaces,
      ascendantLongitude: 0, moonIndex: 0, mingGongName: '戌',
    } as unknown as FullXMSYReport['astrometricData'];

    const zwChart = calculateZiweiChart({
      lunarYear: 1984, lunarMonth: 3, lunarDay: 15, hour: 5,
      yearGan: '甲', yearZhi: '子', gender: 'male', ziweiMode: 'sanhe',
    });

    // qizheng：显式 32 年区间（验证 options 透传）；birthYear=2000 与夹具一致
    const qzOut = collectReportEventWindows(
      { astrometricData: qzChart, inputData: { birthDateTime: '2000-01-01T12:00:00' } } as unknown as FullXMSYReport,
      40, { fromYear: 2001, toYear: 2032 },
    );
    const qz = qzOut.find(e => e.system === 'qizheng');
    expect(qz).toBeDefined();
    const qzYears = qz!.events.map(w => w.year);
    expect(qzYears.length).toBeGreaterThan(0);
    // 修复前硬编码 nowYear±1 → 跨度 ≤2；参数化后必须覆盖主轴
    expect(Math.max(...qzYears) - Math.min(...qzYears)).toBeGreaterThanOrEqual(30);

    // ziwei：显式固定区间（确定性哨兵，不随 nowYear 漂移；无 inputData → legacy 全引动档逐年有窗）
    const zwOut = collectReportEventWindows(
      { ziweiChart: zwChart } as unknown as FullXMSYReport,
      40, { fromYear: 2001, toYear: 2032 },
    );
    const zw = zwOut.find(e => e.system === 'ziwei');
    expect(zw).toBeDefined();
    const zwYears = zw!.events.map(w => w.year);
    expect(zwYears.length).toBeGreaterThan(0);
    expect(Math.min(...zwYears)).toBeGreaterThanOrEqual(2001);
    expect(Math.max(...zwYears)).toBeLessThanOrEqual(2032);

    // 出生年夹逼：默认主轴窗不得产出出生年前伪事件（P1 回归哨兵，daa84db 评审发现）
    const clampedOut = collectReportEventWindows(
      { astrometricData: qzChart, inputData: { birthDateTime: '2000-01-01T12:00:00' } } as unknown as FullXMSYReport,
    );
    const clampedQz = clampedOut.find(e => e.system === 'qizheng');
    if (clampedQz && clampedQz.events.length) {
      expect(Math.min(...clampedQz.events.map(w => w.year))).toBeGreaterThanOrEqual(2000);
    }
  }, 60_000);

  it('huangji 分支：带 sixMonthlyCalendar 的真实结构产出系统条目', () => {
    const fake = {
      huangjiResult: {
        sixMonthlyCalendar: {
          year: 2024,
          months: [0, 1, 2, 3, 4, 5].map(i => ({
            startSolarTerm: ['冬至', '立春', '清明', '芒种', '立秋', '寒露'][i],
            endSolarTerm: ['立春', '清明', '芒种', '立秋', '寒露', '大雪'][i],
            hexagram: '乾',
            changingYao: i + 1,
            score: 60,
            interpretation: '财运亨通，财源广进',
          })),
        },
      },
    } as unknown as FullXMSYReport;
    const out = collectReportEventWindows(fake);
    const huangji = out.find(e => e.system === 'huangji');
    expect(huangji).toBeDefined();
    expect(huangji!.events.length).toBeGreaterThan(0);
    for (const w of huangji!.events) {
      expect(w.sourceSystems).toContain('huangji');
      // 跨年归属修正（2026-08-27）：冬至卦管 12 月与次年 1 月，次年 1 月窗记卦年+1
      if (w.month === 1) expect(w.year).toBe(2025);
      else expect(w.year).toBe(2024);
    }
  });

  it('huangji 分支：yearlyScores 全量主路径产出主轴区间年窗（皇极扩程，2026-08-28）', () => {
    // 模拟报告携带 81 年值年卦全量（含事项域+四层加权分）→ 主轴区间 1990-2030 逐年出窗
    const yearlyScores = Array.from({ length: 81 }, (_, i) => {
      const year = 1984 + i;
      const score = [35, 48, 60, 72, 85][i % 5]; // 覆盖负向(≤40)/中段/高分三段
      return {
        year,
        gua: '丰', energy: 70, bianYao: (i % 6) + 1,
        phrase: i % 2 === 0 ? '财运亨通，财源广进' : '官非口舌，法务战克',
        finalScore: score,
        domain: i % 2 === 0 ? '财运' : '事业',
        formula: `值年卦丰（卦气70），四层加权：本命60×0.30+值年${score}×0.35+月卦60×0.20+日卦60×0.15`,
      };
    });
    const fake = {
      inputData: { birthDateTime: '1990-01-01T12:00:00' },
      huangjiResult: { yearlyScores },
    } as unknown as FullXMSYReport;
    const out = collectReportEventWindows(fake, 40); // 默认主轴窗（birthYear 1990 夹逼后 1990-2027）
    const huangji = out.find(e => e.system === 'huangji');
    expect(huangji).toBeDefined();
    expect(huangji!.events.length).toBeGreaterThan(0);
    const years = huangji!.events.map(w => w.year);
    // 修复前：仅单年值月卦历 → 41 年轴挤 1 年；扩程后必须覆盖主轴大部
    expect(new Set(years).size).toBeGreaterThanOrEqual(30);
    // 年窗不落 month（流月不独立判事件）+ 出生年夹逼
    for (const w of huangji!.events) {
      expect(w.month).toBeUndefined();
      expect(w.year).toBeGreaterThanOrEqual(1990);
    }
    // 域族映射方向语义：高分年正向、低分年负向（财运域族 WEALTH_GAIN/WEALTH_LOSS）
    const gainYears = huangji!.events.filter(w => w.eventType === 'WEALTH_GAIN').map(w => w.year);
    const lossYears = huangji!.events.filter(w => w.eventType === 'WEALTH_LOSS').map(w => w.year);
    expect(gainYears.length).toBeGreaterThan(0);
    expect(lossYears.length).toBeGreaterThan(0);
  });

  it('全寿程哨兵：默认主轴窗覆盖 birth..birth+80（含未来年份）', () => {
    // tieban 条文窗全量透传：1984..2064 年年出窗（财源进益，非门控域），验证默认终年 birth+80
    const yearlyClauses = Array.from({ length: 81 }, (_, i) => ({
      year: 1984 + i, age: i + 1, clause: '财源进益，利市三倍', domain: '财运', formula: 'x', confidence: 0.6,
    }));
    const fake = {
      inputData: { birthDateTime: '1984-03-15T12:00:00' },
      tiebanResult: { yearlyClauses },
    } as unknown as FullXMSYReport;
    const out = collectReportEventWindows(fake);
    const tieban = out.find(e => e.system === 'tieban');
    const years = tieban!.events.map(w => w.year);
    expect(Math.min(...years)).toBe(1984); // 首窗 ≥ 出生年（夹逼下界）
    expect(Math.max(...years)).toBeGreaterThanOrEqual(2050); // 未来年份有窗（修复前 nowYear+1 截断）
    expect(Math.max(...years)).toBe(2064); // 全量透传不截断
  });

  it('全寿程哨兵：大定有出生年时从出生年起取全周期', () => {
    const flow = [];
    for (let i = 0; i < 84; i++) {
      flow.push({ age: i + 1, year: 1984 + i, gz: '甲子', gua: '乾', gong: '元', n: i, stage: 'x', rel: 'x', qi: 'x', qixie: 'x', yjYear: 'x', yjWhy: 'x', shaJi: [], shaXiong: [], level: '平', tips: ['财源进益'], clause: '财源进益，利市三倍', ciText: '财源进益，利市三倍', steps: [] });
    }
    const fake = {
      inputData: { birthDateTime: '1984-03-15T12:00:00' },
      dadingResult: { flow },
    } as unknown as FullXMSYReport;
    const out = collectReportEventWindows(fake);
    const dading = out.find(e => e.system === 'dading');
    const years = dading!.events.map(w => w.year);
    expect(Math.min(...years)).toBe(1984); // 修复前 nowYear-40 截断
  });

  it('B1 域-年龄门控：幼年婚恋/置业被滤除、成年后保留、非门控域不受影响', () => {
    const fake = {
      inputData: { birthDateTime: '2020-03-15T12:00:00' },
      tiebanResult: {
        yearlyClauses: [
          // 娶妻纳采命中 MARRIAGE+PROPERTY 双 tag：2022 年（周岁 2）两者均低于门控 → 全滤
          { year: 2022, age: 3, clause: '娶妻纳采，家宅安宁', domain: '婚姻', formula: 'x', confidence: 0.7 },
          // 2040 年（周岁 20）：婚恋 ≥16、置业 ≥18 → 保留
          { year: 2040, age: 21, clause: '娶妻纳采，家宅安宁', domain: '婚姻', formula: 'x', confidence: 0.7 },
          // 财源进益（WEALTH_GAIN 非门控域）：周岁 2 也保留
          { year: 2022, age: 3, clause: '财源进益，利市三倍', domain: '财运', formula: 'x', confidence: 0.6 },
        ],
      },
    } as unknown as FullXMSYReport;
    const out = collectReportEventWindows(fake);
    const tieban = out.find(e => e.system === 'tieban')!;
    const types2022 = tieban.events.filter(w => w.year === 2022).map(w => w.eventType);
    expect(types2022).not.toContain('MARRIAGE_FORMATION');
    expect(types2022).not.toContain('PROPERTY_EVENT');
    expect(types2022).toContain('WEALTH_GAIN'); // 非门控域不设限
    const types2040 = tieban.events.filter(w => w.year === 2040).map(w => w.eventType);
    expect(types2040).toContain('MARRIAGE_FORMATION');
    expect(types2040).toContain('PROPERTY_EVENT');
  });

  it('B1 域-年龄门控：无出生年时不设限（向后兼容）', () => {
    const fake = {
      tiebanResult: {
        yearlyClauses: [
          { year: 2022, age: 3, clause: '娶妻纳采，家宅安宁', domain: '婚姻', formula: 'x', confidence: 0.7 },
        ],
      },
    } as unknown as FullXMSYReport;
    const out = collectReportEventWindows(fake);
    const tieban = out.find(e => e.system === 'tieban')!;
    expect(tieban.events.some(w => w.eventType === 'MARRIAGE_FORMATION')).toBe(true);
  });

  it('flattenEngineEventWindows：扁平化 + 概率降序 + 去重 + 截断 + condition 截断', async () => {
    const { flattenEngineEventWindows } = await import('../../src/engine/cross_system/report_event_aggregator');
    // 长 subcategory（>120 字符）迫使邵子 condition 超长，验证截断精确生效
    const longSub = '长'.repeat(150);
    const fake = {
      tiebanResult: {
        yearlyClauses: [
          // 概率 = B533 方向映射：吉向 0.5+raw×0.45（婚 raw=0.555→0.75；财进 raw=0.4752→0.71）、
        // 凶向 0.5−raw×0.45（破财 raw=0.38→0.33）；clauseId 省略走关键词打标（确定性）
          { year: 2024, age: 33, clause: '娶妻纳采，家宅安宁', domain: '婚姻', formula: 'x', confidence: 0.9 },
          { year: 2024, age: 33, clause: '娶妻纳采，家宅安宁', domain: '婚姻', formula: 'x', confidence: 0.9 }, // 完全重复→去重
          { year: 2025, age: 34, clause: '财源进益，利市三倍', domain: '财运', formula: 'x', confidence: 0.6 },
          { year: 2026, age: 35, clause: '破财耗损，谨防丢失', domain: '财运', formula: 'x', confidence: 0.5 },
        ],
      },
      shaoziResult: {
        yearlyClauses: [
          { year: 2027, age: 36, clause: '财源广进，买卖亨通', subcategory: longSub, domain: '财运', matchMethod: 'exact', liunianTaixuan: 5, formula: 'x', confidence: 0.5 },
        ],
      },
    } as unknown as FullXMSYReport;
    const out = flattenEngineEventWindows(fake);
    // 去重后 5 条（婚2024 命中 MARRIAGE+PROPERTY 两 tag，去重后铁板 4 + 邵子 1）
    expect(out.length).toBe(5);
    // 同 (system,type,year,month) 去重
    const keys = out.map(w => `${w.system}|${w.eventType}|${w.year}|${w.month ?? ''}`);
    expect(new Set(keys).size).toBe(keys.length);
    // 概率降序：首元素为概率最高的婚恋 2024（B533 映射后 0.5+0.555×0.45=0.75）
    expect(out[0].system).toBe('tieban');
    expect(out[0].eventType).toBe('MARRIAGE_FORMATION');
    expect(out[0].year).toBe(2024);
    expect(out[0].probability).toBe(Math.round(0.74975 * 100) / 100);
    for (let i = 1; i < out.length; i++) expect(out[i - 1].probability).toBeGreaterThan(out[i].probability);
    // 邵子 condition 超长被精确截断为 120
    const shaoziEntry = out.find(w => w.system === 'shaozi');
    expect(shaoziEntry).toBeDefined();
    expect(shaoziEntry!.condition.length).toBe(120);
    // maxWindows 截断（4 > 2，非平凡）
    expect(flattenEngineEventWindows(fake, 2).length).toBe(2);
    expect(flattenEngineEventWindows(fake, 2)[0].eventType).toBe('MARRIAGE_FORMATION');
  });
});

describe('八字 A 线（2026-08-30 换源：纯子平事件窗，废除七政贴牌）', () => {
  it('baziEventWindowsFromChart 产出真实子平事件窗（规则 ID 属 bazi_ 前缀，非七政 inference）', () => {
    const chart = calculateBazi('1990-08-20 12:00', 120.15, 30.28, 'Asia/Shanghai', '女', false);
    const out = baziEventWindowsFromChart(chart, 1990, 2008, 2017, 'female');
    // 10 年窗非空
    expect(out.length).toBeGreaterThan(0);
    for (const w of out) {
      expect(w.sourceSystems).toContain('bazi');
      expect(w.sourceQuality).toBe('authored');
      // 全部为子平规则引擎产出（规则 ID 前缀 bazi_），证据非星盘行度术语
      expect(w.systemDetails[0].ruleIds![0]).toMatch(/^bazi_/);
      expect(w.year).toBeGreaterThanOrEqual(2008);
      expect(w.year).toBeLessThanOrEqual(2017);
    }
  });

  it('聚合器八字线来自真实子平事件窗（不再消费七政 eventInference）', () => {
    const chart = calculateBazi('1990-08-20 12:00', 120.15, 30.28, 'Asia/Shanghai', '女', false);
    const fake = {
      baziChart: chart,
      astrometricData: { gender: '女' },
      inputData: { birthDateTime: '1990-08-20T12:00:00', longitude: 120.15, latitude: 30.28 },
      // 旧字段即使存在也不再被当作八字事件（防回退）
      eventInference: [{
        year: 2026, type: 'CAREER_RISE', probability: 0.66, strength: 0.66,
        tier: 'key', auspicious: true, verdict: 'x', explanation: 'y',
        natalBasis: ['宫坐禄存'], limitBasis: ['大限化禄入宫'], annualBasis: ['流年命魁'],
        mechanism: null as never, basis: [], component: { natal: 0.6, annual: 0.7, limit: 0.55 },
      } as never],
    } as unknown as FullXMSYReport;
    const out = collectReportEventWindows(fake);
    const bazi = out.find((e) => e.system === 'bazi');
    expect(bazi).toBeDefined();
    // 任一窗口的规则 ID 均为子平规则（无七政 inference 痕迹）
    for (const w of bazi!.events) {
      expect(w.systemDetails[0].ruleIds![0]).toMatch(/^bazi_/);
    }
  });
});
