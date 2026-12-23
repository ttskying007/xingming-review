/**
 * B5403 —— 「明堂与四象示意」不显示明堂向（details.mingTang 没有 facingName）
 *
 * 现场：真报告 details.facing=225、mingTang 没有 facingName；`svgMingTangSketch` 只读
 * `mingTang.facingName || mingTang.facing`，所以「明堂向」这一行永远不出现。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { buildFengshuiSectionBlocks } from '../../src/utils/report_section_content.ts';

const build = (data: unknown) => buildFengshuiSectionBlocks({ type: 'yin', data, sections: [] })
  .find((b) => b.id === 'yin_visuals')!.bodyHtml;

describe('B5403 明堂向兜底', () => {
  it('① 外层 facing 反推山名进入明堂图', () => {
    const html = build({ facing: 225, mingTang: { area: 1000 } });
    expect(html).toContain('明堂向：坤');
  });

  it('② 真报告：明堂向：坤 出现', () => {
    const ev = 'docs/evidence/_tmp_b4235_report_with_buildings.json';
    if (!fs.existsSync(ev)) return;
    const report = JSON.parse(fs.readFileSync(ev, 'utf8')).report;
    expect(build(report)).toContain('明堂向：坤');
  });

  it('③ 无 facing 时不伪造明堂向', () => {
    const html = build({ mingTang: { area: 1000 } });
    expect(html).not.toContain('明堂向：');
  });
});
