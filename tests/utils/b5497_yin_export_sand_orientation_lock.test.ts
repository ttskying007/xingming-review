/** B5497 —— 砂向背枚举不得原样上纸；导出补青龙/白虎 delta */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { buildFengshuiPrintHTML } from '../../src/utils/fengshui_pdf_export';
import { formatSandOrientation } from '../../src/utils/yin_content_labels';

const html = () => {
  const raw = JSON.parse(fs.readFileSync('docs/evidence/_tmp_b4235_report_with_buildings.json', 'utf8'));
  return buildFengshuiPrintHTML(raw.report ?? raw, 'yin');
};

describe('B5497 沙向背', () => {
  it('① 枚举中文化 + 合计按真实报告输出', () => {
    expect(html()).toContain('<b>砂向背</b>：青龙 反背(-5) · 白虎 反背(-5) · 合计 -8');
    expect(html()).not.toContain('facing_away');
  });
  it('② 未知枚举保留原值，不伪造成「无砂」', () => {
    expect(formatSandOrientation('facing_away')).toBe('反背');
    expect(formatSandOrientation('facing_xue')).toBe('朝穴');
    expect(formatSandOrientation('new_enum')).toBe('new_enum');
    expect(formatSandOrientation(undefined)).toBe('—');
  });
});
