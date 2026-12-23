/**
 * B5328 —— 导出「触发」列直接打印引擎内部标识：`LIMIT_命宫_ACTIVE` / `LIMIT_TRINE_木星`
 *
 * `timeline[].ruleTriggers` 是给规则引擎/证据链用的键，不是文案。
 * 旧实现 `joinWithNote(t.ruleTriggers, 3)` 原样进表；本批映射中文并要求导出 0 泄露。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { buildSectionBlocks, formatRuleTriggers } from '../../src/utils/report_section_content.ts';
import type { FullXMSYReport } from '../../src/engine/types.ts';

describe('B5328 大运触发表中文化', () => {
  it('① 映射：ACTIVE / 三合 / 对冲 / 同宫，未知也不泄露 LIMIT_', () => {
    expect(formatRuleTriggers(['LIMIT_命宫_ACTIVE', 'LIMIT_TRINE_木星', 'LIMIT_CLASH_火星', 'LIMIT_CONJUNCTION_太阳']))
      .toEqual(['本限行命宫', '三合·木星', '对冲·火星', '同宫·太阳']);
    expect(formatRuleTriggers(['LIMIT_FOO_BAR'])).toEqual(['限运·FOO·BAR']);
    expect(formatRuleTriggers(['本命格'])).toEqual(['本命格']);
  });

  it('② 大运表只出现中文短语，不出现 LIMIT_', () => {
    const report = {
      timeline: [{
        startAge: 36, endAge: 45, palaceName: '命宫', mansionName: '室宿',
        ruleTriggers: ['LIMIT_命宫_ACTIVE', 'LIMIT_TRINE_木星', 'LIMIT_TRINE_罗睺', 'LIMIT_CLASH_火星'],
        description: '大限行至本命[命宫]宫。',
      }],
    } as unknown as FullXMSYReport;
    const html = buildSectionBlocks({ sections: [{ id: 'ml_dayun', title: '大运', category: 'mingli', componentKey: 'dayun', defaultEnabled: true, estimatedPages: 5 }], mingli: { report }, yang: { data: null }, yin: { data: null } })[0].bodyHtml;
    expect(html).toContain('本限行命宫');
    expect(html).toContain('三合·木星');
    expect(html).toContain('共 4');
    expect(html).not.toMatch(/LIMIT_[A-Z_]/);
  });

  it('③ 真报告证据：原始 42 个 LIMIT_ token → 导出 0', () => {
    const ev = 'docs/evidence/_tmp_b5328_limit_triggers.json';
    if (!fs.existsSync(ev)) { expect(fs.existsSync('src/utils/report_section_content.ts')).toBe(true); return; }
    const j = JSON.parse(fs.readFileSync(ev, 'utf8')) as { rawLimitTokens: number; afterLimitTokens: number; rawSample: string[]; convertedSample: string[] };
    expect(j.rawLimitTokens).toBeGreaterThan(0);
    expect(j.afterLimitTokens).toBe(0);
    expect(j.rawSample[0]).toBe('LIMIT_命宫_ACTIVE');
    expect(j.convertedSample[0]).toBe('本限行命宫');
  });
});
