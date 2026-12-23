import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
import { EXEMPT_MARKERS, findUnmarkedSlices } from '../../scripts/lib/truncation_visibility.mjs';

/**
 * B4822 —— 面板截断第四批：**`+N` 徽标**进标记表（62 → 42）
 *
 * 本批没改 UI 文案，改的是**判据的形状覆盖**：仓里「已给总数」有第三种写法
 *
 * ```tsx
 * {list.slice(0, 3).map(...)}
 * {list.length > 3 && <span>+{list.length - 3}</span>}   // ← 模板串 `${…}`
 * {list.length > 3 && <span>+{list.length - 3}</span>}   // ← JSX 表达式 `{…}`
 * ```
 *
 * 只认「共 N / 另有 N / 等 N 单位」时，这些**已经标注过**的行会被判成未标注 ⇒
 * 棘轮里混着大量假阳性，真正的缺口被淹没（B4791/B4802 同族第二次）。
 *
 * 形状：`+` 后紧跟 **数字** / **`${…}`** / **`{标识符`**（避免命中算术式 `+ 1`）。
 */

const read = (p: string) => fs.readFileSync(p, 'utf8');

describe('B4822 `+N` 徽标进标记表', () => {
  it('① 三种 `+N` 写法都算「已给总数」', () => {
    // JSX 表达式
    expect(findUnmarkedSlices('{list.slice(0, 3).map((x) => x)}\n<span>+{list.length - 3}</span>')).toHaveLength(0);
    // 模板串
    expect(findUnmarkedSlices('{list.slice(0, 3).map((x) => x)}\n{\n  `+${list.length - 3}`\n}')).toHaveLength(0);
    // 纯数字
    expect(findUnmarkedSlices('{list.slice(0, 3).map((x) => x)}\n<span>+5</span>')).toHaveLength(0);
  });

  it('② 反证：没有 `+N` 的同类写法仍必须命中（判据不是恒绿）', () => {
    expect(findUnmarkedSlices('{list.slice(0, 3).map((x) => x)}\n<span>更多</span>')).toHaveLength(1);
    // 反证 2：算术表达式 `a + 1` 不算徽标（`+` 后是标识符但前面没有列表提示）
    expect(findUnmarkedSlices('{list.slice(0, 3).map((x) => x)}\nconst n = list.length + 1;')).toHaveLength(1);
  });

  it('③ 标记表里必须同时有「共 N / 另有 N / 等 N 单位 / +N」四类形状', () => {
    const shapes = EXEMPT_MARKERS.filter((m) => m instanceof RegExp).map((m) => String(m));
    expect(shapes.some((s) => s.includes('共'))).toBe(true);
    expect(shapes.some((s) => s.includes('另有'))).toBe(true);
    expect(shapes.some((s) => s.includes('等'))).toBe(true);
    expect(shapes.some((s) => s.includes('\\+'))).toBe(true);
  });

  it('④ 真实仓库抽样：BaziPanel 的 `+N` 徽标不再被报（此前是假阳性）', () => {
    const src = read('src/components/panels/BaziPanel.tsx');
    // 该行确实有 `+${...}` 徽标
    expect(src).toContain('`+${r.shenshaActive.length - 3}`');
    // 而它所在的 slice 已被标记表识别
    const hits = findUnmarkedSlices(src, 'BaziPanel.tsx');
    expect(hits.some((h) => h.text.includes('shenshaActive.slice(0, 3)'))).toBe(false);
  });

  it('⑤ 真跑审计：未标注 = 0（棘轮，只许降）', () => {
    const out = execFileSync(process.execPath, ['scripts/audit_panel_truncation.mjs'], { encoding: 'utf8' });
    const m = out.match(/未标注列表截断\s*(\d+)/);
    expect(m).not.toBeNull();
    expect(Number(m![1])).toBeLessThanOrEqual(0);
  });

  it('⑥ 六处基线同步到 31', () => {
    expect(read('scripts/preflight_code_hygiene.mjs')).toContain("PANEL_TRUNC_BASELINE: '0'");
    expect(read('tests/utils/b4791_truncation_precision_lock.test.ts')).toContain("PANEL_TRUNC_BASELINE: '0'");
    for (const f of [
      'tests/components/b4790_case_panel_truncation_lock.test.ts',
      'tests/components/b4815_truncation_marker_regex_lock.test.ts',
      'tests/components/b4816_panel_truncation_batch_lock.test.ts',
      'tests/components/b4817_panel_truncation_batch3_lock.test.ts',
    ]) {
      expect(read(f), f).toContain('toBeLessThanOrEqual(0)');
    }
  });
});
