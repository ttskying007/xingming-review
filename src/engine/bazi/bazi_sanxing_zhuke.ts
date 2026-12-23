/**
 * B1744 三刑主客刑入注记（《三命通会》卷二 论三刑 L477）
 *
 * 古籍原文（L477）：「凡命三刑全须分刑得入刑不得入，以年为主月日时为客：
 * 主刑客，刑得入为贵，刑不入即贱；若客来刑主，须是刑不入方为贵格，
 * 刑得入者即贱。假令丑刑戌，看是……」
 *
 * 刑的方向依原文义理表（L471-474 + L481 刑上刑下说）：
 *   无礼之刑：子刑卯（子为上/刑上，卯为下/刑下）
 *   恃势之刑：丑刑戌、戌刑未、未刑丑（三宫循环）
 *   寅巳申（三车一覧亦恃势）：寅刑巳、巳刑申、申刑寅（循环）
 *   自刑：辰午酉亥各自刑（L474「辰午酉亥…自刑」）
 *
 * 诚实登记（不实装）：
 *  - L476 刑之吉凶条件论（吉辰旺相官星印绶相扶则「刑不为害反为用」，带亡劫天中羊刃恶煞则凶）
 *    ——与主干 shensha 吉凶评分体系重叠，登记不另装；
 *  - L478「先论太岁」太岁受刑方论凶——运级/流年域，登记；
 *  - L479 三刑三奇天乙同现吉格古歌——登记；
 *  - L480 玉井「聚敛精华非刑不可」刑之正面用——义理语证，登记；
 *  - L483-484 论冲击一七煞「祸聚冲之破祸成福/福聚冲之破福成祸」双向——主干 CLASH_MAP 只判冲不判
 *    福祸双向，双向估值与主干评分口径冲突，登记不混装。
 */

/** 刑的方向表：key 刑 value（无自刑四位，另行判定） */
export const SANXING_DIRECTION: Readonly<Record<string, string>> = {
  子: "卯",
  丑: "戌",
  戌: "未",
  未: "丑",
  寅: "巳",
  巳: "申",
  申: "寅",
};

/** 自刑四支（各自刑自身） */
export const ZIXING_BRANCHES: ReadonlyArray<string> = ["辰", "午", "酉", "亥"];

export interface SanxingZhukeResult {
  /** 是否存在与三刑相关的支组合 */
  hit: boolean;
  /** 年（主）所刑之支（主刑客，刑得入为贵） */
  masterXingKe: string[];
  /** 刑年（主）之支（客刑主，刑得入即贱） */
  keXingMaster: string[];
  /** 年支自刑 */
  masterZixing: boolean;
  /** 展示注记 */
  detail: string;
}

/**
 * 三刑主客刑入判定：以年支为主，月日时支为客。
 * @param yearBranch 年支（主）
 * @param otherBranches 月日时支（客）
 */
export function assessSanxingZhuke(
  yearBranch: string,
  otherBranches: string[],
): SanxingZhukeResult {
  const masterXingKe: string[] = [];
  const keXingMaster: string[] = [];
  const target = SANXING_DIRECTION[yearBranch];
  if (target && otherBranches.includes(target)) masterXingKe.push(target);
  for (const b of otherBranches) {
    if (SANXING_DIRECTION[b] === yearBranch) keXingMaster.push(b);
  }
  const masterZixing =
    ZIXING_BRANCHES.includes(yearBranch) && otherBranches.includes(yearBranch);
  const hit = masterXingKe.length > 0 || keXingMaster.length > 0 || masterZixing;
  if (!hit) {
    return { hit: false, masterXingKe, keXingMaster, masterZixing, detail: "" };
  }
  const parts: string[] = [];
  if (masterXingKe.length > 0) {
    parts.push(
      `年支${yearBranch}刑${masterXingKe.join("、")}（主刑客，刑得入为贵，《三命通会》：「主刑客刑得入为贵」）`,
    );
  }
  if (keXingMaster.length > 0) {
    parts.push(
      `${keXingMaster.join("、")}刑年支${yearBranch}（客来刑主，刑得入即贱，《三命通会》：「客来刑主…刑得入者即贱」）`,
    );
  }
  if (masterZixing) {
    parts.push(`年支${yearBranch}自刑见${yearBranch}（《三命通会》：「辰午酉亥自刑」）`);
  }
  return { hit: true, masterXingKe, keXingMaster, masterZixing, detail: parts.join("；") };
}

/** 干支数组抽取（柱内支） */
export function branchOf(ganzhi: string): string {
  return ganzhi.length >= 2 ? ganzhi[1] : "";
}

/** 四柱便捷入口：p[0]=年柱 … p[3]=时柱 */
export function assessSanxingZhukePillars(p: string[]): SanxingZhukeResult {
  if (p.length < 4) {
    return { hit: false, masterXingKe: [], keXingMaster: [], masterZixing: false, detail: "" };
  }
  return assessSanxingZhuke(
    branchOf(p[0]),
    [branchOf(p[1]), branchOf(p[2]), branchOf(p[3])],
  );
}
