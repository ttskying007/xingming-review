/**
 * B4488 —— 领域"现代解读"是**与评级无关的固定话术**（低分/大凶也在说好话）
 *
 * 现场（旧 `processor.ts`）：
 * ```
 * 财运 75（小吉）与 30（凶）同一段：「…保持一生资粮宽裕」
 * 学业 大凶 仍写「思维极其宽广开阔，具备优秀的辩才」
 * 夫妻 大凶/证据不足 仍写「伴侣…较高的契合深度」
 * ```
 * 评级只被塞进一句话当标签，正文断言与评级无关 ⇒ **低分领域读起来像吉**（"缺数据给吉"的文案层版本）。
 *
 * 处置：`src/engine/domain_interpretation.ts` 的 `modernInterpretationFor(domain, level, score)`
 * —— 语气随评级（吉/平/凶），`证据不足` 只说明"暂不作细断"，凶档**不得**出现正面断言。
 *
 * 判据：①证据不足 ⇒ 统一文案；②同域三档文案互不相同；③**反证**：凶档不含 `POSITIVE_CLAIMS`；
 * ④吉档也不承诺（不含"必然/一生"）；⑤端到端：真实报告里凶/带疾域文案不含积极断言；
 * ⑥源码反证：旧固定话术不许复活。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { modernInterpretationFor, INSUFFICIENT_EVIDENCE_NOTE, POSITIVE_CLAIMS } from '../../src/engine/domain_interpretation';
import { compileFullReport } from '../../src/engine/processor';

const SRC = fs.readFileSync('src/engine/processor.ts', 'utf8');

describe('B4488 现代解读随评级变化', () => {
  it('① 证据不足 ⇒ 统一文案（不给方向）', () => {
    const t = modernInterpretationFor('财运', '证据不足', 60);
    expect(t).toBe(INSUFFICIENT_EVIDENCE_NOTE);
    for (const w of ['宽裕', '顺', '宜']) expect(t).not.toContain(w);
  });

  it('② 同域三档文案互不相同', () => {
    const good = modernInterpretationFor('财运', '大吉', 85);
    const mid = modernInterpretationFor('财运', '平', 60);
    const bad = modernInterpretationFor('财运', '凶', 30);
    expect(new Set([good, mid, bad]).size).toBe(3);
    expect(good).toContain('大吉');
    expect(bad).toContain('凶');
  });

  it('③ 反证：凶档不含正面断言（宽裕/卓越/深厚/契合度高/必然/一生）', () => {
    for (const lv of ['初凶后吉', '凶', '大凶', '带疾'] as const) {
      for (const dom of ['财运', '事业', '健康', '夫妻', '学业']) {
        const t = modernInterpretationFor(dom, lv, 30);
        for (const w of POSITIVE_CLAIMS) expect(t, `${dom}/${lv} 出现「${w}」`).not.toContain(w);
      }
    }
  });

  it('④ 吉档也不承诺结果（不含"必然/一生"）', () => {
    for (const dom of ['财运', '事业', '健康', '夫妻']) {
      const t = modernInterpretationFor(dom, '大吉', 90);
      expect(t).not.toContain('必然');
      expect(t).not.toContain('一生');
    }
  });

  it('⑤ 端到端：真实报告里凶/带疾域不含积极断言，且证据不足域为统一文案', () => {
    const rep = compileFullReport('1978-11-25T06:40:00', 116.4, 39.9, {}, '+08:00', 'male') as unknown as {
      domainReports?: Record<string, { level?: string; score?: number; modernInterpretation?: string }>;
    };
    const dr = rep.domainReports!;
    let sawBad = false;
    for (const [k, v] of Object.entries(dr)) {
      const t = String(v.modernInterpretation ?? '');
      if (v.level === '证据不足') {
        expect(t, k).toBe(INSUFFICIENT_EVIDENCE_NOTE);
      } else if (v.level === '初凶后吉' || v.level === '凶' || v.level === '大凶' || v.level === '带疾') {
        sawBad = true;
        for (const w of POSITIVE_CLAIMS) expect(t, `${k}/${v.level}`).not.toContain(w);
      }
    }
    expect(sawBad, '样本应有凶级域（健康=带疾）').toBe(true);
  }, 120000);

  it('⑥ 反证：旧固定话术不许复活', () => {
    expect(SRC).not.toContain('水余、奇技之财');
    expect(SRC).not.toContain('思维极其宽广开阔');
    expect(SRC).not.toContain('较高的契合深度');
    expect(SRC).toContain('modernInterpretationFor(domKey, level, finalDomScore)');
  });
});
