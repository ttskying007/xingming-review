/**
 * B4486 —— 把 **六爻 / 皇极** 接进"九系论证"的**最小可行**形态：**时序旁证**（不挂域、不改分）
 *
 * 为什么要这样接（方案 A，见 `docs/六爻皇极域级口径方案_20261116.md`）：
 *  · 六爻 `liuyaoChart` 只有卦面（卦名/变卦/世应/卦宫），**没有按爻六亲与用神** ⇒ 无法诚实地给出"财运/婚姻…"结论；
 *  · 皇极 `huangjiBaziIntegration` 是**整盘契合**（值年卦五行 × 八字用神 + matchScore + advice），**没有域切线**。
 * 若硬映射到五域，就是编造（本仓红线）。所以这两系只作为**整体时序旁证**：
 *   `crossSystemReport.temporalEvidence = [{ system, verdict, basis[], scoring:'not-scored' }]`，
 *   **不挂在任何 domain 上**，也不进一致性矩阵/评分。
 *
 * 判据（由锁 `b4486` 覆盖）：文本只由**源字段**拼接（搬运不编造）；缺字段 ⇒ 不产出；不许进 `domains`。
 */

export interface TemporalEvidence {
  system: '六爻' | '皇极';
  /** 一句话结论（只由源字段拼成） */
  verdict: string;
  /** 依据（源字段原文片段，最多 3 条） */
  basis: string[];
  /** 语义位置：整体时序参考，不对应具体领域 */
  scope: 'temporal-only';
  scoring: 'not-scored';
}

interface LiuyaoLike {
  hexagram?: { name?: string; palace?: string; element?: string } | string | null;
  bianHexagram?: { name?: string } | string | null;
  summary?: string | null;
  shiYao?: number | null;
  yingYao?: number | null;
  guaGong?: string | null;
}

interface HuangjiBaziLike {
  hexagramName?: string | null;
  hexagramElement?: string | null;
  baziYongShen?: string | null;
  elementMatch?: string | null;
  matchScore?: number | null;
  overallFortune?: string | null;
  advice?: string | null;
  dataSufficient?: boolean;
}

const nameOf = (g: unknown): string => {
  if (!g) return '';
  if (typeof g === 'string') return g;
  const o = g as { name?: unknown };
  return typeof o.name === 'string' ? o.name : '';
};

/** 六爻旁证：卦名/变卦/世应/卦宫（**不做**用神推断，因为没有用神数据） */
export function liuyaoTemporalEvidence(chart: LiuyaoLike | null | undefined): TemporalEvidence | null {
  if (!chart) return null;
  const gua = nameOf(chart.hexagram);
  if (!gua) return null;
  const bian = nameOf(chart.bianHexagram);
  /**
   * B4486b —— 三处修正（真机暴露）：
   *  ① `summary` 是**多行**文本（含世应/动爻/卦辞）⇒ 只取**首行**、截断 60 字（否则版面被挤爆且重复表达世应）；
   *  ② `shiYao/yingYao` 是 **0 基下标**（实测 `shiYao=1` 而 summary 写"世爻：第2爻"）⇒ 展示时 **+1**；
   *  ③ 卦宫已在 summary 首行里出现（"（巽宫，木宫）"），不再重复追加。
   */
  const raw = typeof chart.summary === 'string' ? chart.summary : '';
  const firstLine = raw.split(String.fromCharCode(10))[0].replace(String.fromCharCode(13), ' ').trim();
  const basis: string[] = [];
  if (firstLine) basis.push(firstLine.length > 60 ? `${firstLine.slice(0, 60)}…` : firstLine);
  if (bian) basis.push(`变卦：${bian}`);
  if (typeof chart.shiYao === 'number' && typeof chart.yingYao === 'number') {
    basis.push(`世第${chart.shiYao + 1}爻／应第${chart.yingYao + 1}爻`);
  }
  return {
    system: '六爻',
    verdict: `本卦「${gua}」${bian ? `之「${bian}」` : ''}——整体卦象参考，不对应具体领域`,
    basis: basis.slice(0, 3),
    scope: 'temporal-only',
    scoring: 'not-scored',
  };
}

/** 皇极旁证：值年卦五行 × 八字用神（整盘契合，不切域） */
export function huangjiTemporalEvidence(integration: HuangjiBaziLike | null | undefined): TemporalEvidence | null {
  if (!integration) return null;
  const hex = String(integration.hexagramName ?? '').trim();
  if (!hex) return null;
  // 数据不足时也不产出"结论"（gap 不能伪装成契合）
  if (integration.dataSufficient === false) return null;
  const el = String(integration.hexagramElement ?? '').trim();
  const yong = String(integration.baziYongShen ?? '').trim();
  const match = String(integration.elementMatch ?? '').trim();
  const score = typeof integration.matchScore === 'number' && Number.isFinite(integration.matchScore)
    ? `契合 ${integration.matchScore}` : '';
  const basis: string[] = [];
  const head = [el && `卦五行「${el}」`, yong && `八字用神「${yong}」`, match && `关系：${match}`, score]
    .filter(Boolean).join(' ');
  if (head) basis.push(head);
  if (integration.overallFortune) basis.push(String(integration.overallFortune).slice(0, 60));
  if (integration.advice) basis.push(String(integration.advice).slice(0, 60));
  return {
    system: '皇极',
    verdict: `值年卦「${hex}」——整体时序参考，不对应具体领域`,
    basis: basis.slice(0, 3),
    scope: 'temporal-only',
    scoring: 'not-scored',
  };
}

/** 汇总（顺序：皇极 → 六爻；缺哪个跳过哪个，不编造） */
export function buildTemporalEvidence(deps: {
  liuyao?: LiuyaoLike | null;
  huangjiBazi?: HuangjiBaziLike | null;
}): TemporalEvidence[] {
  return [huangjiTemporalEvidence(deps.huangjiBazi), liuyaoTemporalEvidence(deps.liuyao)]
    .filter((x): x is TemporalEvidence => !!x);
}
