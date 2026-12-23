/**
 * B4791 —— 面板截断判据的**精度**：字符串裁剪不是列表截断（B4099 同族）。
 *
 * 现场（`audit:panel-truncation` = 155）：`s.time.slice(0, 10)`（ISO 日期）、`title: x.slice(0, 40)`
 * 这些**文本裁剪**被算成"未标注的列表截断" ⇒ 真问题被假阳性淹没，棘轮永远降不到 0。
 *
 * 修法（结构判据）：`slice(0, N)` 的结果必须被**数组消费者**接住（`.map/.join/.forEach/…`）
 * 才算列表截断；直接渲染/赋值属文本裁剪，不在此列。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { findUnmarkedSlices } from '../../scripts/lib/truncation_visibility.mjs';

// B4795：`…` 也是「截断可见」标记（与 audit_panel_truncation 的 MARKERS 同源）
const find = (src: string) => findUnmarkedSlices(src, 'x.tsx', { markers: ['visibleReadings', 'takeWithNote', 'truncNote', '共 ', '列前', 'trunc-ok', '…'] });

describe('B4791 截断判据精度', () => {
  it('① 数组消费者 + 未知上下文（保守）⇒ 算列表截断', () => {
    expect(find('{suggestions.slice(0, 4).map((s) => s)}')).toHaveLength(1);
    expect(find('items: arr.slice(0, 8).join("、")')).toHaveLength(1);
    expect(find('list.slice(0, 3).forEach((x) => x)')).toHaveLength(1);
    // 保守：跨行赋值**仍算**（假阳性代价 < 漏报，B4574 口径）
    expect(find('const a = arr.slice(0, 5);')).toHaveLength(1);
  });

  it('② 字符串裁剪 ⇒ **不算**（这是本批修的 69 个假阳性）', () => {
    expect(find('{s.time.slice(0, 10)}')).toHaveLength(0);
    expect(find('title: x.title.slice(0, 40)')).toHaveLength(0);
    expect(find("const iso = isoStr.slice(0, 19);")).toHaveLength(0);
    expect(find('{label.slice(0, 12)}')).toHaveLength(0);
  });

  it('③ 反证：把同一个字符串裁剪切回数组消费者 ⇒ 必须重新命中', () => {
    expect(find('{s.time.slice(0, 10)}')).toHaveLength(0);
    expect(find('{s.time.slice(0, 10).map((x) => x)}')).toHaveLength(1);
  });

  it('⑤ B4792 棘轮基线：`PANEL_TRUNC_BASELINE` 以上才红（默认 0 = 硬门禁）', async () => {
    const { execFileSync } = await import('node:child_process');
    const run = (baseline: string) => {
      try {
        const out = execFileSync(process.execPath, ['scripts/audit_panel_truncation.mjs', '--gate'], {
          encoding: 'utf8', env: { ...process.env, PANEL_TRUNC_BASELINE: baseline },
        });
        return { code: 0, out };
      } catch (e: any) {
        return { code: e.status ?? 1, out: String(e.stdout ?? '') + String(e.stderr ?? '') };
      }
    };
    // B4824：未标注已清零（31 → 0）⇒ 默认 0 就是硬门禁，正常必须通过
    expect(run('0').code).toBe(0);
    // 反证（B4097 口径）：基线 0 时 `run('0')` 不再是反证 —— 用 PANEL_TRUNC_EXTRA_DIR 塞坏样本，必须红
    const { mkdtempSync, writeFileSync, rmSync } = await import('node:fs');
    const os = await import('node:os');
    const tmp = mkdtempSync(`${os.tmpdir()}/b4824-`);
    writeFileSync(`${tmp}/bad_panel.tsx`, 'export function B(){return <div>{list.slice(0, 3).map((x) => <span key={x}>{x}</span>)}</div>;}' + String.fromCharCode(10));
    try {
      let drillCode = 0;
      try {
        execFileSync(process.execPath, ['scripts/audit_panel_truncation.mjs', '--gate'], {
          encoding: 'utf8', env: { ...process.env, PANEL_TRUNC_BASELINE: '0', PANEL_TRUNC_EXTRA_DIR: tmp },
        });
      } catch (e: any) { drillCode = e.status ?? 1; }
      expect(drillCode).toBe(1);
    } finally { rmSync(tmp, { recursive: true, force: true }); }
    // 反证 2：基线略宽（90）也必须通过（防「只许降」变成空话）
    expect(run('90').code).toBe(0);
  });

  it('⑦ B4794 `--json` 时不许往 stdout 追加人类可读行（否则消费者只看到解析失败）', async () => {
    const { execFileSync } = await import('node:child_process');
    const out = execFileSync(process.execPath, ['scripts/audit_panel_truncation.mjs', '--json'], {
      encoding: 'utf8', env: { ...process.env, PANEL_TRUNC_BASELINE: '31' },
    });
    // 必须能整体解析（第一版把「棘轮基线…」追加在 JSON 后面 ⇒ JSON.parse 报 line 78）
    const j = JSON.parse(out);
    expect(j.total).toBeLessThanOrEqual(138);
    expect(out.trim().startsWith('{')).toBe(true);
  });

  it('⑥ 接线：preflight 代码卫生第 17 条带上基线', () => {
    const s = fs.readFileSync('scripts/preflight_code_hygiene.mjs', 'utf8');
    expect(s).toContain("script: 'scripts/audit_panel_truncation.mjs'");
    expect(s).toContain("env: { PANEL_TRUNC_BASELINE: '0' }");
    expect(s).toContain('截断可见性·面板（硬门禁 0）');
  });

  it('④b B4795：**省略号也是"截断可见"**（`{x.slice(0,16)}{x.length>16 ? "…" : ""}` 是标准写法）', () => {
    expect(find('{x.slice(0, 16)}{x.length > 16 ? "…" : ""}')).toHaveLength(0);
    // 反证：没有省略号的同类写法仍必须命中
    expect(find('{x.slice(0, 16)}')).toHaveLength(1);
  });

  it('④ 已标注（共 N / 列前 / trunc-ok）仍必须豁免', () => {
    expect(find('// trunc-ok: 面板只列 4 条\n{suggestions.slice(0, 4).map((s) => s)}')).toHaveLength(0);
    expect(find('{suggestions.length} 共 {n}\n{suggestions.slice(0, 4).map((s) => s)}')).toHaveLength(0);
  });
});
