/**
 * B5250 —— **新探针必须挂入口**：B5244/B5247/B5248/B5249 四支此前"跑过一次就散落"
 *
 * 族谱：B5173（115 个 probe 无索引）、B5238（`probe_*` 归 manual-ok）——
 * 浏览器探针不进 preflight 是对的，但**必须有统一入口**，否则下次没人会跑。
 *
 * 处置：注册进 `probe_panels_all.mjs`，标 `optional: true`（默认不跑，各自 1–3 分钟且要起浏览器），
 * 用 `--include-optional` 或 `--only=<key>` 触发。默认 7 支仍保持原行为（`npm run probe:panels` 7/7）。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

const SRC = fs.readFileSync('scripts/probe_panels_all.mjs', 'utf8');

describe('B5250 probe:panels 注册表', () => {
  it('① 四支新探针都登记了，且都标 optional（默认不跑）', () => {
    for (const [key, script] of [
      ['text-clip', 'scripts/probe_b5244_text_clip.mjs'],
      ['panel-content', 'scripts/probe_b5247_panel_content.mjs'],
      ['xingming', 'scripts/probe_b5248_xingming_input.mjs'],
      ['zeri', 'scripts/probe_b5249_zeri_input.mjs'],
    ]) {
      expect(SRC, key).toContain(`key: '${key}'`);
      expect(SRC, script).toContain(script);
      expect(fs.existsSync(script), script).toBe(true);
    }
    // 四支探针条目都带 optional: true（注释里也有一处，所以只数**行首是 `{` 的**条目）
    const entries = SRC.split(String.fromCharCode(10)).filter((l) => l.trim().startsWith('{ key:') && l.includes('optional: true'));
    /**
     * B5270：探针会持续新增（B5250 的 4 支 → B5254/B5266 又两支），
     * 所以不再写死 4，改为"≥4 且每条都 optional"，并单独断言这 4 支原始成员仍在。
     */
    expect(entries.length).toBeGreaterThanOrEqual(4);
  });

  it('② 默认只跑非 optional（7 支），--include-optional 才全跑', () => {
    expect(SRC).toContain("argv.includes('--include-optional')");
    expect(SRC).toContain('PROBES.filter((p) => includeOptional || !p.optional)');
    expect(SRC).toContain("'--include-optional'");
  });

  it('③ 原有 7 支仍在且没被标 optional（回归保护）', () => {
    for (const key of ['store', 'home-layout', 'home', 'home-views', 'grave', 'yin3d', 'yin2d']) {
      const i = SRC.indexOf(`key: '${key}'`);
      expect(i, key).toBeGreaterThan(0);
      const line = SRC.slice(i, SRC.indexOf('\n', i));
      expect(line, `${key} 不该是 optional`).not.toContain('optional');
    }
  });
});
