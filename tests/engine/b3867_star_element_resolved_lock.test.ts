/**
 * B3867 — 星曜五行三处：`两侧各自 || "木"` ⇒ 缺数据判「同气/同/平行调和」
 *
 * 第五批同类（B3863–B3866 之后）。三处：
 * ①`lifecycle_engine.ts`：`FIVE_ELEMENTS[流年干] || "木"` 与日主比 ⇒ 判「同气」**+3**；
 * ②`processor_natal.ts`：两颗星 `STAR_ELEMENTS_MAP[..] || "木"` ⇒ `elA === elB` ⇒ relationType「平行调和」；
 * ③`star_conjunction.ts`：两星 `STAR_ELEMENT[..] || "木"` ⇒ 补「同气」到描述里。
 * 现统一先判 `*Resolved`，缺数据写「未知/无法判定」，不再落成一个具体结论。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { FALLBACK_CMP_BASELINE_EXPECTED, FALLBACK_CMP_BASELINE_SOURCE } from '../fixtures/fallback_cmp_baseline';

const LIFE = fs.readFileSync('src/engine/lifecycle_engine.ts', 'utf8');
const PROC = fs.readFileSync('src/engine/processor_natal.ts', 'utf8');
const CONJ = fs.readFileSync('src/engine/star_conjunction.ts', 'utf8');

describe('B3867 星曜五行缺数据不产生结论', () => {
  it('锁1：lifecycle 流年干/日主五行先判可解析，未解析不判「同气 +3」', () => {
    expect(LIFE).toContain('const ganElResolved = !!dayGanElRaw && !!yearGanElRaw;');
    expect(LIFE).toContain('} else if (ganElResolved && yearGanEl === dayGanEl) {');
  });

  it('锁2：processor_natal 缺数据时 elementRel = "未知"（不再落「同」）', () => {
    expect(PROC).toContain('if (!elARaw || !elBRaw) elementRel = "未知";');
    const i = PROC.indexOf('if (!elARaw || !elBRaw) elementRel = "未知";');
    const j = PROC.indexOf('else if (elA === elB) elementRel = "同";', i);
    expect(j).toBeGreaterThan(i); // 未知分支必须排在"同"之前
  });

  it('锁3：star_conjunction 缺数据时五行关系写「无法判定」', () => {
    expect(CONJ).toContain('const elResolved = !!el1Raw && !!el2Raw;');
    expect(CONJ).toContain('const elRel = !elResolved ? "无法判定（星曜五行未解析）"');
  });

  it('锁4：棘轮基线随之降到 10', () => {
    const gate = fs.readFileSync('scripts/audit_fallback_comparisons.mjs', 'utf8');
    expect(gate).toContain(FALLBACK_CMP_BASELINE_SOURCE);
    expect(gate).toContain('B3867');
  });
});
