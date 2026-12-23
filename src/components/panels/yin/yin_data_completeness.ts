/**
 * 阴宅「数据完整性」未产出项清单（B3322 抽离自 YinResultsPanel B2738 内联逻辑）
 *
 * 目的：
 *  - spec⑥「未计算项/前端显示遗漏诚实化」——引擎关键产出为空时逐项列出，不静默缺省；
 *  - 抽为纯函数后可在单测里穷举「全有 / 全无 / 部分」三态，避免内联闭包不可测；
 *  - B3322 新增影像侧四项（建筑覆盖交叉 / 卫星水缘 / 沿岸形态 / 建成区占比），
 *    此前 B3291-B3302 影像能力上线后遗漏了完整性登记。
 */

export interface YinCompletenessInput {
  dragonVeins?: unknown[] | null;
  waterFeatureCount?: number | null;
  osmWaterData?: unknown[] | null;
  osmRoadData?: unknown[] | null;
  osmBridgesData?: unknown[] | null;
  osmTowersData?: unknown[] | null;
  osmRailwaysData?: unknown[] | null;
  osmBuildingsData?: unknown[] | null;
  fourSymbolsData?: unknown | null;
  mingTangData?: unknown | null;
  ancientCriteria?: Record<string, { references?: unknown[] } | undefined> | null;
  dragonClassificationData?: unknown | null;
  /** B3299/B3300：影像建筑覆盖 × OSM 交叉校验 */
  buildingCoverageCross?: { status?: string } | null;
  /** B3291：卫星影像最近水缘 */
  satelliteWaterEdge?: unknown | null;
  /** B3291：卫星建成区/裸地占比 */
  satelliteBuiltUp?: unknown | null;
  /** B3293：卫星沿岸水缘形态 */
  satelliteShorelineShape?: unknown | null;
  /** B3325：影像取数失败原因（http_401/http_402/timeout/network/http_5xx/http_other/not_ok） */
  imageryFailure?: string | null;
  /**
   * B4197 — **OSM 通道本次是否降级**（用户反馈「OSM 铁路（该范围无数据或未抓取）」无法判断）。
   *
   * 引擎侧一直有这个字段（`details.osmDegraded`，B3767 起；通道冷却 B3766/B4171）：
   * - `true`  ⇒ **没抓到**（通道不可用/冷却中），不是"这个范围没有铁路"；
   * - `false` ⇒ **抓到了**，空 = **该范围确实没有**；
   * - `undefined` ⇒ 旧报告没有该字段 ⇒ 保持原来的模糊文案（不臆断）。
   */
  osmDegraded?: boolean | null;
  /**
   * B4211 — **具体哪些部件失败了**（引擎的 `details.osmFailedParts`）。
   *
   * 为什么必须按部件判：实测一次请求 `osmDegraded:true / detail:'桥塔'`，而
   * `waterFeaturesList 17` / `osmRoads 12` **都拿到了**。旧实现只看布尔值，
   * 于是「水系数据」明明取到了、只是范围内没有，也会被写成「本次 OSM 通道降级，水系数据未抓到」——
   * 让用户去重试一件根本没发生的事。
   *
   * 缺省（`undefined`）⇒ 退回只按布尔值判（旧报告兼容，不臆断部件）。
   */
  osmFailedParts?: string[] | null;
}

const DIM_KEYS = ['dragon', 'sand', 'water', 'xue', 'facing'] as const;

/**
 * B4197 — **"没抓到" vs "确实没有"必须分开说**（用户反馈）。
 *
 * 原本文案一律是「该范围无数据或未抓取」——用户看到 5 项这样的提示，
 * 既不知道是不是自己那块地真的没有铁路，也不知道要不要重试。
 * 引擎的 `osmDegraded` 正好能回答这个问题，之前只是**没有接到提示里**。
 */
function osmCause(degraded: boolean | null | undefined, what: string, part?: string, parts?: string[] | null): string {
  if (degraded === true) {
    // B4211：有结构化部件时**按部件判**——只有这一类真的失败了才说「没抓到」
    if (part && Array.isArray(parts) && parts.length > 0 && !parts.includes(part)) {
      return `该范围确实无${what}`;
    }
    return `本次 OSM 通道降级，${what}未抓到（可稍后重试）`;
  }
  if (degraded === false) return `该范围确实无${what}`;
  return `该范围无${what}或未抓取`;
}

