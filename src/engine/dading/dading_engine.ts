/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * 大定数核心引擎（《大定新编》分宫照策法）—— TS 化移植自交付包 engine.js
 * 已通过8锚点+2命例验证（甲子84/丙寅10/戊寅72/壬子84/庚寅108/己卯81/庚子48/丙戌100；
 * 木匠命总数970、郑氏星案总数1057）。
 * 历法说明：交付包内置节气近似历法不移植，四柱一律复用现有 BaziChart 精确历法。
 */

import {
  GAN_GUA, ZHI_GUA, LS, CE, GUA64, GUA_WX, GUA_SYM,
  NAYIN_LIST, YANG_ZHI, GAN, ZHI,
} from "./dading_tables.ts";

export interface DadingNumResult {
  /** 干支大定数 = 正数 × (宫策数 + 1) */
  n: number;
  /** 六十四卦名 */
  gua: string;
  /** 京房八宫 */
  gong: string;
  /** 正数（上下卦连山数之和；纯卦取单数） */
  zheng: number;
  up: string;
  down: string;
}

/** 干支大定数（分宫照策法） */
export function dadingNum(gz: string): DadingNumResult {
  const up = GAN_GUA[gz[0] as keyof typeof GAN_GUA];
  const down = ZHI_GUA[gz[1] as keyof typeof ZHI_GUA];
  const entry = GUA64[`${up}|${down}` as keyof typeof GUA64];
  const [name, gong] = entry;
  const zheng = up === down ? LS[up as keyof typeof LS] : LS[up as keyof typeof LS] + LS[down as keyof typeof LS];
  return { n: zheng * (CE[gong as keyof typeof CE] + 1), gua: name, gong, zheng, up, down };
}

/** 六十甲子纳音（30组，每组管两对干支） */
export function nayin(gz: string): string {
  let seq = -1;
  for (let i = 0; i < 60; i++) {
    if (GAN[i % 10] === gz[0] && ZHI[i % 12] === gz[1]) { seq = i; break; }
  }
  return seq >= 0 ? NAYIN_LIST[Math.floor(seq / 2)] : "";
}

/** 纳音五行单字（取纳音末字） */
export function nayinWx(gz: string): string {
  const ny = nayin(gz);
  return ny ? ny[ny.length - 1] : "";
}

/** 数转卦：1艮2兑3坎4离5震6巽7借巽8坤9乾，0空缺 */
export const NUM_GUA: Record<number, string | null> = {
  1: "艮", 2: "兑", 3: "坎", 4: "离", 5: "震", 6: "巽", 7: "巽", 8: "坤", 9: "乾", 0: null,
};

export interface DadingPillars {
  year: string;
  month: string;
  day: string;
  hour: string;
}

export interface DadingSeatGua {
  seat: "元" | "会" | "运" | "世";
  digit: number;
  gua: string | null;
  pos: string;
  digitName: string;
  season: string;
  manage: string;
}

export interface DadingLack {
  name: string;
  desc: string;
}

export interface CalcDadingResult {
  items: (DadingNumResult & { gz: string; nayin: string })[];
  /** 错数720（年支子寅辰未酉亥）或综数360 */
  base: 720 | 360;
  baseName: "错数" | "综数";
  total: number;
  digits: [number, number, number, number];
  guas: DadingSeatGua[];
  lacks: DadingLack[];
}

const SEAT_INFO = [
  { pos: "元", digitName: "千", season: "春", manage: "来历·祖宗·根基·父母·田宅" },
  { pos: "会", digitName: "百", season: "夏", manage: "情·内·父·兄·师·友" },
  { pos: "运", digitName: "十", season: "秋", manage: "形体·主本·己身·妻妾" },
  { pos: "世", digitName: "零", season: "冬", manage: "性情·人事·子孙·奴仆" },
] as const;

/** 大定数主流程：四柱取数 → 错综基数 → 数转卦（元会运世）→ 空缺格局 */
export function calcDading(p: DadingPillars): CalcDadingResult {
  const pillars = [p.year, p.month, p.day, p.hour];
  const items = pillars.map((gz) => ({ gz, ...dadingNum(gz), nayin: nayin(gz) }));
  const yZhi = p.year[1];
  const isCuo = YANG_ZHI.includes(yZhi);
  const base = isCuo ? 720 : 360;
  const total = base + items.reduce((s, it) => s + it.n, 0);
  const digits: [number, number, number, number] = [
    Math.floor(total / 1000) % 10,
    Math.floor(total / 100) % 10,
    Math.floor(total / 10) % 10,
    total % 10,
  ];
  const seats = ["元", "会", "运", "世"] as const;
  const guas: DadingSeatGua[] = digits.map((dg, i) => ({
    seat: seats[i], digit: dg, gua: NUM_GUA[dg], ...SEAT_INFO[i],
  }));
  const lacks: DadingLack[] = [];
  if (digits[0] === 0) lacks.push({ name: "缺（断头）", desc: "无千（元空）——根基祖业欠缺，早年离祖" });
  if (digits[1] === 0) lacks.push({ name: "隔", desc: "无百（会空）——男缺百先克父，女缺百先克母；兄弟情隔" });
  if (digits[2] === 0) lacks.push({ name: "断桥", desc: "无十（运空）——己身妻宫有阻，中年多蹇" });
  if (digits[3] === 0) lacks.push({ name: "折足", desc: "无零（世空）——子息人事有亏，晚景孤清" });
  return { items, base: base as 720 | 360, baseName: isCuo ? "错数" : "综数", total, digits, guas, lacks };
}

