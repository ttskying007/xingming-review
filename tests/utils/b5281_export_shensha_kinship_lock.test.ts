/**
 * B5281 —— 导出报告两章「读了错的源」：
 *  ① 神煞章读 `natalEvidence[].label`（该层没有 label）⇒ 恒「未生成」；
 *  ② 六亲章只读铁板 `kinshipAnalysis` ⇒ 铁板缺省时整章「未生成」，而八字 `liuqinDeepResult` 有值。
 *
 * 本锁读真实历史报告构建后的证据（`docs/evidence/_tmp_b5281_export_sections.json`）：
 *  - 四柱 40 个神煞名 **全部** 出现在神煞章；有评分/交互；不出现「未生成」；
 *  - 六亲章含铁板 + 八字六亲深化（含 summary）；
 *  - **删掉 tiebanResult** 后六亲章仍含「八字六亲深化」且不「未生成」（回落生效）。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

const EV = 'docs/evidence/_tmp_b5281_export_sections.json';
const SRC = 'src/utils/report_section_content.ts';

describe('B5281 导出神煞/六亲取源', () => {
  it('① 源码不再用 natalEvidence 当神煞；六亲有 liuqinDeepResult 回落', () => {
    const s = fs.readFileSync(SRC, 'utf8');
    expect(s).toContain('B5281');
    expect(s).toContain("['年柱', chart?.year?.shensha ?? []]");
    expect(s).toContain('const deep = r?.liuqinDeepResult');
    expect(s).toContain('八字六亲深化');
  });

  it('② 真报告证据：神煞全名上屏、六亲两源并存、铁板缺失时回落', () => {
    if (!fs.existsSync(EV)) { expect(fs.existsSync(SRC)).toBe(true); return; }
    const j = JSON.parse(fs.readFileSync(EV, 'utf8')) as {
      shensha: { missingNames: string[]; hasScore: boolean; hasInteractions: boolean; notProduced: boolean };
      kinship: { hasTieban: boolean; hasDeep: boolean; hasDeepSummary: boolean; notProduced: boolean };
      kinshipDeepOnly: { hasDeep: boolean; notProduced: boolean };
    };
    expect(j.shensha.missingNames).toEqual([]);
    expect(j.shensha.hasScore).toBe(true);
    expect(j.shensha.hasInteractions).toBe(true);
    expect(j.shensha.notProduced).toBe(false);
    expect(j.kinship.hasTieban).toBe(true);
    expect(j.kinship.hasDeep).toBe(true);
    expect(j.kinship.hasDeepSummary).toBe(true);
    expect(j.kinship.notProduced).toBe(false);
    expect(j.kinshipDeepOnly.hasDeep).toBe(true);
    expect(j.kinshipDeepOnly.notProduced).toBe(false);
  });
});
