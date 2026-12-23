/**
 * B5384 —— 阴宅「外煞与格局」把吉象提示也标成「格局破败」
 *
 * 现场：`pitfalls` 里既有道路反弓/直冲，也有「道路环抱（+2）」这种吉象提示，
 * 旧实现一律写「格局破败」⇒ 纸面上自相矛盾（同一行既有 +2 又说破败）。
 *
 * 修：按文本语义分「外煞 / 吉象提示 / 格局瑕疵 / 格局提示」，并给表格写总数。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { buildFengshuiSectionBlocks } from '../../src/utils/report_section_content.ts';
import { getSectionsByCategory } from '../../src/components/report/v2/section_registry.ts';

const section = getSectionsByCategory('yin').find((s) => s.id === 'yin_xueScore')!;
const build = (data: unknown) => buildFengshuiSectionBlocks({ type: 'yin', data, sections: [section] })[0].bodyHtml;

describe('B5384 阴宅外煞与格局归类', () => {
  it('① 环抱/反弓/向不合龙分别归类，不再一律「格局破败」', () => {
    const html = build({
      results: [{
        details: {
          bestPoints: [{
            score: 73,
            pitfalls: [
              '道路环抱（龙门大道，距穴241m）：路为虚水环抱有情，气聚不散（+2）',
              '道路反弓（龙门大道，距穴229m，曲率-32.0）：路为虚水，反弓无情离心甩气',
              '向不合龙：朝向与来龙不合（偏差72°，理想朝向117°）',
            ],
          }],
        },
      }],
    });
    expect(html).toContain('外煞与格局（共 3 条）');
    expect(html).toContain('吉象提示');
    expect(html).toContain('格局提示');
    expect(html).toContain('格局瑕疵');
    expect(html).not.toContain('道路环抱（龙门大道，距穴241m）：路为虚水环抱有情，气聚不散（+2）</td><td>—</td><td>—</td><td>格局破败');
  });

  it('② 45 行全出（B5596：导出全量，不再"列前 40"）', () => {
    const pitfalls = Array.from({ length: 45 }, (_, i) => `道路反弓（第${i + 1}条）`);
    const html = build({ results: [{ details: { bestPoints: [{ pitfalls }] } }] });
    expect(html).toContain('外煞与格局（共 45 条）');
    expect(html).not.toContain('列前 40');
    expect(html).toContain('第45条');
  });

  it('③ 真报告：环抱行不再被判「格局破败」', () => {
    const ev = 'docs/evidence/_tmp_b4235_report_with_buildings.json';
    if (!fs.existsSync(ev)) return;
    const report = JSON.parse(fs.readFileSync(ev, 'utf8')).report;
    const html = build(report);
    expect(html).toContain('吉象提示');
    expect(html).not.toContain('环抱有情，气聚不散（+2）</td><td>—</td><td>—</td><td>格局破败');
  });
});
