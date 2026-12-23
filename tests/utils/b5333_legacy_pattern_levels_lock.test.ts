/** B5333 —— 旧版打印预览的紫微格局等级仍是 superior/middle/inferior */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { generatePrintableReport } from '../../src/utils/pdf_export.ts';
import type { FullXMSYReport } from '../../src/engine/types.ts';

describe('B5333 旧版预览紫微等级', () => {
  it('等级列写中文，英文枚举 0', () => {
    const report = { ziweiChart: { palaces: [], sihua: {} }, ziweiPatterns: ['superior', 'middle', 'inferior', 'special'].map((level, i) => ({ name: `格${i}`, level, description: '取象', broken: false })) } as unknown as FullXMSYReport;
    const html = generatePrintableReport({ title: 't', userName: 't', birthInfo: 't', sections: ['ziwei'], theme: 'ink', report });
    expect(html).toContain('上格');
    expect(html).toContain('特殊格');
    expect(html).not.toMatch(/\b(superior|middle|inferior|special)\b/);
    expect(fs.existsSync('docs/evidence/_tmp_b5333_direction_labels.json')).toBe(true);
  });
});
