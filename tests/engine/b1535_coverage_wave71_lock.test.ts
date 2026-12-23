/**
 * B1535 永久锁：覆盖第七十一波——HNJ 极端单值裁定 + 葬书 ZS 存量钳位 49 条。
 *
 * HNJ_045 八煞黄泉：passage rule -25/0.85 → -4/0.75（B1518 红线）。
 *   裁定登记：引擎侧 checkBaShaHuangQuan 的 penalty=-25（八煞向水对照特殊凶煞通道，b1425 语证实装）不受影响；
 *   passage 侧 -25 属重复放大权重，钳位至 -4；b1425 锁源码断言同步演化（'scoreDelta: -25'→'scoreDelta: -4'）。
 * ZS（葬书）52 条 rule 中 49 条超限全部机械钳位（Δ>4→4、Δ<-4→-4、c>0.75→0.75）。
 * ZS 幽灵 token（lush_vegetation/spear_shaped_peak/dragon_straight_no_turn/barren_hill 等）撤除留待后续波。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { getAllPassages } from '../../src/engine/fengshui/passages/passage_provider';

describe('B1535 覆盖第七十一波（HNJ 裁定 + 葬书钳位）', () => {
  it('HNJ_045 钳位精确匹配 -4/0.75', () => {
    const p = getAllPassages().find((x) => x.id === 'HNJ_045')!;
    expect(p.rule!.condition.features).toEqual(['ba_sha_huangquan']);
    expect(p.rule!.effect.scoreDelta).toBe(-4);
    expect(p.rule!.effect.confidence).toBe(0.75);
  });

  it('b1425 源码断言已同步演化', () => {
    const src = readFileSync(join(__dirname, '../../src/engine/fengshui/passages/hongnang_jing.ts'), 'utf8');
    expect(src).toContain('scoreDelta: -4');
    expect(src).not.toContain('scoreDelta: -25');
    const lock = readFileSync(join(__dirname, './b1425_basha_huangquan_rule.test.ts'), 'utf8');
    expect(lock).toContain("toContain('scoreDelta: -4')");
  });

  it('HNJ+ZS 全文件红线：所有 rule |Δ|≤4 且 c≤0.75', () => {
    let withRule = 0;
    for (const p of getAllPassages()) {
      if (!p.id.startsWith('HNJ_') && !p.id.startsWith('ZS_')) continue;
      if (!p.rule || p.rule.condition.type !== 'feature_match') continue;
      withRule++;
      expect(Math.abs(p.rule.effect.scoreDelta)).toBeLessThanOrEqual(4);
      expect(p.rule.effect.confidence).toBeLessThanOrEqual(0.75);
    }
    expect(withRule).toBe(49); // B1555：B1546 撤 ZS_045/046/047/049 4 条 feature_match（53→49）
  });

  it('条文总数不缩水', () => {
    expect(getAllPassages().length).toBeGreaterThanOrEqual(8046);
  });
});
