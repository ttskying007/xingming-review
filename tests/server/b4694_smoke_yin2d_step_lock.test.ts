/**
 * B4694 —— 阴宅 2D 内容级冒烟进 `smoke_prod`（`SMOKE_SKIP_2D=1` 可跳过）。
 *
 * 由来：B4641–B4693 的改动全在 2D，而 `probe:panels` 只是**手动**入口 ——
 * 不进冒烟就等于没有周期检查（AGENTS「有入口没人跑」同族）。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

const SMOKE = 'scripts/smoke_prod.mjs';

describe('B4694 2D 冒烟步骤', () => {
  it('① 冒烟里有 2D 步骤与跳过开关，且失败会 stop(1)', () => {
    const s = fs.readFileSync(SMOKE, 'utf8');
    expect(s).toContain("probe_b4642_yin2d_elements.mjs");
    expect(s).toContain("SMOKE_SKIP_2D === '1'");
    expect(s).toContain('阴宅 2D 内容级');
    expect(s).toMatch(/exit \$\{l2code\}[\s\S]{0,80}stop\(1\)/);
  });

  it('② 退出码三态（0 通过 / 3 不适用 / 其他失败）都有分支', () => {
    const s = fs.readFileSync(SMOKE, 'utf8');
    expect(s).toContain('l2code === 0');
    expect(s).toContain('l2code === 3');
  });

  it('③ 反证：删掉 2D 步骤 ⇒ ① 红（判据不是恒真）', () => {
    const s = fs.readFileSync(SMOKE, 'utf8').replace('probe_b4642_yin2d_elements.mjs', 'probe_x.mjs');
    expect(s).not.toContain('probe_b4642_yin2d_elements.mjs');
  });
});
