/**
 * B4477 —— 域级论证补**引文锚**（`domains[*].evidenceRefs`，只搬运不编造）
 *
 * 现场（真机 1990-05-12）：域内本已命中条文摘要（`tieban.jiazeClauses` / `shaozi.sanMingClauses`，
 * `{id,text,confidence,domain}`）：婚姻 铁板 2 / 邵子 5、事业 铁板 5、六亲 铁板 5 / 邵子 5；
 * 而 `domains[*]` 只给一句结论，**没有一条能落到具体条文 ID 上** —— "论证不够"的可核对性缺口。
 *
 * 处置：整理成 `evidenceRefs`（最多 2 条：置信度降序、同 id 去重、原文截断 80 字；无条文 ⇒ 不产出）。
 *
 * 判据：①排序/去重/截断；②无 id 或无正文的条目**不算锚**（丢）；③**反证**：产出文本必须是原文的子串（不许拼）；
 * ④端到端：婚姻/事业/六亲 有锚且 id 与域内条文一致，财运/健康 该盘无条文 ⇒ 不产出；⑤UI 渲染"论证依据"。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { buildDomainEvidenceRefs, truncateClause } from '../../src/engine/cross_system/domain_evidence_refs';
import { compileFullReport } from '../../src/engine/processor';

const SECTION = fs.readFileSync('src/components/report/sections/ConclusionSection.tsx', 'utf8');

const long = 'x'.repeat(120);
const domain = {
  tieban: { jiazeClauses: [
    { id: 11, text: '铁板甲', confidence: 0.65, domain: 'destiny' },
    { id: 12, text: '铁板乙', confidence: 0.95, domain: 'destiny' },
    { id: 11, text: '铁板甲（重复）', confidence: 0.9, domain: 'destiny' },
    { text: '无 ID 的条文', confidence: 0.99 },
    { id: 13, text: '   ', confidence: 0.99 },
  ] },
  shaozi: { sanMingClauses: [
    { id: 21, text: '邵子甲', confidence: 0.9, domain: 'destiny' },
    { id: 22, text: long, confidence: 0.8 },
  ] },
};

describe('B4477 域级引文锚', () => {
  it('① 置信度降序、同 id 去重、最多 2 条', () => {
    const refs = buildDomainEvidenceRefs(domain);
    expect(refs).toHaveLength(2);
    expect(refs[0]).toMatchObject({ system: '铁板', clauseId: 12, text: '铁板乙', confidence: 0.95 });
    /**
     * 去重策略：**同 id 保留置信度最高的那一份**（先排序后去重）。
     * 因此 #11 的第二份（0.9、文本"铁板甲（重复）"）胜出，排第二；邵子#21（0.9）因截断到 2 条被挤掉。
     */
    expect(refs[1]).toMatchObject({ system: '铁板', clauseId: 11, confidence: 0.9 });
    const ids = refs.map((r) => `${r.system}#${r.clauseId}`);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('② 无 id / 无正文不算锚；截断 80 字', () => {
    const refs = buildDomainEvidenceRefs({ tieban: { jiazeClauses: [{ text: '无 ID', confidence: 1 }] }, shaozi: null });
    expect(refs).toEqual([]);
    expect(truncateClause(long)).toBe(`${'x'.repeat(80)}…`);
    expect(truncateClause('  a   b  ')).toBe('a b');
    expect(buildDomainEvidenceRefs(null)).toEqual([]);
  });

  it('③ 反证：产出文本必须是原文子串（不许拼接/改写）', () => {
    const refs = buildDomainEvidenceRefs(domain);
    const originals = [...domain.tieban.jiazeClauses, ...domain.shaozi.sanMingClauses].map((c) => String(c.text ?? '').trim());
    for (const r of refs) {
      const bare = r.text.replace(/…$/, '');
      expect(originals.some((o) => o.includes(bare))).toBe(true);
    }
  });

  it('④ 端到端：有线下的域带锚（id 与域内条文一致），无线下的域不产出', () => {
    const rep = compileFullReport('1990-05-12T10:30:00', 116.4, 39.9, {}, '+08:00', 'male') as unknown as {
      crossSystemReport?: { domains?: Array<{ domain: string; tieban?: { jiazeClauses?: Array<{ id: number }> }; shaozi?: { sanMingClauses?: Array<{ id: number }> }; evidenceRefs?: Array<{ system: string; clauseId: number }> }> };
    };
    const ds = rep.crossSystemReport!.domains!;
    const withClauses = ds.filter((d) => (d.tieban?.jiazeClauses?.length ?? 0) + (d.shaozi?.sanMingClauses?.length ?? 0) > 0);
    expect(withClauses.length).toBeGreaterThanOrEqual(2);
    for (const d of withClauses) {
      expect(Array.isArray(d.evidenceRefs)).toBe(true);
      const ids = new Set([
        ...(d.tieban?.jiazeClauses ?? []).map((c) => `铁板#${c.id}`),
        ...(d.shaozi?.sanMingClauses ?? []).map((c) => `邵子#${c.id}`),
      ]);
      for (const r of d.evidenceRefs!) expect(ids.has(`${r.system}#${r.clauseId}`)).toBe(true);
    }
    // 无条文的域：不产出（不许编造）
    for (const d of ds.filter((x) => (x.tieban?.jiazeClauses?.length ?? 0) + (x.shaozi?.sanMingClauses?.length ?? 0) === 0)) {
      expect(d.evidenceRefs).toBeUndefined();
    }
  }, 120000);

  it('⑤ UI：结论区渲染"论证依据（条文 ID 可核对）"', () => {
    expect(SECTION).toContain('evidenceRefs');
    expect(SECTION).toContain('论证依据（条文 ID 可核对）');
    expect(SECTION).toContain('r.system}');
  });
});
