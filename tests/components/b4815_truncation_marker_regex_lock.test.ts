/**
 * B4815 —— 截断提示的**标记要支持正则**，并把"已注明理由"的四类按实际情况落到位。
 *
 * 现场：仓里已有的提示写法不止字面量那几种 —— `等 5 项`（`xingjiaElements` 那行）、`另有 3 条`、
 * `共 12 宫`。用字面量只能一条条往表里添，**缓一步就漏一种**。允许 RegExp 后可以写**窄形状**
 * （`等\d+项`），既不会像裸 `等` 那样误伤"等到/等于"，也不用枚举。
 *
 * 同批还修了一处**真截断**：阴宅「桥梁/塔/铁路/建筑」行标题写了总数（如 `🚉 铁路 (23)`）却只列前 3 条、
 * **没有任何提示** —— 与「附近命例」同族（B4576 给水体/道路加了展开，这一组漏了）。
 */
import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { EXEMPT_MARKERS, findUnmarkedSlices } from '../../scripts/lib/truncation_visibility.mjs';

const ROOT = path.resolve(__dirname, '../..');

describe('B4815 正则标记 + 转正截断', () => {
  it('① 标记支持 RegExp：`等 5 项` / `另有 3 条` / `共 12 宫` 都算已标注', () => {
    const cases = [
      '{a.slice(0, 4).join("、")}{a.length > 4 ? ` 等 ${a.length} 项` : ""}',
      '{a.slice(0, 3).map(f)}\n{a.length > 3 && <div>…另有 {a.length - 3} 条</div>}',
      '{a.slice(0, 4).map(f)}\n<div>共 {a.length} 宫</div>',
    ];
    for (const src of cases) expect(findUnmarkedSlices(src, 'x.tsx', {})).toHaveLength(0);
    // 反证：裸 `等` 不算（避免"等到/等于"误伤）
    expect(findUnmarkedSlices('{a.slice(0, 3).map(f)}\n// 等到结果再说 等于没做', 'x.tsx', {})).toHaveLength(1);
  });

  it('② 标记表里三种形状都在（防回退成纯字面量）', () => {
    const res = EXEMPT_MARKERS.filter((m) => m instanceof RegExp);
    expect(res.length).toBeGreaterThanOrEqual(3);
    expect(res.some((r: RegExp) => r.source.includes('等'))).toBe(true);
    expect(res.some((r: RegExp) => r.source.includes('另有'))).toBe(true);
    expect(res.some((r: RegExp) => r.source.includes('共'))).toBe(true);
    // 字面量仍在（…/共 /列前/trunc-ok/可见转义）
    for (const k of ['…', '共 ', '列前', 'trunc-ok']) expect(EXEMPT_MARKERS).toContain(k);
  });

  it('③ 阴宅「桥梁/塔/铁路/建筑」行：超出 3 条必须给 `…另有 N 条`', () => {
    const src = fs.readFileSync(path.join(ROOT, 'src/components/panels/yin/YinResultsPanel.tsx'), 'utf8');
    expect(src).toContain('data-testid="yin_bridge_row_more"');
    expect(src).toContain('…另有 {arr.length - 3} 条');
    expect(src).toContain('{arr.length > 3 && (');
  });

  it('④ 四处"刻意截断"已注明理由（trunc-ok 必须写在对应代码行）', () => {
    const yang = fs.readFileSync(path.join(ROOT, 'src/components/panels/yang/YangResultsPanel.tsx'), 'utf8');
    expect(yang).toMatch(/report\?\.results\.slice\(0, 8\).*trunc-ok: 图表采样/);
    const ai = fs.readFileSync(path.join(ROOT, 'src/components/panels/AIChatPanel.tsx'), 'utf8');
    expect((ai.match(/trunc-ok:/g) ?? []).length).toBeGreaterThanOrEqual(3);
    expect(ai).toMatch(/slice\(0, 4\).*trunc-ok: 提示词上下文预算/);
    const yin = fs.readFileSync(path.join(ROOT, 'src/components/panels/yin/YinResultsPanel.tsx'), 'utf8');
    expect(yin).toMatch(/bestPoints\.slice\(0, 3\).*trunc-ok: 本地保存快照/);
  });

  it('⑤ 真跑审计：未标注 = 0（棘轮，只许降；B4816 从 82 经 77/62/53 降到 31）', async () => {
    const { execFileSync } = await import('node:child_process');
    // 注：**不覆盖基线**（只跑 --json 拿读数）。设 `PANEL_TRUNC_BASELINE='0'` 会被
    // `audit:gate-durability` 判成"反证依赖非零基线"（B4097 同族），本条只读不判。
    const out = execFileSync(process.execPath, ['scripts/audit_panel_truncation.mjs', '--json'], {
      cwd: ROOT, encoding: 'utf8',
    });
    const j = JSON.parse(out);
    expect(j.total).toBeLessThanOrEqual(0);
  });
});
