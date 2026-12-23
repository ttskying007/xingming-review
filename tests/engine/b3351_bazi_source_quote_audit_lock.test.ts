import { describe, it, expect } from 'vitest';
import {
  auditBaziSources,
  extractSourceQuotes,
  loadCorpus,
  TRIAGE,
} from '../../scripts/audit_bazi_source_quotes.mjs';

/**
 * B3351 — 八字域 source 引文审计（全域 377 文件）锁
 *
 * 背景：B3338 只校了 `bazi_patterns.ts`；本批扩到 `src/engine/bazi/**` 全域，
 * 产出可重复审计器 `scripts/audit_bazi_source_quotes.mjs` 与报告。
 *
 * 结论（本轮）：校验 53 条 source 引号段 → 未命中 13 条、**未解释 0 条**
 * —— 全部归因于繁简/异体（覊/羁、爲/为、曰/日）或标点，另 2 条为 B3338 历史注记中的旧引。
 * → 八字域 source **无伪造引用**。
 *
 * 锁语义：若未来新增「未解释」引用，本锁会红——必须回原文裁定并计入 TRIAGE。
 */

const CORPUS = loadCorpus();

describe('B3351 八字域 source 引文审计', () => {
  it('锁1：引号段抽取按标点拆分且 ≥8 字过滤', () => {
    const segs = extractSourceQuotes(`source: '《书》：「甲乙丙丁戊己庚辛，壬癸；短句。」'`);
    // 拆分点为「；」，两段均 ≥8 字才保留（「壬癸」2 字被过滤）
    expect(segs).toEqual(['甲乙丙丁戊己庚辛']);
  });

  it('锁2：全域扫描规模下限（377 文件 / ≥50 条引号段）', () => {
    const r = auditBaziSources(CORPUS);
    expect(r.files).toBeGreaterThanOrEqual(370);
    expect(r.checked).toBeGreaterThanOrEqual(50);
  });

  it('锁3：未解释引用必须为 0（伪造引用闸门）', () => {
    const r = auditBaziSources(CORPUS);
    expect(r.unexplained, JSON.stringify(r.unexplained.slice(0, 5))).toHaveLength(0);
  });

  it('锁4：TRIAGE 每一条裁定都带理由（≥8 字），防白名单空置', () => {
    for (const [k, v] of Object.entries(TRIAGE)) {
      expect(k.length).toBeGreaterThanOrEqual(4);
      expect(String(v).length).toBeGreaterThanOrEqual(8);
    }
  });
});
