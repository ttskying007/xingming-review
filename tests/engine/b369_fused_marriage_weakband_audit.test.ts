/**
 * B369 融合层婚域弱带全景审计锁（B80a 证据链补强，零行为改动批）
 *
 * 背景：B80a 取证收口（婚类单系假阳性密度过高 P1，候选=婚类规则收严/互证方向一致性
 * 门控，转 B81a 待修复）。本批以真实案例 A（1984-12-10 10:00 甲子丙子戊寅丁巳，武汉
 * 口径 114.3/30.6）全寿程端到端融合输出，量化 B80a 婚域根因的融合层形态。
 *
 * 探针实测（2026-09-10，n=1 真实命例，登记不实装）：
 * - 融合婚域窗全寿程 20 窗，**全部** p∈[0.45,0.55) 弱带（0 窗达 medium 线 0.55）
 * - 17/20 窗带本底标注（dayunBandBackground/annualRecurrenceBackground/紫微纯流月通道）
 * - 16 窗 crossValidation=conflict（体系相抵收敛后仍滞留出口线上）+ 其余 primary 无抬升
 * - 真值对照：2021 MF（与前任在一起）**缺席**；2024 MF（12 月结婚领证）在列但为
 *   conflict bg 弱窗 0.49——真值年与假正年在融合输出中不可区分
 *
 * 红线决策（B175/B185/B176 先例）：「互证方向一致性门控」（如 bg-conflict 簇降概率/
 * 过滤）属行为过滤，n=2 真实命例样本下设计阈值有过拟合风险，**本批不实装**；
 * 融合层不变量锁固化现状分布，待命例库扩充后标定门控参数。
 *
 * ★B408 重锚：紫气起点文献内标定重锚 230.45→183.75（《张果星宗》白布政双案
 * 「气在斗」，见 siyu_algorithm_engine.ts provenance）后七政系规则贡献变化，
 * 2036=0.58、2043=0.67 两窗首达 medium 线（旧分布 20 窗全弱带）——婚域假阳性
 * 密度 0/20→2/20，已登记问题台账（B81a 门控候选证据）；不变量按新分布重锚。
 *
 * ★B531 重锚：七政事件概率方向语义对齐（吉照正事件 p=0.5+starWeight×1.05×0.5，
 * 凶照负事件 p=0.5−starWeight×0.85×0.5，见 qizheng_monthly_transit.ts）后，
 * 婚域窗分布整体重构：旧「20 窗全弱带 + conflict 主导」系吉照被错误编码为凶向
 * 后 conflict 收敛压回弱带的病态产物。新实测（n=1）：22 窗、medium(≥0.55) 16 窗
 * （0.55-0.73）、弱带 6 窗、primary 15/conflict 7、bg 21/22。新登记问题：
 * ①婚域日运/流年背景窗抬升至 medium 带，真值年 2024 MF 被域族冷却从 2022 背景窗
 * （0.64）挤出——冷却 FP 偏置（B376 已登记）在新强度分布下更显性；
 * ②婚域假阳性密度上升属 B532（紫微/神数基线失衡修复）+ 冷却标定的联合议题。
 *
 * ★B532 重锚：紫微 EventWindow 边界方向语义对齐（吉向 p=0.5+p_raw×0.45、
 * 凶向 p=0.5−p_raw×0.45，见 ziwei_monthly_event.ts）后婚域分布再重构：
 * 20 窗、medium 19 窗（0.56-0.81）、弱带仅 2028 MARRIAGE_CONFLICT 0.50；
 * primary 18/conflict 2、bg 20/20；紫微吉向占比 7-14%→87%。真值年 2024 MF
 * 仍被 2022 背景窗（0.76）冷却挤出（冷却 FP 偏置钉子保持）。
 *
 * ★B535 重锚：八字主轴出口方向符号校正（alignDirectionSign）后：
 * 19 窗、medium 19（弱带清零）、primary 19/conflict 0（互证全面正向）、
 * bg 19/19；八字互证补强使尾部窗移位（2056/2059/2062→2057/2060/2063）；
 * 2003/2033 双峰 0.81 不变；2024 MF 冷却钉子与 2021 缺席钉子保持。
 */
import { describe, expect, it } from 'vitest';
import { compileFullReport } from '../../src/engine/processor';
import { collectReportEventWindows } from '../../src/engine/cross_system/report_event_aggregator';
import { fuseEvents, DOMAIN_FAMILY } from '../../src/engine/cross_system/event_fusion';

