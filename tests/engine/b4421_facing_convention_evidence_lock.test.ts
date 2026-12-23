/**
 * B4421 —— 「理想朝向 = 来龙方向 **+180**」：**看起来像反了，但按经义约定不动**
 *
 * 起因：明细里 6 座帝陵的 `facing` 只有 26–34。试改"理想朝向 = 龙的行进方向"（去掉 +180）后：
 * ```
 * 明孝陵：旧 ideal 349.9° ⇒ 偏差 169.9° ⇒ 30 分；新 ideal 169.9° ⇒ 偏差 10.1° ⇒ 95 分
 * ```
 * 这个"改完更好看"的结果**不能作为修改依据**：
 *  - 引擎里**两处注释**明确写"来龙方向的反方向即为理想朝向"（引《青囊奥语》"认金龙"）；
 *  - **两处既有测试**（`yin_sha_detection` 的"理想朝向 0°"、`b3308` 的"来龙 105° → 理想 285°"）都把
 *    `+180` 当作约定写进了判据；
 *  - 而 `dragonBearing` 由 `path[0]`(祖山) → `path[last]`(结穴端) 计算，语义上**确实**可以两读
 *    （"龙的行进方向" vs "龙从何方来"），我无法用仓内语料裁定哪一读才对。
 *
 * ⇒ 按纪律**不改判据**，只把"冲突证据"钉住，等经义/专家裁定。
 *
 * 判据：
 *  ① 现状保留 `+180`（三处一致），不许无人裁定就改；
 *  ② 两处既有测试仍在（它们就是"约定"的守卫）；
 *  ③ 本条锁把**反证数据**记下来：若哪天改成"不加 180"，本锁会红 ⇒ 强制重新评估 `facing` 维度全体分数。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

const SRC = fs.readFileSync('src/engine/fengshui/yin/point_selection.ts', 'utf8');

describe('B4421 理想朝向约定（暂不改）', () => {
  it('① 现状：三处都是 `(dragonBearing + 180) % 360`', () => {
    const n = (SRC.match(/const idealFacing = \(dragonBearing \+ 180\) % 360;/g) ?? []).length;
    expect(n).toBe(3);
  });

  it('② 既有"约定守卫"测试仍在（改约定必须先改它们并说明裁定依据）', () => {
    expect(fs.existsSync('tests/engine/yin_sha_detection.test.ts')).toBe(true);
    expect(fs.existsSync('tests/engine/b3308_facing_scan_refine_lock.test.ts')).toBe(true);
    const sha = fs.readFileSync('tests/engine/yin_sha_detection.test.ts', 'utf8');
    expect(sha).toContain('与理想朝向 0° 偏差 90°');
    const b3308 = fs.readFileSync('tests/engine/b3308_facing_scan_refine_lock.test.ts', 'utf8');
    expect(b3308).toContain('来龙 105° → 理想朝向 285°');
  });

  it('③ 反证数据留档：改成"不加 180"会让明孝陵 facing 从 30 → 95（看起来更好，但不能据此改）', () => {
    // 纯粹用公式验证这条差异确实存在（不依赖网络）：
    const dragon = 169.9, facing = 180;
    const oldDiff = Math.abs(((facing - ((dragon + 180) % 360)) + 360) % 360);
    const newDiff = Math.abs(((facing - dragon) + 360) % 360);
    const norm = (d: number) => (d > 180 ? 360 - d : d);
    expect(norm(oldDiff)).toBeGreaterThan(160);   // 旧：169.9
    expect(norm(newDiff)).toBeLessThan(15);       // 新：10.1
  });
});