// ---- 纳音五行与卦五行生克 ----
const WX_SHENG: Record<string, string> = { 木: "火", 火: "土", 土: "金", 金: "水", 水: "木" };
const WX_KE: Record<string, string> = { 木: "土", 土: "水", 水: "火", 火: "金", 金: "木" };

export interface GuaNayinRelation {
  type: string;
  verdict: string;
  level: "good" | "bad" | "mid";
}

/** 纳音五行 vs 卦五行生克断（纳音生卦泄气/纳音克卦才气/卦生纳音富足/卦克纳音鬼贱/比和） */
export function guaNayinRelation(nayinWxChar: string, guaWx: string | null | undefined): GuaNayinRelation | null {
  if (!guaWx) return null;
  if (WX_SHENG[nayinWxChar] === guaWx) return { type: "纳音生卦", verdict: "泄气，主贫贱", level: "bad" };
  if (WX_KE[nayinWxChar] === guaWx) return { type: "纳音克卦", verdict: "为才气，大吉", level: "good" };
  if (WX_SHENG[guaWx] === nayinWxChar) return { type: "卦生纳音", verdict: "生气，主富足", level: "good" };
  if (WX_KE[guaWx] === nayinWxChar) return { type: "卦克纳音", verdict: "为鬼，贱鄙疾夭", level: "bad" };
  return { type: "比和", verdict: "同气相扶，平稳", level: "mid" };
}

/** 月支 → 季节 */
export function seasonOf(mZhi: string): string {
  if ("寅卯".includes(mZhi)) return "春";
  if ("巳午".includes(mZhi)) return "夏";
  if ("申酉".includes(mZhi)) return "秋";
  if ("亥子".includes(mZhi)) return "冬";
  return "四季土月";
}

/** 得时判定（卦五行 vs 出生月支季节） */
export function deShi(guaWx: string, mZhi: string): { ok: boolean; s: string } {
  const map: Record<string, string> = { 春: "木", 夏: "火", 秋: "金", 冬: "水", 四季土月: "土" };
  const s = seasonOf(mZhi);
  return { ok: map[s] === guaWx, s };
}

// ---- 格局断诀库（含条件函数，手工移植自交付包 engine.js DUANJUE） ----
export interface DuanjueEntry {
  name: string;
  text: string;
  match: (r: CalcDadingResult, p: DadingPillars) => boolean;
}

export const DUANJUE: DuanjueEntry[] = [
  {
    name: "雷风惊夏（五七数爻）",
    text: "五七数爻，雷风惊夏。春冬生于寅卯辰月，必富必贵；秋夏生于寅卯辰月，旦贱旦贫。",
    match: (r) => r.digits.includes(5) && r.digits.includes(7),
  },
  {
    name: "震巽相连（婚姻）",
    text: "震巽相连运世间，分明花烛皱眉颜。重婚寡合为奇耦，行李萧然一半悭。——主婚事重继。",
    match: (r) => {
      const gs = r.guas.map((g) => g.gua);
      for (let i = 0; i < 3; i++) {
        if ((gs[i] === "震" && gs[i + 1] === "巽") || (gs[i] === "巽" && gs[i + 1] === "震")) return true;
      }
      return false;
    },
  },
  {
    name: "庚金喜五七",
    text: "庚金最喜五与七，多因阃外持权。——主掌权柄。",
    match: (r, p) => p.year[0] === "庚" && (r.digits.includes(5) || r.digits.includes(7)),
  },
  {
    name: "缺百克亲",
    text: "男缺百先克父，女缺百先克母。",
    match: (r) => r.digits[1] === 0,
  },
  {
    name: "乾巽失时（金石篇）",
    text: "乾巽冬生为失时，地支叠叠怕连珠。纹身绣体孤无比，粗艺随身度四时。——主孤贫粗艺。",
    match: (r, p) => {
      const gs = r.guas.map((g) => g.gua);
      return gs[0] === "乾" && gs.includes("巽") && "亥子".includes(p.month[1]);
    },
  },
];

/** 匹配格局断诀 */
export function matchDuanjue(r: CalcDadingResult, p: DadingPillars): DuanjueEntry[] {
  return DUANJUE.filter((d) => { try { return d.match(r, p); } catch { return false; } });
}

export { GUA_WX, GUA_SYM };
