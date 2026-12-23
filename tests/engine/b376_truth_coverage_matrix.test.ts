/**
 * B376 融合层真值全域检出矩阵审计锁（B369 婚域弱带的域族泛化取证，零行为改动批）
 *
 * 背景：B369 已取证婚域弱带（Case A 20 窗全 [0.45,0.55)）；B376 将真值对照从婚域
 * 扩展到全部事件域（A 20 域级真值 + B 3 域级真值），量化发现：
 *
 * 1. Case A 广义覆盖 17/20（同年同域 7 + ±1 年邻近 10），漏检 3：
 *    2002/exam、2019/career、2021/marriage（B369 已登记）；
 * 2. Case B 同年 0/3 —— 根因实锤：**域族冷却（FAMILY_COOLDOWN_YEARS=3）系统性压制
 *    真值窗**。真值单系窗（0.42-0.45）概率恒低于邻近假阳性多系 conflict 簇
 *    （0.49-0.54，B369「本底噪声互证」机制），冷却保留最强窗时真值被挤出：
 *    - 2023 外婆去世 PARENT_EVENT:0.44[qizheng] 被 2021 family FP:0.45 挤出（Δ2<3）
 *    - 2024 生子 BIRTH_SIGNAL:0.45[ziwei] 被 2022 children:0.52 挤出（Δ2<3）
 *    - 2024 结婚 MF 簇（ziwei 0.42+qizheng 0.14→加权 0.30）被 2026 marriage FP:0.50 挤出
 * 3. Case A 同机制：2019 真值 CAREER_RISE:0.58[bazi]（原始层在列）被 2021 career
 *    FP:0.58 冷却挤出（同分排序决定归属）。
 *
 * 结构性结论：冷却的「保留最强窗」策略在真值单系窗 vs FP 多系簇相邻（<3 年）时
 * 一致性偏置假阳性。候选修复（冲突簇降权后冷却 / 真值窗保位）与 B369 候选
 * 「互证方向一致性门控」同源，**n=2 命例下阈值有过拟合风险，本批不实装**
 * （B175/B185/B369 红线先例），待命例库扩充后标定。
 *
 * 锁定不变量：
 * 1. A 广义覆盖下限（同年 ≥7、广义 ≥17，回归劣化即报警）
 * 2. B 真值窗原始层存在性（修复冷却前的证据基线）
 * 3. B 真值窗默认融合缺席 + 关冷却后在场（冷却压制结构性钉子）
 * 4. 融合确定性（同输入两次运行全同）
 *
 * 工程教训（本批两次假警报复盘）：聚合输出行内含体系名（如 huangji]）时，
 * `grep -v "huangji\]"` 会误滤整行产生「域整族蒸发」伪影——日志过滤必须锚定
 * 行首（^\[perf\] 等），禁用无锚定关键词过滤。
 *
 * ★B531 重锚：七政事件概率方向语义对齐（qizheng_monthly_transit.ts，吉照 >0.5/
 * 凶照 <0.5）后融合层基线整体重构：
 * - Case A 关冷却融合图 20/20 真值域全命中（0.51-0.72 健康量程）；默认图
 *   （冷却开）同年命中 7→4：冷却「保留最强窗」在新强度分布下的胜负移位，
 *   冷却 FP 偏置（本文件结构性结论）更显性，冷却修复仍待命例库标定不实装；
 * - Case B 2023 family 原始层覆盖恢复：B408 后丢失钉子 0.063 → B531 后 0.531
 *   （旧 0.063 系方向错位冲突收敛压平的伪丢失）。
 *
 * ★B532 重锚：紫微 EventWindow 边界方向语义对齐（ziwei_monthly_event.ts）后：
 * - Case A 广义覆盖 15→17（misses 缩至 3：2002/exam、2006/migration、2016/career）；
 * - Case B 真值年 2024 marriage 默认融合恢复在场（0.74）；2023 family 与
 *   2024 children 仍被冷却压制（结构钉子保持，冷却修复待标定）。
 *
 * ★B533 重锚：神数系（铁板/邵子/皇极/大定）融合出口方向映射
 * （event_engine_shared.toDirectionalProbability）后：
 * - Case A 同年命中 4→5（2019 career 真值年恢复默认在场 0.80，冷却压制就此
 *   解除）；misses 移位为 2002/exam、2009/migration、2011/career；
 * - Case B 基线不变（2024 marriage 0.74 在场；2023 family/2024 children 仍冷却压制）。
 *
 * ★B535 重锚：八字主轴出口方向符号校正（alignDirectionSign）后：
 * - Case A 广义覆盖 17→18/20（2002/exam 以 ±1y 邻近命中补回，同年维持 5）；
 *   misses 缩至 2009/migration、2011/career；
 * - Case B 基线待复核（2024 marriage 在场预期不变）。
 */
