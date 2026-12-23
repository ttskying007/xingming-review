import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { assessGuiJianGui } from '../../src/engine/qizheng/qizheng_xianlun_shensha';

/**
 * B3362 — 观星要诀「鬼见鬼」限运线
 *
 * 语证 L1140：「假如坐命斗木，限行亢金，本然失次，加流年金星三合对照犯限，决死，
 *  轻则囹圄破败，断之无差矣。」「鬼中见鬼犯刑星，大限相迎必见倾。」
 *
 * 口径：命度主五行 T → 克我者 G（木→金）；流年 G 星落 限宫/三合/对照 → 鬼星犯限；
 *  限宫支本气亦克 T → 加重「本然失次」。
 * 诚：主旺/主弱杀鬼之辨未细分；度级宿度未取；四余不参与。
 */

const SRC = readFileSync(join(__dirname, '../../src/engine/qizheng/qizheng_xianlun_shensha.ts'), 'utf8');
const ENG = readFileSync(join(__dirname, '../../src/engine/qizheng/qizheng_liunian_engine.ts'), 'utf8');

describe('B3362 鬼见鬼', () => {
  it('锁1：命度木 + 流年金星在限宫 → 鬼见鬼（轻则囹圄破败）', () => {
    const r = assessGuiJianGui({ mingDuEl: '木', limitGong: '午', transitStars: { 金星: { branchPalace: '午' } } });
    expect(r).toHaveLength(1);
    expect(r[0].rule).toBe('鬼见鬼');
    expect(r[0].verdict).toContain('囹圄破败');
    expect(r[0].quote).toContain('坐命斗木');
  });

  it('锁2：鬼星在三合/对照位亦犯（午限 → 寅/戌/子）', () => {
    expect(assessGuiJianGui({ mingDuEl: '木', limitGong: '午', transitStars: { 金星: { branchPalace: '寅' } } })).toHaveLength(1);
    expect(assessGuiJianGui({ mingDuEl: '木', limitGong: '午', transitStars: { 金星: { branchPalace: '子' } } })).toHaveLength(1);
    // 非三合/对照/本宫（如卯）不犯
    expect(assessGuiJianGui({ mingDuEl: '木', limitGong: '午', transitStars: { 金星: { branchPalace: '卯' } } })).toHaveLength(0);
  });

  it('锁3：限宫本气克命度（午火克木？否）→ 取金宫：命度木 + 限宫酉（金）+ 流年金星在酉 → 本然失次加重', () => {
    const r = assessGuiJianGui({ mingDuEl: '木', limitGong: '酉', transitStars: { 金星: { branchPalace: '酉' } } });
    expect(r[0].verdict).toContain('本然失次');
    expect(r[0].verdict).toContain('鬼中见鬼');
  });

  it('锁4：命度主土 → 鬼=木星；非鬼五行不注', () => {
    expect(assessGuiJianGui({ mingDuEl: '土', limitGong: '子', transitStars: { 木星: { branchPalace: '子' } } })).toHaveLength(1);
    expect(assessGuiJianGui({ mingDuEl: '土', limitGong: '子', transitStars: { 火星: { branchPalace: '子' } } })).toHaveLength(0);
  });

  it('锁5：引擎已接线（transitChart 取限段首年 + assessGuiJianGui 调用）', () => {
    expect(SRC).toContain('鬼即杀，杀即鬼也');
    expect(ENG).toContain('assessGuiJianGui({');
    expect(ENG).toContain('calculateAnnualTransitChart(year, chart)');
  });
});
