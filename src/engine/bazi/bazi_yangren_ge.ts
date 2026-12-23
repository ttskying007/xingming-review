/**
 * B1759 论羊刃选格：《三命通会》卷三 L660-666
 *
 * 羊刃位（单源三合表.yangren，含水刃：乙辰/丁未/己未/辛戌/癸丑）。
 *
 * ① 刃头财/销镕煞（L661）：「如甲人见己卯」——羊刃柱头干=年干所克五行之干
 *    →财帛歇灭（业象措辞中性化输出，屠沽等具体业断语登记）。
 * ② 刃头鬼/持刃煞（L662）：「如甲人见辛卯」——羊刃柱头干克年干五行
 *    →格判定实装；「不令终/脑疽发背」寿元健康域断语不输出（红线）。
 * ③ 连珠刃（L665）：固定十组干支相邻对（庚戌辛酉/戊午己未/丙午丁未/甲辰乙卯/
 *    壬子癸丑，支互为刃位或冲刃）→防象；女命「克夫害子」敏感句登记不展开。
 *
 * 诚实登记（不实装）：羊刃总纲刚义（L660，已极则为祸——评分域）；羊刃相蚀
 *   （L663 虎眼狗眼义不明）；朝元羊刃（L664 日干在时上作刃主痕疾/子息带疾——
 *   健康/六亲域且多柱复杂）；运行羊刃（L666 大运域）；揽辔澄清（L667 贵人乘
 *   驿马前视羊刃，条件歧义）；空亡节 L668-682=主干 bazi_kongwang.ts 域（重叠）。
 */

import { GAN_MAP } from "./shensha_calc.ts";
import { CLASH_MAP } from "../constants.ts";

const GAN_WUXING: Readonly<Record<string, string>> = {
  甲: "木", 乙: "木", 丙: "火", 丁: "火", 戊: "土",
  己: "土", 庚: "金", 辛: "金", 壬: "水", 癸: "水",
};
const KE: Readonly<Record<string, string>> = { 金: "木", 木: "土", 土: "水", 水: "火", 火: "金" };
const KE_WO: Readonly<Record<string, string>> = { 木: "金", 火: "水", 土: "木", 金: "火", 水: "土" };

// 连珠刃固定十组（L665）：干支相邻且支互为对（戌酉冲刃/午未刃连/午未/辰卯/子丑）
const LIANZHU_PAIRS: ReadonlyArray<readonly [string, string]> = [
  ["庚戌", "辛酉"], ["戊午", "己未"], ["丙午", "丁未"],
  ["甲辰", "乙卯"], ["壬子", "癸丑"],
];

export interface YangrenGeResult {
  rentouCai: boolean;
  rentouGui: boolean;
  lianzhuRen: boolean;
  detail: string;
}

export function assessYangrenGe(
  yearGan: string,
  yearZhi: string,
  pillars: Array<{ gan: string; zhi: string }>,
): YangrenGeResult {
  const r: YangrenGeResult = {
    rentouCai: false, rentouGui: false, lianzhuRen: false, detail: "",
  };
  if (pillars.length < 4) return r;
  const notes: string[] = [];
  const yWx = GAN_WUXING[yearGan] ?? "";
  const caiWx = yWx ? KE[yWx] : "";
  const guiWx = yWx ? KE_WO[yWx] : "";
  // 羊刃位按年干直查（GAN_MAP.yangren 键=天干：甲刃卯/庚刃酉等，含五阴刃）
  const renZhis = GAN_MAP.yangren[yearGan] ?? [];
  for (const p of pillars) {
    const pWx = GAN_WUXING[p.gan];
    if (!renZhis.includes(p.zhi)) continue;
    if (caiWx && pWx === caiWx) {
      r.rentouCai = true;
      notes.push(`刃头财/销镕煞（${yearGan}命见${p.gan}${p.zhi}，财帛歇灭象，《三命通会》L661）`);
    }
    if (guiWx && pWx === guiWx) {
      r.rentouGui = true;
      notes.push(`刃头鬼/持刃煞（${yearGan}命见${p.gan}${p.zhi}，持刃防象，健康断语不展开，《三命通会》L662）`);
    }
  }
  // ③ 连珠刃：四柱两两干支构成固定对（须支互冲或同组对，直取原文十组原样）
  const gzSet = new Set(pillars.map(p => `${p.gan}${p.zhi}`));
  for (const [a, b] of LIANZHU_PAIRS) {
    if (gzSet.has(a) && gzSet.has(b)) {
      r.lianzhuRen = true;
      notes.push(`连珠刃（${a}${b}皆防象，女命犯之婚子断语敏感登记不展开，《三命通会》L665）`);
      break;
    }
  }
  r.detail = notes.join("；");
  return r;
}

// CLASH_MAP 引用保留（刃冲校验扩展位；锁测试防删）
export const CLASH_REF = CLASH_MAP;
