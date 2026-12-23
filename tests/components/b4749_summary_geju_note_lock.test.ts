/**
 * B4749 —— 摘要面板"格局"只列 8 条时写明总数（同 B4746/B4748）。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

describe('B4749 摘要格局截断提示', () => {
  it('① >8 时显示"共 N 条，此处列前 8"，且截断行为不变', () => {
    const s = fs.readFileSync('src/components/panels/SummaryReportPanel.tsx', 'utf8');
    expect(s).toContain('B4749');
    expect(s).toMatch(/gejuList\.length > 8/);
    expect(s).toMatch(/共 \$\{gejuList\.length\}，列前 8/);   // 写在标题行，读者必然看到
    expect(s).toContain('gejuList.slice(0, 8)');
  });
});
