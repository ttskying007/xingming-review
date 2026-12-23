/**
 * B4211 — OSM **部分失败**不许冒充「道路/水体全挂」（用户可见文案的主语必须与事实一致）
 *
 * ## 起点（真实请求暴露）
 *
 * 2026-11-10 实测 `POST /api/fengshui/yin`（南京紫金山，16.7s）：
 * ```
 * osmDegraded: true, osmDegradedDetail: "桥塔"
 * waterFeaturesList 17 条、osmRoads 12 条      ← 道路和水体**都拿到了**
 * ```
 * 而报告第一条建议写的是：
 * > ⚠ 道路/水体数据获取失败（桥塔，已自动重试与扩半径仍失败…），路冲/反弓等外煞未参与评分，
 * > 降级为纯 DEM 分析。**注意：本次综合分可能偏高**（形煞类扣分项未参与）…
 *
 * 三处与事实不符：
 * 1. **主语错**：失败的是「桥塔」，不是「道路/水体」（B3857「原因说错」同族）；
 * 2. **后果错**：道路已取到 ⇒ 路冲/割脚/反弓（路）**照常参与评分**；
 * 3. **范围错**：`B4086` 的「综合分可能偏高」是为**全失败**标定的，套到部分失败上会
 *    让用户去怀疑一个本来已经扣过分的分数。
 *
 * ## 处置
 *
 * 把「哪些部件失败 → 哪些判据没参与 → 分数是否可能偏高」做成**纯函数**（本模块），
 * 引擎与面板都从这里取口径 —— 三处文案不再各写一遍（B3922「修一处漏一处」的教训）。
 *
 * 判据：**只有"扣分类判据确实没参与"才允许说"分数可能偏高"**，
 * 而且要说清是**哪一类**（桥塔类 / 路类 / 水形类），不是笼统的"形煞类"。
 */

/** 会失败的 OSM 部件（与引擎 `failedParts` 用词一致） */
export type OsmFailedPart = '水体' | '道路' | '桥塔' | '建筑';

export interface OsmDegradationNotice {
  /** 确认失败的部件（'全部' 展开为三类；未知词进 unresolved） */
  failedParts: OsmFailedPart[];
  /** 未能归类的失败词（'补拉失败' / '网络' / 未知）——**不能**据此声称"数据完整" */
  unresolvedReasons: string[];
  /** 受影响的判据（人类可读短名，供面板/建议拼句） */
  affectedCriteria: string[];
  /** 仍然完好的部件 → 已参与评分的判据（用于「照常参与」的正面说明） */
  unaffectedCriteria: string[];
  /** 综合分是否**可能**偏高（只有扣分类判据确实未参与才为 true） */
  scoreMayBeInflated: boolean;
  /** 是否属于"全部失败"（此时才适用"降级为纯 DEM 分析"的强措辞） */
  allFailed: boolean;
  /** 一句话建议（面板/报告共用） */
  note: string;
}

/**
 * **"全部失败"判定的规范集**：只有这三类（与引擎的 `failedParts` 主项一致）。
 *
 * B4237 注意：`建筑` **不属于这里** —— 它是 `桥塔` 查询的**子部件**（同一条 ql 里的 building 子查询）。
 * 桥塔组的降级重试只舍建筑时，桥/塔/铁路仍在 ⇒ 不能据此判"全部失败"，
 * 也不能把 `'全部'` 展开成四类（否则 B4211 的"全失败强警告"会悄悄失效）。
 */
const ALL_PARTS: OsmFailedPart[] = ['水体', '道路', '桥塔'];
/** 允许出现的部件全集（含子部件 `建筑`）——只用于解析与排序 */
const KNOWN_PARTS: OsmFailedPart[] = ['水体', '道路', '桥塔', '建筑'];

/** 部件 → 依赖它的判据（扣分类为主）。措辞要与报告里实际出现的判据一致。 */
const PART_CRITERIA: Record<OsmFailedPart, string[]> = {
  水体: ['水形（水反弓/环抱/直冲/横水/水交则龙止）', '割脚水', '水口砂'],
  道路: ['路冲', '道路割脚', '反弓（路）'],
  桥塔: ['桥煞/塔煞', '铁路等地物形煞'],
  建筑: ['高建筑逼压/尖射'],
};

