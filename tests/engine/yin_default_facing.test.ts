import { describe, it, expect } from 'vitest';
import { computeDefaultFacing } from '../../src/engine/fengshui/yin/index';
import type { DragonVein } from '../../src/engine/fengshui/types';

// ═══════════════════════════════════════
// W16 契约快照：computeDefaultFacing 采用"近穴 300m 入首段加权"
// （非全程 start→end 平均），固化该行为防止无声漂移
// ═══════════════════════════════════════

function mkVein(path: [number, number][], level: DragonVein['level'] = 'main'): DragonVein {
  return { path, level, strength: 60 };
}

describe('computeDefaultFacing 入首段加权契约', () => {
  it('无主脉或路径过短时回退 180', () => {
    expect(computeDefaultFacing([])).toBe(180);
    expect(computeDefaultFacing([mkVein([[30, 110]], 'main')])).toBe(180);
    expect(computeDefaultFacing([mkVein([[30, 110], [30.01, 110]], 'branch')])).toBe(180);
  });

  it('直线南行龙：入首段与全程一致，朝向 = 行进方向 + 180', () => {
    // 龙从北（远）向南（近穴）直行，行进方位 180° → facing = 0°
    const vein = mkVein([
      [30.005, 110], [30.003, 110], [30.001, 110], [30.0, 110],
    ]);
    expect(computeDefaultFacing([vein])).toBe(0);
  });

  it('折线龙以近穴 300m 入首段定向，远段走向不干扰（固化 W16 契约）', () => {
    // 远段向东约 965m（若按全程平均将得 ≈287°），入首段向南 ≈444m → 应取入首段
    const vein = mkVein([
      [30.01, 110.0], [30.01, 110.005], [30.01, 110.01],
      [30.008, 110.01], [30.007, 110.01],
    ]);
    const facing = computeDefaultFacing([vein]);
    expect(facing).toBe(0); // 入首段南行 180° + 180 = 0
  });

  it('多脉时仅取 main 级龙脉', () => {
    const main = mkVein([[30.005, 110], [30.0, 110]], 'main');
    const branch = mkVein([[30.0, 110.005], [30.0, 110.0]], 'branch'); // 西行
    expect(computeDefaultFacing([branch, main])).toBe(0);
  });
});
