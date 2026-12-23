/**
 * B1530 永久锁：覆盖第六十六波——genXueA（同构生成穴法条文）幽灵 rule 批量撤除 41 条 + 恢复误撤 2 条 + 改挂 1 条。
 *
 * 撤除（41 条）：features 全部幽灵（引擎/registry 均不可达，如 protrusion_point、taiji_halo、葬法 straight_burial 等），
 *               条文文本全部保留；同构生成文件批量例外（机械修正非覆盖扩展）。
 * 恢复（2 条）：GEN_XUEA_003 nipple_point（yin/index.ts L795 产出）、GEN_XUEA_017 bright_hall_spacious（registry+引擎可达）——
 *               批量脚本初始误撤，逐一 grep 可达性复核后恢复原 Δ7/0.85。
 * 改挂（1 条）：GEN_XUEA_002 clamp_point → hairpin_point（registry L173 produced），Δ7→+2/0.7。
 * 保留原样：GEN_XUEA_001 nest_point（produced L171）。
 * 总条文数 8046 不变。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { getAllPassages } from '../../src/engine/fengshui/passages/passage_provider';

describe('B1530 覆盖第六十六波（genXueA 幽灵撤除与恢复）', () => {
  it('恢复的 2 条 + 保留/改挂可达 rule 精确匹配', () => {
    // B1555：B1545 钳位后 d=7/0.85 → 4/0.75（GEN_XUEA_001/003/017），002 不变
    const cases: Array<[string, string[], number, number]> = [
      ['GEN_XUEA_001', ['nest_point'], 4, 0.75],
      ['GEN_XUEA_002', ['hairpin_point'], 2, 0.7],
      ['GEN_XUEA_003', ['nipple_point'], 4, 0.75],
      ['GEN_XUEA_017', ['bright_hall_spacious'], 4, 0.75],
    ];
    for (const [id, feats, d, c] of cases) {
      const p = getAllPassages().find((x) => x.id === id)!;
      expect(p).toBeDefined();
      expect(p.rule!.condition.features).toEqual(feats);
      expect(p.rule!.effect.scoreDelta).toBe(d);
      expect(p.rule!.effect.confidence).toBe(c);
    }
  });

  it('genXueA 全文件仅存 4 条 rule，其余条文保留文本', () => {
    const src = readFileSync(join(__dirname, '../../src/engine/fengshui/passages/generated/genXueA.ts'), 'utf8');
    const ruleCount = (src.match(/rule: \{/g) || []).length;
    expect(ruleCount).toBe(4);
    const idCount = (src.match(/id: 'GEN_XUEA_/g) || []).length;
    expect(idCount).toBeGreaterThanOrEqual(45);
  });

  it('本波幽灵 token 不回潮（genXueA 内）', () => {
    const gone = ['clamp_point', 'protrusion_point', 'taiji_halo', 'three_auspicious_point', 'wind_protected_point',
      'lip_felt_present', 'back_support_solid', 'vegetation_lush', 'insect_activity', 'shrimp_whisker_water',
      'crab_eye_sand', 'goldfish_sand', 'lapel_water_verify', 'ghost_star_short', 'rock_bone_reject'];
    for (const p of getAllPassages()) {
      if (!p.id.startsWith('GEN_XUEA_') || !p.rule || p.rule.condition.type !== 'feature_match') continue;
      const feats = p.rule.condition.features as string[];
      for (const g of gone) expect(feats).not.toContain(g);
    }
  });

  it('条文总数不缩水', () => {
    expect(getAllPassages().length).toBeGreaterThanOrEqual(8046);
  });
});
