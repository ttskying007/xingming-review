/**
 * B5300 —— 两件事：
 *  ① **目录编号与正文阅读顺序不一致**（B5275 起 TOC 把神数/大定/奇门排在"大运"前，正文却在交叉验证后）；
 *  ② 综合报告缺「事件应期」（引擎/导出有，屏幕只能去深度数据翻）。
 *
 * 修：TOC 顺序改为与 DOM 一致；新增「事件应期」卡片（屏显按需加载，`print:false`，
 * 打印目录过滤掉它，避免出现"目录有章、正文空页"）。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

const PANEL = 'src/components/panels/SummaryReportPanel.tsx';

describe('B5300 综合报告目录顺序 + 事件应期', () => {
  it('① 目录顺序 == 正文 DOM 顺序（含 renderExtraSection 生成的卡片）', () => {
    const s = fs.readFileSync(PANEL, 'utf8');
    const toc = [...s.matchAll(/\{ key: "(\w+)", label:/g)].map((m) => m[1]);
    const dom: Array<{ key: string; idx: number }> = [];
    for (const m of s.matchAll(/id="summary-(\w+)"/g)) dom.push({ key: m[1], idx: m.index ?? 0 });
    for (const m of s.matchAll(/renderExtraSection\('(\w+)'\)/g)) dom.push({ key: m[1], idx: m.index ?? 0 });
    const domKeys = [...new Set(dom.sort((a, b) => a.idx - b.idx).map((d) => d.key))];
    expect(domKeys).toEqual(toc);
    expect(toc).toHaveLength(13);
  });

  it('② 事件应期：print:false + 按需动态 import（不许静态引重模块）', () => {
    const s = fs.readFileSync(PANEL, 'utf8');
    expect(s).toMatch(/\{ key: "events".*print: false \}/);
    expect(s).toContain("import('../../utils/report_mingli_event_sections.ts')");
    // 反证：静态 import 会把 4 系聚合链绑进综合报告首开（B3006 的教训）
    expect(s).not.toMatch(/from ['"]\.\.\/\.\.\/utils\/report_mingli_event_sections/);
    // 打印目录过滤 print:false（屏幕 chip 仍 13 项）
    expect(s).toContain('SUMMARY_TOC.filter((t) => t.print !== false)');
    expect(s).toContain('id="summary-events"');
  });

  it('③ 打印不展开屏显专章（否则白烧 8.3s+7.2s）；加载失败有「重新加载」', () => {
    const s = fs.readFileSync(PANEL, 'utf8');
    // handlePrint 用 next.events = prev.events，而不是 setAllSections(true)
    const at = s.indexOf('const handlePrint = () =>');
    const body = s.slice(at, at + 900);
    expect(body).toContain('next.events = prev.events');
    expect(body).not.toContain('setAllSections(true)');
    // 失败分支给可点的重试
    expect(s).toContain('重新加载');
    expect(s).toContain('setEventsError(null)');
  });
});
