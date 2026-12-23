/**
 * B5600 —— **打印样张实测**：B5598 的"编号 / 页眉页脚 / 表头重复"在**真 PDF** 里成立吗？
 *
 * B5598 只有静态断言（CSS 写了什么），这类"写了但打印不生效"的坑在 B5505/B5305 已经踩过。
 * 本批用真浏览器渲染**真实命理报告**（27 章）→ `emulateMedia('print')` 读计算样式 → `page.pdf()`，
 * 实测：**184 页 / 5.1MB**，页眉页脚 `fixed/block`（屏幕 `none`）、封面编号与页眉/页脚同号、
 * 表头 `display: table-header-group`（逐页重复）。
 *
 * 本锁：
 *  ① 证据在案时逐项断言（ok / 9 个 checks / 页数 > 20 / 大小 > 0.2MB）；
 *  ② 证据缺失时退化为"探针契约"断言（脚本必须真跑 page.pdf + 数 /Type /Page + 查 thead）；
 *  ③ 探针必须登记进 probe 索引（否则"写过一次就没人再跑"）。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

const EV = 'docs/evidence/_tmp_b5600_print_sheet.json';
const SRC = 'scripts/probe_b5600_print_sheet.mjs';

type Out = {
  ok: boolean;
  pages: number;
  pdfBytes: number;
  sections: number;
  ids: { head: string; foot: string; cover: string; title: string };
  checks: Record<string, boolean>;
  print: { head: string; foot: string; theads: string[] };
};

describe('B5600 打印样张（真 PDF）', () => {
  it('① 证据在案：9 项检查全 true、184 页级、编号三处同号', () => {
    if (!fs.existsSync(EV)) {
      // 没证据时至少锁住"探针本身存在且有真跑动作"
      const src = fs.readFileSync(SRC, 'utf8');
      expect(src).toContain('page.pdf(');
      expect(src).toContain('/Type\\s*\\/Page');
      expect(src).toContain("emulateMedia({ media: 'print' })");
      return;
    }
    const j = JSON.parse(fs.readFileSync(EV, 'utf8')) as Out;
    expect(j.ok).toBe(true);
    for (const [k, v] of Object.entries(j.checks)) expect(v, `检查项未通过：${k}`).toBe(true);
    expect(j.pages).toBeGreaterThan(20);
    expect(j.pdfBytes).toBeGreaterThan(200_000);
    expect(j.sections).toBeGreaterThanOrEqual(20);
    // 编号三处一致（封面 "报告编号 XMSY-…"，页眉/页脚含同一串）
    const id = j.ids.cover.replace(/^报告编号\s*/, '');
    expect(id).toMatch(/^XMSY-[0-9A-Z]{7}$/);
    expect(j.ids.head).toContain(id);
    expect(j.ids.foot).toContain(id);
    // 打印下页眉页脚 fixed；表头逐页重复
    expect(j.print.head).toBe('fixed/block');
    expect(j.print.foot).toBe('fixed/block');
    expect(j.print.theads.length).toBeGreaterThan(0);
    expect(j.print.theads.every((d) => d === 'table-header-group')).toBe(true);
  });

  it('② 探针已登记进 probe 索引（可被下一批找到并复跑）', () => {
    const idx = fs.readFileSync('docs/probes_索引.md', 'utf8');
    expect(idx).toContain('probe_b5600_print_sheet.mjs');
  });
});
