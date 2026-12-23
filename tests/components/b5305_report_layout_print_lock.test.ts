/**
 * B5305 —— 「报告模式」（ReportLayout）打印仍是「白纸浅字」
 *
 * 现场：B5275 的纸面配色只作用在 `.summary-report`；`ReportLayout`（面板模式右下角「报告模式」进入）
 * 是 `bg-slate-950` + `text-slate-200`，浏览器打印只把 body 变白，文字仍是浅色 ⇒ 打印件几乎不可读；
 * 且它自己的 `<header>`（含导航/评分）会一起打印。
 *
 * 修：根加 `.report-layout`、header 加 `no-print`、6 个 section 加 `.report-print-section`；
 * print.css 的作用域扩成 `:is(.summary-report, .report-layout)`，并给报告模式加逐节分页。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

describe('B5305 报告模式打印可读', () => {
  it('① ReportLayout：根类名 / header no-print / 6 节分页锚点', () => {
    const s = fs.readFileSync('src/components/report/ReportLayout.tsx', 'utf8');
    expect(s).toContain('className="report-layout min-h-screen');
    expect(s).toContain('className="no-print sticky top-0');
    // B5314：6 个静态 section + 2 个 map 模板（大定/奇门、六亲/完整性）→ 源码 8 处；运行时 10 节由 b5314 锁
    expect((s.match(/report-print-section/g) ?? []).length).toBe(8);
  });

  it('② print.css：纸面作用域覆盖报告模式 + 逐节分页', () => {
    const css = fs.readFileSync('src/styles/print.css', 'utf8');
    expect(css).toContain(':is(.summary-report, .report-layout)');
    expect((css.match(/:is\(\.summary-report, \.report-layout\)/g) ?? []).length).toBeGreaterThan(20);
    expect(css).toContain('.report-layout .report-print-section {');
    expect(css).toContain('.report-layout .report-print-section:first-of-type {');
  });

  it('③ 报告模式的固定顶栏也不打印（App 层）', () => {
    const app = fs.readFileSync('src/App.tsx', 'utf8');
    expect(app).toContain('no-print fixed top-0 left-0 right-0 z-50 bg-slate-900/95');
  });
});