export function buildYinDataCompleteness(input: YinCompletenessInput): string[] {
  const missing: string[] = [];
  /**
   * B4237 — **`桥塔` 失败必然意味着 `建筑` 也没拿到**（建筑是桥塔那条 ql 里的子查询）。
   *
   * 为什么在这里补齐而不是要求上游总是写全：旧报告只会有 `['桥塔']`，
   * 若不补，高建筑那条会被写成"该范围确实无高建筑"——把"没抓到"说成"本来没有"（B3777 同族）。
   */
  const failedParts: string[] | null = Array.isArray(input.osmFailedParts)
    ? (input.osmFailedParts.includes('桥塔') && !input.osmFailedParts.includes('建筑')
      ? [...input.osmFailedParts, '建筑']
      : input.osmFailedParts)
    : (input.osmFailedParts ?? null);
  if (!input.dragonVeins || input.dragonVeins.length === 0) missing.push('龙脉（DEM 未识别出脊线）');
  if (!input.waterFeatureCount || input.waterFeatureCount === 0) missing.push('水系（DEM 水文未提取出径流）');
  if (!input.osmWaterData || input.osmWaterData.length === 0) missing.push(`OSM 水系图层（${osmCause(input.osmDegraded, '水系数据', '水体', failedParts)}）`);
  if (!input.osmRoadData || input.osmRoadData.length === 0) missing.push(`OSM 道路图层（${osmCause(input.osmDegraded, '道路数据', '道路', failedParts)}）`);
  // B3286：人工地物（桥/塔/铁路/高建筑）——缺失时逐项标注，不做静默缺省
  if (!input.osmBridgesData || input.osmBridgesData.length === 0) missing.push(`OSM 桥梁（${osmCause(input.osmDegraded, '桥梁数据', '桥塔', failedParts)}）`);
  if (!input.osmTowersData || input.osmTowersData.length === 0) missing.push(`OSM 塔类/风塔（${osmCause(input.osmDegraded, '塔类地物', '桥塔', failedParts)}）`);
  if (!input.osmRailwaysData || input.osmRailwaysData.length === 0) missing.push(`OSM 铁路（${osmCause(input.osmDegraded, '铁路数据', '桥塔', failedParts)}）`);
  // B4237：高建筑现在有自己的部件名 `建筑`（桥塔组降级重试只舍建筑时）
  if (!input.osmBuildingsData || input.osmBuildingsData.length === 0) missing.push(`OSM 高建筑（${osmCause(input.osmDegraded, '带 height/building:levels 标注的建筑', '建筑', failedParts)}）`);
  if (!input.fourSymbolsData) missing.push('四象方位（砂体不全，青龙/白虎/朱雀/玄武未齐）');
  if (!input.mingTangData) missing.push('明堂（未识别出开朗穴场）');

  const criteria = input.ancientCriteria;
  if (!criteria || DIM_KEYS.every((k) => !criteria[k]?.references?.length)) {
    missing.push('古籍评分准则（五维引用全空——条文库该地形类型无匹配）');
  } else {
    const emptyDims = DIM_KEYS.filter((k) => !criteria[k]?.references?.length);
    if (emptyDims.length > 0) missing.push(`古籍准则部分维度引用空（${emptyDims.join('/')}）`);
  }

  if (!input.dragonClassificationData) missing.push('龙格分类（九星龙格未判定）');

  // ── B3322：影像侧（B3291-B3302 能力上线后遗漏的完整性登记）──
  // B3325：失败原因细分——「服务/网络失败」≠「范围内本来无水体」，避免误导用户以为无数据
  const fail = input.imageryFailure ?? '';
  /**
   * B4198 — **402 文案要短**（B4197 首版写成 40 字长句，同一句会在 4 条目里各出现一次，
   * 界面上看就是四行重复的长句子，还自带"（本次未取到影像）"后缀 ⇒ 双重括号）。
   * 现在：主句短、「签到」这个动作明确，**后缀只在非 402 时加**。
   */
  const failNote = fail === 'http_402'
      ? 'AI 视觉模型未签到或额度用尽（402）——到 apinex.bond 签到后重试'
    : fail === 'http_401' ? '影像分析鉴权失败（401）——请重新登录后重试'
    : fail === 'timeout' ? '影像分析超时（60s）——可缩小范围后重试'
    : fail === 'network' ? '影像分析网络失败——检查连接后重试'
    : fail === 'http_5xx' ? '影像分析服务异常（5xx）——稍后重试'
    : fail === 'http_other' ? '影像分析请求异常——稍后重试'
    : fail === 'not_ok' ? '影像分析返回异常——稍后重试'
    : '';
  const satelliteCause = (fallback: string) =>
    // B4198：402 的主句已经说明"签到后重试"，再加"（本次未取到影像）"就成了双重括号
    failNote ? (fail === 'http_402' ? failNote : `${failNote}（本次未取到影像）`) : fallback;
  if (!input.buildingCoverageCross) {
    missing.push(`影像建筑覆盖校验（${satelliteCause('影像分析未取到或服务不可用')}——OSM 建筑完整性未交叉核对）`);
  }
  if (!input.satelliteWaterEdge) {
    missing.push(`卫星影像水缘（${satelliteCause('范围内无水体，或影像分析未取到')}）`);
  }
  if (!input.satelliteShorelineShape) {
    missing.push(`卫星沿岸形态（${satelliteCause('无水体岸线，或影像分析未取到')}）`);
  }
  if (!input.satelliteBuiltUp) {
    missing.push(`卫星建成区/裸地占比（${satelliteCause('影像分析未取到')}）`);
  }

  return missing;
}
