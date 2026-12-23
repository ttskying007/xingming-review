/**
 * B1300 七政域小儿关（安命宫季节忌宫）
 *
 * 语源：《新刻星平總會命海全編》卷二「或問」体（識典古籍 HY1442 chapter
 * 1kzxvbi3nedr8，B1297 jina 代理整卷落盘 docs/gj/txt/minghai_quanbian_juan2.txt）：
 *   「○或問：小兒關何以取之？後有殺命在其中，三方拱夾，亦是殺關。元守如是，
 *    更有加盤，若無救援，十一件爲小兒關。春命在酉，夏命子㸔，秋𭒡卯位，
 *    冬怕午安，此上安命，乃爲灾難。右此關小兒關煞，細推有理，但忌三𡻕。」
 *
 * 判据（照录，归纳注记）：按生月季节查安命宫地支——春(寅卯辰月)命在酉、
 * 夏(巳午未月)命在子、秋(申酉戌月)忌卯、冬(亥子丑月)怕午，命中即犯。
 * 「但忌三歲」照录（仅三岁应验期，语义细节原文未展开，不仲裁）。
 * OCR 讹字照录：㸔=看、𭒡=忌、𡻕=岁。
 *
 * 体系归属：七政/星命层判据（以**安命宫**受查），与八字 28 关（命海卷一首，
 * 干支查柱）不同源；八字神煞层无命宫输入（B1296 直难关归档同理的反向互补）。
 * 与「十一件爲小兒關」前文（三方拱夹/加盘杀关）原文并列多法，本模块仅实装
 * 有明确起例的四句口诀；「三方拱夹亦是杀关」「加盘」「救援」语义未展开不装。
 */

/** 季节→安命忌宫表（照录四句口诀） */
export const QIZHENG_CHILDREN_GUAN_TABLE: Record<string, string> = {
  春: "酉",
  夏: "子",
  秋: "卯",
  冬: "午",
};

/** 月支→季节（十二节换月：寅月起正月） */
const MONTH_ZHI_TO_SEASON: Record<string, string> = {
  寅: "春", 卯: "春", 辰: "春",
  巳: "夏", 午: "夏", 未: "夏",
  申: "秋", 酉: "秋", 戌: "秋",
  亥: "冬", 子: "冬", 丑: "冬",
};

export const QIZHENG_CHILDREN_GUAN_CLAUSE =
  "春命在酉，夏命子看，秋忌卯位，冬怕午安，此上安命，乃为灾难……但忌三岁";

export interface QizhengChildrenGuanResult {
  /** 是否犯小儿关（安命宫落于当季忌宫） */
  hit: boolean;
  /** 生月季节（月支三合判） */
  season: string;
  /** 安命宫地支 */
  mingGong: string;
  /** 当季忌宫 */
  tabooPalace: string;
  /** 原文引证 */
  clause: string;
  /** 诚实注记（归纳体例，非逐字引文判定说明） */
  note: string;
}

/**
 * 七政域小儿关判定（纯函数）。
 * @param mingGongName 安命宫地支（AstroChart.mingGongName）
 * @param monthZhi 八字月支（节气月，AstroChart.bazi.month.zhi）
 */
export function evaluateQizhengChildrenGuan(
  mingGongName: string,
  monthZhi: string,
): QizhengChildrenGuanResult {
  const season = MONTH_ZHI_TO_SEASON[monthZhi] ?? "";
  const tabooPalace = season ? QIZHENG_CHILDREN_GUAN_TABLE[season] : "";
  const hit = !!season && mingGongName === tabooPalace;
  return {
    hit,
    season,
    mingGong: mingGongName,
    tabooPalace,
    clause: QIZHENG_CHILDREN_GUAN_CLAUSE,
    note:
      "据《命海全编》卷二或問体归纳（非逐字引文判定）：安命宫落当季忌宫为犯；" +
      "原文另有「三方拱夹亦是杀关/加盘/救援」并列多法，语义未展开不装；" +
      "「但忌三岁」照录（应验期语义原文未详，不仲裁）。",
  };
}

// ── B1308：直难星（卷一小兒關煞类例「直難星」句，纯标注登记不评分）──
// 原文：「直難星：正二太陽，三四陰。五六火羅君休説，七八水孛更爲殃，九十木无爲難絶。」
// OCR 照录：陰=太阴、木无=木炁（炁字讹作无，位次推补）；十一、十二月原文缺载不补。
// 判定面（守命/入宫/对照）原文未明——仅登记月序→忌星曜表，不做命中率判定（红线 3/4）。
export const ZHINAN_STAR_TABLE: Record<number, string[]> = {
  1: ["日"], 2: ["日"],
  3: ["月"], 4: ["月"],
  5: ["火", "罗"], 6: ["火", "罗"],
  7: ["水", "孛"], 8: ["水", "孛"],
  9: ["木", "炁"], 10: ["木", "炁"],
  // 11/12 原文缺载，不补
};

export const ZHINAN_STAR_CLAUSE =
  "直难星：正二太阳，三四阴。五六火罗君休说，七八水孛更为殃，九十木炁为难绝";

export interface ZhinanStarResult {
  /** 月支序（寅=1..丑=12，节气月） */
  monthIndex: number;
  /** 当月忌星曜（原文照录；11/12 月为空数组=缺载） */
  stars: string[];
  /** 是否缺载月 */
  missing: boolean;
  clause: string;
  note: string;
}

/**
 * 直难星登记查询（纯标注，无命中判定）。
 * @param monthZhi 八字月支（节气月）
 */
export function getZhinanStar(monthZhi: string): ZhinanStarResult {
  const order = ["寅", "卯", "辰", "巳", "午", "未", "申", "酉", "戌", "亥", "子", "丑"];
  const monthIndex = order.indexOf(monthZhi) + 1;
  const stars = ZHINAN_STAR_TABLE[monthIndex] ?? [];
  return {
    monthIndex,
    stars,
    missing: stars.length === 0,
    clause: ZHINAN_STAR_CLAUSE,
    note:
      "据《命海全编》卷一小兒關煞类例归纳（非逐字引文判定）：仅登记月序→忌星曜表；" +
      "判定面（守命/入宫/对照等）原文未明，不装命中率判定（红线 3/4）；" +
      "十一、十二月原文缺载照录不补；OCR 照录：陰=太阴、木无=木炁。",
  };
}
