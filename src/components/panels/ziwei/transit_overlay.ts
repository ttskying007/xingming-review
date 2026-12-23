/**
 * B4502 —— 紫微「流年/流月叠宫 + 流曜 + 三组十二神」的**展示层**（此前引擎算了、前端没人读）
 *
 * 起因（用户反馈 + B4501 审计）：`audit:nested-fields` 实测 **22 个二层键前端无读者**，
 * 其中 `ziweiTransit` 一家占 **16 个**：
 * ```
 * liunianOverlay.transitPalace / transitPalaceName / combinedStars      （流年落宫 + 合并星曜）
 * liuyueOverlay.transitPalace / transitPalaceName / combinedStars       （流月落宫）
 * liunianLiuYao.liuLuan / liuXi / liuMa                                 （流鸾/流喜/流马）
 * liunianBoshi.伏兵 / 官府 ｜ liunianSuiqian.官符 ｜ liunianJiangqian.攀鞍  （三组十二神）
 * ```
 * 这些正是"流年到底落在哪个宫、那一宫现在叠了什么星"的答案 —— 引擎有，屏幕没有。
 *
 * 本模块只做**纯取值/排版**（不改任何判据、不参与评分），便于逐项锁。
 */

export interface PalaceLike {
  index?: number;
  name?: string;
  dizhi?: string;
}

export interface TransitOverlayLike {
  natalPalace?: number;
  daxianPalace?: number;
  transitPalace?: number;
  natalPalaceName?: string;
  daxianPalaceName?: string;
  transitPalaceName?: string;
  combinedStars?: { main?: string[]; aux?: string[]; sha?: string[]; sihua?: string[] };
  assessment?: string;
  description?: string;
}

/** 流曜的显示名（引擎键名 → 中文） */
export const LIUYAO_LABELS: Record<string, string> = {
  liuLu: '流禄',
  liuYang: '流羊',
  liuTuo: '流陀',
  liuChang: '流昌',
  liuQu: '流曲',
  liuKui: '流魁',
  liuYue: '流钺',
  liuLuan: '流鸾',
  liuXi: '流喜',
  liuMa: '流马',
};

/** 三组十二神（引擎按 12 宫给出 name→index 映射） */
export const TWELVE_GOD_GROUPS: Array<{ key: 'liunianBoshi' | 'liunianSuiqian' | 'liunianJiangqian'; label: string }> = [
  { key: 'liunianBoshi', label: '博士十二神' },
  { key: 'liunianSuiqian', label: '岁前十二神' },
  { key: 'liunianJiangqian', label: '将前十二神' },
];

const palaceLabel = (palaces: PalaceLike[], idx: number | undefined): string => {
  if (typeof idx !== 'number' || idx < 0) return '—';
  // 先按 `index` 精确匹配（真实 `ziweiChart.palaces` 已按 index 排好，但外部传入/裁剪过的数组可能不是）
  const p = palaces.find((x) => x.index === idx) ?? palaces[idx];
  if (!p) return `第${idx + 1}宫`;
  return `${p.name ?? ''}${p.dizhi ? `（${p.dizhi}）` : ''}` || `第${idx + 1}宫`;
};

/** 三层叠加（本命 / 大限 / 流年或流月）→ 可渲染结构 */
export function describeTransitOverlay(overlay: TransitOverlayLike | undefined, palaces: PalaceLike[]) {
  if (!overlay) return null;
  const layers = [
    { label: '本命', palaceName: overlay.natalPalaceName ?? palaceLabel(palaces, overlay.natalPalace), palaceIndex: overlay.natalPalace },
    { label: '大限', palaceName: overlay.daxianPalaceName ?? palaceLabel(palaces, overlay.daxianPalace), palaceIndex: overlay.daxianPalace },
    { label: '流年', palaceName: overlay.transitPalaceName ?? palaceLabel(palaces, overlay.transitPalace), palaceIndex: overlay.transitPalace },
  ];
  const cs = overlay.combinedStars ?? {};
  const chips = {
    main: cs.main ?? [],
    aux: cs.aux ?? [],
    sha: cs.sha ?? [],
    sihua: cs.sihua ?? [],
  };
  const hasStars = chips.main.length + chips.aux.length + chips.sha.length + chips.sihua.length > 0;
  return { layers, chips, hasStars, assessment: overlay.assessment ?? null, description: overlay.description ?? null };
}

