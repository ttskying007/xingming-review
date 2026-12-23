/**
 * 条文 ID 区间校验（B4273）
 *
 * 背景：本 App 的命书正文由 LLM 生成（`PROMPT_ROLE / LOGIC_DETAILED / STEP_*`），
 * 提示词里已写明铁板/邵子的**条文 ID 区间**，但**客户端从不校验**模型实际写出的 ID ——
 * 模型完全可以写出"铁板条文 4200"（该段属别域）而界面照常漂亮渲染。
 *
 * 本模块把"区间"变成可执行的判据：
 *   - 区间常量与主引擎一致（铁板六亲 1001-1256/1400-1655/1800-2055/2200-2455/2600-2855，
 *     命运 3000-7998，流年 8000-11998；邵子流年 3159-3670，六亲/命运 4183-7254）；
 *   - 从正文里抽出形如 `铁板ID:1234` / `邵子ID:5200` / `[ID:3670]` 的编号；
 *   - 越界即列入 `invalid`，由 UI 显示"可能为模型幻觉"提示。
 *
 * 诚实边界：只做**区间**校验，不校验"该 ID 是否真的存在/内容是否对得上"（那需要条文库，App 端没有）。
 */

export interface IdRange {
  name: string;
  lo: number;
  hi: number;
}

/** 铁板条文区间（与 `src/engine/tieban/tieban_clause_index.ts` 的域实测 min/max 一致） */
export const TIEBAN_RANGES: IdRange[] = [
  { name: '铁板·父', lo: 1001, hi: 1256 },
  { name: '铁板·母', lo: 1400, hi: 1655 },
  { name: '铁板·配偶', lo: 1800, hi: 2055 },
  { name: '铁板·子女', lo: 2200, hi: 2455 },
  { name: '铁板·手足', lo: 2600, hi: 2855 },
  { name: '铁板·命运', lo: 3000, hi: 7998 },
  { name: '铁板·流年', lo: 8000, hi: 11998 },
];

/** 邵子条文区间（与 `shaozi_engine.ts` 的 KINSHIP/DESTINY idRange 与流年 3159–3670 一致） */
export const SHAOZI_RANGES: IdRange[] = [
  { name: '邵子·流年', lo: 3159, hi: 3670 },
  { name: '邵子·六亲命运', lo: 4183, hi: 7254 },
];

export interface ClauseIdHit {
  /** 原文片段（用于在正文里定位） */
  raw: string;
  id: number;
  /** 体系（由前缀判定，判定不出则为 unknown） */
  system: 'tieban' | 'shaozi' | 'unknown';
}

export interface ClauseIdAudit {
  /** 抽到的 ID 条数 */
  total: number;
  /** 越界条目（附原因） */
  invalid: Array<ClauseIdHit & { reason: string }>;
  /** 全部命中的原始 ID（调试用） */
  hits: ClauseIdHit[];
}

function inRanges(id: number, ranges: IdRange[]): boolean {
  return ranges.some((r) => id >= r.lo && id <= r.hi);
}

/** 抽取正文里的条文 ID（三种常见写法） */
export function extractClauseIds(text: string): ClauseIdHit[] {
  const out: ClauseIdHit[] = [];
  if (!text) return out;
  // ① 铁板ID:1234 / 铁板 ID：1234
  for (const m of text.matchAll(/铁板\s*ID\s*[:：]\s*(\d{3,5})/g)) {
    out.push({ raw: m[0], id: Number(m[1]), system: 'tieban' });
  }
  // ② 邵子ID:5200
  for (const m of text.matchAll(/邵子\s*ID\s*[:：]\s*(\d{3,5})/g)) {
    out.push({ raw: m[0], id: Number(m[1]), system: 'shaozi' });
  }
  // ③ [ID:3670] / ID 3670（无体系前缀）
  for (const m of text.matchAll(/\[\s*ID\s*[:：]\s*(\d{3,5})\s*\]/g)) {
    out.push({ raw: m[0], id: Number(m[1]), system: 'unknown' });
  }
  return out;
}

/** 区间审计：越界即 invalid（区分体系；unknown 只要求落在任一合法区间内） */
export function auditClauseIds(text: string): ClauseIdAudit {
  const hits = extractClauseIds(text);
  const invalid: Array<ClauseIdHit & { reason: string }> = [];
  for (const h of hits) {
    if (h.system === 'tieban') {
      if (!inRanges(h.id, TIEBAN_RANGES)) {
        invalid.push({ ...h, reason: `铁板条文 ID ${h.id} 不在 1001-2855 / 3000-7998 / 8000-11998 任何区间` });
      }
    } else if (h.system === 'shaozi') {
      if (!inRanges(h.id, SHAOZI_RANGES)) {
        invalid.push({ ...h, reason: `邵子条文 ID ${h.id} 不在 3159-3670 / 4183-7254 任何区间` });
      }
    } else if (!inRanges(h.id, [...TIEBAN_RANGES, ...SHAOZI_RANGES])) {
      invalid.push({ ...h, reason: `条文 ID ${h.id} 不落在铁板/邵子任一合法区间` });
    }
  }
  return { total: hits.length, invalid, hits };
}
