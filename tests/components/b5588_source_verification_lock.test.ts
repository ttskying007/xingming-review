/**
 * B5588 —— **条文来源校勘被"局部 4 成员类型 + `as` 强转"抹平：合成/改写被标成「传统体系」**
 *
 * 现场：`NumerologyPanel` 与 `NumerologyVisualization` 各自声明
 * `type VerificationState = "verified" | "verified_original" | "traditional" | "unverified"`（4 个），
 * 再把引擎的完整码集 `as VerificationState` 强转：
 *  - 铁板 `SourceVerification` **5**（多 `synthetic` / `paraphrased`）；
 *  - 邵子 `ShaoziSourceVerification` **6**（再多 `systematic_extrapolation`）。
 * 缺的码走到 `|| 传统体系` 兜底 ⇒ **合成/改写/系统外推的条文被标成「传统体系」**，
 * 直接违反红线 5（模拟数据必须明示）。
 *
 * 修法：共享 `SOURCE_VERIFICATION_LABEL`（7 码，含"合成（实验推演）/改写（非古籍原文）/系统外推（非古籍）"）
 * + `formatSourceVerification()`；两个组件的样式表按引擎 union 写全、删掉 `as` 强转。
 *
 * 本锁：①7 个码全中文且合成/改写/外推与"传统体系"**文案不同**；②两组件无 `as VerificationState`、
 * 样式表含 3 个"非古籍"键；③闸门（B5587）已把两套 union 都登记进去（9 对）。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import {
  SOURCE_VERIFICATION_LABEL,
  formatSourceVerification,
} from '../../src/utils/display_labels.ts';

const CODES = [
  'verified', 'verified_original', 'traditional', 'unverified',
  'synthetic', 'paraphrased', 'systematic_extrapolation',
] as const;

describe('B5588 条文来源校勘标签', () => {
  it('① 7 个码全中文；合成/改写/外推不得标成「传统体系」', () => {
    for (const c of CODES) {
      const label = formatSourceVerification(c);
      expect(label, `${c} 未翻译`).not.toBe(c);
      expect(/[\u4e00-\u9fff]/.test(label), `${c} 标签不含中文`).toBe(true);
      expect(SOURCE_VERIFICATION_LABEL[c]).toBe(label);
    }
    expect(formatSourceVerification('synthetic')).toContain('合成');
    expect(formatSourceVerification('paraphrased')).toContain('改写');
    expect(formatSourceVerification('systematic_extrapolation')).toContain('外推');
    for (const c of ['synthetic', 'paraphrased', 'systematic_extrapolation'] as const) {
      expect(formatSourceVerification(c), `${c} 被当成传统体系`).not.toBe('传统体系');
    }
    expect(formatSourceVerification('SOMETHING_NEW')).toBe('未登记来源');
    expect(formatSourceVerification(undefined)).toBe('未标注');
  });

  it('② 两个组件：不再 `as` 强转，样式表覆盖"非古籍"三类', () => {
    for (const f of [
      'src/components/panels/NumerologyPanel.tsx',
      'src/components/visualizations/NumerologyVisualization.tsx',
    ]) {
      const src = fs.readFileSync(f, 'utf8');
      expect(src, `${f} 仍在强转 sourceVerification`).not.toContain('sourceVerification as VerificationState');
      expect(src, `${f} 未用共享格式化`).toContain('formatSourceVerification');
      // 样式表必须显式包含三类"非古籍"来源（否则会 fallback 成"传统体系"的配色）
      for (const key of ['synthetic', 'paraphrased', 'systematic_extrapolation']) {
        expect(src, `${f} 样式缺 ${key}`).toContain(`${key}:`);
      }
    }
  });

  it('③ 枚举映射闸门（B5587）已登记两套来源 union', () => {
    const gate = fs.readFileSync('scripts/audit_enum_label_coverage.mjs', 'utf8');
    expect(gate).toContain("name: 'SourceVerification'");
    expect(gate).toContain("name: 'ShaoziSourceVerification'");
    expect(gate).toContain('SOURCE_VERIFICATION_LABEL');
  });
});
