/**
 * B5450 —— 当前穴无 waterGateInfo 时回落主穴水口（应显示「无」）
 *
 * B5437 改成 activePoint 优先但仍用 `??` 回落顶层：
 * 某候选无 waterExit ⇒ 无 waterGateInfo ⇒ 却显示主穴水口。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

describe('B5450 水口不跨穴回落', () => {
  it('① activePoint 存在时只用 activeWaterGate，不回落主穴', () => {
    const src = fs.readFileSync('src/components/panels/yin/useYinDerived.ts', 'utf8');
    expect(src).toContain('const activeWaterGate');
    expect(src).toContain('activePoint ? activeWaterGate : mainResult?.details?.waterGateInfo');
    expect(src).not.toContain('(activePoint as { waterGateInfo?: unknown } | undefined)?.waterGateInfo\n    ?? mainResult');
  });
});
