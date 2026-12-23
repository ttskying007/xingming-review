/**
 * B1425：八煞黄泉向水对照实装锁（红囊经 HNJ_045 语证实装 + 黄泉口径修正）
 *
 * 审计发现：四路黄泉（HUANG_QUAN_MAP）生产调用方 facing_tokens 传的是朝向，但参数误名
 * sitting、文案误写「坐X」；红囊经《论八煞黄泉断》七向对照（甲→寅 乙→巳 丙→巽 庚→申
 * 辛→乾 壬→亥 癸→艮）从未实装。本轮：checkBaShaHuangQuan 新增（来去皆凶 -25，诗诀未分
 * 来去不臆补去水反吉；丁向诚实缺省）+ checkHuangQuan 语义/文案修正 + evaluateNineStarWater
 * 坐山→对向换算 + facing_tokens 产 ba_sha_huangquan token + HNJ_045 接可执行 rule。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { checkHuangQuan, checkBaShaHuangQuan, evaluateNineStarWater } from '../../src/engine/fengshui/yin/water_method';
import { produceFacingTokens } from '../../src/engine/fengshui/yin/facing_tokens';
import { hongnangJingPassages } from '../../src/engine/fengshui/passages/hongnang_jing';
import type { TerrainFeature } from '../../src/engine/fengshui/types';

const HNJ_SRC = readFileSync('src/engine/fengshui/passages/hongnang_jing.ts', 'utf-8');
const FT_SRC = readFileSync('src/engine/fengshui/yin/facing_tokens.ts', 'utf-8');

describe('B1425 八煞黄泉向水对照实装', () => {
  it('锁1：红囊经七向对照逐向命中（甲寅/乙巳/丙巽/庚申/辛乾/壬亥/癸艮），来去皆凶 -25，丁向诚实缺省', () => {
    const pairs: [string, string][] = [
      ['甲', '寅'], ['乙', '巳'], ['丙', '巽'], ['庚', '申'], ['辛', '乾'], ['壬', '亥'], ['癸', '艮'],
    ];
    for (const [facing, water] of pairs) {
      const lai = checkBaShaHuangQuan(facing, water);
      expect(lai.isBaSha, `${facing}向忌${water}来水应命中`).toBe(true);
      expect(lai.penalty).toBe(-25);
      expect(lai.description).toContain('红囊经');
      // 来去皆凶（诗诀未区分来去，逢之即凶）
      const qu = checkBaShaHuangQuan(facing, water);
      expect(qu.isBaSha).toBe(true);
      // 非忌方不命中
      expect(checkBaShaHuangQuan(facing, facing === '甲' ? '卯' : '甲').isBaSha).toBe(false);
    }
    // 丁向不在红囊经八煞断内 → 诚实缺省（不臆补）
    expect(checkBaShaHuangQuan('丁', '坤').isBaSha).toBe(false);
    expect(checkBaShaHuangQuan('丁', '未').isBaSha).toBe(false);
  });

  it('锁2：checkHuangQuan 口径修正（以向论、文案「向X」、红囊经双语证、去水消煞保留）', () => {
    const r = checkHuangQuan('庚', '坤', '来水');
    expect(r.isHuangQuan).toBe(true);
    expect(r.penalty).toBe(-30);
    expect(r.description).toContain('向庚');
    expect(r.description).not.toContain('坐庚');
    expect(r.description).toContain('红囊经');
    const qu = checkHuangQuan('庚', '坤', '去水');
    expect(qu.isHuangQuan).toBe(false);
    expect(qu.penalty).toBe(10);
    expect(qu.description).toContain('向庚');
  });

  it('锁3：facing_tokens 产 ba_sha_huangquan token + HNJ_045 可执行 rule 接线', () => {
    // token 生产：向甲 + 寅方来水 → ba_sha_huangquan
    const tf = {
      waterEntry: { direction: '寅' },
      waterExit: { direction: '午' },
    } as unknown as TerrainFeature;
    const tokens = produceFacingTokens({ sitting: '庚', facing: '甲', isJian: false }, tf);
    expect(tokens).toContain('ba_sha_huangquan');
    // 非忌方不产
    const tf2 = { waterEntry: { direction: '卯' }, waterExit: { direction: '午' } } as unknown as TerrainFeature;
    expect(produceFacingTokens({ sitting: '庚', facing: '甲', isJian: false }, tf2)).not.toContain('ba_sha_huangquan');
    // 源码断言：facing_tokens 接线 + 注释登记
    expect(FT_SRC).toContain("checkBaShaHuangQuan(facing, tf.waterEntry.direction).isBaSha) push('ba_sha_huangquan')");
    expect(FT_SRC).toContain('B1425');
    // HNJ_045 rule 接线（features/scoreDelta/applicableTo）
    expect(HNJ_SRC).toContain("features: ['ba_sha_huangquan']");
    expect(HNJ_SRC).toContain('scoreDelta: -4');
    // 纯语证：HNJ_045 原文七向对照逐字保留
    const p45 = hongnangJingPassages.find(p => p.id === 'HNJ_045');
    expect(p45?.rule).toBeTruthy();
    for (const seg of ['甲向黄泉水在寅', '乙向坟前已水流', '丙向黄泉巽水流', '庚向坟前若见申', '辛向黄泉何处寻', '壬向坟前亥水流', '癸向黄泉艮莫流']) {
      expect(p45?.text.includes(seg), `HNJ_045 应含语证「${seg}」`).toBe(true);
    }
  });

  it('锁4：evaluateNineStarWater 坐山→对向换算查黄泉/八煞（坐庚向甲+寅水应双扣）', () => {
    const mk = (dir: string) => ({ direction: dir, distance: 100, flowType: '来水' } as never);
    // 坐庚（向甲）：寅来水=甲向八煞（-25）且在四路甲忌艮丑寅（-30）→ 双扣；score 有下限 0
    const r = evaluateNineStarWater(mk('寅'), mk('午'), '庚');
    expect(r.notes).toContain('八煞黄泉');
    expect(r.notes).toContain('黄泉破局');
    expect(r.score).toBeLessThan(35); // 基础 35 + (-25) + (-30) → clamp ≥0
    // 无黄泉八煞的对照：坐庚向甲+卯来水（卯非甲忌）不产八煞断语
    const r2 = evaluateNineStarWater(mk('卯'), mk('午'), '庚');
    expect(r2.notes).not.toContain('八煞黄泉');
  });
});
