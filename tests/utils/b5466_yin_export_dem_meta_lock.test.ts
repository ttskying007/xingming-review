/**
 * B5466 —— 阴宅导出 DEM 源行 actualResolution/validRate NaN 未拦住
 * B5458 只修了面板；导出是第二个消费者。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

describe('B5466 导出 DEM 源行', () => {
  it('① actualResolution / validRate 用 isFinite，旧 typeof/truthy 不存在', () => {
    const src = fs.readFileSync('src/utils/fengshui_pdf_export.ts', 'utf8');
    expect(src).toContain('Number.isFinite(Number(demMeta.actualResolution))');
    expect(src).toContain('Number.isFinite(Number(demMeta.validRate))');
    expect(src).not.toContain("typeof demMeta.validRate === 'number'");
    expect(src).not.toContain('${demMeta.actualResolution ?');
  });
});
