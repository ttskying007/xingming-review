/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * 七曜性格库（B112 深度文献补全；B328 诚实化降级）
 *
 * ★B328 勘误（语料对拍）：本地语料库（docs/gj/txt/）未收录《明译天文书》
 * 全文，d5168.com 网络转录不可作本地校勘锚（红线）。本库七曜气质表
 * 降级为 developer_note 通行口径（西域星命学燥湿寒温维度，与果老五行
 * 生克互补），desc 中书名为转录出处标注（非语料锚）。
 *
 * 文献来源（外部转录参考，未本地校勘）：
 * - 太阳：性热且燥，能热所照之物
 * - 太阴：性湿润，所照之物亦得滋润
 * - 土星：性寒，微燥
 * - 木星：性温和，又热而润（热多润少）
 * - 火星：性极燥，极热
 * - 金星：性亦温和，又热而润（润多热少）
 * - 水星：性不定，遇热则热，遇寒则寒，遇润则润，遇燥则燥；属气生风
 *
 * 差异化：现行七政无独立星曜性格模块（仅合盘零星提及）——
 * 此库补全七曜气质（燥湿阴阳），供星格特征/性格论断引用。
 * 注：此为本命星曜气质的西域星命学口径，与果老五行生克维度互补。
 */

export interface QixiuXingge {
  /** 燥湿（燥=阳热，湿=阴润） */
  zaoShi: "燥" | "湿" | "不定";
  /** 寒温 */
  hanWen: "寒" | "温" | "热" | "极热" | "不定";
  /** 气质描述（明译天文书转录口径，未入本地语料） */
  desc: string;
}

export const QIYAO_XINGGE: Record<string, QixiuXingge> = {
  "太阳": { zaoShi: "燥", hanWen: "热", desc: "性热且燥，能热所照之物（明译天文书·说七曜性格）" },
  "太阴": { zaoShi: "湿", hanWen: "温", desc: "性湿润，所照之物亦得滋润（明译天文书·说七曜性格）" },
  "土星": { zaoShi: "燥", hanWen: "寒", desc: "性寒微燥（明译天文书·说七曜性格）" },
  "木星": { zaoShi: "湿", hanWen: "温", desc: "性温和，又热而润，热多润少（明译天文书·说七曜性格）" },
  "火星": { zaoShi: "燥", hanWen: "极热", desc: "性极燥极热（明译天文书·说七曜性格）" },
  "金星": { zaoShi: "湿", hanWen: "温", desc: "性亦温和，又热而润，润多热少（明译天文书·说七曜性格）" },
  "水星": { zaoShi: "不定", hanWen: "不定", desc: "性不定，遇热则热遇寒则寒遇润则润遇燥则燥，属气生风（明译天文书·说七曜性格）" },
};

/** 取星曜性格描述（未收录星名返回 undefined） */
/**
 * 取星曜性格描述（`QIYAO_XINGGE` 查表）。
 *
 * @unwired 已知未接线（B4848）：主链用 `mingduXingge(命度主)`（同表、但取的是命度主而非任意星）；按星名查的入口无读者。
 */
export function getQiyaoXingge(starName: string): QixiuXingge | undefined {
  return QIYAO_XINGGE[starName];
}

/** 命度主性格气质（供星格论断引用） */
export function mingduXingge(mingDuRuler: string): string {
  const xg = QIYAO_XINGGE[mingDuRuler];
  return xg ? `${mingDuRuler}${xg.desc}` : `${mingDuRuler}性格未载`;
}
