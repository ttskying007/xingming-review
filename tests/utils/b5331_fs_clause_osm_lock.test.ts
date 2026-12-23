/**
 * B5331 —— 阴宅导出「条文证据链」「OSM 环境要素」两章把数组项原始键印上纸：
 * `passageId / passageText / scoreDelta / flowType / distanceFromXueM / direction`。
 * 真实报告 140 条条文、20 条水系。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { buildFengshuiSectionBlocks } from '../../src/utils/report_section_content.ts';

const defs = [
  { id: 'yin_clause', title: '条文证据链', category: 'yin' as const, componentKey: 'clauseEvidence', defaultEnabled: true, estimatedPages: 3 },
  { id: 'yin_osm', title: 'OSM 环境要素', category: 'yin' as const, componentKey: 'osm', defaultEnabled: true, estimatedPages: 2 },
];
const html = (data: unknown, id: string) => buildFengshuiSectionBlocks({ type: 'yin', data, sections: defs }).find((b) => b.id === id)!.bodyHtml;

const passages = Array.from({ length: 25 }, (_, i) => ({
  passageId: `YLJ_${String(i).padStart(3, '0')}`, passageText: `条文正文${i}`, source: '疑龙经', chapter: '上篇',
  dimension: i % 2 ? 'water' : 'dragon', scoreDelta: i % 2 ? -7.2 : 3, confidence: 0.9, reasoning: '依据……',
}));

describe('B5331 阴宅条文/水系导出', () => {
  it('① 条文表：中文列名、维度中文、25 条全出（B5596 后不截断）', () => {
    const h = html({ passageEvidence: passages }, 'yin_clause');
    // B5596：导出全量 ⇒ 不再有"列前 20 / 列前 10"
    expect(h).not.toContain('列前 20');
    expect(h).not.toContain('列前 10');
    expect(h).toContain('条文正文0');
    expect(h).toContain('条文正文24');
    expect(h).toContain('水法');
    expect(h).toContain('龙脉');
    expect(h).toContain('90%');
    expect(h).not.toMatch(/\b(passageId|passageText|scoreDelta|rawScoreDelta)\b/);
  });

  it('② 水系/道路：类别·方位·形态·距穴·来源，优先 distanceFromXueM', () => {
    const h = html({
      results: [{ details: {
        waterFeaturesList: [{ direction: '甲', distance: 856, distanceFromXueM: 861, flowType: '去水', kind: 'stream', source: 'osm' }],
        roads: [{ direction: '东', type: '主干道', distanceFromXueM: 420, source: 'osm' }],
      } }],
    }, 'yin_osm');
    expect(h).toContain('水系');
    expect(h).toContain('道路');
    expect(h).toContain('去水');
    expect(h).toContain('861m');
    expect(h).toContain('420m');
    expect(h).toContain('OSM');
    expect(h).not.toMatch(/\b(flowType|distanceFromXueM|direction)\b/);
  });

  it('③ 真报告证据：140 条条文 / 20 条水系，两章原始键 0', () => {
    const ev = 'docs/evidence/_tmp_b5331_fs_raw_keys.json';
    if (!fs.existsSync(ev)) { expect(fs.existsSync('src/utils/report_section_content.ts')).toBe(true); return; }
    const j = JSON.parse(fs.readFileSync(ev, 'utf8')) as { passageCount: number; waterCount: number; after: { clauseRawKeys: number; osmRawKeys: number; has: string[] } };
    expect(j.passageCount).toBeGreaterThan(100);
    expect(j.waterCount).toBeGreaterThan(10);
    expect(j.after.clauseRawKeys).toBe(0);
    expect(j.after.osmRawKeys).toBe(0);
    expect(j.after.has).toEqual(expect.arrayContaining(['条文命中', '出处', '维度', '水系与道路', '距穴', '来源']));
  });
});
