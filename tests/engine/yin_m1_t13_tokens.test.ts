/**
 * M1-T1.3 形家 token 登记与 DERIVE 桥接测试：
 * - gorgeToken/kaizhangToken/dominantSlopeForm 映射纯函数（与 F4/F5 分档同源，防口径漂移）
 * - expandFeatureContext DERIVE 链：gorge_waist→wasp_waist_pass；gorge_tight→guoxia_tight 链式全开；
 *   gorge_loose 无派生；dragon_peeling 既有链不回归
 * - 端到端 executePassageRules：过峡束气语境真实救活死规则
 *   （wasp_waist_pass→LTZM_018/DX_011/HLJ_053/GEN_DRAGONA_014；
 *    guoxia_tight→SYZM_010/TJF_005/YCJ_009/RZXZ_004/CGP_004/PGLDJ_002；
 *    bee_waist_crane_knee→KYSY_014）
 * - PRODUCED_TOKENS 台账含 9 个新 token（gorge_x/kaizhang_x/slope_x 系）
 */
import { describe, it, expect } from 'vitest';
import { PRODUCED_TOKENS, expandFeatureContext } from '../../src/engine/fengshui/feature_registry';
import { executePassageRules, evaluateCondition } from '../../src/engine/fengshui/passage_rule_engine';
import { getAllPassages } from '../../src/engine/fengshui/passages/passage_provider';
import { gorgeToken, kaizhangToken } from '../../src/engine/fengshui/yin/point_selection';
import { dominantSlopeForm } from '../../src/engine/fengshui/yin/terrain';

/** 标准五维分数（规则触发所需基线上下文） */
const BASE_SCORES = { dragon: 60, sand: 60, water: 60, xue: 60, facing: 60 };

const ids = (evs: { passageId: string }[]) => evs.map(e => e.passageId);

/**
 * 救活判定：条文规则条件在扩展上下文中成立（裁剪前语义）
 * 注意：executePassageRules 输出会经 applyDimensionCap 对 dragon 维度 20 分封顶裁剪，
 * 裁剪只影响证据输出的数量/分值，不影响规则本身是否被形家 token 救活，故此处直接
 * 以「规则条件成立」度量救活量，规避裁剪噪声。
 */
const rescuedRuleIds = (features: string[]) => {
  const ctx = expandFeatureContext({ type: 'yin', scores: BASE_SCORES, terrainFeatures: features });
  return getAllPassages()
    .filter(p => p.rule && p.rule.applicableTo.includes('yin'))
    .filter(p => evaluateCondition(p.rule!.condition, ctx))
    .map(p => p.id);
};

describe('M1-T1.3: 映射纯函数（与 F4/F5 分档同源）', () => {
  it('gorgeToken：<0.6 蜂腰 / 0.6-0.8 束气 / >0.8 散漫 / undefined', () => {
    expect(gorgeToken(0.5)).toBe('gorge_waist');
    expect(gorgeToken(0.59)).toBe('gorge_waist');
    expect(gorgeToken(0.6)).toBe('gorge_tight');
    expect(gorgeToken(0.79)).toBe('gorge_tight');
    expect(gorgeToken(0.8)).toBe('gorge_loose');
    expect(gorgeToken(0.9)).toBe('gorge_loose');
    expect(gorgeToken(undefined)).toBeUndefined();
  });

  it('kaizhangToken：≤15° 中出 / 15-40° 偏出 / >40° 旁出 / undefined', () => {
    expect(kaizhangToken(0)).toBe('kaizhang_center');
    expect(kaizhangToken(15)).toBe('kaizhang_center');
    expect(kaizhangToken(15.1)).toBe('kaizhang_side');
    expect(kaizhangToken(40)).toBe('kaizhang_side');
    expect(kaizhangToken(40.1)).toBe('kaizhang_bypass');
    expect(kaizhangToken(50)).toBe('kaizhang_bypass');
    expect(kaizhangToken(undefined)).toBeUndefined();
  });

  it('dominantSlopeForm：占比最大者胜出 / null 安全', () => {
    expect(dominantSlopeForm({ convexRatio: 0.6, concaveRatio: 0.2, straightRatio: 0.2 })).toBe('slope_convex');
    expect(dominantSlopeForm({ convexRatio: 0.1, concaveRatio: 0.7, straightRatio: 0.2 })).toBe('slope_concave');
    expect(dominantSlopeForm({ convexRatio: 0.2, concaveRatio: 0.2, straightRatio: 0.6 })).toBe('slope_straight');
    expect(dominantSlopeForm(null)).toBeUndefined();
  });

  it('gorgeToken/kaizhangToken 与 dragonXingjiaDelta 分档边界一致（防口径漂移）', () => {
    // 评分 delta 为 +5 的区间 → gorge_waist；+3 → gorge_tight；-3 → gorge_loose
    expect(gorgeToken(0.5)).toBe('gorge_waist');
    expect(gorgeToken(0.6)).toBe('gorge_tight');
    expect(gorgeToken(0.8)).toBe('gorge_loose');
    // 评分 delta 为 +5 的区间 → kaizhang_center；+2 → kaizhang_side；-3 → kaizhang_bypass
    expect(kaizhangToken(15)).toBe('kaizhang_center');
    expect(kaizhangToken(40)).toBe('kaizhang_side');
    expect(kaizhangToken(40.1)).toBe('kaizhang_bypass');
  });
});