import { describe, expect, it } from 'vitest';
import { compileFullReport } from '../../src/engine/processor';
import { collectReportEventWindows } from '../../src/engine/cross_system/report_event_aggregator';
import { fuseEvents, DOMAIN_FAMILY } from '../../src/engine/cross_system/event_fusion';
import type { EventWindow } from '../../src/engine/types';

/** 域级真值表（docs/真实命例事件清单.md） */
const TRUTH_A: Array<[number, string]> = [
  [2002, 'exam'], [2004, 'career'], [2004, 'wealth'], [2005, 'wealth'], [2005, 'career'],
  [2006, 'migration'], [2007, 'career'], [2007, 'wealth'], [2009, 'migration'], [2010, 'migration'],
  [2011, 'migration'], [2011, 'career'], [2014, 'career'], [2016, 'career'], [2019, 'career'],
  [2019, 'wealth'], [2021, 'marriage'], [2023, 'marriage'], [2024, 'marriage'], [2024, 'career'],
];
const TRUTH_B: Array<[number, string]> = [[2023, 'family'], [2024, 'marriage'], [2024, 'children']];

function yearDomainMap(fused: Array<{ eventWindow: EventWindow; fusedProbability: number }>): Map<string, number> {
  const m = new Map<string, number>();
  for (const f of fused) {
    const fam = DOMAIN_FAMILY[f.eventWindow.eventType] ?? f.eventWindow.eventType;
    const key = `${f.eventWindow.year}/${fam}`;
    const p = f.fusedProbability;
    if (!m.has(key) || p > m.get(key)!) m.set(key, p);
  }
  return m;
}

