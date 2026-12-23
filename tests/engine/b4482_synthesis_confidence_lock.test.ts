/**
 * B4482 —— 综合判语**没有回测样本时伪造 60% 置信**（4 个生辰恒为 `C / 60% / 可断`）
 *
 * 现场（1990/1985/1978/2001 四个生辰）：
 * ```
 * synthesisJudgement.verdictGrade = C ｜ confidenceScore = 60 ｜ canConclude = true
 * evidenceSummary §4：「解释度达到 [60%]…定盘扎实，未来流年预测置信度较高」
 * ```
 * 而 `overallExplanationAccuracy` 在这些盘里本就是 `null`（用户没录历史大事 ⇒ 无回测样本）。
 * 根因：`const accuracyVal = accuracy || 0.6;` —— 把"没样本"变成"60% 置信"，还让 `canConclude` 顺势为 true，
 * 于是在**最显眼的位置**给了用户一个看起来有依据、实际是默认值的"定盘结论"。
 *
 * 处置：无样本 ⇒ `confidenceScore: null`、`verdictGrade: '未定'`、`canConclude: false`，
 * 摘要 §4 与 `suggestedAction` 明确写"未提供回测样本，不作置信度判定"；
 * UI（BottomBar/TopBar/OverviewPanel/SummaryReportPanel/VerificationBar/CalibrationDashboard/ReportLayout）遇 null 显示"未定"。
 *
 * 判据：①null ⇒ 未定/null/false + 文案含"未提供"；②**反证**：`0.9` ⇒ A/90/true、`0.4` ⇒ D/40/false
 * （有样本时必须照常分级）；③`0` 是**合法样本**（0% 匹配）⇒ D/0/false（不能被当成"没样本"）；
 * ④端到端：真实报告（无回测）为 未定；⑤源码不许再出现 `accuracy || 0.6`。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { EventInferenceEngine } from '../../src/engine/event_inference_engine';
import { compileFullReport } from '../../src/engine/processor';

const SRC = fs.readFileSync('src/engine/event_inference_engine.ts', 'utf8');
const chart = (compileFullReport('1990-05-12T10:30:00', 116.4, 39.9, {}, '+08:00', 'male') as unknown as {
  astrometricData: Parameters<typeof EventInferenceEngine.performSynthesis>[0];
}).astrometricData;

const synth = (acc: number | null) => EventInferenceEngine.performSynthesis(chart, '测试问项', acc);

describe('B4482 无回测样本 ⇒ 未定（不许伪造 60%）', () => {
  it('① null ⇒ 未定 / null / false，且文案说明原因', () => {
    const s = synth(null);
    expect(s.verdictGrade).toBe('未定');
    expect(s.confidenceScore).toBeNull();
    expect(s.canConclude).toBe(false);
    expect(String(s.evidenceSummary)).toContain('本次未提供历史大事回测样本');
    expect(String(s.suggestedAction)).toContain('未提供历史大事回测样本');
    expect(String(s.suggestedAction)).toContain('校准');
  });

  it('② 反证：有样本时照常分级（0.9 ⇒ A/90，0.4 ⇒ D/40）', () => {
    const hi = synth(0.9);
    expect(hi).toMatchObject({ verdictGrade: 'A', confidenceScore: 90, canConclude: true });
    expect(String(hi.evidenceSummary)).toContain('90%');

    const lo = synth(0.4);
    expect(lo).toMatchObject({ verdictGrade: 'D', confidenceScore: 40, canConclude: false });
    expect(String(lo.evidenceSummary)).toContain('尚未达到 55%');
  });

  it('③ 0 是合法样本（0% 匹配），不是"没样本"', () => {
    const zero = synth(0);
    expect(zero.verdictGrade).toBe('D');
    expect(zero.confidenceScore).toBe(0);
    expect(zero.canConclude).toBe(false);
    expect(String(zero.evidenceSummary)).toContain('0%');
    expect(String(zero.evidenceSummary)).not.toContain('未提供历史大事回测样本');
  });

  it('④ 端到端：无回测的真实报告为"未定"', () => {
    const rep = compileFullReport('2001-07-04T14:20:00', 116.4, 39.9, {}, '+08:00', 'male') as unknown as {
      synthesisJudgement?: { verdictGrade?: string; confidenceScore?: number | null; canConclude?: boolean };
    };
    expect(rep.synthesisJudgement!.verdictGrade).toBe('未定');
    expect(rep.synthesisJudgement!.confidenceScore).toBeNull();
    expect(rep.synthesisJudgement!.canConclude).toBe(false);
  }, 120000);

  it('⑤ 反证：源码不许再有默认 60%（**先剥注释**——说明里引用旧写法不算违规，B4098 教训）', () => {
    const code = SRC
      .replace(/\/\*[\s\S]*?\*\//g, '')
      .split(String.fromCharCode(10)).map((l) => l.replace(/\/\/.*$/, '')).join(String.fromCharCode(10));
    expect(code).not.toContain('accuracy || 0.6');
    expect(SRC).toContain("verdictGrade: accuracyVal === null ? \"未定\"");
    expect(SRC).toContain('confidenceScore: accuracyVal === null ? null :');
  });
});
