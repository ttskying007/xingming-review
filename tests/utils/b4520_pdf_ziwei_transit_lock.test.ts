/**
 * B4520 —— **PDF 导出**补紫微四块 + 分构成（用户"展示不够"的最后一个面）
 *
 * 面板（B4502）与报告模式（B4512）都补了，但最常用的 **PDF 导出**（`pdf_export.ts`）里一块都没有。
 * 判据：①源码复用面板纯函数 + 六个标题；②真报告渲染出内容（含三盘落宫）；③**反证**：导出侧不得 import 引擎评分
 * （B4518c/`b3006`：ExportPanel 闭包零 engine-ziwei；这里只读 `ziweiChart.scoreBreakdown`）。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { compileFullReport } from '../../src/engine/processor';
import { generatePrintableReport } from '../../src/utils/pdf_export';

const SRC = fs.readFileSync('src/utils/pdf_export.ts', 'utf8');

describe('B4520 PDF 导出紫微四块', () => {
  it('① 复用面板纯函数 + 标题齐全', () => {
    expect(SRC).toContain("from '../components/panels/ziwei/transit_overlay.ts'");
    expect(SRC).toContain('流年/流月叠宫');
    expect(SRC).toContain('流曜落宫');
    expect(SRC).toContain('流年十二神落宫');
    expect(SRC).toContain('借星安宫');
    expect(SRC).toContain('综合分构成');
  });

  it('② 真报告渲染：PDF HTML 含三盘落宫与权重百分比', async () => {
    const report: any = compileFullReport('1990-05-12T10:30:00', 116.4, 39.9, {}, '+08:00', 'male');
    const html = generatePrintableReport({
      title: 't', userName: 'u', birthInfo: '1990-05-12',
      sections: ['ziwei'], theme: 'modern', report,
    } as never);
    expect(html).toContain('流年/流月叠宫');
    expect(html).toMatch(/本命·/);
    expect(html).toContain('综合分构成');
    expect(html).toMatch(/\d+%/);
  });

  it('③ 反证：导出侧零引擎 import（分构成只读 scoreBreakdown）', () => {
    expect(SRC).not.toContain("from '../engine/ziwei/ziwei_scoring.ts'");
    expect(SRC).toContain('scoreBreakdown');
  });
});
