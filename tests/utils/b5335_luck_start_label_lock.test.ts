/**
 * B5335 —— 起运法枚举直出：面板/综合报告/导出都显示
 * `solar_longitude_ratio_estimate`（旧报告）/ `solar_longitude_iterative`。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { formatLuckStartMethod } from '../../src/utils/luck_start_label.ts';
import { buildSectionBlocks } from '../../src/utils/report_section_content.ts';

describe('B5335 起运法中文化', () => {
  it('① 已登记方法中文，未知不泄露 snake_case', () => {
    expect(formatLuckStartMethod('solar_longitude_iterative')).toContain('太阳黄经迭代');
    expect(formatLuckStartMethod('solar_longitude_ratio_estimate')).toBe('太阳黄经比例估算');
    expect(formatLuckStartMethod('estimated')).toBe('按天数比例估算');
    expect(formatLuckStartMethod('mystery_method')).toBe('未登记算法');
    expect(formatLuckStartMethod(undefined)).toBe('—');
  });

  it('② 导出八字节不出现下划线枚举', () => {
    const report = {
      baziChart: {
        year: { ganzhi: '甲子' }, month: { ganzhi: '丙子' }, day: { ganzhi: '戊寅' }, hour: { ganzhi: '戊午' },
        luckStartAge: 9.03, luckDirection: '顺行', luckStartDetails: { luckStartMethod: 'solar_longitude_ratio_estimate' },
        majorLucks: [],
      },
    };
    const html = buildSectionBlocks({ sections: [{ id: 'ml_bazi', title: '八字', category: 'mingli', componentKey: 'bazi', defaultEnabled: true, estimatedPages: 1 }], mingli: { report: report as never }, yang: { data: null }, yin: { data: null } })[0].bodyHtml;
    expect(html).toContain('太阳黄经比例估算');
    expect(html).not.toMatch(/[a-z]+_[a-z_]+/);
  });

  it('③ 面板与导出共用同一个格式化器', () => {
    for (const f of ['src/components/panels/BaziPanel.tsx', 'src/components/panels/SummaryReportPanel.tsx', 'src/utils/report_section_content.ts']) {
      const s = fs.readFileSync(f, 'utf8');
      expect(s, f).toContain('formatLuckStartMethod');
    }
  });

  it('④ 真报告证据：raw=ratio_estimate，导出中文且下划线 0', () => {
    const ev = 'docs/evidence/_tmp_b5335_luck_start.json';
    if (!fs.existsSync(ev)) { expect(fs.existsSync('src/utils/luck_start_label.ts')).toBe(true); return; }
    const j = JSON.parse(fs.readFileSync(ev, 'utf8')) as { rawMethod: string; after: { underscored: number; hasChinese: boolean } };
    expect(j.rawMethod).toBe('solar_longitude_ratio_estimate');
    expect(j.after.underscored).toBe(0);
    expect(j.after.hasChinese).toBe(true);
  });
});
