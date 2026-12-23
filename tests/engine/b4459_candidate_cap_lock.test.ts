/**
 * B4459 —— 候选点**没有上限**：大范围请求线性变慢（真实用户 70km ⇒ 52 秒）
 *
 * 实测（2026-11-16 `yin_perf` 真实用户记录，非探针）：
 * ```
 * span 70km ⇒ candidates 1757 / analysisPerPointMs 27.21 ⇒ analysisMs 47,809ms；端到端 52,328ms
 * span 20km ⇒ candidates 88–136      ⇒ analysisMs 1.9–2.6s
 * ```
 * 处置：`capCandidates()` 等间隔抽稀（默认 600，`YIN_MAX_CANDIDATES<=0` 关闭），
 * **种子点无条件保留**（B4409），并在 `osmTimings`/`xueFilterStats`/`recommendations` 三处如实说明。
 *
 * 判据：①未超限原样返回（同一引用、capped=false）；②超限⇒恰好 max、首尾都覆盖（不是截断）；
 * ③种子点必留；④max<=0 关闭；⑤接线（引擎用 capCandidates + 两处自证字段 + 建议行）；
 * ⑥**反证**：601 > 600 必须触发，且"截断式实现"（只留前 600）会丢掉末点 ⇒ 用末点断言钉住。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { capCandidates, DEFAULT_MAX_CANDIDATES } from '../../src/engine/fengshui/yin/candidate_cap';

const IDX = fs.readFileSync('src/engine/fengshui/yin/index.ts', 'utf8');
const PANEL = fs.readFileSync('src/components/panels/yin/YinResultsPanel.tsx', 'utf8');
const coords = (n: number): Array<[number, number]> => Array.from({ length: n }, (_, i) => [30 + i * 1e-4, 110 + i * 1e-4]);

describe('B4459 候选点上限', () => {
  it('① 未超限：原样返回（同一引用）', () => {
    const list = coords(120);
    const r = capCandidates(list, { seeds: [list[0]], max: 600 });
    expect(r.capped).toBe(false);
    expect(r.total).toBe(120);
    expect(r.kept).toBe(list); // 同一引用 ⇒ 不复制
  });

  it('② 超限：恰好 max，且首尾都覆盖（等间隔，不是截断）', () => {
    const list = coords(1757);
    const r = capCandidates(list, { seeds: [list[0]], max: 600 });
    expect(r.capped).toBe(true);
    expect(r.total).toBe(1757);
    expect(r.kept.length).toBe(600);
    expect(r.kept[0]).toEqual(list[0]);
    // 覆盖到末段（抽样不是截断）：最后一个保留点的原始下标必须落在最后 1% 内
    const idxOf = new Map(list.map((c, i) => [c[0], i] as const));
    const lastIdx = Math.max(...r.kept.map(c => idxOf.get(c[0]) ?? -1));
    expect(lastIdx).toBeGreaterThanOrEqual(Math.floor(1757 * 0.99));
  });

  it('③ 种子点必留（即使不在抽样点上）', () => {
    const list = coords(1000);
    const seed: [number, number] = [31.2345, 111.5432]; // 不在 list 里
    const r = capCandidates([seed, ...list], { seeds: [seed], max: 50 });
    expect(r.kept.length).toBe(50);
    expect(r.kept[0]).toEqual(seed);
  });

  it('④ max<=0 / 非法 ⇒ 关闭（便于回退与 A/B）', () => {
    const list = coords(900);
    for (const max of [0, -1, Number.NaN]) {
      const r = capCandidates(list, { seeds: [], max });
      expect(r.capped).toBe(false);
      expect(r.kept.length).toBe(900);
    }
  });

  it('⑥ 反证：601 > 600 必须触发；默认值来自实测标定', () => {
    expect(DEFAULT_MAX_CANDIDATES).toBe(600);
    expect(capCandidates(coords(600), { max: DEFAULT_MAX_CANDIDATES }).capped).toBe(false);
    const r = capCandidates(coords(601), { max: DEFAULT_MAX_CANDIDATES });
    expect(r.capped).toBe(true);
    expect(r.kept.length).toBe(600);
  });

  it('⑤ 接线：引擎抽样 + 三处如实说明', () => {
    expect(IDX).toContain('capCandidates(candidatesGenerated');
    expect(IDX).toContain('seeds: seedPoints');
    expect(IDX).toContain('candidatesGenerated = candidateCap.total');
    expect(IDX).toContain('candidatesCapped');
    expect(IDX).toContain('已按空间等间隔抽样评估');
    expect(IDX).toContain('cappedFrom: candidateCap.total');
    // 面板必须显示"抽样自 N"（否则"候选 600 个"会被读成真实候选数）
    expect(PANEL).toContain('范围过大已抽样评估');
    expect(PANEL).toContain('cappedFrom');
  });
});
