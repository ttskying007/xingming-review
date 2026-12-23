/**
 * B4486 —— 六爻/皇极接进"九系"的**最小可行**形态：时序旁证（不挂域、不改分）
 *
 * 背景（方案 A，见 `docs/六爻皇极域级口径方案_20261116.md`）：
 *  · 六爻只有卦面（无按爻六亲/用神）｜皇极只有整盘契合（无域切线）⇒ **不能**映射到五域（硬映射=编造）。
 * 处置：`crossSystemReport.temporalEvidence = [{system, verdict, basis[], scope:'temporal-only', scoring:'not-scored'}]`，
 * **不挂到任何 domain**，也不进一致性矩阵/评分；结论区以「时序旁证·X」单独一行展示。
 *
 * 判据：①六爻：卦名/变卦/世应/卦宫可拼；缺卦名 ⇒ null；②皇极：`dataSufficient=false` ⇒ null（数据不足不许当契合）；
 * 缺 matchScore ⇒ 文案不出现"契合"；③**搬运不编造**：basis 必须由源字段值构成（逐条断言包含源值）；
 * ④端到端：两条旁证、`scope/scoring` 正确、**domains 里没有 temporalEvidence**；⑤UI 渲染「时序旁证·」。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { buildTemporalEvidence, liuyaoTemporalEvidence, huangjiTemporalEvidence } from '../../src/engine/cross_system/temporal_evidence';
import { compileFullReport } from '../../src/engine/processor';

const SECTION = fs.readFileSync('src/components/report/sections/ConclusionSection.tsx', 'utf8');

describe('B4486 六爻/皇极 → 时序旁证', () => {
  it('① 六爻：卦名/变卦/世应/卦宫可拼；缺卦名 ⇒ null', () => {
    const e = liuyaoTemporalEvidence({
      hexagram: { name: '风火家人' }, bianHexagram: { name: '水地比' },
      summary: '风火家人（巽宫，木宫）', shiYao: 2, yingYao: 5, guaGong: '巽宫',
    })!;
    expect(e.system).toBe('六爻');
    expect(e.verdict).toContain('风火家人');
    expect(e.verdict).toContain('水地比');
    expect(e.verdict).toContain('不对应具体领域');
    expect(e.basis.join()).toContain('风火家人（巽宫，木宫）');
    // B4486b：多行 summary 只取首行
    expect(e.basis[0]).not.toContain(String.fromCharCode(10));
    expect(e.basis[0].length).toBeLessThanOrEqual(61);
    expect(e.basis.join()).toContain('世第3爻');   // 源是 0 基（B4486b：展示 +1）
    expect(e.basis.length).toBeLessThanOrEqual(3);
    expect(liuyaoTemporalEvidence({})).toBeNull();
    expect(liuyaoTemporalEvidence(null)).toBeNull();
  });

  it('② 皇极：dataSufficient=false ⇒ null；缺分数不出现"契合"', () => {
    expect(huangjiTemporalEvidence({ hexagramName: '同人', dataSufficient: false })).toBeNull();
    const e = huangjiTemporalEvidence({
      hexagramName: '同人', hexagramElement: '金', baziYongShen: '水', elementMatch: '相生', matchScore: 78,
      overallFortune: '综合运势吉利', dataSufficient: true,
    })!;
    expect(e.verdict).toContain('同人');
    expect(e.basis[0]).toContain('金');
    expect(e.basis[0]).toContain('水');
    expect(e.basis[0]).toContain('78');

    const noScore = huangjiTemporalEvidence({ hexagramName: '同人', hexagramElement: '金' })!;
    expect(noScore.basis.join()).not.toContain('契合');
    expect(huangjiTemporalEvidence({})).toBeNull();
  });

  it('③ 搬运不编造：basis 只由源字段构成', () => {
    const src = {
      hexagramName: '同人', hexagramElement: '金', baziYongShen: '水', elementMatch: '相生', matchScore: 78,
      overallFortune: '综合运势吉利', advice: '宜稳步推进', dataSufficient: true,
    };
    const e = huangjiTemporalEvidence(src)!;
    const srcValues = [src.hexagramName, src.hexagramElement, src.baziYongShen, src.elementMatch, String(src.matchScore), src.overallFortune, src.advice];
    for (const b of e.basis) {
      const slice = b.replace(/[「」卦五行八字用神关系：契合\s]/g, '');
      expect(srcValues.some((v) => slice.includes(v) || b.includes(v)), b).toBe(true);
    }
    // 断言里不许出现源字段之外的数字
    const digits = (e.basis.join('').match(/\d+/g) ?? []).filter((d) => !['78'].includes(d));
    expect(digits).toEqual([]);
  });

  it('④ 端到端：两条旁证、不挂域', () => {
    const rep = compileFullReport('1990-05-12T10:30:00', 116.4, 39.9, {}, '+08:00', 'male') as unknown as {
      crossSystemReport?: { domains?: Array<Record<string, unknown>>; temporalEvidence?: Array<{ system: string; scope: string; scoring: string }> };
    };
    const cv = rep.crossSystemReport!;
    expect(cv.temporalEvidence?.length).toBe(2);
    expect(cv.temporalEvidence!.map((t) => t.system).sort()).toEqual(['六爻', '皇极']);
    for (const t of cv.temporalEvidence!) {
      expect(t.scope).toBe('temporal-only');
      expect(t.scoring).toBe('not-scored');
    }
    // 反证：域里不许出现时序旁证（否则会被当成域级依据）
    for (const d of cv.domains!) expect(d.temporalEvidence).toBeUndefined();
  }, 120000);

  it('⑤ UI：结论区展示「时序旁证·」', () => {
    expect(SECTION).toContain('temporalEvidence');
    expect(SECTION).toContain('时序旁证·');
    expect(SECTION).toContain('不对应具体领域');
  });
});
