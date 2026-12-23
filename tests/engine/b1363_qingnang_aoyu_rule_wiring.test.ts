/**
 * B1363 永久锁：青囊奥语规则接通（withRule 12→17/31，completeness 39→~55）+ 孤儿文件诚实登记。
 *
 * 三态结论：
 * - 已实现：真原文 25 句全量在场（QNA_001-025）；
 * - 本轮修复：QNA_014/016/017/021/022 补结构化 rule，feature_registry 新增派生
 *   （yujie_water/winding_water_spirit/net_yin_yang_mixed）与桥（御街/屈曲流神/阴阳驳杂）；
 * - 诚实说明差距：qingnang_aoyu_passages.ts（声明 80 条、对应 CORE target）为**未注册
 *   孤儿文件**，内容系现代歌诀改写（paraphrased 为主）且 QNA id 与真原文全冲突——按
 *   红线（无权威文本支撑不实装、防污染 verified_original 库）不接线；target 80 超原文
 *   容量（原文仅 25 句），capacity 缺口为原文容量上限而非采集缺口。
 *
 * 锁体例：
 * - 锁1：全库无重复 id（孤儿接线回归护栏——若未来直接 spread 接线，重复 id 本锁翻转）；
 * - 锁2-4：三条新派生 + 对应 rule 真实触发（防死规则，B970 体例）。
 */
import { describe, it, expect } from 'vitest';
import { getAllPassages } from '../../src/engine/fengshui/passages/passage_provider';
import { executePassageRules, evaluateCondition } from '../../src/engine/fengshui/passage_rule_engine';
import { expandFeatureContext } from '../../src/engine/fengshui/feature_registry';

const qna = getAllPassages().filter((p) => p.source === '青囊奥语');

describe('B1363 青囊奥语规则接通锁', () => {
  it('锁1：全库 id 唯一（重复 id=0，孤儿文件接线护栏）且青囊奥语 44 条 withRule=25（B2454：b1834 补录 QNA_026~038 后 31→44、17→25）', () => {
    const all = getAllPassages();
    const ids = all.map((p) => p.id);
    expect(new Set(ids).size).toBe(ids.length);
    const q = all.filter((p) => p.source === '青囊奥语');
    expect(q.length).toBe(44); // B2454：b1834 补录 13 条
    expect(q.filter((p) => p.rule).length).toBe(25); // B2454：新增 8 条评分规则
  });

  it('锁2：御街水派生——四维来水触发 QNA_016/017（正向 water 维度）', () => {
    const evs = executePassageRules({
      type: 'yin',
      terrainFeatures: ['water_from_乾'],
      sittingMountain: '壬',
      scores: { dragon: 70, sand: 60, water: 60, xue: 60, facing: 60 },
    } as never);
    const hits = evs.filter((e) => e.passageId === 'QNA_016' || e.passageId === 'QNA_017');
    expect(hits.length).toBe(2);
    expect(hits.every((e) => e.dimension === 'water' && e.scoreDelta > 0)).toBe(true);
  });

  it('锁3：净阴净阳驳杂——阴坐山配阳山水触发 QNA_014（facing 扣分）', () => {
    const evs = executePassageRules({
      type: 'yin',
      terrainFeatures: ['water_from_甲'],
      sittingMountain: '酉', // 十二阴龙
      scores: { dragon: 70, sand: 60, water: 60, xue: 60, facing: 60 },
    } as never);
    const hit = evs.find((e) => e.passageId === 'QNA_014');
    expect(hit).toBeDefined();
    expect(hit!.dimension).toBe('facing');
    expect(hit!.scoreDelta).toBeLessThan(0);
  });

  it('锁4：屈曲流神——弯环来水（非反弓）派生+QNA_022 条件接通（链路级；全链路在富水场景受 ±20 维度 cap 合法裁剪，B445/B445 语义保留）', () => {
    const ctx = expandFeatureContext({
      type: 'yin',
      terrainFeatures: ['water_curved_incoming'],
      sittingMountain: '子',
      scores: { dragon: 70, sand: 60, water: 60, xue: 60, facing: 60 },
    } as never);
    expect(ctx.terrainFeatures).toContain('winding_water_spirit'); // 派生
    expect(ctx.terrainFeatures).toContain('屈曲流神'); // 桥接
    const qna022 = getAllPassages().find((p) => p.id === 'QNA_022');
    // B1449：QNA_022 条件扩为「桥接关键词+派生 token」并列（keyword_present 任一语义），满足孤儿锁
    expect(qna022?.rule?.condition).toEqual({ type: 'keyword_present', keywords: ['屈曲流神', 'winding_water_spirit'] });
    expect(evaluateCondition(qna022!.rule!.condition, ctx as never)).toBe(true); // 条件真触发
  });
});
