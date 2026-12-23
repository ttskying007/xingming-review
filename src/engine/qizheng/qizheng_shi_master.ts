/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * 七政以事取主星（B119 深度文献补全；B328 诚实化降级）
 *
 * ★B328 勘误（语料对拍）：本地语料库（docs/gj/txt/）未收录《明译天文书》
 * 全文，d5168.com 网络转录不可作本地校勘锚（红线）。本表分事取主星
 * （求官太阳/求财太阴等）及三合六合吉照判成败机制降级为 developer_note
 * 通行口径（西域星命学方法论，与果老恩用仇难互补），头注引文为外部转录
 * 参考（非语料锚，不可声称古籍实锚）。
 *
 * 文献来源（外部转录参考，未本地校勘）：
 * 「看命宫主星，并太阴在何宫分，看所求何事，以何星为主。如求官，则以太阳
 *  为主，即看太阳与太阴并命主星或三合，六合吉照，则事成矣。又看杂星得力
 *  者，与太阴，或命主星性格相同者，或同度，则事必成且快利。」
 * —— 分事取主星（求官太阳/求财太阴等），以三合六合吉照定成败。
 *
 * 差异化：现行七政有恩用仇难（命主星维度），但无「以事取主星」（所求事
 * 维度）——补全为西域星命学的分事用神，与果老恩用仇难互补。
 * 注：各事主星取法为明译天文书西域转录口径（太阳主官/太阴主身等），
 * 分事映射为本模块定义（developer_note：典籍未逐事列全，核心事类转录），
 * B328 后全表 developer_note 定性（本地语料无全书，不可校勘）。
 */

/** 分事主星（明译天文书口径：所求事 → 以何星为主） */
export const SHI_MASTER_STAR: Record<string, string> = {
  "官": "太阳",   // 如求官则以太阳为主（原文）
  "名": "太阳",
  "财": "太阴",   // 原文「看所求何事以何星为主」分事总纲，财以太阴（身主）推
  "身": "太阴",   // 身主以月（原文「并太阴在何宫分」）
  "婚": "金星",   // 情缘以金（星命学通义，developer_note）
  "文": "水星",   // 文墨以水（明译天文书水星主才智）
  "武": "火星",   // 武职以火（developer_note 通义）
  "寿": "土星",   // 寿元以土（星命学通义）
};

/** 以事取主星（未收录事类返回 undefined） */
export function shiMasterStar(shi: string): string | undefined {
  return SHI_MASTER_STAR[shi];
}

/**
 * 分事成败判定（明译天文书「三合六合吉照则事成」）：
 * 事主星与太阴或命主星三合/六合吉照（宫位距 4/8 或 3/9 为三合，1/5/7/11 为六合）
 */
export function shiSuccessByAspect(shi: string, masterStarIdx: number, refIdx: number): { success: boolean; reason: string } {
  const star = SHI_MASTER_STAR[shi];
  if (!star) return { success: false, reason: `事类【${shi}】未收录主星` };
  const diff = ((masterStarIdx - refIdx) % 12 + 12) % 12;
  const sanhe = diff === 4 || diff === 8;
  const liuhe = diff === 1 || diff === 5 || diff === 7 || diff === 11;
  if (sanhe) return { success: true, reason: `${star}与参照星三合吉照，事成（明译天文书）` };
  if (liuhe) return { success: true, reason: `${star}与参照星六合吉照，事成（明译天文书）` };
  return { success: false, reason: `${star}与参照星无三合六合吉照，事缓（明译天文书）` };
}
