/**
 * B5398 —— B5397 把四象标签写长后，左右两象贴边被裁切
 *
 * 现场：左标签 `x = cx - R - 40 = 10` + `text-anchor=middle`，文字「青龙（左） 66分」
 * 左半截落到 viewBox 外；右标签 x=274 同理。改为左 start@8 / 右 end@292。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { buildFengshuiSectionBlocks } from '../../src/utils/report_section_content.ts';

const build = (data: unknown) => buildFengshuiSectionBlocks({ type: 'yin', data, sections: [] })
  .find((b) => b.id === 'yin_visuals')!.bodyHtml;

describe('B5398 四象标签不裁切', () => {
  it('① 左标签 start@8，右标签 end@292', () => {
    const html = build({
      fourSymbols: { qinglong: { score: 66 }, baihu: { score: 82 }, zhuque: { score: 30 }, xuanwu: { score: 79 } },
      mingTang: {},
    });
    expect(html).toMatch(/x="8"[^>]*text-anchor="start"[^>]*>青龙（左） 66分/);
    expect(html).toMatch(/x="292"[^>]*text-anchor="end"[^>]*>白虎（右） 82分/);
    expect(html).not.toMatch(/x="10"[^>]*text-anchor="middle"[^>]*>青龙/);
  });

  it('② 真报告同样使用 start/end，且四象分数仍在', () => {
    const ev = 'docs/evidence/_tmp_b4235_report_with_buildings.json';
    if (!fs.existsSync(ev)) return;
    const report = JSON.parse(fs.readFileSync(ev, 'utf8')).report;
    const html = build(report);
    expect(html).toContain('青龙（左） 66分');
    expect(html).toContain('白虎（右） 82分');
    expect(html).toContain('text-anchor="start"');
    expect(html).toContain('text-anchor="end"');
  });
});
