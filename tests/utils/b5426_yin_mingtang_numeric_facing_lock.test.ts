/**
 * B5426 —— mingTang.facing 是度数时，明堂图印「明堂向：225」
 *
 * B5403 已用外层 facingName 兜底，但 `mingTang.facing` 本身若是数字会优先命中；
 * 与 B5401 同族：数字不是山名，应转 24 山。
 */
import { describe, it, expect } from 'vitest';
import { buildFengshuiSectionBlocks } from '../../src/utils/report_section_content.ts';

const build = (data: unknown) => buildFengshuiSectionBlocks({ type: 'yin', data, sections: [] })
  .find((b) => b.id === 'yin_visuals')!.bodyHtml;

describe('B5426 明堂向数字', () => {
  it('① mingTang.facing=225 → 明堂向：坤', () => {
    const html = build({ facing: 225, mingTang: { facing: 225, area: 1000 } });
    expect(html).toContain('明堂向：坤');
    expect(html).not.toContain('明堂向：225');
  });

  it('② 字符串山名仍优先', () => {
    expect(build({ facing: 225, mingTang: { facingName: '坤' } })).toContain('明堂向：坤');
  });
});
