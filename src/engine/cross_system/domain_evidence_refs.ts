/**
 * B4477 —— 「域级论证」缺**可核对的引文锚**（`domains[*]` 只有结论与分数）
 *
 * 用户反馈「…九大体系相关推算论证仍然不够」。前两批补了字段（B4474）与旁证（B4475）、修了量纲（B4476），
 * 但每个域的结论仍只有一句"某某系统怎么看"，**没有一条能落到具体条文 ID 上**。
 *
 * 现状（真机 1990-05-12）：域内本就有条文摘要 —— `domains[*].tieban.jiazeClauses` 与
 * `domains[*].shaozi.sanMingClauses`（`{id,text,confidence,domain}`，来自引擎已命中的条文）。
 * 例如：婚姻 铁板 2 条 / 邵子 5 条；事业 铁板 5 条；六亲 铁板 5 条 / 邵子 5 条；财运、健康 该盘为 0。
 *
 * 处置：把它们整理成 `domains[*].evidenceRefs`（**只搬运，不编造**）：
 *   · 只取 `confidence` 最高的至多 2 条（铁板 + 邵子合并排序，同 id 去重）；
 *   · 文本截断 80 字（界面上够核对，又不撑爆报告）；
 *   · 没有条文 ⇒ **空数组**（不许用"某某古籍云"这类无 ID 的假锚）。
 */

export interface DomainEvidenceRef {
  /** 体系（本仓只有这两系带条文 ID） */
  system: '铁板' | '邵子';
  /** 条文 ID（可在条文库中检索核对） */
  clauseId: number;
  /** 条文原文（截断 ≤80 字） */
  text: string;
  /** 条文置信度（引擎原值） */
  confidence: number;
  /** 引擎给出的条文域标签（如 `destiny`/`annual`，不是跨体系域） */
  clauseDomain?: string;
}

interface ClauseLike {
  id?: number;
  text?: string;
  confidence?: number;
  domain?: string;
}

interface DomainLike {
  tieban?: { jiazeClauses?: ClauseLike[] } | null;
  shaozi?: { sanMingClauses?: ClauseLike[] } | null;
}

/** 截断（按字符，避免把「…」截成半个字） */
export function truncateClause(text: unknown, max = 80): string {
  const s = String(text ?? '').replace(/\s+/g, ' ').trim();
  if (s.length <= max) return s;
  return `${s.slice(0, max)}…`;
}

/**
 * 组装某域的引文锚（最多 2 条）。`now` 无副作用、纯函数，便于单测。
 */
export function buildDomainEvidenceRefs(domain: DomainLike | null | undefined, max = 2): DomainEvidenceRef[] {
  if (!domain || max <= 0) return [];
  const rows: DomainEvidenceRef[] = [];
  const push = (system: DomainEvidenceRef['system'], list?: ClauseLike[]) => {
    for (const c of list ?? []) {
      const id = typeof c?.id === 'number' && Number.isFinite(c.id) ? c.id : null;
      const text = truncateClause(c?.text);
      if (id === null || !text) continue;         // 没有 ID 或没有正文 ⇒ 不算"锚"
      rows.push({
        system,
        clauseId: id,
        text,
        confidence: typeof c?.confidence === 'number' && Number.isFinite(c.confidence) ? c.confidence : 0,
        ...(c?.domain ? { clauseDomain: String(c.domain) } : {}),
      });
    }
  };
  push('铁板', domain.tieban?.jiazeClauses);
  push('邵子', domain.shaozi?.sanMingClauses);

  // 按置信度降序（同分保持原顺序 = 体系内先铁板后邵子，稳定），同 id 去重
  const seen = new Set<string>();
  return rows
    .map((r, i) => ({ r, i }))
    .sort((a, b) => (b.r.confidence - a.r.confidence) || (a.i - b.i))
    .map(({ r }) => r)
    .filter((r) => {
      const k = `${r.system}#${r.clauseId}`;
      if (seen.has(k)) return false;
      seen.add(k);
      return true;
    })
    .slice(0, max);
}
