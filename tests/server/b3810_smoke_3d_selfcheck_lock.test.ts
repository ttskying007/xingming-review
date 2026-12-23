/**
 * B3810 — 把 3D 图层自证面接进发布门禁（`smoke_prod`），并保留"不适用"语义
 *
 * 动机：B3799 的「洼地水面 `waterQuadsKept 0`」上线以来没人发现——它只有在"有人跑 3D 并看数字"时露头。
 * 发布门禁是最自然的"有人跑"。
 *
 * 语义（B3718）：0 = 通过；**3 = 不适用**（3D 实例没挂/无数据，不判失败）；其他 = 失败。
 * `SMOKE_SKIP_3D=1` 可跳过（例如只改后端时）。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

const SMOKE = fs.readFileSync('scripts/smoke_prod.mjs', 'utf8');
const PROBE = fs.readFileSync('scripts/probe_yin3d_layer_stats.mjs', 'utf8');

describe('B3810 3D 自证面接入门禁', () => {
  it('锁1：smoke_prod 在面板冒烟通过后跑 3D 自证面，且可跳过', () => {
    const iPanel = SMOKE.indexOf('probe_vite7_panel_smoke.mjs');
    const i3d = SMOKE.indexOf('probe_yin3d_layer_stats.mjs');
    expect(iPanel).toBeGreaterThan(0);
    expect(i3d).toBeGreaterThan(iPanel);
    expect(SMOKE).toContain("if (process.env.SMOKE_SKIP_3D === '1') {");
    expect(SMOKE).toContain("PROBE_BASE: BASE, PROBE_WAIT_MS:");
  });

  it('锁2：exit 3 = 不适用（不判失败），其他失败才红', () => {
    expect(SMOKE).toContain('} else if (l3code === 3) {');
    expect(SMOKE).toContain('・ 3D 图层自证面：不适用');
    expect(SMOKE).toContain('❌ 3D 图层自证面未通过');
  });

  it('锁3：探针在"3D 实例没挂"时给 3 而不是 1（把"不适用"与"画错"分开）', () => {
    expect(PROBE).toContain('process.exit(3);');
    expect(PROBE).toContain("reason: 'no __yin3dDebug'");
    expect(PROBE).toContain('const WAIT_MS = Number(process.env.PROBE_WAIT_MS || 70000);');
  });

  it('锁4：判据仍来自引擎自证面（不是探针自己数 DOM）', () => {
    expect(PROBE).toContain('window.__yin3dDebug?.getLayerStats?.()');
    expect(PROBE).toContain('const bad = (stats.emptyIntended?.length ?? 0) + ((stats.subEmpty?.length ?? 0));');
  });
});
