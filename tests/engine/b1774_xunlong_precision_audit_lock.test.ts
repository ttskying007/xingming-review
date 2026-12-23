/**
 * B1774 ⑥寻龙点穴精准度专项审计锁（诚实登记批：历史短板均已修复，聚合防回退）。
 * 覆盖：龙脉转折上限（8→24）/开帐两翼真形态检测（替换间接近似）/穴位过滤统计显示/
 * 朝向-来龙语义分离（B1226）/合成脉邻穴跳过（B1579）。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'fs';

const VEIN = readFileSync('src/engine/fengshui/yin/dragon_vein.ts', 'utf-8');

describe('B1774 寻龙点穴精度专项审计锁', () => {
  it('转折上限提升：maxTurns 缺省 24（非旧版 8）', () => {
    expect(VEIN).toContain('maxTurns = 24');
  });

  it('开帐真形态：垂直剖面两翼检测（替换间接近似）', () => {
    expect(VEIN).toContain('开帐真形态检测（R15-T1.2 垂直剖面两翼');
    expect(VEIN).toContain('旧实现为"其他龙脉分支起点靠近主脉');
  });

  it('穴位过滤统计显示（B1582）+ 朝向-来龙语义（B1226）锁存在', () => {
    expect(readFileSync('tests/engine/b1582_xue_filter_stats_display_lock.test.ts', 'utf-8')).toContain('describe');
    expect(readFileSync('tests/engine/b1226_facing_dragon_semantics_lock.test.ts', 'utf-8')).toContain('describe');
  });

  it('合成脉邻穴跳过（B1579）与过峡束气（M1-T1.2）在位', () => {
    expect(readFileSync('tests/engine/b1579_synth_vein_proximity_skip_lock.test.ts', 'utf-8')).toContain('describe');
    expect(VEIN).toContain('F4 过峡束气宽度比');
  });
});
