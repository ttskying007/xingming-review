import { describe, expect, it } from 'vitest';
import fs from 'node:fs';

/**
 * B4901 —— **「住宅布局」（`fengshuiHomeLayout`）从未被探针覆盖**
 *
 * 现场：`probe:panels` 的 `home` 是 `probe_home_layout_recheck.mjs`，
 * 它打开的是 **「住宅风水设计」（`fengshuiYang`，基于坐向）** ——
 * 而 **「住宅布局」（户型图版）从未被任何探针打开过**。
 *
 * 两个面板容易混淆，实测对照：
 * | key | SideNav label | 面板标题 | 探针 |
 * |---|---|---|---|
 * | `fengshuiYang` | **阳宅风水** | 住宅风水设计 | `probe_home_layout_recheck.mjs` |
 * | `fengshuiHomeLayout` | **住宅布局** | 启动多维风水推算 | **B4901 新增** |
 *
 * 真机（2026-11-23）：`overallScore 65` / 缺角 ✓ / 八宅 ✓ / 房间 ✓ / pageErrors 0。
 */

const PROBE = 'scripts/probe_b4901_home_layout_panel.mjs';

describe('B4901 住宅布局探针', () => {
  it('① 探针存在且**打开的是 `fengshuiHomeLayout`**（不是 `fengshuiYang`）', () => {
    const src = fs.readFileSync(PROBE, 'utf8');
    expect(src).toContain('启动多维风水推算');
    expect(src).toMatch(/aside button, nav button/);   // B4619：不能任意 button/a
    // 反证：不许靠「住宅风水设计」判成功（那是另一个面板）
    expect(src).not.toMatch(/isHomeLayoutPanel\s*=\s*pageText\.includes\('住宅风水设计'\)/);
  });

  it('② 已接进 `probe:panels`（key `home-layout`）', () => {
    const src = fs.readFileSync('scripts/probe_panels_all.mjs', 'utf8');
    expect(src).toMatch(/key: 'home-layout'/);
    expect(src).toContain(PROBE);
    // 对照：老的 `home` 仍指向 fengshuiYang 那个
    expect(src).toContain("key: 'home', name: '阳宅布局', script: 'scripts/probe_home_layout_recheck.mjs'");
  });

  it('③ 必须有"选预设户型"步骤（`disabled={!floorPlan}` 否则按钮点不动）', () => {
    const src = fs.readFileSync(PROBE, 'utf8');
    expect(src).toContain('预设户型模板');
    expect(src).toContain('一室一厅');
  });

  it('④ **内容级**判据：布局方案 + 综合评分数 + 至少一块内容', () => {
    const src = fs.readFileSync(PROBE, 'utf8');
    expect(src).toMatch(/布局方案/);
    expect(src).toMatch(/overallScore/);
    expect(src).toMatch(/hasMissingCorner|hasBazhai|hasRoomLuck/);
  });

  it('⑤ 真机证据（缺失则 skip）：ok=true / score 1–100 / 无 pageError', () => {
    const p = 'docs/evidence/_tmp_b4901_home_layout.json';
    if (!fs.existsSync(p)) return;
    const ev = JSON.parse(fs.readFileSync(p, 'utf8'));
    expect(ev.ok).toBe(true);
    expect(ev.overallScore).toBeGreaterThan(0);
    expect(ev.overallScore).toBeLessThanOrEqual(100);
    expect(ev.errors).toEqual([]);
    expect(ev.isHomeLayoutPanel).toBe(true);
  });
});
