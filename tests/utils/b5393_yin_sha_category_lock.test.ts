/**
 * B5393 —— 「向不合龙」被标成「外煞」
 *
 * 现场：`shaDetected` 里 `type:'xiangbuhe'`（向不合龙，理气/格局条件）与路反弓/直冲一样
 * 进「外煞」列；真报告同一项在 pitfalls 里是「格局瑕疵」，两行两个类别。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { buildFengshuiSectionBlocks } from '../../src/utils/report_section_content.ts';
import { getSectionsByCategory } from '../../src/components/report/v2/section_registry.ts';

const section = getSectionsByCategory('yin').find((s) => s.id === 'yin_xueScore')!;
const build = (data: unknown) => buildFengshuiSectionBlocks({ type: 'yin', data, sections: [section] })[0].bodyHtml
  .replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');

describe('B5393 阴宅形煞类别', () => {
  it('① 向不合龙归「格局瑕疵」，路反弓仍是「外煞」', () => {
    const text = build({ results: [{ details: { bestPoints: [{
      shaDetected: [
        { type: 'xiangbuhe', name: '向不合龙', severity: 'high' },
        { type: 'fanbo', name: '路反弓', severity: 'high', distance: 229 },
      ],
    }] } }] });
    expect(text).toContain('向不合龙 重 — 格局瑕疵');
    expect(text).toContain('路反弓 重 229m 外煞');
  });

  it('② 真报告：向不合龙不再出现「外煞」行', () => {
    const ev = 'docs/evidence/_tmp_b4235_report_with_buildings.json';
    if (!fs.existsSync(ev)) return;
    const report = JSON.parse(fs.readFileSync(ev, 'utf8')).report;
    const text = build(report);
    expect(text).toContain('向不合龙 重 — 格局瑕疵');
    expect(text).not.toContain('向不合龙 重 — 外煞');
  });
});