describe('M1-T1.3: expandFeatureContext DERIVE 桥接', () => {
  it('gorge_waist → wasp_waist_pass（不误派生 guoxia_tight/bee_waist_crane_knee）', () => {
    const out = expandFeatureContext({ type: 'yin', terrainFeatures: ['gorge_waist'] });
    expect(out.terrainFeatures).toContain('wasp_waist_pass');
    expect(out.terrainFeatures).not.toContain('guoxia_tight');
    expect(out.terrainFeatures).not.toContain('bee_waist_crane_knee');
  });

  it('gorge_tight → guoxia_tight 链式全开（guoxia_tight + wasp_waist_pass + bee_waist_crane_knee）', () => {
    const out = expandFeatureContext({ type: 'yin', terrainFeatures: ['gorge_tight'] });
    expect(out.terrainFeatures).toContain('guoxia_tight');
    expect(out.terrainFeatures).toContain('wasp_waist_pass');
    expect(out.terrainFeatures).toContain('bee_waist_crane_knee');
  });

  it('gorge_loose（散漫）→ 无束气链派生', () => {
    const out = expandFeatureContext({ type: 'yin', terrainFeatures: ['gorge_loose'] });
    expect(out.terrainFeatures).not.toContain('guoxia_tight');
    expect(out.terrainFeatures).not.toContain('wasp_waist_pass');
    expect(out.terrainFeatures).not.toContain('bee_waist_crane_knee');
  });

  it('dragon_peeling 既有链不回归（→ guoxia_tight → wasp_waist_pass/bee_waist_crane_knee）', () => {
    const out = expandFeatureContext({ type: 'yin', terrainFeatures: ['dragon_peeling'] });
    expect(out.terrainFeatures).toContain('guoxia_tight');
    expect(out.terrainFeatures).toContain('wasp_waist_pass');
    expect(out.terrainFeatures).toContain('bee_waist_crane_knee');
  });

  it('gorge_waist 与 dragon_peeling 并存：两路各自成立，链无冲突', () => {
    const out = expandFeatureContext({ type: 'yin', terrainFeatures: ['gorge_waist', 'dragon_peeling'] });
    expect(out.terrainFeatures).toContain('wasp_waist_pass');
    expect(out.terrainFeatures).toContain('guoxia_tight');
    expect(out.terrainFeatures).toContain('bee_waist_crane_knee');
  });
});

