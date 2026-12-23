/**
 * B3446：导出面板说明文案「诚实化」锁（B3445 缺口的无风险处置）
 *
 * 问题（B3445 实测）：原文案写「HTML 为单文件自包含（内联图片）……带盘图标记的组件
 * 在导出时会自动截图嵌入对应章节——建议先打开对应面板完成分析再导出」。
 * 实机证明：单面板导航下导出时锚点=0，导出体内 0 张位图（只有 27 处内联 SVG）——
 * 原指引**无法执行**（打开其它面板后再进导出面板，原面板已卸载）。
 *
 * 本批只做**事实更正**（不改行为、不预设方案）：
 *  - 明示图表为**内联 SVG 矢量**；
 *  - 明示位图需面板处于挂载状态，单面板导航下导出不含位图；
 *  - 离屏挂载（方案 A）标注「待产品决策后另行实施」。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const ROOT = join(__dirname, '../..');
const s = readFileSync(join(ROOT, 'src/components/panels/ExportPanel.tsx'), 'utf-8');

describe('B3446 导出说明诚实化', () => {
  it('锁1：不再宣称「内联图片」这一与事实不符的表述', () => {
    expect(s).not.toContain('内联图片，可直接浏览器打开归档');
    expect(s).toContain('矢量图表内联');
  });

  it('锁2：明确位图需面板挂载 + 单面板导航不含位图 + A 方案待决策', () => {
    expect(s).toContain('对应面板处于挂载状态');
    expect(s).toContain('当前导出**不含这些位图**');
    expect(s).toContain('待产品决策后另行实施');
  });

  it('锁3：保留三格式说明不丢信息', () => {
    expect(s).toContain('HTML 为单文件自包含');
    expect(s).toContain('WORD 为 .doc');
    expect(s).toContain('PDF');
  });
});
