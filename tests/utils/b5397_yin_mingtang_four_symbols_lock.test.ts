/**
 * B5397 —— 阴宅「明堂与四象示意」不读 fourSymbols，且缺朱雀
 *
 * 现场：`svgMingTangSketch(mingTang, four)` 的 `four` 参数完全未使用，
 * 固定画「玄武/青龙/白虎」，真报告 fourSymbols 的 66/82/30/79 分与「朱雀」都不上图。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { buildFengshuiSectionBlocks } from '../../src/utils/report_section_content.ts';

const build = (data: unknown) => buildFengshuiSectionBlocks({ type: 'yin', data, sections: [] })
  .find((b) => b.id === 'yin_visuals')!.bodyHtml;

const fourSymbols = {
  qinglong: { score: 66 }, baihu: { score: 82 }, zhuque: { score: 30 }, xuanwu: { score: 79 },
};

describe('B5397 阴宅四象示意图', () => {
  it('① 四象评分上图，朱雀不再缺失', () => {
    const html = build({ fourSymbols, mingTang: { facingName: '坤' } });
    expect(html).toContain('青龙（左） 66分');
    expect(html).toContain('白虎（右） 82分');
    expect(html).toContain('朱雀（前） 30分');
    expect(html).toContain('玄武（后） 79分');
  });

  it('② 真报告：朱雀 30 分与青龙 66 分出现', () => {
    const ev = 'docs/evidence/_tmp_b4235_report_with_buildings.json';
    if (!fs.existsSync(ev)) return;
    const report = JSON.parse(fs.readFileSync(ev, 'utf8')).report;
    const html = build(report);
    expect(html).toContain('青龙（左） 66分');
    expect(html).toContain('朱雀（前） 30分');
    expect(html).toContain('白虎（右） 82分');
    expect(html).toContain('玄武（后） 79分');
  });

  it('③ 无 fourSymbols 时保留方位名、不伪造分数', () => {
    const html = build({ mingTang: {} });
    expect(html).toContain('朱雀（前）');
    expect(html).not.toContain('朱雀（前） 0分');
  });
});
