/**
 * B4197 — 数据完整性提示必须**区分「没抓到」与「确实没有」**（用户反馈）
 *
 * 用户反馈原文（5 项）：
 * ```
 * · OSM 铁路（该范围无数据或未抓取） → 相关维度缺省
 * · OSM 高建筑（无 height/building:levels 标注或未抓取） → 相关维度缺省
 * · 卫星影像水缘（范围内无水体，或影像分析未取到） → 相关维度缺省
 * · 卫星沿岸形态（无水体岸线，或影像分析未取到） → 相关维度缺省
 * · 卫星建成区/裸地占比（影像分析未取到） → 相关维度缺省
 * ```
 * 两个问题：
 * ① **"或"把两种完全不同的情况并成一句** —— 用户既不知道是不是自己那块地真没有，也不知道要不要重试；
 * ② 用户同时报告「视觉请求失败（HTTP 402）：Daily check-in required」——
 *    而提示写的是「影像分析请求异常——稍后重试」，**原因说错**（402 反复重试永远失败）。
 */
import { describe, it, expect } from 'vitest';
import { buildYinDataCompleteness } from '../../src/components/panels/yin/yin_data_completeness';

const base = (over: Record<string, unknown> = {}) => ({
  dragonVeins: [1], waterFeatureCount: 1,
  osmWaterData: [1], osmRoadData: [1], osmBridgesData: [1], osmTowersData: [1], osmRailwaysData: [1], osmBuildingsData: [1],
  fourSymbolsData: {}, mingTangData: {}, dragonClassificationData: {},
  // 五维引用都要非空，否则会额外报"古籍评分准则引用全空"
  ancientCriteria: { dragon: { references: [1] }, sand: { references: [1] }, water: { references: [1] }, xue: { references: [1] }, facing: { references: [1] } },
  buildingCoverageCross: { status: 'ok' }, satelliteWaterEdge: {}, satelliteBuiltUp: {}, satelliteShorelineShape: {},
  ...over,
} as never);

describe('B4197 完整性提示的归因', () => {
  it('锁1：全有 ⇒ 零缺失', () => {
    expect(buildYinDataCompleteness(base())).toEqual([]);
  });

  it('锁2（关键）：`osmDegraded=true` ⇒ 说「降级未抓到」，不说「该范围无数据」', () => {
    const m = buildYinDataCompleteness(base({ osmRailwaysData: [], osmBuildingsData: [], osmDegraded: true }));
    const rail = m.find((x) => x.includes('铁路'))!;
    expect(rail).toContain('降级');
    expect(rail).toContain('未抓到');
    expect(rail).not.toContain('该范围确实无');
  });

  it('锁3（关键）：`osmDegraded=false` ⇒ 说「该范围确实无」，不说「未抓取」', () => {
    const m = buildYinDataCompleteness(base({ osmRailwaysData: [], osmDegraded: false }));
    const rail = m.find((x) => x.includes('铁路'))!;
    expect(rail).toContain('该范围确实无');
    expect(rail).not.toContain('未抓取');
  });

  it('锁4：旧报告没有 osmDegraded ⇒ 保持原模糊文案（不臆断）', () => {
    const m = buildYinDataCompleteness(base({ osmRailwaysData: [] }));
    expect(m.find((x) => x.includes('铁路'))).toContain('或未抓取');
  });

  it('锁5（用户反馈的那条）：`http_402` 必须指向"签到"，不是"稍后重试"', () => {
    const m = buildYinDataCompleteness(base({ satelliteWaterEdge: null, imageryFailure: 'http_402' }));
    const edge = m.find((x) => x.includes('卫星影像水缘'))!;
    expect(edge).toContain('402');
    expect(edge).toContain('签到');
    expect(edge).not.toContain('稍后重试');
    // B4198：402 主句必须**短**（首版 40 字长句会在 4 条目里各出现一次），且不叠双重括号
    const inner = edge.replace(/^.*?（/, '').replace(/）$/, '');
    // 实测主句 41 字（B4198 缩短后）；B4197 首版 60+ 字 ⇒ 阈值 50 仍能区分
    expect(inner.length).toBeLessThan(50);
    expect(edge).not.toContain('（本次未取到影像）');
  });
});