export function parseOsmFailedParts(detail: string | null | undefined): {
  failedParts: OsmFailedPart[];
  unresolvedReasons: string[];
} {
  const raw = String(detail ?? '').split(/[/、,，\s]+/).map((s) => s.trim()).filter(Boolean);
  const failedParts = new Set<OsmFailedPart>();
  const unresolvedReasons: string[] = [];
  for (const token of raw) {
    if (token === '全部') { ALL_PARTS.forEach((p) => failedParts.add(p)); continue; }
    if ((KNOWN_PARTS as string[]).includes(token)) { failedParts.add(token as OsmFailedPart); continue; }
    unresolvedReasons.push(token);
  }
  return { failedParts: KNOWN_PARTS.filter((p) => failedParts.has(p)), unresolvedReasons };
}

/**
 * @param detail 引擎的 `osmDegradedDetail`（如 `'桥塔'`、`'道路/桥塔'`、`'全部'`、`'补拉失败'`）
 * @param degraded 引擎的 `osmDegraded`；为 `false`/`undefined` 时返回"无降级"通知
 */
export function describeOsmDegradation(
  detail: string | null | undefined,
  degraded?: boolean | null,
): OsmDegradationNotice {
  const { failedParts, unresolvedReasons } = parseOsmFailedParts(detail);
  // 只有 `degraded === true` 才算降级（`undefined` = 旧报告字段缺失，不许臆断成失败）
  const active = degraded === true;
  if (!active) {
    return {
      failedParts: [],
      unresolvedReasons: [],
      affectedCriteria: [],
      unaffectedCriteria: ALL_PARTS.flatMap((p) => PART_CRITERIA[p]),
      scoreMayBeInflated: false,
      allFailed: false,
      note: '',
    };
  }

  /**
   * `unresolvedReasons`（`'补拉失败'` / `'网络'` / 未知词）意味着**我们不知道哪些部件是干净的**。
   * 保守处置：按"可能全部受影响"计 —— 这与 B3767「降级标记是粘的」同向（宁可更保守）。
   */
  const conservative = unresolvedReasons.length > 0;
  const effFailed = conservative ? KNOWN_PARTS : failedParts;
  // B4237：`allFailed` 只按**规范三类**判（`建筑` 是桥塔的子部件，不影响"是否全挂"）
  const allFailed = ALL_PARTS.every((p) => effFailed.includes(p));
  /**
   * B4237：**全失败时建筑必然也没有**（桥塔那条 ql 里就带着 building 子查询）——
   * 把它补进失败集，否则面板/建议会说"该范围确实无高建筑"（把"没抓到"说成"本来没有"，B3777 同族）。
   */
  const effFailedAll: OsmFailedPart[] = allFailed ? KNOWN_PARTS : effFailed;
  const affectedCriteria = effFailedAll.flatMap((p) => PART_CRITERIA[p]);
  const unaffectedCriteria = KNOWN_PARTS.filter((p) => !effFailedAll.includes(p)).flatMap((p) => PART_CRITERIA[p]);
  const failedLabel = effFailed.join('、');

  let note: string;
  if (allFailed) {
    note = `⚠ OSM 地理要素获取失败（${failedParts.length === 0 ? (unresolvedReasons.join('/') || '网络') : failedLabel}，`
      + '已自动重试与扩半径仍失败；网络或 OSM 服务异常）：道路/水体/桥塔均未参与评分，降级为纯 DEM 分析。'
      + '**注意：本次综合分可能偏高**（形煞类扣分项未参与），建议检查服务端出站通道后重新分析再定案';
  } else {
    note = `⚠ OSM 部分要素获取失败（${failedLabel}，已自动重试仍失败）：`
      + `${affectedCriteria.join('、')}未参与评分。`
      + `**这部分扣分项缺失，综合分可能略偏高**；`
      + (unaffectedCriteria.length > 0 ? `${unaffectedCriteria.join('、')}已取到数据、**照常参与评分**。` : '')
      + '可稍后重试补全（不影响已得出的其余结论）';
  }

  return {
    failedParts: effFailedAll,
    unresolvedReasons,
    affectedCriteria,
    unaffectedCriteria,
    // 三类部件都只喂"扣分类"判据 ⇒ 只要真有部件缺失，分数就有偏高可能（但要说清是哪一类）
    scoreMayBeInflated: effFailed.length > 0,
    allFailed,
    note,
  };
}