/** 流曜十星 → 宫位（按引擎给的 index） */
export function liuYaoRows(liuYao: Record<string, number> | undefined, palaces: PalaceLike[]) {
  if (!liuYao) return [];
  return Object.entries(LIUYAO_LABELS)
    .map(([k, label]) => ({ key: k, label, palaceIndex: liuYao[k], palace: palaceLabel(palaces, liuYao[k]) }))
    .filter((r) => typeof r.palaceIndex === 'number');
}

/** 三组十二神 → 每组的「神名 @ 宫位」列表（按引擎给的 index） */
export function twelveGodRows(transit: Record<string, unknown> | undefined, palaces: PalaceLike[]) {
  if (!transit) return [];
  return TWELVE_GOD_GROUPS.map(({ key, label }) => {
    const map = transit[key] as Record<string, number> | undefined;
    if (!map || typeof map !== 'object') return { key, label, rows: [] as Array<{ god: string; palace: string }> };
    const rows = Object.entries(map)
      .sort((a, b) => (a[1] ?? 0) - (b[1] ?? 0))
      .map(([god, idx]) => ({ god, palace: palaceLabel(palaces, idx) }));
    return { key, label, rows };
  }).filter((g) => g.rows.length > 0);
}

/** 借星（空宫借对宫）摘要 */
/**
 * B5638 —— **借对宫（借星安宫）的推导展开**（用户 P2 点名："平台上如果能把借对宫的推导过程展开，用户会觉得专业"）。
 *
 * 现场 bug：引擎输出的 `borrowStarResult` 是
 *   `{ borrowResults: { [宫index]: { isBorrowed, palaceName, duigongName, borrowedStars:[{starName, originalBrightness, borrowedBrightness, powerRatio}] } }, emptyPalaceCount, borrowedPalaces: number[] }`
 * 而这里原来按 `borrowedPalaces: [{palaceName,duigongName,borrowedStars}]` **对象数组**去读 ⇒
 * 拿到的是 `[7, 9]`（索引）⇒ 每格都是「— ← 借 —：无」。**读对字段**后才真正展开推导。
 */
export function describeBorrowStar(borrow: unknown) {
  const b = borrow as
    | {
      emptyPalaceCount?: number;
      borrowedPalaces?: number[] | Array<{ palaceName?: string; duigongName?: string; borrowedStars?: Array<{ starName?: string; powerRatio?: number }> }>;
      borrowResults?: Record<string, {
        isBorrowed?: boolean;
        palaceName?: string;
        duigongName?: string;
        borrowedStars?: Array<{ starName?: string; powerRatio?: number; originalBrightness?: string; borrowedBrightness?: string }>;
      }>;
    }
    | undefined;
  if (!b) return null;

  // ① 新形态：borrowResults 映射（引擎实际输出）
  const results = b.borrowResults;
  if (results && typeof results === 'object') {
    const list = Object.values(results)
      .filter((p) => p?.isBorrowed)
      .map((p) => ({
        palaceName: p.palaceName ?? '—',
        duigongName: p.duigongName ?? '—',
        stars: (p.borrowedStars ?? []).map((s) => ({
          name: s.starName ?? '—',
          powerRatio: s.powerRatio ?? null,
          brightness: s.originalBrightness || s.borrowedBrightness
            ? `${s.originalBrightness ?? '—'}→${s.borrowedBrightness ?? '—'}`
            : null,
        })),
      }));
    return { emptyPalaceCount: b.emptyPalaceCount ?? list.length, list };
  }

  // ② 旧形态兜底（历史上 UI/夹具用过的对象数组）
  const arr = Array.isArray(b.borrowedPalaces) ? b.borrowedPalaces : [];
  const list = arr
    .filter((p): p is { palaceName?: string; duigongName?: string; borrowedStars?: Array<{ starName?: string; powerRatio?: number }> } => typeof p === 'object' && p !== null)
    .map((p) => ({
      palaceName: p.palaceName ?? '—',
      duigongName: p.duigongName ?? '—',
      stars: (p.borrowedStars ?? []).map((s) => ({ name: s.starName ?? '—', powerRatio: s.powerRatio ?? null, brightness: null })),
    }));
  return { emptyPalaceCount: b.emptyPalaceCount ?? list.length, list };
}
