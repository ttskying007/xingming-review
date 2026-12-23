/**
 * 男命诀专论注记（B2666）
 *
 * 语证：docs/gj/txt/ziwei_doushu_quanshu.txt L817-823 天府入男命吉凶诀——
 *   「天府之星守命宫，加之权禄喜相逢，魁昌左右来相会，附凤扳龙上九重。
 *     火铃羊陀三方会，为人奸诈多劳碌，空劫同垣不为佳，只在空门享福人。」
 *
 * 与 ziwei_nvming_gusui.ts（女命骨髓赋/入格诀，B2648-B2663 家族）同款轻量注记模式：
 * 纯注记不改评分（B2626/B2655 政策），MODERN_NOTE 诚实化语境。
 */
import type { ZiweiChart, ZiweiPalace } from "./ziwei_engine.ts";
import { getPalaceByName } from "./ziwei_chart_query.ts";

export const NANMING_MODERN_NOTE =
  "古籍原文语境（明代伦理观），仅作赋文注记参考，非现代价值判断";

export interface NanmingJueHit {
  /** 古籍原文（逐字） */
  quote: string;
  /** 涉及星曜 */
  stars: string[];
  /** 落宫描述 */
  where: string;
  /** 吉凶 */
  verdict: "吉" | "凶";
  /** 注解（含语境诚实化） */
  note: string;
}

export interface NanmingJueResult {
  hits: NanmingJueHit[];
  mingStars: string[];
  mingEmpty: boolean;
}

function palaceAllStars(p: ZiweiPalace | undefined): string[] {
  if (!p) return [];
  return [...p.mainStars, ...p.auxStars, ...p.miscStars, ...p.shaStars];
}

/** 三方四正宫名：命宫 + 官禄 + 财帛 + 迁移 */
const SANFANG = ["命宫", "官禄", "财帛", "迁移"];

/**
 * 男命天府吉凶诀注记（B2666）
 *
 * 判定口径：
 * - 基础：天府守命宫→「天府之星守命宫」
 * - 权禄喜相逢：生年化禄/化权之星在命宫或三方四正（chart.sihua 本命四化）
 * - 魁昌左右来相会：天魁/文昌/左辅/右弼在命宫或三方四正→「附凤扳龙上九重」
 * - 火铃羊陀三方会：火星/铃星/擎羊/陀罗在命宫或三方→「为人奸诈多劳碌」凶注
 * - 空劫同垣：地空/地劫在命宫本宫→「只在空门享福人」凶注
 */
export function analyzeNanmingTianfu(chart: ZiweiChart): NanmingJueResult {
  const hits: NanmingJueHit[] = [];
  const ming = getPalaceByName(chart, "命宫");
  const mingStars = ming ? (ming.mainStars ?? []) : [];
  const mingEmpty = mingStars.length === 0;

  if (!mingStars.includes("天府")) {
    return { hits, mingStars, mingEmpty };
  }

  // 三方四正星曜并集
  const sanfangStars = new Set<string>();
  const sanfangPalaceObjs = SANFANG.map((n) => getPalaceByName(chart, n)).filter((p): p is ZiweiPalace => !!p);
  for (const p of sanfangPalaceObjs) for (const s of palaceAllStars(p)) sanfangStars.add(s);

  hits.push({
    quote: "天府之星守命宫",
    stars: ["天府"],
    where: "命宫本宫",
    verdict: "吉",
    note: `天府守男命命宫，南斗令星司禄库（《全书》男命句，${NANMING_MODERN_NOTE}）`,
  });

  // 权禄喜相逢：生年四化禄/权之星在命宫或三方
  const sihua = chart.sihua;
  const quanLu = [sihua?.lu, sihua?.quan].filter(Boolean) as string[];
  const hitQuanLu = quanLu.filter((s) => mingStars.includes(s) || sanfangStars.has(s));
  if (hitQuanLu.length > 0) {
    hits.push({
      quote: "加之权禄喜相逢",
      stars: hitQuanLu,
      where: "命宫及三方四正",
      verdict: "吉",
      note: `生年权禄（${hitQuanLu.join("、")}）与天府命宫相逢，禄库加权禄（《全书》男命句，${NANMING_MODERN_NOTE}）`,
    });
  }

  // 魁昌左右来相会→附凤扳龙上九重
  const guiStars = ["天魁", "文昌", "左辅", "右弼"].filter((s) => mingStars.includes(s) || sanfangStars.has(s));
  if (guiStars.length > 0) {
    hits.push({
      quote: "魁昌左右来相会，附凤扳龙上九重",
      stars: guiStars,
      where: "命宫及三方四正",
      verdict: "吉",
      note: `天府命宫得魁昌辅弼（${guiStars.join("、")}）相会，附凤扳龙上九重（《全书》男命句，${NANMING_MODERN_NOTE}）`,
    });
  }

  // 火铃羊陀三方会→为人奸诈多劳碌（凶）
  const xiongSha = ["火星", "铃星", "擎羊", "陀罗"];
  const hitBenGong = xiongSha.filter((s) => palaceAllStars(ming).includes(s));
  const hitSanfang = xiongSha.filter((s) => sanfangStars.has(s) && !hitBenGong.includes(s));
  if (hitBenGong.length > 0 || hitSanfang.length > 0) {
    const desc = [hitBenGong.length ? `本宫${hitBenGong.join("/")}` : "", hitSanfang.length ? `三方${hitSanfang.join("/")}` : ""].filter(Boolean).join("+");
    hits.push({
      quote: "火铃羊陀三方会，为人奸诈多劳碌",
      stars: [...hitBenGong, ...hitSanfang],
      where: "命宫及三方",
      verdict: "凶",
      note: `天府命宫火铃羊陀冲会（${desc}），为人多劳碌（《全书》男命句，${NANMING_MODERN_NOTE}）`,
    });
  }

  // 空劫同垣→只在空门享福人（凶）
  const kongJie = ["地空", "地劫"].filter((s) => palaceAllStars(ming).includes(s));
  if (kongJie.length > 0) {
    hits.push({
      quote: "空劫同垣不为佳，只在空门享福人",
      stars: kongJie,
      where: "命宫本宫",
      verdict: "凶",
      note: `天府禄库遇空劫（${kongJie.join("、")}）同垣被破，不利财库（《全书》男命句，${NANMING_MODERN_NOTE}）`,
    });
  }

  return { hits, mingStars, mingEmpty };
}

/** 汇总一行文案（前端/报告用） */
export function nanmingJueSummary(r: NanmingJueResult): string {
  const ji = r.hits.filter((h) => h.verdict === "吉").length;
  const xiong = r.hits.filter((h) => h.verdict === "凶").length;
  if (r.hits.length === 0) return "男命天府诀：命宫无天府，本诀不触发";
  const first = r.hits[0];
  return `男命天府诀触发 ${r.hits.length} 条（吉${ji}/凶${xiong}）：「${first.quote}」等`;
}