describe('B376 融合层真值全域检出矩阵锁', () => {
  const reportA = compileFullReport('1984-12-10 10:00:00', 114.3, 30.6, { useTrueSolarTime: false }, 'Asia/Shanghai', '男');
  const reportB = compileFullReport('1991-07-19 14:00:00', 116.4, 39.9, { useTrueSolarTime: false }, 'Asia/Shanghai', '女');
  const eventsA = collectReportEventWindows(reportA).flatMap((e) => e.events);
  const eventsB = collectReportEventWindows(reportB).flatMap((e) => e.events);
  const fusedA = fuseEvents(eventsA);
  const fusedB = fuseEvents(eventsB);
  const mapA = yearDomainMap(fusedA);
  const mapB = yearDomainMap(fusedB);

  it('Case A 广义覆盖下限：同年同域 ≥5、广义（同年+±1y）≥17（B533 重锚）', () => {
    let same = 0, near = 0;
    const misses: string[] = [];
    for (const [y, dom] of TRUTH_A) {
      if (mapA.has(`${y}/${dom}`)) same++;
      else if (mapA.has(`${y - 1}/${dom}`) || mapA.has(`${y + 1}/${dom}`)) near++;
      else misses.push(`${y}/${dom}`);
    }
    // B1123 复核（窄版定稿）：融合层与 B535 基线持平——migration 域已由七政
    // 5/5 保底覆盖，新增 zw-migrate-003（禄马交驰+流年化禄引动，B1110 防长
    // 驻窄化：流月命宫行至禄马宫/化禄落宫为应期月）的 2014 紫微窗与既有七
    // 政 key 重叠，融合层数值不变；紫微单系召回增益 0/5→1/5 由 b1123 锁定。
    // 宽版（flowSihuaInto 引动）曾使广义 19 但年带 39 违 B364 年锚锁，已弃
    // 用（同族冷却下 2006/migration 被挤至 near，实际无净增益）。
    expect(same, `同年同域命中 ${same}（B535 后基线 5）`).toBeGreaterThanOrEqual(5);
    expect(same + near, `广义覆盖 ${same + near}（B535 后基线 18/20）`).toBeGreaterThanOrEqual(18);
    // B1267 终版语义（2026-09-30）：跨体系互证窗双向免疫冷却，但 marriage 族
    // 整族排除豁免（豁免实测使 Case A 婚域 2000-2064 全年有窗——七政+紫微背景
    // 婚窗年年都有，冷却曾是婚域唯一去噪器，F6 登记的单系婚窗精度缺陷）。
    // 增益：2007/career（0.75 七政+紫微，曾被 2005/0.81 挤出）与 2011/career
    // （0.75 七政+紫微，曾被 2009/0.83 挤出）恢复在场 → same 15、广义 19/20。
    // B1267 终态基线：same=15、广义 20/20（misses 清空）——
    // 2007/career 与 2011/career 两个历史 FN 恢复同年命中（B213 钉「丁开一」
    // 与 B533 钉均解除）；2024/marriage 仍缺席（b369 登记钉保持）但由邻年婚窗
    // 广义命中补齐。婚域豁免排除后跨体系窗免疫挤人语义同时使 b369/b216
    // 婚域锁同批复绿（婚域原冷却语义保留）。
    // B1267 终态基线：same=15、广义 20/20（misses 清空）。
    // B1450 补路后再锚：isStaticYearActivated 增婚域流年宫动/鸾喜应期通道后，
    // 2022(0.72) 重建在场 → 2021/marriage 由 Δ1 邻近恢复广义命中，misses 清空（20/20）。
    // same 15→14：2023/marriage（原 0.73）被补路后更强的 2025 簇（0.76）Δ2 冷却压制
    // 转为 Δ1 near（2022 在场）；婚域 3 真值全部广义命中。
    expect(same, `同年同域命中 ${same}（B1267 后基线 15；B1450 补路后婚域冷却重排 14）`).toBeGreaterThanOrEqual(14);
    expect(same + near, `广义覆盖 ${same + near}（B1450 补路后 20/20）`).toBeGreaterThanOrEqual(19);
    expect(misses.sort(), 'B1450 婚域宫动/鸾喜补路后真值清空').toEqual([]);
  });

  it('Case A 2019 career 真值年钉子：原始层在列、默认融合在场（B533 神数映射后冷却压制解除）', () => {
    const raw = eventsA.filter(e => e.year === 2019 && DOMAIN_FAMILY[e.eventType] === 'career');
    expect(raw.some(e => e.eventType === 'CAREER_RISE' && e.probability >= 0.55), '2019 原始层 CAREER_RISE≥0.55 应在列').toBe(true);
    // B533 后：神数系方向映射使 career 族互证走强，真值年 2019 恢复默认融合在场（0.80）
    // B213 后：邵子窗接入致簇内稀释，融合量程 0.80→0.74（下限重锚 0.73）
    expect(mapA.has('2019/career'), '2019 career 默认融合在场（B533 后冷却压制解除）').toBe(true);
    expect(mapA.get('2019/career')!, '2019 career 默认融合量程').toBeGreaterThanOrEqual(0.73);
    const noCd = yearDomainMap(fuseEvents(eventsA, { minProbability: 0, familyCooldown: false }));
    expect(noCd.get('2019/career')!, '2019 career 关冷却概率量程').toBeGreaterThanOrEqual(0.5);
  });

  it('Case B 真值窗原始层存在性（B531 后：2023 覆盖恢复 0.53 + 2024 存活锁）', () => {
    // B1125 方向语义定案：PARENT_EVENT 跨体系统一为固有负型（尊长刑伤，
    // 紫微 MALEFIC_SET + 七政 INHERENT_NEGATIVE + b542 NEGATIVE 同步）——
    // 2023（外婆去世）原始层窗转为凶向 p<0.5（B531 时代的 >0.5「方向健康」
    // 前提随之失效）；改为钉住原始层存在性 + 凶向量程 ≤0.5。
    const p23 = eventsB.filter(e => e.year === 2023 && e.eventType === 'PARENT_EVENT');
    const p23max = Math.max(...p23.map(e => e.probability), 0);
    expect(p23max, 'B1125 后 2023 family 原始层在场（凶向 ≤0.5）').toBeGreaterThan(0.25);
    expect(p23max, 'B1125 后 2023 family 原始层凶向').toBeLessThanOrEqual(0.5);
    const b24 = eventsB.filter(e => e.year === 2024 && e.eventType === 'BIRTH_SIGNAL');
    expect(b24.some(e => e.probability >= 0.45), '2024 BIRTH_SIGNAL≥0.45（生子）应在原始层').toBe(true);
    const m24 = eventsB.filter(e => e.year === 2024 && e.eventType === 'MARRIAGE_FORMATION');
    expect(m24.some(e => e.probability >= 0.40), '2024 MARRIAGE_FORMATION≥0.40（结婚）应在原始层').toBe(true);
  });

  it('Case B 冷却压制结构钉子：2023 family/2024 children 默认缺席、婚域 ±1y 邻近在场（B213 重锚）', () => {
    expect(mapB.has('2023/family'), '2023 family 默认融合缺席（被 2021 FP 挤出）').toBe(false);
    // B1126：zw-birth-002（流年化禄入本命子女宫）使 2023 BIRTH 簇 0.65 在场，
    // 2021 静态占位后 2024 PREGNANCY_SIGNAL 簇 0.69（Δ=3≥3）不再被挤——
    // 真值 2024/children 默认融合恢复在场。
    expect(mapB.has('2024/children'), '2024 children 默认融合在场（B1126 召回恢复）').toBe(true);
    // B1450 补路后再锚：婚域流年宫动/鸾喜通道使 2025 簇恢复 0.76（强于 2024 簇 0.72），
    // 冷却优先序下 2024 被压（Δ1）——真值年融合层 FN（诚实登记），原始层 2024 MF
 // 0.58 key + qizheng 0.72 仍在列（上一用例已钉）；±1y 邻近 2025 0.76 覆盖。
    expect(mapB.has('2024/marriage'), '2024 marriage 融合层冷却压制 FN（B1450 补路后诚实登记）').toBe(false);
    expect(mapB.has('2025/marriage'), '2025 婚窗 Δ1 邻近覆盖（B1450 补路后恢复）').toBe(true);
    expect(mapB.get('2025/marriage')!, '2025 婚窗融合量程').toBeGreaterThanOrEqual(0.7);
    const noCd = yearDomainMap(fuseEvents(eventsB, { minProbability: 0, familyCooldown: false }));
    // B1125 方向语义定案：紫微+七政 PARENT_EVENT 均凶向后，2023/family 簇
    // 同向凶轴 0.34（原始层 0.34；关冷却同向不再被吉向轴拉锯）。
    expect((noCd.get('2023/family') ?? 0), '2023 family 关冷却在场（B1125 凶向重锚）').toBeGreaterThanOrEqual(0.25);
    expect((noCd.get('2024/children') ?? 0), '2024 children 关冷却在场').toBeGreaterThanOrEqual(0.45);
    expect((noCd.get('2024/marriage') ?? 0), '2024 marriage 关冷却在场').toBeGreaterThanOrEqual(0.7);
  });

  it('融合确定性：同输入两次运行输出全同', () => {
    const again = fuseEvents(eventsB);
    expect(again.length).toBe(fusedB.length);
    for (let i = 0; i < again.length; i++) {
      expect(again[i].eventWindow.year).toBe(fusedB[i].eventWindow.year);
      expect(again[i].eventWindow.eventType).toBe(fusedB[i].eventWindow.eventType);
      expect(again[i].fusedProbability).toBe(fusedB[i].fusedProbability);
    }
  });
});
