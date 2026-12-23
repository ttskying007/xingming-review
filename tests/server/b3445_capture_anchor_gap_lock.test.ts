/**
 * B3445：综合报告「盘图截图采集」在单面板导航下拿不到锚点（基线登记）
 *
 * 现象（实机 2026-10-22）：点开「导出报告」面板时
 *   - `document.querySelectorAll('[data-report-capture]').length` = **0**
 *   - 导出的 HTML：`data:image/` **0** 处、内联 `<svg` **27** 处
 * 锚点定义在其它面板：`AstroChartSVG`（七政盘）、`LifeKlinePanel`（人生K线）、
 * `QiFieldSimView`（气场）、`YinMapView`（阴宅叠加）——单面板导航下它们不挂载。
 *
 * 影响：①面板说明「HTML 为单文件自包含（内联图片）」与实际不符；②B3443 的图片压缩
 * 在这条导出路径上实际只作用于内联 SVG 渲染，不是位图；③若报告设计上应含盘图位图，
 * 则这是一个**功能缺口**（需产品决策：离屏挂载所选章节的锚点元素 vs 修正文案）。
 *
 * 本锁只钉住当前基线，防止在未决策前把「无图」当正常而不自知。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const ROOT = join(__dirname, '../..');
const j = JSON.parse(readFileSync(join(ROOT, 'docs/evidence/_tmp_b3444_html_word.json'), 'utf-8'));

describe('B3445 截图锚点缺口基线', () => {
  it('锁1：导出面板激活时锚点数为 0（单面板导航）', () => {
    expect(j.steps.captureAnchors).toBe(0);
  });

  it('锁2：导出体 0 张位图、27 处内联 SVG', () => {
    expect(j.steps.htmlDataImageCount).toBe(0);
    expect(j.steps.htmlSvgInlineCount).toBe(27);
  });

  it('锁3：缺口已登记（findings 文案在位，供未来决策引用）', () => {
    expect(String(j.steps.finding)).toContain('captureAnchors=0');
    expect(String(j.steps.finding)).toContain('与实际不符');
  });
});
