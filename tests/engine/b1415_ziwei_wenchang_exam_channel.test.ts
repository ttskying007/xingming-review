/**
 * B1415 永久锁：紫微 EXAM 动态通道补缺——zw-study-003 文昌入限。
 *
 * 缺口：蒋邦彦造（1880-03-14 02:00）1880-1940 六十年 EXAM 事件 ziwei 参与 0
 * （探针实测）——zw-study-001/002 均静态质地判（本命化科+昌曲），该造不满足
 * → 紫微科甲域结构性缺席（对比：bazi 37 / qizheng 61 / shaozi 10 年次）。
 *
 * 语证（逐字）：《紫微斗数全书·文昌入限吉凶诀》
 *   「文昌之宿最为清，斗数之中第二星，若遇太岁与二限，士人值此占科名」
 *   （注解明言大小限流年遇文昌主科名知名度）。
 * 实装：taiSuiOnNatalStar 触发器（流年太岁宫 = calcLiunianMingGong 流年支宫，
 * B463/B1242 同口径）坐本命昌/曲 + 流月命宫应期收敛（B1110 防长驻）；
 * B1271 zw-wealth-006 财富动态通道同构先例（yearAnchored 真流年依赖）。
 *
 * FP 面诚实登记：昌曲宫 12 年轮转 × 流月应期 → 60 年窗仅 3 年次（1885/1897/1909），
 * 密度远低于 qizheng 通道（61 年次）；1897 落「早登乡榜」运级窗 1887-1906
 * （B1410 真值），为跨系 corroborating presence。
 */
import { describe, it, expect } from 'vitest';
import { compileFullReport } from '../../src/engine/processor';
import { collectReportEventWindows } from '../../src/engine/cross_system/report_event_aggregator';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

describe('B1415 紫微文昌入限 EXAM 动态通道', () => {
  it('蒋邦彦造 1880-1940：ziwei EXAM 结构性缺席修复，基线 1885/1897/1909 固化', async () => {
    const rep = await compileFullReport('1880-03-14 02:00', 120.16, 30.29, { useTrueSolarTime: false } as never, 'Asia/Shanghai', '男');
    const evs = collectReportEventWindows(rep as never, 60, { fromYear: 1880, toYear: 1940 }).flatMap((e) => e.events);
    const zwYears = [...new Set(evs.filter((e: any) => e.eventType === 'EXAM_CERTIFICATION' && (e.sourceSystems || []).includes('ziwei')).map((e: any) => e.year))].sort((a, b) => a - b);
    expect(zwYears.length).toBeGreaterThan(0);
    expect(zwYears).toEqual([1885, 1897, 1909]);
    // 1897 ∈ 早登乡榜运级窗 1887-1906（B1410 真值）：跨系 corroboration
    expect(zwYears.some((y) => y >= 1887 && y <= 1906)).toBe(true);
    // FP 面密度基线：60 年窗 ≤ 4 年次（防无感膨胀；远低于 qizheng 61）
    expect(zwYears.length).toBeLessThanOrEqual(4);
  }, 180_000);

  it('锁2：源码锁——zw-study-003 语证逐字 + yearAnchored + taiSuiOnNatalStar 触发器实装', () => {
    const src = readFileSync(join(__dirname, '../../src/engine/ziwei/ziwei_event_rules.ts'), 'utf-8');
    expect(src).toContain("id: 'zw-study-003'");
    expect(src).toContain('若遇太岁与二限，士人值此占科名');
    expect(src).toContain("type: 'taiSuiOnNatalStar'; stars: string[] }");
    // 触发器实现：太岁宫口径 + 流月应期收敛
    expect(src).toContain("case 'taiSuiOnNatalStar':");
    expect(src.indexOf("case 'taiSuiOnNatalStar':")).toBeGreaterThan(0);
    const caseBody = src.slice(src.indexOf("case 'taiSuiOnNatalStar':"), src.indexOf("case 'flowSihuaInto':"));
    expect(caseBody).toContain('calcLiunianMingGong');
    expect(caseBody).toContain('getFlowMonthMingGong');
    // 规则条目 yearAnchored
    const ruleBody = src.slice(src.indexOf("id: 'zw-study-003'"), src.indexOf("id: 'zw-study-003'") + 1400);
    expect(ruleBody).toContain('yearAnchored: true');
    expect(ruleBody).toContain("stars: ['文昌', '文曲']");
  });
});
