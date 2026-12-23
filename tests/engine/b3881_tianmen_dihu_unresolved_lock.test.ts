/**
 * B3881 — 来/去水方向不认识时，不许按「正北进、正南出」算天门地户
 *
 * `MOUNTAIN_CENTER_DEG[dir] ?? 0 / ?? 180`：方向缺表 ⇒ 得到一对**具体方位**，
 * 顺着算出一整套「天门开/地户闭」吉凶 + 两个扇形标注。这就是"缺数据落成一个结论"（B3863–B3880 同族）。
 * 现：任一方向缺表 ⇒ `tianmenDihu = null`、不画扇形，并在 `features` 标 `water_gate_unresolved`。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

const SRC = fs.readFileSync('src/engine/fengshui/yin/water_extended.ts', 'utf8');

describe('B3881 天门地户缺方向不判定', () => {
  it('锁1：先取裸值、任一缺失即走"不判定"分支，且不再有 `?? 0 / ?? 180` 兜底', () => {
    expect(SRC).toContain('const entryDeg = MOUNTAIN_CENTER_DEG[waterEntry.direction];');
    expect(SRC).toContain('const exitDeg = MOUNTAIN_CENTER_DEG[waterExit.direction];');
    expect(SRC).toContain("if (typeof entryDeg !== 'number' || typeof exitDeg !== 'number') {");
    expect(SRC).not.toContain('MOUNTAIN_CENTER_DEG[waterEntry.direction] ?? 0');
    expect(SRC).not.toContain('MOUNTAIN_CENTER_DEG[waterExit.direction] ?? 180');
  });

  it('锁2："未判定"必须在输出里可见（features 标记，而不是静默）', () => {
    expect(SRC).toContain("features.push('water_gate_unresolved');");
  });

  it('锁3：正常分支仍算（`evaluateTianmenDihu` 仍在 else 分支里被调用）', () => {
    const i = SRC.indexOf("if (typeof entryDeg !== 'number' || typeof exitDeg !== 'number') {");
    const j = SRC.indexOf('evaluateTianmenDihu(dem, xuePoint, entryDeg, exitDeg)', i);
    expect(i).toBeGreaterThan(0);
    expect(j).toBeGreaterThan(i);
  });
});
