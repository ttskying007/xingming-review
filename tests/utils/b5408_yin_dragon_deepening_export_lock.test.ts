/**
 * B5408 —— 阴宅「龙法深化」只在面板，导出五评章没有
 *
 * 现场：`dragonClassification`（入首/九势/开帐/过峡/剥换/缠护）与 `dragonAuthenticity`
 * 在面板有卡；导出 `yin_fiveEval` 只有五评总分、评分依据、水局/砂法，龙法深化整块缺失。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { buildFengshuiSectionBlocks } from '../../src/utils/report_section_content.ts';
import { getSectionsByCategory } from '../../src/components/report/v2/section_registry.ts';

const section = getSectionsByCategory('yin').find((s) => s.id === 'yin_fiveEval')!;
const build = (data: unknown) => buildFengshuiSectionBlocks({ type: 'yin', data, sections: [section] })[0].bodyHtml
  .replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');

describe('B5408 阴宅龙法深化导出', () => {
  it('① 入首/龙势/开帐/过峡/剥换/缠护/龙真伪全段', () => {
    const text = build({ results: [{ details: {
      dragonClassification: {
        rushou: { type: '潜龙入首', confidence: 0.65, approachMountain: '乾', approachBearing: 311, evidence: '脉潜地中' },
        nineShi: { type: '领群龙', confidence: 0.85, evidence: '分支5条' },
        kaizhangSummary: { note: '开帐 2 重' },
        gorgeSummary: { note: '蜂腰束气' },
        bohuanSummary: { note: '剥换 3 节' },
        chanhuSummary: { note: '缠护 0 重' },
      },
      dragonAuthenticity: { verdict: '真', confidence: 0.65, evidence: '入首潜龙' },
    } }] });
    expect(text).toContain('龙法深化');
    expect(text).toContain('潜龙入首（65%）');
    expect(text).toContain('领群龙（85%）');
    expect(text).toContain('开帐');
    expect(text).toContain('2 重');
    expect(text).toContain('蜂腰束气');
    expect(text).toContain('剥换 3 节');
    expect(text).toContain('0 重');
    expect(text).not.toContain('缠护 缠护');
    expect(text).toContain('龙真伪 真（65%）');
  });

  it('② 真报告：龙法深化出现且 confidence 为百分比', () => {
    const ev = 'docs/evidence/_tmp_b4235_report_with_buildings.json';
    if (!fs.existsSync(ev)) return;
    const report = JSON.parse(fs.readFileSync(ev, 'utf8')).report;
    const text = build(report);
    expect(text).toContain('龙法深化');
    expect(text).toContain('入首');
    expect(text).toContain('龙真伪');
    expect(text).toMatch(/（\d+%）/);
  });

  it('③ 无数据时不出现空段', () => {
    const text = build({ results: [{ details: {} }] });
    expect(text).not.toContain('龙法深化');
  });
});