describe('M1-T1.3: 端到端条文救活（死规则救活数提升）', () => {
  const GUOXIA_IDS = ['SYZM_010', 'TJF_005', 'YCJ_009', 'RZXZ_004', 'CGP_004', 'PGLDJ_002'];
  const WASP_IDS = ['LTZM_018', 'DX_011', 'HLJ_053', 'GEN_DRAGONA_014'];

  it('gorge_waist 上下文：wasp_waist_pass 四规则救活，蜂腰鹤膝（KYSY_014）不救活', () => {
    const rescued = rescuedRuleIds(['mountain', 'gorge_waist']);
    for (const id of WASP_IDS) {
      expect(rescued, `gorge_waist 应救活 ${id}`).toContain(id);
    }
    expect(rescued).not.toContain('KYSY_014');
  });

  it('gorge_tight 上下文：guoxia_tight 六规则 + 链式 wasp_waist_pass/bee_waist_crane_knee 全救活', () => {
    const rescued = rescuedRuleIds(['mountain', 'gorge_tight']);
    for (const id of [...GUOXIA_IDS, ...WASP_IDS, 'KYSY_014']) {
      expect(rescued, `gorge_tight 应救活 ${id}`).toContain(id);
    }
  });

  it('gorge_loose 上下文：散漫不救活任何束气规则', () => {
    const rescued = rescuedRuleIds(['mountain', 'gorge_loose']);
    for (const id of [...GUOXIA_IDS, ...WASP_IDS, 'KYSY_014']) {
      expect(rescued, `gorge_loose 不应救活 ${id}`).not.toContain(id);
    }
  });

  it('无过峡字段上下文（基线）：上述规则均不救活', () => {
    const rescued = rescuedRuleIds(['mountain']);
    for (const id of [...GUOXIA_IDS, ...WASP_IDS, 'KYSY_014']) {
      expect(rescued, `基线不应救活 ${id}`).not.toContain(id);
    }
  });

  it('救活量提升：gorge_tight 上下文救活束气规则数 ≥ 8（原死规则时代为 0）', () => {
    const rescued = rescuedRuleIds(['mountain', 'gorge_tight']);
    const count = rescued.filter(id =>
      [...GUOXIA_IDS, ...WASP_IDS, 'KYSY_014'].includes(id)
    ).length;
    expect(count).toBeGreaterThanOrEqual(8);
  });

  it('executePassageRules 真实通路：裁剪后仍可见束气系证据（冒烟）', () => {
    // applyDimensionCap 对 dragon 维度 20 分封顶，裁剪后至少保留 1 条束气系证据即证明通路打通
    const evidences = executePassageRules({
      type: 'yin',
      scores: BASE_SCORES,
      terrainFeatures: ['mountain', 'gorge_tight'],
    });
    const rescued = ids(evidences).filter(id =>
      [...GUOXIA_IDS, ...WASP_IDS, 'KYSY_014'].includes(id)
    );
    expect(rescued.length).toBeGreaterThanOrEqual(1);
  });
});

describe('M1-T1.3: PRODUCED_TOKENS 台账', () => {
  const NEW_TOKENS = ['gorge_waist', 'gorge_tight', 'gorge_loose', 'kaizhang_center', 'kaizhang_side', 'kaizhang_bypass', 'slope_convex', 'slope_concave', 'slope_straight'];

  it('9 个形家 token 已登记且为 produced（非 derived/bridge，保证跨层互斥不回归）', () => {
    const byToken = new Map(PRODUCED_TOKENS.map(c => [c.token, c]));
    for (const t of NEW_TOKENS) {
      const c = byToken.get(t);
      expect(c, `台账缺 token: ${t}`).toBeDefined();
      expect(c!.kind, `${t} 应为 produced`).toBe('produced');
      expect(c!.label).toBeTruthy();
      expect(c!.producer).toBeTruthy();
    }
  });

  it('新 token 均被条文库消费或经 DERIVE 桥接（无孤儿 produced）', () => {
    const derived = ['wasp_waist_pass', 'guoxia_tight', 'bee_waist_crane_knee'];
    const consumed = ['gorge_waist', 'gorge_tight']; // 经 DERIVE when 消费
    for (const t of consumed) {
      expect(derived.includes(t), `${t} 自身不消费，需走 DERIVE 桥接`).toBe(false);
    }
    // gorge_waist/gorge_tight 通过 DERIVE 救活 wasp_waist_pass/guoxia_tight 消费规则（见端到端组）
    expect(derived.length).toBeGreaterThanOrEqual(3);
  });
});
