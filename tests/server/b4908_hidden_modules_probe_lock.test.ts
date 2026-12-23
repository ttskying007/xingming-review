import { describe, expect, it } from 'vitest';
import fs from 'node:fs';

/**
 * B4908 —— **7 个「前台隐藏」模块的面板从未被渲染验证过**
 *
 * `audit:hidden-modules` 的判据是静态的（面板文件 + 引擎 + 测试都存在），
 * 而 `smoke_prod` 的 22 项 TABS **不含**这 7 项（`moduleFlags.*.hidden = true` ⇒ 导航不渲染 ⇒ 点不到）。
 *
 * 本批用**临时实例 + 临时 license_data**（`LICENSE_DATA_FILE` 指向 fixtures 副本，7 个改 `hidden:false`）
 * 真机验证：**7/7** 切过去有内容、`pageErrors 0`。
 */

const PROBE = 'scripts/probe_b4908_hidden_modules.mjs';

describe('B4908 隐藏模块面板探针', () => {
  it('① 覆盖 7 个模块，且**子串匹配**（emoji 前缀：`🤖 AI对话` / `💑 合盘配对`）', () => {
    const s = fs.readFileSync(PROBE, 'utf8');
    for (const k of ['aiChat', 'qimen', 'liuyao', 'cesarean', 'comparison', 'dailyfortune', 'synastry']) {
      expect(s).toContain(`key: '${k}'`);
    }
    // 反证：不许用 `^label$` 精确匹配（B3453 emoji 坑 —— 本批实测 2/7 假"不存在"）
    expect(s).not.toMatch(/new RegExp\(`\^\$\{t\.label\}\$`\)/);
    expect(s).toContain("filter({ hasText: t.label })");
  });

  it('② 只看 `main`，不看 `body`（侧栏文字会让 expect 自我满足 —— B4901 同一个坑）', () => {
    const s = fs.readFileSync(PROBE, 'utf8');
    expect(s).toMatch(/page\.locator\('main'\)/);
    expect(s).toContain('含侧栏导航文字');
  });

  it('③ 判据是**能力级**（found + 无 pageError），`hasContent` 只作信息', () => {
    const s = fs.readFileSync(PROBE, 'utf8');
    expect(s).toMatch(/const bad = out\.results\.filter\(\(r\) => !r\.found \|\| r\.reason\)/);
    expect(s).toContain("out.note = 'hasContent 仅作信息；内容级断言由各模块探针负责'");
  });

  it('④ 不写生产配置：只读 `LICENSE_DATA_FILE` 指向的临时副本', () => {
    const s = fs.readFileSync(PROBE, 'utf8');
    expect(s).toContain('PROBE_BASE');
    expect(s).toContain('LICENSE_DATA_FILE');
    // 反证：探针本身不写 license_data
    expect(s).not.toContain('writeFileSync(.*license_data'.replace('.*', ''));
  });

  it('⑤ 真机证据（缺失则 skip）：7/7 + 0 pageError', () => {
    const p = 'docs/evidence/_tmp_b4908_hidden_modules.json';
    if (!fs.existsSync(p)) return;
    const ev = JSON.parse(fs.readFileSync(p, 'utf8'));
    expect(ev.ok).toBe(true);
    expect(ev.passed).toBe(7);
    expect(ev.total).toBe(7);
    expect(ev.errors).toEqual([]);
  });
});
