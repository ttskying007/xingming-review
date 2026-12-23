/**
 * 特征契约注册表测试（#1/#2 规则触发链路修复的防回归锁）
 *
 * 1. 派生规则/中文桥的每个 token 必须被条文库实际消费（禁止孤儿派生）；
 * 2. expandFeatureContext 派生逻辑单元验证；
 * 3. 端到端：派生+中文桥后，历史死规则（KYSY_005/009/016/025 等）真实触发；
 * 4. 生产 token 台账基线不允许缩水。
 */
import { describe, it, expect } from 'vitest';
import {
  PRODUCED_TOKENS, DERIVE_RULES, KEYWORD_BRIDGES, expandFeatureContext,
} from '../../src/engine/fengshui/feature_registry';
import { executePassageRules } from '../../src/engine/fengshui/passage_rule_engine';
import { allFengshuiPassages } from '../../src/engine/fengshui/passages/index';

/** 全部带规则条文的条件 JSON（供 token 消费扫描） */
const conditionBlob = allFengshuiPassages
  .filter(p => p.rule)
  .map(p => JSON.stringify(p.rule!.condition))
  .join('\n');

describe('特征契约注册表', () => {
  it('派生规则无孤儿：每个派生 token 均被条文规则消费', () => {
    for (const rule of DERIVE_RULES) {
      expect(conditionBlob.includes(rule.token), `派生 token 无消费者: ${rule.token}`).toBe(true);
    }
  });

  it('中文桥无孤儿：每个桥接关键词均被 keyword_present 条文消费', () => {
    for (const bridge of KEYWORD_BRIDGES) {
      expect(conditionBlob.includes(bridge.keyword), `桥接关键词无消费者: ${bridge.keyword}`).toBe(true);
    }
  });

  it('生产 token 台账基线（≥54 条且无重复）', () => {
    expect(PRODUCED_TOKENS.length).toBeGreaterThanOrEqual(54);
    const set = new Set(PRODUCED_TOKENS.map(c => c.token));
    expect(set.size).toBe(PRODUCED_TOKENS.length);
  });

  it('注册表 token 之间无跨层重复（produced/derived/bridge 互斥）', () => {
    const produced = new Set(PRODUCED_TOKENS.map(c => c.token));
    for (const d of DERIVE_RULES) {
      expect(produced.has(d.token), `token 同时登记为 produced 与 derived: ${d.token}`).toBe(false);
    }
  });
});

describe('expandFeatureContext 派生逻辑', () => {
  it('水聚+明堂 → 水聚天心/明堂开阔/平洋聚气', () => {
    const out = expandFeatureContext({
      type: 'yin',
      terrainFeatures: ['flat_terrain', 'water_gathering', 'mingtang_present'],
    });
    expect(out.terrainFeatures).toContain('water_gathering_hall');
    expect(out.terrainFeatures).toContain('bright_hall_spacious');
    expect(out.terrainFeatures).toContain('terrain_flat_gathering');
  });

  it('过峡链式派生：dragon_peeling → guoxia_tight → wasp_waist_pass/bee_waist_crane_knee', () => {
    const out = expandFeatureContext({ type: 'yin', terrainFeatures: ['dragon_peeling'] });
    expect(out.terrainFeatures).toContain('guoxia_tight');
    expect(out.terrainFeatures).toContain('wasp_waist_pass');
    expect(out.terrainFeatures).toContain('bee_waist_crane_knee');
  });

  it('藏风判定：无风吹且砂分≥60 → wind_sheltered/sheltered_from_wind', () => {
    const out = expandFeatureContext({
      type: 'yin',
      scores: { dragon: 60, sand: 65, water: 60, xue: 60, facing: 60 },
      terrainFeatures: ['mountain'],
    });
    expect(out.terrainFeatures).toContain('wind_sheltered');
    expect(out.terrainFeatures).toContain('sheltered_from_wind');
  });

  it('风吹气散：wind_exposed 且砂/穴分低 → qi_dispersed/sand_flying_away', () => {
    const out = expandFeatureContext({
      type: 'yin',
      scores: { dragon: 40, sand: 35, water: 50, xue: 45, facing: 50 },
      terrainFeatures: ['mountain', 'wind_exposed'],
    });
    expect(out.terrainFeatures).toContain('qi_dispersed');
    expect(out.terrainFeatures).toContain('sand_flying_away');
  });

  it('中文桥：坐子山 → 阳龙；坐酉山 → 阴龙', () => {
    const yang = expandFeatureContext({ type: 'yin', sittingMountain: '子', terrainFeatures: [] });
    expect(yang.terrainFeatures).toContain('阳龙');
    const yin = expandFeatureContext({ type: 'yin', sittingMountain: '酉', terrainFeatures: [] });
    expect(yin.terrainFeatures).toContain('阴龙');
  });

  it('中文桥：山地→葬浅，平洋→葬深，穴龙俱败→花假', () => {
    const m = expandFeatureContext({ type: 'yin', terrainFeatures: ['mountain'] });
    expect(m.terrainFeatures).toContain('葬浅');
    const f = expandFeatureContext({
      type: 'yin',
      scores: { dragon: 30, sand: 50, water: 50, xue: 25, facing: 50 },
      terrainFeatures: ['flat_terrain'],
    });
    expect(f.terrainFeatures).toContain('葬深');
    expect(f.terrainFeatures).toContain('花假');
  });

  it('无可派生时返回原上下文（引用不变）', () => {
    const ctx = { type: 'yang' as const, yangFeatures: ['shop'] };
    expect(expandFeatureContext(ctx)).toBe(ctx);
  });
});

