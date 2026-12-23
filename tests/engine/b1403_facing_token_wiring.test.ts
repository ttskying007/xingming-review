/**
 * B1403：向法 token 接通锁（genFacingA 45 条 → 26 token/27 条接通，18 条诚实不产）
 * 数据口径：组合对/形峦/黄泉（八干以向代坐查表）/四库/三合旺宫/龙向同卦/分金/玄空盘
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { produceFacingTokens } from '../../src/engine/fengshui/yin/facing_tokens.ts';
import { getStageForDirection } from '../../src/engine/fengshui/yin/water_method.ts';

const ROOT = resolve(__dirname, '../..');

describe('B1403 向法 token（facing_tokens）', () => {
  it('①组合对 7 token：sitting/facing 全等匹配', () => {
    expect(produceFacingTokens({ sitting: '子', facing: '午' })).toContain('zi_wu_facing');
    expect(produceFacingTokens({ sitting: '壬', facing: '丙' })).toContain('ren_bing_facing');
    expect(produceFacingTokens({ sitting: '乾', facing: '巽' })).toContain('qian_xun_facing');
    expect(produceFacingTokens({ sitting: '艮', facing: '坤' })).toContain('gui_men_line');
    expect(produceFacingTokens({ sitting: '甲', facing: '庚' })).toContain('pure_yang_facing');
    expect(produceFacingTokens({ sitting: '卯', facing: '酉' })).toContain('mao_you_facing');
    expect(produceFacingTokens({ sitting: '巳', facing: '亥' })).toContain('si_hai_facing');
    // 非组合对不产
    expect(produceFacingTokens({ sitting: '子', facing: '午' })).not.toContain('ren_bing_facing');
  });

  it('②形峦 4 token：秀峰/凶煞/虚空向/坐实朝空', () => {
    const fm = { nineStar: { star: '破军', wuxing: '金', auspicious: false, confidence: 0.8 }, direction: '南', height: 50, distance: 300, shape: '尖' } as never;
    const t1 = produceFacingTokens(null, { facingMountain: fm } as never);
    expect(t1).toContain('peak_in_facing');
    expect(t1).toContain('facing_evil_peak');
    // 无案朝砂 + 明堂开阔 → 虚空向
    const t2 = produceFacingTokens(null, { mingTang: { openness: 0.8, area: 100, shape: '方' } as never } as never);
    expect(t2).toContain('empty_facing');
    // 有案朝砂则不产虚空向
    const t3 = produceFacingTokens(null, { facingMountain: fm, mingTang: { openness: 0.8, area: 100, shape: '方' } as never } as never);
    expect(t3).not.toContain('empty_facing');
    // 玄武有靠 + 明堂开阔 → 坐实朝空
    const t4 = produceFacingTokens(null, {
      fourSymbols: { xuanwu: { height: 30, distance: 100, shape: '方', score: 0.8 } as never } as never,
      mingTang: { openness: 0.65, area: 90, shape: '方' } as never,
    } as never);
    expect(t4).toContain('solid_back_open_front');
    // 玄武无靠不产坐实
    const t5 = produceFacingTokens(null, {
      fourSymbols: { xuanwu: { height: 0, distance: 100, shape: '方', score: 0.2 } as never } as never,
      mingTang: { openness: 0.65, area: 90, shape: '方' } as never,
    } as never);
    expect(t5).not.toContain('solid_back_open_front');
  });

  it('③八干黄泉（以向代坐）：向庚忌坤来水 → yellow_spring；去水/非忌方不产', () => {
    const t1 = produceFacingTokens({ sitting: '甲', facing: '庚' }, { waterEntry: { direction: '坤', width: 5, shape: '方' } as never } as never);
    expect(t1).toContain('yellow_spring');
    // 非忌方来水不产
    const t2 = produceFacingTokens({ sitting: '甲', facing: '庚' }, { waterEntry: { direction: '酉', width: 5, shape: '方' } as never } as never);
    expect(t2).not.toContain('yellow_spring');
    // 乙向忌巽
    const t3 = produceFacingTokens({ sitting: '辛', facing: '乙' }, { waterEntry: { direction: '巽', width: 5, shape: '方' } as never } as never);
    expect(t3).toContain('yellow_spring');
  });

  it('④水法：去水四库 → water_into_storage；向乘三合旺宫 → facing_prosperous', () => {
    const t1 = produceFacingTokens(null, { waterExit: { direction: '辰', width: 5, shape: '方' } as never } as never);
    expect(t1).toContain('water_into_storage');
    expect(produceFacingTokens(null, { waterExit: { direction: '卯', width: 5, shape: '方' } as never } as never)).not.toContain('water_into_storage');
    // 子山癸向：癸方为水局帝旺（getStageForDirection 实测）
    expect(getStageForDirection('癸', '子')).toBe('帝旺');
    expect(produceFacingTokens({ sitting: '子', facing: '癸' })).toContain('facing_prosperous');
    // 子山午向：午方为胎，不产旺向
    expect(produceFacingTokens({ sitting: '子', facing: '午' })).not.toContain('facing_prosperous');
  });

  it('⑤龙向同卦：来龙山卦 === 坐山卦 → facing_matches_dragon', () => {
    expect(produceFacingTokens({ sitting: '子', facing: '午' }, null, '子')).toContain('facing_matches_dragon');
    expect(produceFacingTokens({ sitting: '子', facing: '午' }, null, '壬')).toContain('facing_matches_dragon'); // 壬子癸同坎
    expect(produceFacingTokens({ sitting: '子', facing: '午' }, null, '午')).not.toContain('facing_matches_dragon');
    expect(produceFacingTokens({ sitting: '子', facing: '午' }, null, undefined)).not.toContain('facing_matches_dragon');
  });

  it('⑥分金精准：|offsetFromCenter|≤1.5° → precise_division', () => {
    expect(produceFacingTokens({ sitting: '子', facing: '午', fenjinPrecision: { offsetFromCenter: 1.2 } })).toContain('precise_division');
    expect(produceFacingTokens({ sitting: '子', facing: '午', fenjinPrecision: { offsetFromCenter: -1.5 } })).toContain('precise_division');
    expect(produceFacingTokens({ sitting: '子', facing: '午', fenjinPrecision: { offsetFromCenter: 3 } })).not.toContain('precise_division');
    expect(produceFacingTokens({ sitting: '子', facing: '午' })).not.toContain('precise_division');
  });

  it('⑦玄空盘（九运子山午向 = 双星到坐）：double_star_sitting + facing_star_on_mountain', () => {
    const t = produceFacingTokens({ sitting: '子', facing: '午' }, null, undefined, 2024);
    expect(t).toContain('double_star_sitting');
    expect(t).toContain('facing_star_on_mountain');
    expect(t).not.toContain('double_star_facing');
    expect(t).not.toContain('current_period_facing');
  });

  it('⑦玄空盘（九运子山癸向）：旺星到向/上山下水/双星到向/山星下水全命中', () => {
    const t = produceFacingTokens({ sitting: '子', facing: '癸' }, null, undefined, 2024);
    expect(t).toContain('current_period_facing');
    expect(t).toContain('prosperous_star_facing');
    expect(t).toContain('mountain_down_water_up');
    expect(t).toContain('double_star_facing');
    expect(t).toContain('mountain_star_in_water');
  });

  it('⑦玄空盘（五运子山癸向 1954）：坐向合十 → sum_to_ten', () => {
    expect(produceFacingTokens({ sitting: '子', facing: '癸' }, null, undefined, 1954)).toContain('sum_to_ten');
  });

  it('兼向诚实缺省：isJian 不排玄空盘（无替卦盘数据）', () => {
    const t = produceFacingTokens({ sitting: '子', facing: '午', isJian: true }, null, undefined, 2024);
    expect(t).toContain('zi_wu_facing');
    expect(t).not.toContain('double_star_sitting');
    expect(t).not.toContain('substitute_trigram');
  });

  it('18 条诚实不产：任何输入下不产无可靠口径的 feature', () => {
    const forbidden = ['void_line_facing', 'hidden_chant_facing', 'reverse_hidden_chant', 'city_gate_method',
      'facing_dragon_water_match', 'receive_mountain_expel', 'through_ground_dragon', 'main_needle_24',
      'middle_needle_dragon', 'seam_needle_water', 'twelve_stages_facing', 'assistant_star_method',
      'seven_star_robbery', 'connected_pearls', 'zero_spirit_method', 'substitute_trigram',
      'flying_star_chart', 'chou_wei_water'];
    const t = produceFacingTokens(
      { sitting: '子', facing: '午', fenjinPrecision: { offsetFromCenter: 1 } },
      {
        facingMountain: { nineStar: { star: '破军', wuxing: '金', auspicious: false, confidence: 0.8 }, direction: '南', height: 50, distance: 300, shape: '尖' } as never,
        waterEntry: { direction: '坤', width: 5, shape: '方' } as never,
        waterExit: { direction: '辰', width: 5, shape: '方' } as never,
      } as never,
      '子',
      2024,
    );
    for (const f of forbidden) expect(t).not.toContain(f);
  });

  it('去重：重复输入不产生重复 token', () => {
    const t = produceFacingTokens({ sitting: '子', facing: '午' }, null, '子', 2024);
    expect(new Set(t).size).toBe(t.length);
  });

  it('yin/index.ts 接线锁：import + 注入调用存在', () => {
    const src = readFileSync(resolve(ROOT, 'src/engine/fengshui/yin/index.ts'), 'utf-8');
    expect(src).toContain("import { produceFacingTokens } from './facing_tokens.ts'");
    expect(src).toMatch(/produceFacingTokens\(topPoint\.luopan \?\? null, tf, dragonShanForFacing\)/);
  });

  it('genFacingA 特征覆盖锁：27 条接通 / 18 条诚实不产（按生成器特征清单核对）', () => {
    const gen = readFileSync(resolve(ROOT, 'src/engine/fengshui/passages/generated/genFacingA.ts'), 'utf-8');
    const feats = [...gen.matchAll(/features: \['([a-z_0-9]+)'\]/g)].map(m => m[1]);
    // B1555 演化：45→43——B1526 已裁定 void_line_facing/seven_star_robbery 幽灵并撤除对应 rule（b1526 幽灵不回潮锁）
    expect(feats.length).toBe(43);
    const wired = new Set([
      'zi_wu_facing', 'ren_bing_facing', 'qian_xun_facing', 'gui_men_line', 'pure_yang_facing',
      'mao_you_facing', 'si_hai_facing', 'peak_in_facing', 'facing_evil_peak', 'empty_facing',
      'solid_back_open_front', 'yellow_spring', 'facing_matches_dragon', 'water_into_storage',
      'facing_prosperous', 'precise_division', 'current_period_facing', 'prosperous_star_facing',
      'mountain_down_water_up', 'double_star_facing', 'double_star_sitting', 'three_trigram_harmony',
      'parent_three_trigrams', 'mountain_star_in_water', 'facing_star_on_mountain', 'sum_to_ten',
      'imprisoned_star',
    ]);
    // 27 接通：每个 wired feature 都在生成器中，且互不超出
    for (const f of wired) expect(feats).toContain(f);
    expect(wired.size).toBe(27);
    // 16 诚实不产：与生成器特征清单精确互补（不多不少）；void_line_facing/seven_star_robbery 已随 B1526 撤除移出
    const honestNoProduce = ['hidden_chant_facing', 'reverse_hidden_chant', 'city_gate_method',
      'facing_dragon_water_match', 'receive_mountain_expel', 'through_ground_dragon', 'main_needle_24',
      'middle_needle_dragon', 'seam_needle_water', 'twelve_stages_facing', 'assistant_star_method',
      'connected_pearls', 'zero_spirit_method', 'substitute_trigram',
      'flying_star_chart', 'chou_wei_water'];
    const notWired = feats.filter(f => !wired.has(f)).sort();
    expect(notWired).toEqual([...honestNoProduce].sort());
  });
});
