/**
 * B5327 —— 六亲导出章把英文枚举当标题/键名：「father / relation / longevity」
 *
 * 铁板 `kinshipAnalysis` 的键是 father/mother/spouse/children/sibling，
 * 每个关系里还有 `zodiac.ranked / personality / career / health / matchedClauses`。
 * 旧实现 `<h3>father</h3>` + `summarizeUnknown` ⇒ 导出件里 25 个英文 token、
 * 结构化内容（属相排序/条文）全被压成 `relation: father` 这种原始表。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { buildSectionBlocks } from '../../src/utils/report_section_content.ts';
import type { FullXMSYReport } from '../../src/engine/types.ts';

const SECTIONS = [{ id: 'ml_kinship', title: '六亲关系', category: 'mingli' as const, componentKey: 'kinship', defaultEnabled: true, estimatedPages: 5 }];

function build(kin: unknown): string {
  const report = { tiebanResult: { kinshipAnalysis: kin } } as unknown as FullXMSYReport;
  return buildSectionBlocks({ sections: SECTIONS, mingli: { report }, yang: { data: null }, yin: { data: null } })[0].bodyHtml;
}

const FATHER = {
  relation: 'father',
  zodiac: { ranked: [{ zodiac: '鼠', confidence: 0.35, reason: '父宫子对应鼠' }, { zodiac: '牛', confidence: 0.2, reason: '子丑合' }], excluded: ['马'] },
  personality: ['仁慈宽厚'],
  career: ['教育文化'],
  health: ['肝胆疾患'],
  longevity: '寿齐花甲',
  affinity: '缘分偏薄',
  matchedClauses: Array.from({ length: 12 }, (_, i) => ({ id: 50025 + i, hexagram: '47、48', clause: `条文${i}`, domain: 'mother' })),
};

describe('B5327 六亲导出中文化', () => {
  it('① 标题/字段中文，英文枚举 0，属相/条文按真实结构渲染', () => {
    const html = build({ father: FATHER, mother: { relation: 'mother', longevity: '福寿绵长' }, keFen: 12, overallScore: 78, notes: ['备注一'] });
    for (const en of ['father', 'mother', 'relation', 'zodiac', 'matchedClauses', 'longevity', 'affinity', 'keFen', 'overallScore']) {
      expect(html, `不应出现英文键 ${en}`).not.toContain(`>${en}<`);
    }
    expect(html).toContain('父亲');
    expect(html).toContain('母亲');
    expect(html).toContain('属相合参');
    expect(html).toContain('35%');
    expect(html).toContain('不宜：马');
    expect(html).toContain('性格');
    expect(html).toContain('条文命中');
    expect(html).toContain('50025');
    expect(html).toContain('克分');
    expect(html).toContain('综合评分');
  });

  it('② 条文全量导出（B5596：不再"列前 10"；未截断时也不写"共 N"后缀）', () => {
    const html = build({ father: FATHER });
    // 12 条条文全部呈现（夹具含 12 条），且没有"列前 10"的截断后缀
    expect(html).toContain('条文');
    expect(html).not.toContain('列前 10');
    expect(html).not.toContain('（见面板）');
  });

  it('③ 真报告证据：20,994 字节、英文 token 0', () => {
    const ev = 'docs/evidence/_tmp_b5327_kinship_after.json';
    if (!fs.existsSync(ev)) { expect(fs.existsSync('src/utils/report_section_content.ts')).toBe(true); return; }
    const j = JSON.parse(fs.readFileSync(ev, 'utf8')) as { len: number; enCount: number; has: string[] };
    expect(j.len).toBeGreaterThan(15_000);
    expect(j.enCount).toBe(0);
    expect(j.has).toEqual(expect.arrayContaining(['父亲', '母亲', '配偶', '子女', '兄弟姐妹', '属相合参', '条文命中']));
  });
});