function caseAFusedMarriage(): Array<{ y: number; p: number; t: string; cv: string; bg: boolean; note: string }> {
  const report = compileFullReport('1984-12-10 10:00:00', 114.3, 30.6, { useTrueSolarTime: false }, 'Asia/Shanghai', '男');
  const events = collectReportEventWindows(report).flatMap((e) => e.events);
  return fuseEvents(events)
    .filter((f) => DOMAIN_FAMILY[f.eventWindow.eventType] === 'marriage')
    .map((f) => ({
      y: f.eventWindow.year,
      p: f.fusedProbability,
      t: f.eventWindow.eventType,
      cv: f.crossValidation,
      bg: f.eventWindow.systemDetails?.some((d) =>
        d.dayunBandBackground === true
        || d.annualRecurrenceBackground === true
        || (d.system === 'ziwei' && d.yearAnchoredTrigger === false),
      ) ?? false,
      note: f.validationNote ?? '',
    }))
    .sort((a, b) => a.y - b.y);
}

describe('B369 融合层婚域弱带全景锁（B80a 证据链，零行为改动）', () => {
  const rows = caseAFusedMarriage();

  it('medium 带主导：窗集合逐个钉值（B532 紫微方向映射重锚）；弱带窗全量程核查', () => {
    expect(rows.length).toBeGreaterThan(10);
    // B535 后实测：八字主轴符号校正后互证全面正向，19 窗全 medium（弱带清零）。
    // 钉死全集合防无据扩张（背景窗抬升的监控基线，见文件头 B535 注）。
    // B213 重锚：邵子性别透传修复（P1）后 B1205-B1216 全族窗接入融合层，
    // 婚域冷却锚点合法移位——2022/2025/2047/2050 被更强邻年窗冷却替代，
    // 2020/2023/2048 新进 medium（邵子原始层合法支持）。
    const medium = rows.filter((r) => r.p >= 0.55);
    // B1450 补路再锚：isStaticYearActivated 婚域流年宫动/鸾喜应期通道（治 B1422/B1424
    // 收窄误杀案例 A/B 2024 婚真值）后婚域簇重排——2012/2018/2024/2030 等鸾喜/坐冲年
    // 新进原始层，冷却重排后 medium 集合移位；2021/2023/2024 真值年均由 Δ1 邻近覆盖。
    expect(medium.map((r) => r.y).sort(), 'medium 窗集合锁定，防止无据扩张')
      .toEqual([2000, 2003, 2006, 2009, 2013, 2018, 2022, 2025, 2030, 2033, 2037, 2040, 2043, 2048, 2053, 2056, 2059, 2063]);
    // B1450：簇内窗源变化致融合概率整体下移（原 0.81 档 → 0.72-0.79 档），钉值同步
    expect(medium.find((r) => r.y === 2003)!.p).toBeCloseTo(0.78, 2);
    expect(medium.find((r) => r.y === 2033)!.p).toBeCloseTo(0.77, 2);
    // 弱带窗：仍在 [0.45,0.55) 内，无窗跌破出口线 0.45
    const weak = rows.filter((r) => r.p >= 0.45 && r.p < 0.55);
    expect(weak.length).toBe(rows.length - medium.length);
    for (const r of weak) {
      expect(r.p, `${r.y} 窗概率下限`).toBeGreaterThanOrEqual(0.45);
    }
    for (const r of rows) {
      expect(r.p, `${r.y} 窗融合概率量程`).toBeGreaterThanOrEqual(0.45);
      expect(r.p, `${r.y} 窗融合概率上限`).toBeLessThan(0.9);
    }
  });

  it('本底标注主导：≥80% 窗带本底标注（B192/B187/纯流月通道）；primary 为主形态（B531 重锚）', () => {
    const bgCount = rows.filter((r) => r.bg).length;
    expect(bgCount / rows.length).toBeGreaterThanOrEqual(0.8);
    // B531 后：方向语义修复使互证簇不再系统性相抵，primary 反超 conflict——
    // 旧「conflict 主导」是方向错位病灶的直接体现，此处锁新健康形态。
    const conflictCount = rows.filter((r) => r.cv === 'conflict').length;
    const primaryCount = rows.filter((r) => r.cv === 'primary').length;
    expect(primaryCount, 'primary 为主形态（方向语义健康）').toBeGreaterThan(conflictCount);
  });

  it('真值对照现状锁：2024 MF 默认融合被冷却挤出（关冷却在场）；2021 真值缺席（诚实化登记，待冷却标定）', () => {
    // B532 后：2024 MF 关冷却融合 p≈0.74 在场，但仍被 2022 背景窗（0.76）经域族
    // 冷却挤出默认输出——冷却 FP 偏置钉子（候选修复待命例库标定，B376 先例）。
    const y2024 = rows.filter((r) => r.y === 2024 && r.t === 'MARRIAGE_FORMATION');
    expect(y2024.length, '2024 MF 默认融合缺席（被 2022 冷却挤出，B531 后现状）').toBe(0);
    const y2021 = rows.filter((r) => r.y === 2021);
    expect(y2021.length, '2021 真值年缺席现状（B80a 单系精度缺陷的融合层体现）').toBe(0);
  });
});
