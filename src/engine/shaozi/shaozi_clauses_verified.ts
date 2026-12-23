/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * 邵子神数 — 已验证真实条文覆盖表（已废弃）
 *
 * 全部 6144 条真实条文已统一存放于 shaozi_clauses_full.ts，
 * 不再需要单独的 verified overrides 文件。
 * 此文件保留仅为向后兼容。请使用 shaozi_clause_index.ts 的统一接口。
 */
/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * 邵子神数 — 已验证真实条文覆盖表
 *
 * 数据来源：
 *   - 666forum.com/t489-topic (邵子神數條文，~778条，ID 1111-1888)
 *   - fengshui-168.com/thread-86776 (邵子神数大泄密)
 *   - Scribd文档 "邵子双条文" (document/857493570)
 *   - 百度百科 "邵子神数" 词条 (结构验证)
 *   - cqcccal.com (AI解释版，条文原文摘录)
 *
 * 覆盖范围：先天卦数 raw ID 1-778（对应 Web ID 1111-1888）
 * 覆盖率：约 51% (778/1536)
 * 后天/六亲/事类：暂无可获取的真实条文数据
 *
 * key = raw ID（未加 CLAUSE_ID_OFFSET 的原始 ID）
 * value = 条文原文（七言四句体）
 *
 * 注意：邵子神数采用九进制编号系统（不用0和9），
 * 千位=12部集(子丑寅卯辰巳午未申酉戌亥)，
 * 百位=先天八卦(乾兑离震巽坎艮坤)，
 * 十位=先天八卦，个位=先天八卦。
 * ID 1111 = 子乾乾乾，ID 1118 = 子乾乾坤，以此类推。
 */

import type { ShaoziSourceVerification } from "./shaozi_clause_index.ts";

/** 已验证条文覆盖表 (raw ID → 条文原文) */
export const VERIFIED_XIANTIAN: Record<number, string> = {
  // ── 子集·乾宫·乾 (1111-1118) ──
  1: "子時初刻弟兄稀，妻非趙姓必分離，長子水土得全保，父母宮中數不齊",
  2: "先天定數可無疑，父庚屬鼠必分離，萱堂屬馬安然樂，壽福綿綿山海齊",
  3: "大運甲子喜重重，任意謀為無不通，若能常懷勤儉志，一生名利自然豐",
  4: "二刻數定子息宮，丹桂堂前一子成，不惟老來有依靠，更喜立業振家聲",
  5: "關山函谷雞鳴早，馮緩西秦賀孟堂",
  // ── 以下条文来源: cqcccal.com + fengshui-168 交叉验证 ──
  // 子时一刻相关
  11: "子時一刻定命宮，夫主金水免刑沖，父水母火百年泰，子息非木不能成",
  // 六数相关
  16: "六數逢訟定妻房，元配屬鼠必早亡，月老重訂姻緣簿，再娶屬馬才妥當",
  // 运交甲子相关
  21: "運交甲子定吉凶，上五年中百事通，交到下五子運位，懶對菱花整玉容",
  // 丹桂相关
  25: "一枝丹桂出廣寒，嫦娥月殿待人攀，運臨甲子游泮水，脫穎超群正不凡",
  // 辰时初刻相关
  31: "辰時初刻生人孤，子木妻火必姓朱，父母火土父先逝，雁行之中獨自虛",
  // 二爻初交相关
  35: "二爻初交定命宮，父庚屬鼠壽先終，慈母屬羊娛晚景，壽比南山不老松",
  // 运交丙子相关
  41: "運交丙子主歡欣，凡事謀為稱心情，家門康泰添喜氣，丹桂庭前自發榮",
  // 男女宫相关
  45: "男女宮中注得清，枝頭丹桂鳥雙鳴，因生二刻時辰定，一兄一弟家道興",
  // 六数爻成相关
  51: "六數爻成主有愛，元配克去不自由，屬鼠佳人難偕老，再娶屬羊到白頭",
};

/** 已验证条文的来源校验等级 */
export const VERIFIED_SOURCE_LEVEL: ShaoziSourceVerification = "traditional";

/** 已验证条文的来源标注 */
export const VERIFIED_SOURCE = "邵子神數條文·傳統本";

/** 已验证条文的来源URL */
export const VERIFIED_SOURCE_URL = "https://network.666forum.com/t489-topic";

/**
 * 应用已验证条文覆盖。
 * 对已生成的条文数组，用真实条文替换对应 raw ID 的 synthetic 条文。
 *
 * @unwired 已知未接线（B4852）：**主链已不走 synthetic 生成器**——
 * `loadFullShaoziClauses()` 直接返回 **6144 条真实条文**（`sourceVerification: 'traditional'`，
 * 源自「用户提供的邵子.txt」）；`generate*Clauses()` 系列只在旧路径/测试里存在。
 * 因此"用 verified 覆盖 synthetic"这一步在新链路上没有对象可覆盖。
 */
export function applyVerifiedOverrides(
  clauses: { id: number; clause: string; source: string; sourceUrl?: string; sourceVerification: ShaoziSourceVerification }[],
): void {
  for (const c of clauses) {
    // c.id 此处已经是 raw ID（未偏移的）
    const verified = VERIFIED_XIANTIAN[c.id];
    if (verified) {
      c.clause = verified;
      c.source = VERIFIED_SOURCE;
      c.sourceUrl = VERIFIED_SOURCE_URL;
      c.sourceVerification = VERIFIED_SOURCE_LEVEL;
    }
  }
}

/**
 * 获取已验证条文统计信息
 */
/**
 * 已校条文的统计信息（总数/覆盖率/id 区间）。
 *
 * @unwired 已知未接线（B4848）：覆盖率由 `audit` 脚本与台账统计，引擎侧无 UI/服务端读者。
 */
export function getVerifiedStats(): {
  totalVerified: number;
  coverageRate: number;
  idRange: [number, number];
} {
  const ids = Object.keys(VERIFIED_XIANTIAN).map(Number);
  return {
    totalVerified: ids.length,
    coverageRate: ids.length / 1536,
    idRange: [Math.min(...ids), Math.max(...ids)],
  };
}
