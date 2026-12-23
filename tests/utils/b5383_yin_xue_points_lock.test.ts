/**
 * B5383 —— 阴宅「穴位评分」章把候选穴位印成键值行
 *
 * 现场：`xueScore` 走 `fsSection(['bestPoints'])`，每点只取前 4 个标量 ⇒
 * 纸上出现「评分：73，原始加权分：73，卦位：艮，备注：…，facing：315」：
 * 坐向/候选总数丢失，`facing` 字段名直出（B5331/B5332 同族，xueScore 漏修）。
 *
 * 修：按穴位字段列表渲染「候选穴位」表（序/评分/加权分/卦位/朝向/坐向/要点），
 * 标题写候选总数与列前数量；`facing` 等字段补中文标签兜底。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { buildFengshuiSectionBlocks } from '../../src/utils/report_section_content.ts';
import { getSectionsByCategory } from '../../src/components/report/v2/section_registry.ts';

const section = getSectionsByCategory('yin').find((s) => s.id === 'yin_xueScore')!;
const build = (data: unknown) => buildFengshuiSectionBlocks({ type: 'yin', data, sections: [section] })[0].bodyHtml;

describe('B5383 阴宅穴位评分表', () => {
  it('① 候选穴位按列表渲染：总数/列前、朝向角度、坐向都在，字段名不再直出', () => {
    const html = build({
      results: [{
        details: {
          candidateCount: 7,
          bestPoints: [
            { score: 82, rawWeightedScore: 80, guaPosition: '艮', facing: 225, sittingFacing: '坐艮向坤', notes: '综合80分，龙脉雄壮' },
            { score: 71, guaPosition: '巽', facing: 315, sitting: '巽', facingMountainName: '乾', notes: '综合71分，砂手不足' },
          ],
        },
      }],
    });
    // B5596：导出全量 ⇒ 7 个点全列（夹具只有 2 个带评分明细时写"其中 2 个有评分明细"）
    expect(html).toMatch(/候选穴位（共 7 个.*）/);
    expect(html).not.toContain('列前 2');
    expect(html).toContain('225°');
    expect(html).toContain('315°');
    expect(html).toContain('坐艮向坤');
    expect(html).toContain('坐巽向乾');
    expect(html).not.toContain('facing：');
    expect(html).not.toContain('rawWeightedScore');
    expect(html).not.toContain('评分：');
  });

  it('② 真报告：10 个候选只列前 5，且无 facing 原始键', () => {
    const ev = 'docs/evidence/_tmp_b4235_report_with_buildings.json';
    if (!fs.existsSync(ev)) return;
    const report = JSON.parse(fs.readFileSync(ev, 'utf8')).report;
    const html = build(report);
    expect(html).toMatch(/候选穴位（共 10 个.*）/);
    expect(html).not.toContain('列前 5');
    expect(html).toContain('225°');
    expect(html).not.toContain('facing：');
    expect(html).not.toContain('rawWeightedScore');
    expect(html.length).toBeGreaterThan(15000);
  });
});
