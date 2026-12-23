/**
 * B5401 —— 阴宅罗盘缺山名时画成「坐 45」
 *
 * 现场：`details.sitting` 是度数（45），不是山名；旧实现 `sittingMountainName ?? sitting`
 * 在名称缺失时把数字传给 svg，图上写成「向 225° · 坐 45」。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { buildFengshuiSectionBlocks } from '../../src/utils/report_section_content.ts';

const build = (data: unknown) => buildFengshuiSectionBlocks({ type: 'yin', data, sections: [] })
  .find((b) => b.id === 'yin_visuals')!.bodyHtml;

describe('B5401 阴宅罗盘山名', () => {
  it('① 只有度数时反推 24 山，不显示「坐 45」', () => {
    const html = build({ facing: 225, sitting: 45, mingTang: {} });
    expect(html).toContain('向 坤 · 坐 艮');
    expect(html).not.toContain('坐 45');
  });

  it('② 已有山名时优先用山名', () => {
    const html = build({ facing: 225, facingMountainName: '坤', sittingMountainName: '艮', mingTang: {} });
    expect(html).toContain('向 坤 · 坐 艮');
  });

  it('③ 真报告仍是向坤坐艮', () => {
    const ev = 'docs/evidence/_tmp_b4235_report_with_buildings.json';
    if (!fs.existsSync(ev)) return;
    const report = JSON.parse(fs.readFileSync(ev, 'utf8')).report;
    expect(build(report)).toContain('向 坤 · 坐 艮');
  });
});
