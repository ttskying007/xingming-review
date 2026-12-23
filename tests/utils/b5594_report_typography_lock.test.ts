/**
 * B5594 —— **报告字体/版面统一**（命理 · 风水 · 择日共用 `report_html` 这一份样式）
 *
 * 用户反馈：「字体，风格等」要优化；「导出的 PDF/WORD 要完整」。
 * 版面三处硬伤（都在这份共享 CSS 里）：
 *  ① **长表被 "整表不拆页" 顶走**：旧规则 `table { break-inside: avoid }`，
 *     31 行择日全表 / 158 字段风水表在 A4 一页放不下 ⇒ 整表挪到下一页，前一页留大片空白；
 *  ② **表头不重复**：跨页后第二页没有列名，读者不知道哪列是什么；
 *  ③ **数字/日期不对齐**：比例字体下 31 行日期宽度不一，逐行对照困难。
 *
 * 修法（全部在 `themeStyles()`）：
 *  - 字号分级：h1 26pt > h2 16pt > h3 12.5pt > h4 11pt > 正文 10.5pt > 表格 9.5pt > 注 9pt；
 *  - `table { break-inside: auto }` + `tr/td/th { break-inside: avoid }` + `thead { display: table-header-group }`；
 *  - 斑马纹（屏幕/打印两档浓度）+ `.num { font-variant-numeric: tabular-nums }`；
 *  - 打印 `@page A4 18mm/16mm`（原本已有）+ 正文 10.5pt / 行高 1.8。
 *
 * 本锁：①构建任一报告 HTML 都含上述规则（四类共用，不靠"各写一份"）；
 * ②字号层级可核对（h2 > h3 > h4 > 正文）；③择日报告的数字列真的套了 `.num`；
 * ④打印样式里 table 允许断页、行不许撕开（两条同时存在，防只改一半）。
 */
import { describe, it, expect } from 'vitest';
import { buildSelfContainedHtml } from '../../src/utils/report_html.ts';
import { buildZeriSections, buildZeriReportOptions } from '../../src/utils/zeri_report_content.ts';
import { comprehensiveSelection } from '../../src/engine/date_selection/index.ts';

const SECTION = {
  id: 'x', title: '章',
  bodyHtml: '<table><thead><tr><th>列</th></tr></thead><tbody><tr><td>1</td></tr></tbody></table>',
};

function build(category: 'mingli' | 'yang' | 'yin' = 'mingli'): string {
  return buildSelfContainedHtml({ title: 'T', category, sections: [SECTION] });
}

/** 从 CSS 里取某个选择器声明的 font-size（pt 数值） */
function fontSizeOf(css: string, selector: string): number {
  // 同一声明可能出现在组合选择器里（`h1, h2, h3, h4 {`），要取"含 font-size 的那一块"
  let from = 0;
  for (;;) {
    const at = css.indexOf(selector + ' {', from);
    if (at < 0) return NaN;
    const end = css.indexOf('}', at);
    const block = css.slice(at, end);
    const m = /font-size:\s*([\d.]+)pt/.exec(block);
    if (m) return Number(m[1]);
    from = at + 1;
  }
}

describe('B5594 报告字体与版面', () => {
  it('① 四类报告共用同一份样式：关键规则都在', () => {
    for (const cat of ['mingli', 'yang', 'yin'] as const) {
      const html = build(cat);
      for (const probe of [
        'tbody tr:nth-child(even) td',           // 斑马纹
        'thead { display: table-header-group; }', // 表头逐页重复
        'table { break-inside: auto; page-break-inside: auto; }',
        'tr, td, th { break-inside: avoid; page-break-inside: avoid; }',
        'font-variant-numeric: tabular-nums',
        '@page { size: A4; margin: 18mm 16mm; }',
      ]) {
        expect(html, `${cat} 缺 ${probe}`).toContain(probe);
      }
    }
  });

  it('② 字号分级可核对（h1 > h2 > h3 > h4 > 正文 > 表格 > 注）', () => {
    const html = build();
    const h1 = fontSizeOf(html, 'h1');
    const h2 = fontSizeOf(html, 'h2');
    const h3 = fontSizeOf(html, 'h3');
    const h4 = fontSizeOf(html, 'h4');
    const body = fontSizeOf(html, 'body');
    expect(h1).toBeGreaterThan(h2);
    expect(h2).toBeGreaterThan(h3);
    expect(h3).toBeGreaterThan(h4);
    expect(h4).toBeGreaterThan(body);
    expect(body).toBe(10.5);
    // 打印下正文同为 10.5pt（A4 密度），行高 1.8
    expect(html).toContain('font-size: 10.5pt');
    expect(html).toContain('line-height: 1.8');
  });

  it('③ 择日完整报告的数字/日期列套了 `.num`（31 行不抖动）', () => {
    const ctx = {
      ownerBazi: {
        year: { stem: '甲', branch: '子' }, month: { stem: '丙', branch: '寅' },
        day: { stem: '庚', branch: '午' }, hour: { stem: '壬', branch: '午' },
      },
      sitting: '子' as const, facing: '午' as const, eventType: '开业' as const,
      yearRange: [2026, 2026] as [number, number], monthRange: [3, 3] as [number, number],
    };
    const r = comprehensiveSelection(ctx);
    const sections = buildZeriSections(r, {
      eventType: '开业', sitting: '子', facing: '午',
      yearRange: [2026, 2026], monthRange: [3, 3],
    });
    const html = sections.map((s) => s.bodyHtml).join('');
    expect(html).toContain('class="num"');
    // 排序表里日期列必须是数字列
    const ranking = sections.find((s) => s.id === 'zeri_ranking')!;
    expect(ranking.bodyHtml).toMatch(/<td style="[^"]*" class="num">2026-03-\d\d<\/td>/);
  });

  it('④ 导出选项仍可直接用于三格式（字体改版不影响结构）', () => {
    const ctx = {
      ownerBazi: {
        year: { stem: '甲', branch: '子' }, month: { stem: '丙', branch: '寅' },
        day: { stem: '庚', branch: '午' }, hour: { stem: '壬', branch: '午' },
      },
      sitting: '子' as const, facing: '午' as const, eventType: '开业' as const,
      yearRange: [2026, 2026] as [number, number], monthRange: [3, 3] as [number, number],
    };
    const opts = buildZeriReportOptions(comprehensiveSelection(ctx), {
      eventType: '开业', sitting: '子', facing: '午',
      yearRange: [2026, 2026], monthRange: [3, 3],
    });
    const html = buildSelfContainedHtml(opts as never);
    expect(html).toContain('<!DOCTYPE html>');
    expect(html).toContain('display: table-header-group');
    expect(html.length).toBeGreaterThan(20000);
  });
});
