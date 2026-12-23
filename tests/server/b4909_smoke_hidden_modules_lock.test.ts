import { describe, expect, it } from 'vitest';
import fs from 'node:fs';

/**
 * B4909 —— 冒烟实例**读的是生产授权台账**（隐患）+ 隐藏模块面板未进周期检查
 *
 * 两件事同批：
 * 1. `smoke_prod` 起实例时 `env: { ...process.env, PORT, NODE_ENV }` —— **没有 `LICENSE_DATA_FILE`**
 *    ⇒ 冒烟实例读的是 `server/data/license_data.json`（生产台账）。
 *    要临时把 7 个隐藏模块设为可见（验证面板能渲染），就必须**先隔离**，否则等于在生产配置上做实验。
 * 2. B4908 的探针只在手动路径，**没接冒烟** ⇒ 无周期检查（B4903/B4694 同族）。
 *
 * 处置：`SMOKE_LICENSE_FILE`（`mkdtempSync` + 7 个 `hidden:false`）→ `LICENSE_DATA_FILE` → 跑探针 7/7。
 */

describe('B4909 冒烟隔离 + 隐藏模块周期检查', () => {
  const SRC = 'scripts/smoke_prod.mjs';

  it('① 冒烟实例用**隔离的** `LICENSE_DATA_FILE`（不是继承生产）', () => {
    const s = fs.readFileSync(SRC, 'utf8');
    expect(s).toMatch(/LICENSE_DATA_FILE: SMOKE_LICENSE_FILE/);
    expect(s).toContain('mkdtempSync(path.join(os.tmpdir(), \'xmsy-smoke-\'))');
  });

  it('② 临时台账把 7 个模块设为 `hidden:false`（否则导航不渲染，探针点不到）', () => {
    const s = fs.readFileSync(SRC, 'utf8');
    const i = s.indexOf('const SMOKE_LICENSE_FILE');
    const block = s.slice(i, i + 1200);
    for (const m of ['aiChat', 'qimen', 'liuyao', 'cesarean', 'comparison', 'dailyfortune', 'synastry']) {
      expect(block).toContain(`'${m}'`);
    }
    expect(block).toContain('hidden = false');
  });

  it('③ 隐藏模块探针**接进冒烟**（有跳过开关，失败 stop(1)）', () => {
    const s = fs.readFileSync(SRC, 'utf8');
    expect(s).toContain('probe_b4908_hidden_modules.mjs');
    expect(s).toContain("process.env.SMOKE_SKIP_HIDDEN === '1'");
    const i = s.indexOf('probe_b4908_hidden_modules.mjs');
    const block = s.slice(i, i + 1200);
    expect(block).toContain('stop(1)');
    expect(block).toContain('hmout.slice(-800)');
  });

  it('④ **反证**：创建失败时明确打印"跳过"，不静默当通过', () => {
    const s = fs.readFileSync(SRC, 'utf8');
    expect(s).toContain("跳过（无法创建隔离授权台账）");
  });

  it('⑤ **反证**：既有「住宅布局」「阴宅 2D」步骤仍在（不是被替换）', () => {
    const s = fs.readFileSync(SRC, 'utf8');
    expect(s).toContain('probe_b4901_home_layout_panel.mjs');
    expect(s).toContain('probe_b4642_yin2d_elements.mjs');
  });
});
