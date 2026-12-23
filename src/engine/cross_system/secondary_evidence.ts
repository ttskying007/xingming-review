/**
 * B4475 —— 跨体系论证只覆盖 5 系：**大定九域 / 奇门用神** 的原生域级结论没进论证层
 *
 * 用户反馈：「…九大体系相关推算论证仍然不够」。
 * 量到的事实：
 *  · `crossSystemReport.domains`（财运/婚姻/事业/健康/六亲）只用 **七政/八字/紫微/铁板/邵子** 五系；
 *  · 但另外两系**本来就有域级原生结论**：
 *      - **大定数九域**：`dadingResult.nine.domains`（9 条，每条 `{name,seat,level,lines}`，
 *        名字是 家 庭·祖业 / 父母 / 兄弟姐妹 / 爱情·婚姻 / 事业 / 官运·功名 / 财运 / 健康·寿元 / 子女·晚运）；
 *      - **奇门用神**：`qimenResult.yongshen`（`questionType` + 用神宫/星/门/神 + `analysis`），
 *        只在"所问事项"与该域一致时才有域级含义。
 *
 * 处置：作为**旁证层**接入（`secondaryEvidence`），并明确 `scoring: 'not-scored'`：
 *   - 不参与一致性矩阵、不改 `overallAgreement`、不改任何分数（补论证 ≠ 改分，B4473 同口径）；
 *   - **不做跨体系换算/臆造**：大定只按"域名字面锚点"映射；奇门只在 `questionType` 命中该域时接入；
 *   - **六爻/皇极暂不接入**：它们的报告面（`liuyaoChart` / `huangjiResult`）没有"该域"的原生口径，
 *     硬映射就是编造（红线）。这条以「`SECONDARY_UNSUPPORTED`」显式登记，供以后有据时再启。
 */

export interface SecondaryEvidence {
  /** 来源体系（用于界面标注"旁证·不计分"） */
  system: '大定数' | '奇门';
  /** 该体系原生的域标签（大定九域名 / 奇门 questionType） */
  sourceDomain: string;
  /** 原生分级（大定 good/bad/mid；奇门无分级 ⇒ null） */
  level: 'good' | 'bad' | 'mid' | null;
  /** 依据行（原生文案，最多保留 2 条，避免膨胀） */
  basis: string[];
  /** 语义位置：只作旁证 */
  scoring: 'not-scored';
  note?: string;
}

/** 跨体系域 → 大定九域名（字面锚点；一个跨体系域可对多个九域，如"六亲"） */
export const DADING_DOMAIN_MAP: Record<string, string[]> = {
  财运: ['财运'],
  婚姻: ['爱情·婚姻'],
  事业: ['事业', '官运·功名'],
  健康: ['健康·寿元'],
  六亲: ['家庭·祖业', '父母', '兄弟姐妹', '子女·晚运'],
};

/** 奇门 `questionType` → 跨体系域（仅这些"事项"与该域同义；`综合` 之类不映射） */
export const QIMEN_QUESTION_TYPE_MAP: Record<string, string> = {
  财运: '财运',
  求财: '财运',
  婚姻: '婚姻',
  感情: '婚姻',
  事业: '事业',
  求职: '事业',
  健康: '健康',
  疾病: '健康',
  六亲: '六亲',
};

/** 已登记"当前不接入"的体系与原因（诚实边界，不是遗漏） */
export const SECONDARY_UNSUPPORTED: Record<string, string> = {
  六爻: '报告面只有卦象/爻位/summary，没有"各域"原生结论；硬映射等于编造',
  皇极: '报告面是值年卦/卦气分/元会运世，没有域级切线（六亲仅有 liuqin 单一维度）',
};

export interface DadingNineLike {
  nine?: { domains?: Array<{ name: string; seat?: string; level?: 'good' | 'bad' | 'mid'; lines?: string[] }> } | null;
}
export interface QimenLike {
  yongshen?: {
    questionType?: string | null;
    /** 引擎里用神落宫是**数字索引**（B4475 实测），这里按 unknown 接收，渲染时 String() */
    yongshenPalace?: unknown;
    yongshenStar?: string | null;
    yongshenDoor?: string | null;
    yongshenGod?: string | null;
    analysis?: string | null;
  } | null;
}

/** 大定九域旁证：按字面锚点取对应域（找不到就**不产出**，不猜） */
export function dadingSecondaryFor(domain: string, dading?: DadingNineLike | null): SecondaryEvidence[] {
  const wanted = DADING_DOMAIN_MAP[domain];
  const list = dading?.nine?.domains;
  if (!wanted || !Array.isArray(list) || list.length === 0) return [];
  const out: SecondaryEvidence[] = [];
  for (const want of wanted) {
    const hit = list.find((d) => String(d?.name ?? '').trim() === want);
    if (!hit) continue;
    out.push({
      system: '大定数',
      sourceDomain: hit.name,
      level: hit.level ?? null,
      basis: (hit.lines ?? []).slice(0, 2).map((s) => String(s)),
      scoring: 'not-scored',
      note: `大定九域·${hit.name}${hit.seat ? `（${hit.seat}）` : ''}；旁证，不参与一致性/评分`,
    });
  }
  return out;
}

/** 奇门用神旁证：**只在所问事项与该域一致时**接入（`综合` 等不映射） */
export function qimenSecondaryFor(domain: string, qimen?: QimenLike | null): SecondaryEvidence[] {
  const y = qimen?.yongshen;
  const qt = String(y?.questionType ?? '').trim();
  if (!y || !qt) return [];
  if (QIMEN_QUESTION_TYPE_MAP[qt] !== domain) return [];
  const bits: string[] = [];
  if (y.analysis) bits.push(String(y.analysis));
  const picks = [y.yongshenPalace, y.yongshenStar, y.yongshenDoor, y.yongshenGod].filter(Boolean).map(String);
  if (picks.length) bits.push(`用神：${picks.join(' ｜ ')}`);
  return [{
    system: '奇门',
    sourceDomain: qt,
    level: null,
    basis: bits.slice(0, 2),
    scoring: 'not-scored',
    note: '奇门用神（所问事项与本节域一致）；旁证，不参与一致性/评分',
  }];
}

/** 汇总：某跨体系域的全部旁证（大定 + 奇门） */
export function secondaryEvidenceFor(
  domain: string,
  deps: { dading?: DadingNineLike | null; qimen?: QimenLike | null } = {},
): SecondaryEvidence[] {
  return [...dadingSecondaryFor(domain, deps.dading), ...qimenSecondaryFor(domain, deps.qimen)];
}
