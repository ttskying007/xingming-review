import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { slimReportForResponse, droppedAncientReadingsBytes } from '../../server/report_slim.ts';

/**
 * B3484 — 响应瘦身锁（台账 859）
 *
 * 实测：/api/analyze 响应 41,107,057 B，其中同一份 887 条断语库出现两次：
 *   astrometricData.bazi.ancientReadings 10,491,646（25.5%）
 *   baziChart.ancientReadings            10,491,646（同一份）
 * 前端组件层 grep：**无一处**从 astrometricData.bazi 读 ancientReadings（都读 report.baziChart）。
 * 修复：仅在序列化时摘掉前者 → 实测 25.84M → 18.60M 字符（−28.0%）。
 */

const root = resolve(__dirname, '../..');
const read = (p: string) => readFileSync(resolve(root, p), 'utf8');

const mkReport = () => ({
  astrometricData: {
    solarTime: '1990-05-12 08:26',
    bazi: {
      year: { gan: '庚', zhi: '午' },
      day: { gan: '丁', elementGan: '火' },
      shishenPalaceReadings: [{ shishen: 'x' }],
      ancientReadings: [{ reading: { text: 'a' } }, { reading: { text: 'b' } }],
    },
  },
  baziChart: {
    year: { gan: '庚', zhi: '午' },
    ancientReadings: [{ reading: { text: 'a' } }, { reading: { text: 'b' } }],
  },
  periodReading: { 0: { a: 1 } },
});

describe('B3484 响应瘦身（astrometricData.bazi.ancientReadings 去重）', () => {
  it('锁1：只摘 astrometricData.bazi.ancientReadings，其余全部保留', () => {
    const out = slimReportForResponse(mkReport()) as ReturnType<typeof mkReport>;
    expect(out.astrometricData.bazi.ancientReadings).toBeUndefined();
    // 四柱/十神宫/日主五行仍在（前端 AstroChartSVG / SummaryReportPanel / AIChatPanel 依赖）
    expect(out.astrometricData.bazi.year).toEqual({ gan: '庚', zhi: '午' });
    expect(out.astrometricData.bazi.day.elementGan).toBe('火');
    expect(out.astrometricData.bazi.shishenPalaceReadings).toHaveLength(1);
    // 其余顶层字段与 baziChart 完全不动
    expect(out.baziChart.ancientReadings).toHaveLength(2);
    expect(out.periodReading).toEqual({ 0: { a: 1 } });
    expect(out.astrometricData.solarTime).toBe('1990-05-12 08:26');
  });

  it('锁2：不可变——不得修改入参（服务端缓存仍保留全量）', () => {
    const input = mkReport();
    slimReportForResponse(input);
    expect(input.astrometricData.bazi.ancientReadings).toHaveLength(2);
  });

  it('锁3：无 astrometricData.bazi／无该字段时原样返回（不抛错）', () => {
    const bare = { baziChart: { ancientReadings: [1] } } as Record<string, unknown>;
    expect(slimReportForResponse(bare)).toBe(bare);
    const noField = { astrometricData: { bazi: { year: { gan: '甲' } } } };
    expect(slimReportForResponse(noField)).toBe(noField);
    expect(slimReportForResponse(null as unknown as object)).toBe(null);
  });

  it('锁4：瘦身幅度可度量（droppedAncientReadingsBytes > 0 且等于被摘内容）', () => {
    const r = mkReport();
    const full = JSON.stringify(r).length;
    const slim = JSON.stringify(slimReportForResponse(r)).length;
    const dropped = droppedAncientReadingsBytes(r);
    expect(dropped).toBeGreaterThan(0);
    // 瘦身后必须显著变小；差值 = 被摘数组 JSON + 键名("ancientReadings":) + 逗号
    const keyOverhead = '"ancientReadings":'.length + 1;
    expect(full).toBeGreaterThan(slim);
    expect(full - slim).toBeGreaterThanOrEqual(dropped);
    expect(full - slim).toBeLessThanOrEqual(dropped + keyOverhead + 2);
  });

  it('锁5：server.ts 两个重端点的「缓存命中 + 未命中」四条出口全部走瘦身（B3582 起统一走 With 版）', () => {
    const src = read('server.ts');
    // B3582：出口从 slimReportForResponse 升级为 slimReportForResponseWith(…, { keepBaziReadings })
    // 断言**能力**而不是具体函数名：四个出口都必须经过某种 slim，且都带 keepBaziReadings 开关。
    // 未命中出口（/api/calculate）—— B3831 起统一走 `serveReportBody`，瘦身发生在 `produce()` 内
    // B3836：外层多了 omitFields(...)（按需裁剪）；能力不变——重端点出口仍然经过 With 版瘦身
    expect(src).toContain('const slimmed = omitFields(');
    expect(src).toContain('slimReportForResponseWith(out, { keepBaziReadings: keepReadingsCalc })');
    expect(src).toContain('serveReportBody(req as unknown as { headers: Record<string, unknown> }, res as never, cachedEntry, () => {');
    // 缓存命中出口（/api/calculate）—— B3831 起与未命中共用 `serveReportBody`（命中直接发缓存 body）
    expect(src).toContain('const cachedEntry = cachedReport?.bodies?.[variantCalc] ?? null;');
    // /api/analyze：未命中必须走瘦身（B3828 起改为"序列化一次，响应与缓存共用"）
    expect(src).toMatch(/const slimmed = slimReportForResponseWith\(report, \{ keepBaziReadings: keepReadings \}\);/);
    // 命中出口（B3828）直接发**已瘦身并序列化**的串 —— 仍然是"瘦身后的内容"，只是不再重新 stringify
    // B3829：缓存值从字符串变成 `{json, gzip}`，命中体从 `entry.json` 取
    /**
     * B4227 迁移：命中体改为多行归一（`__HIT__` 与误标 miss → hit）。
     * 判据不变：命中时从 `entry.json` 取，且必须把缓存标签归一到 hit。
     */
    expect(src).toContain('const hitBody = entry.json');
    expect(src).toContain('"cache":"hit"');
    expect(src).toContain('return res.send(hitBody);');
    // 注：轻量端点（bazi/ziwei 等）本来就有 `res.json(cached)`，那是另一类缓存（小对象、无瘦身需求），
    // 不能拿它当"重端点绕开瘦身"的反证 —— 所以这里只锁上面几条重端点出口。
    // 四个出口都要能按 `include=readings` 决定是否保留断语（B3582）
    // B3831：两个重端点都改成先取 `keepReadings* = wantsReadings(req)` 再传给瘦身/缓存变体
    const keepCount = (src.match(/keepBaziReadings: (wantsReadings\(req\)|keepReadings\w*)/g) ?? []).length;
    // B3828：/api/analyze 命中路径改为直接回缓存串（瘦身在写入时已做过），`wantsReadings` 调用从 4 → 2 处；
    // 判据保留"两个重端点各自都要能读开关"。
    expect(keepCount).toBeGreaterThanOrEqual(2);
    expect(src).toContain('const keepReadings = wantsReadings(req);');
  });
});
