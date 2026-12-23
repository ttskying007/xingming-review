/**
 * B3929 — 两套「水口砂」同名不同义：形家版改名，并把"并存事实"写清楚
 *
 * | 版本 | 位置 | 算法 | 用途 |
 * |---|---|---|---|
 * | 水法版 | `water_method.detectWaterMouthSands` | 去水方向剖面扫描（半径 1500m）六类：罗星/罗城/华表/北辰/捍门/鱼袋 | `yin/index.ts` → `dragonFeatures.waterMouthSands`（3D 与交叉校验） |
 * | 形家版 | `sand_extended.detectWaterMouthSandsExtended`（B3929 改名） | 两岸扇形找峰（500m） | `detectExtendedSands` → `extendedSands.sands`（注记与 token） |
 *
 * **重复计分风险已核**：token 侧 `water_gate_locked` 由三处 push，但 features 是 `Set` ⇒ 不会重复计分；
 * 3D 只读 `dragonFeatures.waterMouthSands` ⇒ 不会画两遍。真实遗留是"两套算法可能给出不同结论"，需按用途裁定。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

const SAND = fs.readFileSync('src/engine/fengshui/yin/sand_extended.ts', 'utf8');
const WATER = fs.readFileSync('src/engine/fengshui/yin/water_method.ts', 'utf8');
const DOC = fs.readFileSync('docs/引擎重复函数裁定_20261029.md', 'utf8');

describe('B3929 水口砂双版本', () => {
  it('锁1：形家版已改名，且不再导出旧名（水法版保留原名）', () => {
    expect(SAND).toContain('export function detectWaterMouthSandsExtended(');
    expect(/export function detectWaterMouthSands\(/.test(SAND)).toBe(false);
    expect(/export function detectWaterMouthSands\(/.test(WATER)).toBe(true);
  });

  it('锁2：调用点跟着改名（形家版内部调用）', () => {
    expect(SAND).toContain('detectWaterMouthSandsExtended(dem, xuePoint, waterExit)');
  });

  it('锁3：裁定文档记下"并存 + 不重复计分"的证据（features 是 Set、3D 只读一个源）', () => {
    expect(DOC).toContain('detectWaterMouthSandsExtended');
    expect(DOC).toContain('Set');
    expect(DOC).toContain('dragonFeatures.waterMouthSands');
  });
});
