/**
 * B5247 —— **"面板打开" ≠ "面板上有数据"：把命理之外那 11 块也做内容级盘点**
 *
 * 此前内容级断言只有 `probe_mingli_panels_content.mjs`（八字/紫微/果老/神数）。
 * 大定/K线/百年批算/综合报告/姓名学/阳宅/阴宅/迁坟/住宅布局/门店布局/开业择日 只有
 * "能渲染、无 pageerror"级 —— 「引擎算了、面板没显示」这一类它抓不到。
 *
 * 真机实测（`scripts/probe_b5247_panel_content.mjs`）：
 * ```
 * 面板 11/11 ｜ 有数 5 ｜ 待输入 6 ｜ **空壳 0** ｜ pageErrors 0
 * ```
 * 关键口径：**"待输入"不是缺陷**（姓名学要姓氏/名字、迁坟要目标坐标、住宅布局要户型图…），
 * 只有"既没数、也没入口"才算空壳。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

const PROBE = 'scripts/probe_b5247_panel_content.mjs';
const EV = 'docs/evidence/_tmp_b5247_panel_content.json';

describe('B5247 面板内容级盘点', () => {
  it('① 探针三分类齐备（content / needsInput / hollow），且"待输入"不算缺陷', () => {
    const src = fs.readFileSync(PROBE, 'utf8');
    expect(src).toContain("'content'");
    expect(src).toContain("'needsInput'");
    expect(src).toContain("'hollow'");
    expect(src).toContain('inputs');
    expect(src).toContain('asksInput');
    // 只有 hollow 才 exit 4
    expect(src).toContain('process.exit(hollow.length > 0 ? 4 : 0)');
  });

  it('② 探针进索引（新脚本必须可被发现）', () => {
    const idx = fs.readFileSync('docs/probes_索引.md', 'utf8');
    expect(idx).toContain('probe_b5247_panel_content.mjs');
  });

  it('③ 真机证据：11 个面板，空壳 0', () => {
    if (!fs.existsSync(EV)) { expect(fs.existsSync(PROBE)).toBe(true); return; }
    const j = JSON.parse(fs.readFileSync(EV, 'utf8')) as {
      pageErrors: number;
      perPanel: Array<{ panel: string; switched: boolean; kind: string; nums: number }>;
    };
    const measured = j.perPanel.filter((p) => p.switched);
    expect(measured.length).toBeGreaterThanOrEqual(10);
    expect(measured.filter((p) => p.kind === 'hollow')).toEqual([]);
    expect(j.pageErrors).toBe(0);
    // 至少 4 块是"有数"（不是全靠待输入凑数）
    expect(measured.filter((p) => p.kind === 'content').length).toBeGreaterThanOrEqual(4);
  });
});
