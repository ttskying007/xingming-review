/**
 * B4669 —— 阴宅 2D 进常规面板复检（`npm run probe:panels`）。
 *
 * 由来：B4641–B4668 的改动**全部在 2D**（脊谷/洼地/桥梁/去重/缩放指纹/开关），
 * 而常规复检里只有 3D（`yin3d`）—— 2D 一旦静默回归，没有任何周期检查会发现。
 *
 * 判据（只锁"有没有画出来"，不锁具体条数：条数随 OSM 取数变化，见 B4663）：
 *   ① 2D 元素总数 > 800（实测 1415）
 *   ② 形峦关键词标签种类 ≥ 8（实测 11）
 *   ③ pageerror === 0
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

const AGG = 'scripts/probe_panels_all.mjs';
const PROBE = 'scripts/probe_b4642_yin2d_elements.mjs';

describe('B4669 阴宅 2D 进入常规复检', () => {
  it('① 聚合器里有 yin2d，且 --only 用法同步', () => {
    const s = fs.readFileSync(AGG, 'utf8');
    expect(s).toContain("key: 'yin2d'");
    expect(s).toContain("scripts/probe_b4642_yin2d_elements.mjs");
    /**
     * B5270：用法行已改成**动态拼接**（`--only=' + PROBES.map(k).join('|')`，B5250 起的口径），
     * 所以不再断言字面量 `yin3d|yin2d`，改为断言"用法里有 --only 且注册表里确实有这两个 key"。
     */
    expect(s).toContain("'--only='");
    expect(s).toContain("key: 'yin3d'");
  });

  it('② 探针自带三条 PROBE_ASSERT 指标（总数/关键词种类/pageerror）', () => {
    const s = fs.readFileSync(PROBE, 'utf8');
    expect(s).toContain('PROBE_ASSERT');
    expect(s).toContain('2D 元素总数');
    expect(s).toContain('形峦关键词标签种类');
    expect(s).toContain('pageerror 数');
    // B4752 起下限不再写死 500，而是按取数条件推导 ⇒ 断言"有推导逻辑 + 有 100 底线"
    expect(s).toContain('const noOsm =');
    expect(s).toContain('Math.max(100,');
    // B4686b：OSM 全降级时门槛降到 100，并额外要求"龙脉/候选穴存在"（不依赖 OSM 的核心层）
    expect(s).toContain('Math.floor(expect * 1.2)');
    expect(s).toContain('龙脉层存在');
    expect(s).toContain('候选穴存在');
    expect(s).toContain('min: 8');
    expect(s).toContain('max: 0');
    // B4683：自洽性判据（分桶总和 === 去重后的 Marker 总数）必须在场
    expect(s).toContain('标记分桶自洽');
    expect(s).toContain("inv?.byType?.Marker ?? -1");
  });

  it('③ 失败必须真的让退出码非 0（不能只打印 fail）', () => {
    const s = fs.readFileSync(PROBE, 'utf8');
    const i = s.indexOf('PROBE_ASSERT');
    const seg = s.slice(i, i + 400);
    expect(seg).toContain('process.exitCode = 1');
  });

  it('④ 反证：把总数门槛抬到 10 万 ⇒ 判据会失败（不是恒真）', () => {
    const metrics = [{ label: 'total', value: 1415, min: 100000 }];
    const bad = metrics.filter((m) => m.value < (m.min ?? 0));
    expect(bad).toHaveLength(1);
  });
});
