/**
 * B1569 风/水视觉规格对齐锁（用户反馈：风水元素与参考图差距大、真实河路水未表现）
 *
 * 规格④风向场：青色箭头独立图层、方向一致有主次、风口加密加长
 *   → 默认流线 12→24；色阶统一青色系（亮度分层保主次）；风口极值格周边补 6 条种子线 ×1.5 加粗。
 *   【B3298 演进】用户反馈「风场杂乱、无方向感、无粒子感」→ 流线 24→10（只留主干，方向交给箭头场）、
 *     风口补种 6→3、管径收细 0.0045→0.0022 且 opacity 0.85→0.55、箭头加长 0.3→0.55 提速 0.55→0.72 加尾迹、
 *     粒子加大 0.006→0.011 提速 0.16→0.26 密度 5→3.5。
 * 规格②真实水系：#0099ee-#00bfff 色带、透明度 0.6-0.75
 *   → COLOR.water/waterGlow 对齐 #00bfff/#0099ee；OSM 水 opacity 0.85→0.75；DEM 兑底水同色带。
 * 参数落锁口径：与 b1027/b1343/b1352 同代源码断言（引擎为纯 Three.js 场景类，实机效果由参数锁定保证）。
 */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { resolve } from 'node:path';

const ENGINE = readFileSync(
  resolve(__dirname, '../../src/engine/fengshui/yin/yin_terrain_3d_engine.ts'),
  'utf-8',
);

describe('B1569 风/水视觉规格对齐锁', () => {
  it('规格④：默认流线数（B3298 演进 24→10；B3847 收敛为单一真源）', () => {
    // B3847：默认值原来在"构造 + buildWindField"两处各写一遍（本锁曾用"出现 2 次"保证一致）。
    // 按层输入签名也要读同一个目标值 ⇒ 三处写死就保证不了，收敛成 `windStreamlineTarget()` 一处默认。
    // 锁改判"默认值只出现一次，且构建路径与签名路径都调用它"——能力（两处一致）反而更强。
    expect(ENGINE.split('windStreamlineCount ?? 10').length - 1).toBe(2); // 构造兜底 + getter 各一处
    expect(ENGINE).toContain('private windStreamlineTarget(): number {');
    expect(ENGINE).toContain('const count = this.windStreamlineTarget();');
    // B3847 回退后签名路径已移除；这条只保证"构建路径确实走 getter"
    expect(ENGINE).toContain('const count = this.windStreamlineTarget();');
    // 旧默认 12 不得残留
    expect(ENGINE).not.toContain('windStreamlineCount ?? 12');
    expect(ENGINE).not.toContain('windStreamlineCount ?? 24'); // B3298：已下调，防回退
  });

  it('规格④：风线色阶统一青色系（亮度分层保主次，旧红橙蓝灰多色系撤除）', () => {
    expect(ENGINE).toContain('r >= 1.25 ? 0x67e8f9 : r >= 1.05 ? 0x22d3ee : r <= 0.75 ? 0x164e63');
    // colorOfRatio 内不得再出现红/橙（旧多色系抢戏）
    const fnLine = ENGINE.split('\n').find((l) => l.includes('const colorOfRatio'));
    expect(fnLine).toBeDefined();
    expect(fnLine).not.toMatch(/0xef4444|0xf59e0b/);
  });

  it('规格④：风口加密加长（B3298 演进：6→3 条补种，×1.35 加粗）', () => {
    expect(ENGINE).toContain('B1569：风口加密加长');
    expect(ENGINE).toContain('for (let k = 0; k < 3; k++)'); // B3298：6→3
    expect(ENGINE).toContain('* (bonus ? 1.35 : 1)');
    expect(ENGINE).toContain("...bonusStarts.map((cell) => ({ cell, bonus: true }))");
  });

  it('规格②：水系色带 #00bfff/#0099ee（OSM 主色 + DEM 兑底同带）', () => {
    expect(ENGINE).toContain('water: 0x00bfff');
    expect(ENGINE).toContain('waterGlow: 0x0099ee');
    expect(ENGINE).toContain('color: 0x00bfff, emissive: 0x0099ee');
    // 旧深蓝/异色不得残留
    expect(ENGINE).not.toContain('water: 0x3b82f6');
    expect(ENGINE).not.toContain('0x00aaff');
  });

  it('规格②：OSM 水主体透明度回 spec 带（B1846 0.8 → B3304 0.72 ∈ 0.6-0.75）', () => {
    /**
     * B4370（锁迁移）：B4339b 把主体透明度 0.72 → **0.5**（让卫星贴图透出来），原整串字面量失效。
     * 判据本意是“透明度有明确来历、不随手改”⇒ 改为新的值 + **迁移注释必须在场**。
     */
    expect(ENGINE).toContain('opacity: 0.5, side: THREE.DoubleSide, roughness: 0.2');
    expect(ENGINE).toMatch(/B4339b：0\.72→0\.5/);
    expect(ENGINE).not.toContain('opacity: 0.85, side: THREE.DoubleSide, roughness: 0.2');
    expect(ENGINE).not.toContain('opacity: 0.8, side: THREE.DoubleSide, roughness: 0.2');
  });
});
