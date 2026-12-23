import { describe, expect, it } from 'vitest';
import fs from 'node:fs';

/**
 * B4903 —— **探针接进 `probe:panels`（手动）≠ 有周期检查**
 *
 * B4901 把「住宅布局」探针接进了 `probe:panels`，但**没接 `smoke_prod`** ——
 * 与 B4694 的教训同族（"加了探针但不接进冒烟 = 没有周期检查"）。
 *
 * 判据（三件套）：
 * 1. `smoke_prod.mjs` 里 spawn 该探针；
 * 2. 有 `SMOKE_SKIP_HOME_LAYOUT=1` 跳过开关（大改动时可临时关，但必须显式）；
 * 3. 退出码语义 `0/3/其他`（与既有步骤一致）。
 */

describe('B4903 住宅布局接进冒烟', () => {
  const SMOKE = 'scripts/smoke_prod.mjs';

  it('① `smoke_prod` 真的 spawn `probe_b4901_home_layout_panel.mjs`', () => {
    const src = fs.readFileSync(SMOKE, 'utf8');
    expect(src).toContain("scripts/probe_b4901_home_layout_panel.mjs");
    expect(src).toMatch(/spawn\(process\.execPath, \['scripts\/probe_b4901_home_layout_panel\.mjs'\]/);
  });

  it('② 有 `SMOKE_SKIP_HOME_LAYOUT=1` 跳过开关（显式，不是静默）', () => {
    const src = fs.readFileSync(SMOKE, 'utf8');
    expect(src).toContain("process.env.SMOKE_SKIP_HOME_LAYOUT === '1'");
    expect(src).toContain('已跳过（SMOKE_SKIP_HOME_LAYOUT=1）');
  });

  it('③ 退出码语义 0 / 3 / 其他（与既有步骤一致）', () => {
    const src = fs.readFileSync(SMOKE, 'utf8');
    const i = src.indexOf('probe_b4901_home_layout_panel.mjs');
    const block = src.slice(i, i + 1600);
    expect(block).toMatch(/hlcode === 0/);
    expect(block).toMatch(/hlcode === 3/);
    expect(block).toMatch(/stop\(1\)/);
  });

  it('④ **反证**：既有「阴宅 2D」步骤仍在（不是被替换）', () => {
    const src = fs.readFileSync(SMOKE, 'utf8');
    expect(src).toContain('probe_b4642_yin2d_elements.mjs');
    expect(src).toContain('SMOKE_SKIP_2D');
  });

  it('⑤ 失败时会打印探针输出尾部（便于定位，不是只有"未通过"）', () => {
    const src = fs.readFileSync(SMOKE, 'utf8');
    const i = src.indexOf('probe_b4901_home_layout_panel.mjs');
    const block = src.slice(i, i + 1600);
    expect(block).toMatch(/hlout\.slice\(-800\)/);
  });
});
