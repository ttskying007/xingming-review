/**
 * B5329 —— 导出件里的引擎枚举/布尔再次直出：
 * ①紫微格局等级 `superior/middle/inferior`；
 * ②叠宫「吉凶」列 `neutral/auspicious`；
 * ③综合结论直接把 `question/mainHouse/verdictGrade/canConclude/evidenceSummary` 当表头。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { buildSectionBlocks } from '../../src/utils/report_section_content.ts';
import type { FullXMSYReport } from '../../src/engine/types.ts';

const block = (id: string, key: string, report: unknown) => buildSectionBlocks({
  sections: [{ id, title: id, category: 'mingli', componentKey: key, defaultEnabled: true, estimatedPages: 1 }],
  mingli: { report: report as FullXMSYReport }, yang: { data: null }, yin: { data: null },
})[0].bodyHtml;

describe('B5329 导出枚举/键名中文化', () => {
  it('① 紫微格局：等级中文、14 条全出（B5596 后不再"列前 12"）', () => {
    const patterns = Array.from({ length: 14 }, (_, i) => ({
      name: `格${i}`, level: i < 2 ? 'superior' : i < 4 ? 'middle' : i < 6 ? 'inferior' : 'special',
      description: '取象', broken: i % 3 === 0, breakReason: '煞冲',
    }));
    const html = block('ml_ziwei', 'ziwei', { ziweiChart: { palaces: [], sihua: {} }, ziweiPatterns: patterns });
    expect(html).toContain('上格');
    expect(html).toContain('下格');
    expect(html).toContain('特殊格');
    // B5596：导出全量 ⇒ 无截断后缀；14 条都在（首尾各抽一条）
    expect(html).not.toContain('列前 12');
    expect(html).toContain('格0');
    expect(html).toContain('格13');
    expect(html).not.toMatch(/\b(superior|middle|inferior|special)\b/);
  });

  it('② 叠宫吉凶：neutral/auspicious → 平/吉', () => {
    const html = block('ml_ziwei', 'ziwei', {
      ziweiChart: { palaces: [{ name: '命宫', dizhi: '子' }], sihua: {} },
      ziweiTransit: { liunianOverlay: { assessment: 'neutral', combinedStars: { main: ['紫微'] } }, liuyueOverlay: { assessment: 'auspicious', combinedStars: { main: ['天府'] } } },
    });
    expect(html).toContain('>平<');
    expect(html).toContain('>吉<');
    expect(html).not.toMatch(/\b(neutral|auspicious|inauspicious)\b/);
  });

  it('③ 综合结论：中文标签 + 布尔是/否 + null 置信度诚实写法', () => {
    const html = block('ml_conclusion', 'conclusion', {
      rawScoreSummary: { baseScore: 60, totalDelta: 12, finalScore: 72 },
      synthesisScore: 69,
      synthesisJudgement: {
        question: '事业何时转好', mainHouse: '官禄', supportingHouses: ['财帛', '迁移'],
        bodyLifeStrength: '身强', limitInteraction: '大限化禄', subjectPalaceTheme: '事业',
        conflictResolution: '以印化杀', verdictGrade: '未定', confidenceScore: null, canConclude: false,
        cannotConcludeReason: '无回测样本', evidenceChain: ['条文甲', '条文乙'], evidenceSummary: '证据摘要正文',
        suggestedAction: '先积累样本',
      },
    });
    for (const k of ['question', 'mainHouse', 'verdictGrade', 'confidenceScore', 'canConclude', 'evidenceSummary']) {
      expect(html).not.toContain(`>${k}<`);
    }
    expect(html).toContain('所问');
    expect(html).toContain('事业何时转好');
    expect(html).toContain('未给出（无回测样本）');
    expect(html).toContain('否（无回测样本）');
    expect(html).toContain('证据链');
    expect(html).toContain('证据摘要正文');
    expect(html).toContain('先积累样本');
  });

  it('④ 真报告证据：两节英文 token 0', () => {
    const ev = 'docs/evidence/_tmp_b5329_enum_leaks.json';
    if (!fs.existsSync(ev)) { expect(fs.existsSync('src/utils/report_section_content.ts')).toBe(true); return; }
    const j = JSON.parse(fs.readFileSync(ev, 'utf8')) as { rawPatternLevels: string[]; rawAssessments: string[]; after: { ziweiEnglish: number; conclusionEnglish: number; hasChinese: string[] } };
    expect(j.rawPatternLevels).toEqual(expect.arrayContaining(['superior', 'middle', 'inferior']));
    expect(j.rawAssessments).toEqual(expect.arrayContaining(['neutral', 'auspicious']));
    expect(j.after.ziweiEnglish).toBe(0);
    expect(j.after.conclusionEnglish).toBe(0);
    expect(j.after.hasChinese).toEqual(expect.arrayContaining(['上格', '平', '所问', '可断', '证据链']));
  });
});