describe('端到端：历史死规则真实触发', () => {
  it('阴阳龙条文（KYSY_005）经中文桥触发', () => {
    const evidences = executePassageRules({
      type: 'yin',
      scores: { dragon: 70, sand: 60, water: 60, xue: 60, facing: 60 },
      terrainFeatures: ['mountain'],
      sittingMountain: '子',
    });
    expect(evidences.some(e => e.passageId === 'KYSY_005')).toBe(true);
  });

  it('气冲脑散条文（KYSY_009）：直龙入首非生龙时触发扣分', () => {
    const evidences = executePassageRules({
      type: 'yin',
      scores: { dragon: 55, sand: 55, water: 55, xue: 55, facing: 55 },
      terrainFeatures: ['mountain', 'direct_entry_head'],
    });
    const ev = evidences.find(e => e.passageId === 'KYSY_009');
    expect(ev).toBeDefined();
    expect(ev!.scoreDelta).toBeLessThan(0);
  });

  it('花假不葬条文（KYSY_016）：穴龙俱败时触发扣分', () => {
    const evidences = executePassageRules({
      type: 'yin',
      scores: { dragon: 30, sand: 50, water: 50, xue: 25, facing: 50 },
      terrainFeatures: ['mountain'],
    });
    expect(evidences.some(e => e.passageId === 'KYSY_016')).toBe(true);
  });

  it('金井浅深条文（KYSY_025）：零分建议型证据产出（#7 修复验证）', () => {
    const evidences = executePassageRules({
      type: 'yin',
      scores: { dragon: 60, sand: 60, water: 60, xue: 60, facing: 60 },
      terrainFeatures: ['mountain'],
    });
    const ev = evidences.find(e => e.passageId === 'KYSY_025');
    expect(ev).toBeDefined();
    expect(ev!.scoreDelta).toBe(0);
    expect(ev!.reasoning).toContain('不计分');
  });

  it('评分安全约束不因扩展被突破（单条±10/同维度±20）', () => {
    // 构造特征极多的上下文，验证限幅仍然成立
    const evidences = executePassageRules({
      type: 'yin',
      scores: { dragon: 75, sand: 65, water: 70, xue: 65, facing: 60 },
      terrainFeatures: [
        'mountain', 'dragon_peeling', 'star_peaks_visible', 'water_gathering',
        'mingtang_present', 'water_gate_locked', 'four_symbols_complete',
        'dragon_undulating', 'dragon_alive', 'water_curved_incoming', 'water_embrace',
        'desk_mountain_present', 'worship_mountain_present', 'water_exit_present',
      ],
      sittingMountain: '子',
      facingDirection: '午',
    });
    const byDim: Record<string, number> = {};
    for (const ev of evidences) {
      expect(Math.abs(ev.scoreDelta), `条文 ${ev.passageId} 单条超限`).toBeLessThanOrEqual(10);
      byDim[ev.dimension] = (byDim[ev.dimension] || 0) + ev.scoreDelta;
    }
    for (const [dim, sum] of Object.entries(byDim)) {
      expect(Math.abs(sum), `维度 ${dim} 累计超限`).toBeLessThanOrEqual(20);
    }
    // 扩展后触发量显著高于死规则时代（原先该上下文仅个位数触发）
    expect(evidences.length).toBeGreaterThanOrEqual(8);
  });
});
