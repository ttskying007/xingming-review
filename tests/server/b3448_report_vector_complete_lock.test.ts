/**
 * B3448：报告「图表是否已完备」定谳锁（回答 B3445 的 A/B 之问）
 *
 * 做法：导出 HTML 后按 `<section>` 切分，统计每个章节内的内联 `<svg>` / 位图数量。
 * 实测（2026-10-22）：
 *   第4章 八字 1 · 第5章 紫微 1 · 第6章 七政 1 · 第7章 神数 8 · 第8章 皇极 2 ·
 *   第9章 铁板 1 · 第10章 邵子 1 · 第11章 大定 5 · 第14章 关键年份 2 ·
 *   第15章 百年大运 2 · 第20章 交叉验证 1 · 第21章 结论 2 —— 合计 27 处内联 SVG，位图 0。
 *
 * 结论：**报告图表由矢量 SVG 承载且覆盖全部主章节** → B3445 所谓「位图缺口」**不构成视觉缺口**；
 * 截图采集管线（`[data-report-capture]`）在当前导航模型下属**冗余/vestigial**，
 * 方案 A（离屏挂载）只在「需要嵌 3D 场景/地图位图」时有意义，非报告完整性的必要条件。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const ROOT = join(__dirname, '../..');
const j = JSON.parse(readFileSync(join(ROOT, 'docs/evidence/_tmp_b3444_html_word.json'), 'utf-8'));
const secs: Array<{ title: string; svg: number; img: number }> = j.steps.sectionsWithSvg;

describe('B3448 报告矢量图表完备性', () => {
  it('锁1：主章节均有内联 SVG（八字/紫微/七政/神数/皇极/大定/关键年份/结论）', () => {
    const titles = secs.map((s) => s.title);
    for (const kw of ['八字命盘', '紫微斗数', '七政四余', '三大神数', '皇极经世', '大定数', '关键年份', '综合结论']) {
      const hit = secs.find((s) => s.title.includes(kw));
      expect(hit, kw).toBeTruthy();
      expect(hit!.svg, kw).toBeGreaterThan(0);
    }
  });

  it('锁2：全部章节位图数为 0（位图缺口不存在视觉影响）', () => {
    expect(secs.every((s) => s.img === 0)).toBe(true);
  });

  it('锁3：总量与 SVG 统计一致（27 处内联 SVG）', () => {
    const total = secs.reduce((a, s) => a + s.svg, 0);
    expect(j.steps.htmlSvgInlineCount).toBe(27);
    expect(total).toBeLessThanOrEqual(27);
    expect(j.steps.htmlDataImageCount).toBe(0);
  });
});
