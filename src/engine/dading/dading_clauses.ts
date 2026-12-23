/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * 大定数详批引擎（九域详批 + 大运四段 + 84年流年）—— TS 化移植自交付包 pisuan.js
 * 神煞对照库（SS_GAN 8卦×10干 / SS_ZHI 8卦×12支）见 dading_pisuan_tables.ts。
 */

import { GAN, ZHI } from "./dading_tables.ts";
import {
  SS_GAN, SS_ZHI, SS_CLASS, SS_MEAN, SEAT_PILLAR, SEAT_DOMAINS, STAGE_DEF,
} from "./dading_pisuan_tables.ts";
import {
  type CalcDadingResult, type DadingPillars,
  dadingNum, nayin, guaNayinRelation, deShi, GUA_WX,
  type GuaNayinRelation,
} from "./dading_engine.ts";

interface SSCell { ji: readonly string[]; xiong: readonly string[] }
const SSG = SS_GAN as unknown as Record<string, SSCell>;
const SSZ = SS_ZHI as unknown as Record<string, SSCell>;
const SS_CLASS_MAP = SS_CLASS as Record<string, readonly string[]>;
const SS_MEAN_MAP = SS_MEAN as Record<string, string>;
const SEAT_PILLAR_MAP = SEAT_PILLAR as Record<string, number>;
const SEAT_DOMAINS_MAP = SEAT_DOMAINS as Record<string, readonly string[]>;
const GUA_WX_MAP = GUA_WX as Record<string, string>;

const WX_SHENG: Record<string, string> = { 木: "火", 火: "土", 土: "金", 金: "水", 水: "木" };
const WX_KE: Record<string, string> = { 木: "土", 土: "水", 水: "火", 火: "金", 金: "木" };

/** 神煞语义分类（九域路由） */
export function ssClass(name: string): string {
  for (const k of Object.keys(SS_CLASS_MAP)) {
    if (SS_CLASS_MAP[k].includes(name)) return k;
  }
  return "其他";
}

/** 逐煞释义 */
export function ssMean(name: string): string {
  return SS_MEAN_MAP[name] ?? "";
}

// ---- 装神煞：元会运世四卦 × 四柱干支 ----
export interface ZhuangShenshaHit {
  seat: string;
  gua: string;
  pillar: string;
  char: string;
  part: "干" | "支";
  ji: readonly string[];
  xiong: readonly string[];
}

export function zhuangShensha(r: CalcDadingResult, p: DadingPillars): ZhuangShenshaHit[] {
  const pillars = [p.year, p.month, p.day, p.hour];
  const out: ZhuangShenshaHit[] = [];
  r.guas.forEach((g) => {
    if (!g.gua) return;
    pillars.forEach((gz, pi) => {
      const gk = g.gua + gz[0], zk = g.gua + gz[1];
      if (SSG[gk]) out.push({ seat: g.pos, gua: g.gua!, pillar: ["年", "月", "日", "时"][pi], char: gz[0], part: "干", ...SSG[gk] });
      if (SSZ[zk]) out.push({ seat: g.pos, gua: g.gua!, pillar: ["年", "月", "日", "时"][pi], char: gz[1], part: "支", ...SSZ[zk] });
    });
  });
  return out;
}

type SSBag = Record<string, { ji: Set<string>; xiong: Set<string> }>;

function collectSS(ssList: ZhuangShenshaHit[]): SSBag {
  const bag: SSBag = {};
  ssList.forEach((s) => {
    s.ji.forEach((n) => { const c = ssClass(n); (bag[c] = bag[c] || { ji: new Set(), xiong: new Set() }).ji.add(n); });
    s.xiong.forEach((n) => { const c = ssClass(n); (bag[c] = bag[c] || { ji: new Set(), xiong: new Set() }).xiong.add(n); });
  });
  return bag;
}

// ---- 单宫详析 ----
export interface SeatAnalysisItem {
  seat: string;
  empty: boolean;
  gz: string;
  ny: string;
  nwx?: string;
  gua?: string;
  gwx?: string;
  rel?: GuaNayinRelation | null;
  deshi?: { ok: boolean; s: string };
}

export function seatAnalysis(r: CalcDadingResult, p: DadingPillars): SeatAnalysisItem[] {
  const pillars = [p.year, p.month, p.day, p.hour];
  return r.guas.map((g) => {
    const gz = pillars[SEAT_PILLAR_MAP[g.pos]];
    const ny = nayin(gz), nwx = ny[ny.length - 1];
    if (!g.gua) return { seat: g.pos, empty: true, gz, ny };
    const gwx = GUA_WX_MAP[g.gua];
    return { seat: g.pos, empty: false, gz, ny, nwx, gua: g.gua, gwx, rel: guaNayinRelation(nwx, gwx), deshi: deShi(gwx, p.month[1]) };
  });
}

// ---- 九域详批 ----
export interface DomainReading {
  name: string;
  seat: string;
  level: "good" | "bad" | "mid";
  lines: string[];
}

export interface NineDomainsResult {
  domains: DomainReading[];
  shensha: ZhuangShenshaHit[];
  seatAna: SeatAnalysisItem[];
}

export function nineDomains(r: CalcDadingResult, p: DadingPillars, sex: "男" | "女"): NineDomainsResult {
  const sa = seatAnalysis(r, p);
  const S: Record<string, SeatAnalysisItem> = {};
  sa.forEach((x) => { S[x.seat] = x; });
  const ss = zhuangShensha(r, p);
  const bag = collectSS(ss);
  const names = (s: Set<string>) => [...s].join("、");
  const D: DomainReading[] = [];

  // 1 家庭·祖业(元宫)
  {
    const lines: string[] = [];
    let level: DomainReading["level"] = "mid";
    if (S["元"].empty) { lines.push("元宫空缺(千位为〇)——「无千为缺，断头之象」：祖业根基薄弱，多白手起家、早年离祖或祖上家道中落。"); level = "bad"; }
    else {
      lines.push(`元宫得【${S["元"].gua}卦】(${S["元"].gwx})，配年柱${S["元"].gz}纳音${S["元"].ny}：${S["元"].rel!.type}——${S["元"].rel!.verdict}。`);
      lines.push(S["元"].deshi!.ok ? `元卦当令(生于${S["元"].deshi!.s})，祖业得时，家宅有靠。` : `元卦${S["元"].deshi!.s}生非当令，祖荫平常，宜自立门户。`);
      level = S["元"].rel!.level;
    }
    if (bag["财禄"]?.ji.size) lines.push(`盘中见财禄神煞(${names(bag["财禄"].ji)})，家宅进益有源。`);
    D.push({ name: "家庭·祖业", seat: "元宫(千位·春)", level, lines });
  }
  // 2 父母
  {
    const lines: string[] = [];
    let level: DomainReading["level"] = "mid";
    if (r.digits[1] === 0) { lines.push(sex === "男" ? "「男缺百先克父」——会宫空缺，主父缘薄，或早别严亲，或聚少离多。" : "「女缺百先克母」——会宫空缺，主母缘薄，或早别慈亲，或聚少离多。"); level = "bad"; }
    else lines.push("会宫不空，双亲宫位无「隔」象，父母缘分平稳。");
    if (!S["元"].empty && S["元"].rel!.level === "good") lines.push("元宫吉配，父母根基之荫可得。");
    if (bag["清修"]?.xiong.size) lines.push(`见${names(bag["清修"].xiong)}煞，家中或有与佛道有缘之人，六亲缘分带清冷之气。`);
    D.push({ name: "父母", seat: "元·会两宫", level, lines });
  }
  // 3 兄弟姐妹(会宫)
  {
    const lines: string[] = [];
    let level: DomainReading["level"] = "mid";
    if (S["会"].empty) { lines.push("会宫空缺——「无百为隔」：兄弟姐妹或少、或分离两地、或情分隔膜，手足助力有限。"); level = "bad"; }
    else {
      lines.push(`会宫得【${S["会"].gua}卦】(${S["会"].gwx})，配月柱${S["会"].gz}纳音${S["会"].ny}：${S["会"].rel!.type}——${S["会"].rel!.verdict}。`);
      lines.push(S["会"].rel!.level === "good" ? "手足同气，兄弟有成，可得扶助。" : S["会"].rel!.level === "bad" ? "手足宫受制，兄弟缘分平淡，各自营生。" : "兄弟比和，各安其分。");
      level = S["会"].rel!.level;
    }
    D.push({ name: "兄弟姐妹", seat: "会宫(百位·夏)", level, lines });
  }
  // 4 爱情·婚姻(运宫管妻妾)
  {
    const lines: string[] = [];
    let level: DomainReading["level"] = "mid";
    const gs = r.guas.map((g) => g.gua);
    let zhenxun = false;
    for (let i = 0; i < 3; i++) { if ((gs[i] === "震" && gs[i + 1] === "巽") || (gs[i] === "巽" && gs[i + 1] === "震")) zhenxun = true; }
    if (zhenxun) { lines.push("「震巽相连运世间，分明花烛皱眉颜，重婚寡合为奇耦」——震巽二卦相连，婚姻多有反复，或重婚再续、或聚散无常，晚配偏配反吉。"); level = "bad"; }
    if (S["运"].empty) { lines.push("运宫空缺(断桥)——己身妻宫无依，中年情路多蹇，婚事宜迟不宜早。"); level = "bad"; }
    else {
      lines.push(`运宫得【${S["运"].gua}卦】(${S["运"].gwx})，配日柱${S["运"].gz}纳音${S["运"].ny}：${S["运"].rel!.type}——${S["运"].rel!.verdict}。`);
      if (!zhenxun) level = S["运"].rel!.level;
    }
    if (bag["婚喜"]?.ji.size) lines.push("见红鸾照命，主有婚喜姻缘之期，逢红鸾入宫之年易成佳偶。");
    if (bag["婚厄"]?.xiong.size) { lines.push(`然盘带${names(bag["婚厄"].xiong)}等婚厄之煞，情路防孤冷、重续、聚少离多之应。`); if (level !== "bad") level = "mid"; }
    D.push({ name: "爱情·婚姻", seat: "运宫(十位·秋·妻妾)", level, lines });
  }
  // 5 事业
  {
    const lines: string[] = [];
    let level: DomainReading["level"] = "mid";
    const cai = sa.filter((x) => !x.empty && x.rel!.type === "纳音克卦");
    if (cai.length) { lines.push(`${cai.map((x) => x.seat + "宫").join("、")}纳音克卦——「克卦为才气，大吉」：有真才实学，能任事担纲，事业可自开局面。`); level = "good"; }
    const xie = sa.filter((x) => !x.empty && x.rel!.type === "纳音生卦");
    if (xie.length) lines.push(`${xie.map((x) => x.seat + "宫").join("、")}纳音生卦泄气，用力多而收功缓，忌贪多务得。`);
    if (bag["贵显"]?.ji.size) { lines.push(`贵显之煞(${names(bag["贵显"].ji)})入盘，主有印绶提携、逢贵成事之机。`); level = "good"; }
    if (bag["官非"]?.xiong.size) lines.push(`带${names(bag["官非"].xiong)}，行事须防口舌官非、文书是非，合同印信谨慎为要。`);
    if (!lines.length) lines.push("四宫生克平和，事业循序渐进，守成中求进取。");
    D.push({ name: "事业", seat: "运宫为主·四宫参断", level, lines });
  }
  // 6 官运
  {
    const lines: string[] = [];
    let level: DomainReading["level"] = "mid";
    if (p.year[0] === "庚" && (r.digits.includes(5) || r.digits.includes(7))) { lines.push("「庚金最喜五与七，多因阃外持权」——庚年生人数得五七，主掌兵刑权柄、外任持权之贵。"); level = "good"; }
    if (r.digits.includes(5) && r.digits.includes(7)) {
      const spring = "寅卯辰".includes(p.month[1]), winter = "亥子丑".includes(p.month[1]);
      if (spring || winter) { lines.push("「五七数爻雷风惊夏，春冬寅卯辰必富必贵」——生月合局，为富贵有权之格。"); level = "good"; }
      else lines.push("五七数爻雷风惊夏，然生月不合「春冬寅卯辰」之局，贵气减半，秋夏反主贫贱之防。");
    }
    if (bag["贵显"]?.ji.size) { lines.push(`${names(bag["贵显"].ji)}主科名印绶，利考试、晋升、体制内进身。`); level = "good"; }
    if (!lines.length) lines.push("未成显贵之格，官运平平，宜以专业技艺立身，不必强求仕途。");
    D.push({ name: "官运·功名", seat: "格局+贵显神煞", level, lines });
  }
  // 7 财运
  {
    const lines: string[] = [];
    let level: DomainReading["level"] = "mid";
    const fu = sa.filter((x) => !x.empty && x.rel!.type === "卦生纳音");
    if (fu.length) { lines.push(`${fu.map((x) => x.seat + "宫").join("、")}卦生纳音——「生气，主富足」：财源有自然生发之机。`); level = "good"; }
    if (bag["财禄"]?.ji.size) { lines.push(`财禄神煞(${names(bag["财禄"].ji)})入盘，正财偏禄俱有来路，禄马交驰主动中取财。`); level = "good"; }
    if (bag["破耗"]?.xiong.size) { lines.push(`带${names(bag["破耗"].xiong)}破耗之煞，财来财去须防漏卮，忌担保借贷、贪高息之利。`); level = level === "good" ? "mid" : "bad"; }
    if (!lines.length) lines.push("财宫平稳，衣食无亏，发达在勤俭积累。");
    D.push({ name: "财运", seat: "四宫生克+财禄神煞", level, lines });
  }
  // 8 健康
  {
    const lines: string[] = [];
    let level: DomainReading["level"] = "mid";
    const gui = sa.filter((x) => !x.empty && x.rel!.type === "卦克纳音");
    if (gui.length) { lines.push(`${gui.map((x) => x.seat + "宫").join("、")}卦克纳音——「为鬼，贱鄙疾夭」：${gui.map((x) => x.seat).join("、")}位所主之亲身领域防暗疾侵扰，宜早调养。`); level = "bad"; }
    if (bag["健康厄"]?.xiong.size) { lines.push(`盘带${names(bag["健康厄"].xiong)}，一生须防血光刀刃、意外惊险之伤，行车动土诸事留意；逢冲之年尤甚。`); level = "bad"; }
    if (!lines.length) { lines.push("四宫无鬼、不见刑伤恶煞，体气中和，寿元可期，注意季节交替时的旧疾即可。"); level = "good"; }
    D.push({ name: "健康·寿元", seat: "卦克纳音为鬼+凶煞", level, lines });
  }
  // 9 子女·晚运(世宫)
  {
    const lines: string[] = [];
    let level: DomainReading["level"] = "mid";
    if (S["世"].empty) { lines.push("世宫空缺——「无零为折足」：子息宫不实，子女缘迟或聚少离多，晚景宜早营退步之所。"); level = "bad"; }
    else {
      lines.push(`世宫得【${S["世"].gua}卦】(${S["世"].gwx})，配时柱${S["世"].gz}纳音${S["世"].ny}：${S["世"].rel!.type}——${S["世"].rel!.verdict}。`);
      lines.push(S["世"].rel!.level === "good" ? "子息有成，晚运得倚，冬藏有实。" : S["世"].rel!.level === "bad" ? "子女宫受制，教养费心，晚运宜自蓄养老之资。" : "子息平常，各有前程，晚景安稳。");
      level = S["世"].rel!.level;
    }
    D.push({ name: "子女·晚运", seat: "世宫(个位·冬)", level, lines });
  }
  return { domains: D, shensha: ss, seatAna: sa };
}

// ---- 用神/忌神 ----
export interface YongJiResult {
  yong: string[];
  ji: string[];
  xie: string[];
  hao: string[];
  shengWo: string | null;
  keWo: string | null;
  woSheng: string | null;
  woKe: string | null;
}

/** 生我为用，比和辅用；克我为忌；我生泄气；我克耗财 */
export function yongJi(wx: string | undefined | null): YongJiResult {
  if (!wx) return { yong: [], ji: [], xie: [], hao: [], shengWo: null, keWo: null, woSheng: null, woKe: null };
  const shengWo = Object.keys(WX_SHENG).find((k) => WX_SHENG[k] === wx) ?? null;
  const keWo = Object.keys(WX_KE).find((k) => WX_KE[k] === wx) ?? null;
  const woSheng = WX_SHENG[wx] ?? null, woKe = WX_KE[wx] ?? null;
  return {
    yong: shengWo ? [shengWo, wx] : [wx],
    ji: keWo ? [keWo] : [],
    xie: woSheng ? [woSheng] : [],
    hao: woKe ? [woKe] : [],
    shengWo, keWo, woSheng, woKe,
  };
}

/** 两宫五行关系（a 对 b 视角） */
export function palaceRel(aWx: string | undefined, bWx: string | undefined): string {
  if (!aWx || !bWx) return "空缺";
  if (aWx === bWx) return "比和";
  if (WX_SHENG[aWx] === bWx) return "生扶";
  if (WX_SHENG[bWx] === aWx) return "受生";
  if (WX_KE[aWx] === bWx) return "克制";
  if (WX_KE[bWx] === aWx) return "受克";
  return "比和";
}

/** 四宫拱照总图：元会运世四宫五行互参生克 */
export function fourPalaceArch(r: CalcDadingResult, p: DadingPillars): { map: Record<string, Record<string, string>>; lines: string[] } {
  const sa = seatAnalysis(r, p);
  const S: Record<string, SeatAnalysisItem> = {};
  sa.forEach((x) => { S[x.seat] = x; });
  const seats = ["元", "会", "运", "世"];
  const map: Record<string, Record<string, string>> = {};
  seats.forEach((a) => { map[a] = {}; seats.forEach((b) => { if (a !== b) map[a][b] = palaceRel(S[a].gwx, S[b].gwx); }); });
  const lines: string[] = [];
  seats.forEach((a) => seats.forEach((b) => {
    if (a === b || !S[a].gwx || !S[b].gwx) return;
    const rel = map[a][b];
    if (rel === "生扶") lines.push(`「${a}」宫${S[a].gwx}气 生扶「${b}」宫${S[b].gwx}气 —— ${a}之旺气荫庇${b}所主之事`);
    else if (rel === "受生") lines.push(`「${a}」宫 受「${b}」宫 生扶 —— ${b}之旺气助${a}`);
    else if (rel === "克制") lines.push(`「${a}」宫${S[a].gwx}气 克制「${b}」宫 —— ${a}所主之势压${b}`);
    else if (rel === "受克") lines.push(`「${a}」宫 受「${b}」宫 克制 —— ${b}克${a}，防${b}所主之事伤${a}`);
  }));
  return { map, lines };
}

/** 流年对本宫的生克（本宫主视角）：气补/气泄/气制/气克/比和 */
export function palRel(palWx: string | undefined, fyWx: string | undefined): string {
  if (!palWx || !fyWx) return "空缺";
  if (palWx === fyWx) return "比和";
  if (WX_SHENG[palWx] === fyWx) return "气泄";
  if (WX_SHENG[fyWx] === palWx) return "气补";
  if (WX_KE[palWx] === fyWx) return "气制";
  if (WX_KE[fyWx] === palWx) return "气克";
  return "比和";
}

/** 流年五行相对本宫的用忌属性 */
export function relYearYJ(palWx: string | undefined, fyWx: string | undefined): string {
  if (!palWx || !fyWx) return "";
  const yj = yongJi(palWx);
  if (yj.yong.includes(fyWx)) return "用神年";
  if (yj.ji.includes(fyWx)) return "忌神年";
  if (yj.xie.includes(fyWx)) return "泄气年";
  if (yj.hao.includes(fyWx)) return "耗财年";
  return "平气年";
}

// ---- 大运（四段人生，依「元春·会夏·运秋·世冬」） ----
export interface StageDef {
  seat: string;
  range: readonly [number, number];
  season: string;
  theme: string;
}

const STAGES = STAGE_DEF as unknown as readonly StageDef[];

export interface BigLuckStage extends StageDef {
  verdict: string;
  level: "good" | "bad" | "mid";
  detail: string;
  gua: string | null;
  gwx: string | null;
  yong: string[];
  ji: string[];
  archNote: string;
  ss: ZhuangShenshaHit[];
  ssNote: string;
  domains: readonly string[];
}

export function bigLuck(r: CalcDadingResult, p: DadingPillars, _sex: "男" | "女"): BigLuckStage[] {
  const sa = seatAnalysis(r, p);
  const S: Record<string, SeatAnalysisItem> = {};
  sa.forEach((x) => { S[x.seat] = x; });
  const ssAll = zhuangShensha(r, p);
  const arch = fourPalaceArch(r, p);
  return STAGES.map((st) => {
    const a = S[st.seat];
    const yj = a.empty ? null : yongJi(a.gwx);
    const ssHere = ssAll.filter((s) => s.seat === st.seat);
    let verdict: string, level: BigLuckStage["level"], detail: string, archNote: string, ssNote: string;
    if (a.empty) {
      level = "bad";
      verdict = "宫位空缺，此段大运根基不实";
      detail = `此十八年行「${st.seat}」宫而宫中无卦（数位为〇），${st.theme}方面多有欠缺之感：或依靠不足、或所主之亲缘薄，凡事须靠自身，防漂浮不定。`;
      archNote = "宫空，他宫之气无由拱照，独力撑持，宜早营退步。";
      ssNote = "";
    } else {
      level = a.rel!.level;
      verdict = `【${a.gua}卦】主运 · ${a.rel!.type}`;
      const ds = a.deshi!.ok ? "且卦气当令，运势得时而旺" : "卦气非当令，运势平进";
      detail = `此段行【${a.gua}卦】(${a.gwx})运，对应${["年", "月", "日", "时"][SEAT_PILLAR_MAP[st.seat]]}柱${a.gz}(${a.ny})：${a.rel!.verdict}；${ds}。主事：${st.theme}。`;
      // 拱照：他宫对本宫的生扶/克制
      const sup: string[] = [], pres: string[] = [];
      ["元", "会", "运", "世"].forEach((o) => {
        if (o === st.seat) return;
        const rel = arch.map[o][st.seat];
        if (rel === "生扶" || rel === "受生") sup.push(`「${o}」宫`);
        else if (rel === "克制" || rel === "受克") pres.push(`「${o}」宫`);
      });
      archNote = (sup.length || pres.length)
        ? `拱照：${sup.length ? ("得 " + sup.join("、") + " 之气相生扶") : ""}${pres.length ? ((sup.length ? "；" : "") + "受 " + pres.join("、") + " 之克制") : ""}。`
        : "四宫五行比和，此段独行无倚，成败多由己力。";
      ssNote = ssHere.length
        ? ssHere.flatMap((s) => s.ji.concat(s.xiong)).map((n) => {
            let extra = "";
            if (n === "红鸾") extra = "——红鸾为喜庆桃花星，主婚恋姻缘之喜，此运段易有婚配定情、添丁之应";
            else if (n === "孤鸾" || n === "寡宿" || n === "孤辰") extra = "——婚缘带孤清之象，宜晚配或惜缘";
            else if (["天禄", "正禄", "飞禄", "五禄", "天财", "暗禄", "长生暗禄"].includes(n)) extra = "——财禄之星临运，此段进益有源";
            return `${n}（${ssMean(n) || "见神煞释义"}）${extra}`;
          }).join("；")
        : "";
    }
    return {
      ...st, verdict, level, detail,
      gua: a.empty ? null : a.gua!, gwx: a.empty ? null : a.gwx!,
      yong: yj ? yj.yong : [], ji: yj ? yj.ji : [],
      archNote, ss: ssHere, ssNote,
      domains: SEAT_DOMAINS_MAP[st.seat] ?? [],
    };
  });
}

// ---- 流年（84年逐年批断） ----
const CHONG: Record<string, string> = { 子: "午", 午: "子", 丑: "未", 未: "丑", 寅: "申", 申: "寅", 卯: "酉", 酉: "卯", 辰: "戌", 戌: "辰", 巳: "亥", 亥: "巳" };

/** 干支顺推 n 位（年柱推流年） */
export function gzAdd(gz: string, n: number): string {
  const gi = GAN.indexOf(gz[0]), zi = ZHI.indexOf(gz[1]);
  return GAN[(gi + n) % 10] + ZHI[(zi + n) % 12];
}

/**
 * a 对 b 的五行关系：生出/生入/克出/克入/比和。
 *
 * @unwired 已知未接线（B4849）：主链用 `WX_SHENG`/`WX_KE` 直接判；本函数为方便读的字符串包装。
 *
 * **B4849 修**：原实现最后 `return "比和"` —— 任一输入不在五行表里（拼错/空串）也会得到
 * 「比和」这个**正面结论**（B3864/B3875 同族：缺数据给吉）⇒ 改为返回空串（= 未判定）。
 */
export function wxRel(a: string, b: string): string {
  /**
   * B4849 —— **先判"是不是合法五行"，再谈关系**：
   * 原实现把 `a === b` 放第一行 ⇒ 两个空串 / 两个拼错的值都会得到「比和」（正面结论）。
   * 与 B3864「缺数据先走无法判定分支」同口径。
   */
  const WX = ["金", "木", "水", "火", "土"];
  if (!WX.includes(a) || !WX.includes(b)) return "";
  if (a === b) return "比和";
  if (WX_SHENG[a] === b) return "生出";
  if (WX_SHENG[b] === a) return "生入";
  if (WX_KE[a] === b) return "克出";
  if (WX_KE[b] === a) return "克入";
  return "";   // B4849：未知/缺表 ⇒ 空串（未判定），不编「比和」
}

export interface FlowYearItem {
  age: number;
  /** 公历年（由出生年份推算；未提供出生年时为 0） */
  year: number;
  gz: string;
  gua: string | null;
  gong: string;
  n: number;
  stage: string;
  rel: string;
  qi: string;
  qixie: string;
  yjYear: string;
  yjWhy: string;
  shaJi: string[];
  shaXiong: string[];
  level: "吉" | "小吉" | "平" | "小凶" | "凶";
  tips: string[];
  /** 流年条文（值年卦卦辞 + 大定数断语合成） */
  clause: string;
  /** 值年卦卦辞原文+断语（B181 增设：不含逐年合成尾缀「岁运XX，流年无依…」等模板段，
   * 供事件打标消费——合成尾缀含「外/行/流」等泛字，曾致 MIG 年年误命中） */
  ciText: string;
  /** 推算步骤（六神转换→卦变→宫位落宫→生克→用忌→条文匹配） */
  steps: string[];
}

/** 六十四卦卦辞（《周易》原文，供流年条文引用） */
export const GUA_CI_64: Record<string, { ci: string; duan: string }> = {
  "乾为天": { ci: "元亨利贞", duan: "刚健中正，自强不息，万事亨通之象" },
  "天风姤": { ci: "女壮，勿用取女", duan: "不期而遇，然阴长阳消，防意外纠葛" },
  "天山遁": { ci: "亨，小利贞", duan: "退避守正，急流勇退，宜隐不宜进" },
  "天地否": { ci: "否之匪人，不利君子贞，大往小来", duan: "天地不交，闭塞不通，守静待时" },
  "风地观": { ci: "盥而不荐，有孚颙若", duan: "静观其变，审时度势，宜察不宜动" },
  "山地剥": { ci: "不利有攸往", duan: "剥落之时，根基动摇，宜固本勿逐利" },
  "火地晋": { ci: "康侯用锡马蕃庶，昼日三接", duan: "旭日东升，晋升受赏，进取有名之象" },
  "火天大有": { ci: "元亨", duan: "如日中天，大有收获，得众之象" },
  "坎为水": { ci: "习坎，有孚，维心亨，行有尚", duan: "重重险陷，然守正有信，终可涉险" },
  "水泽节": { ci: "亨，苦节不可贞", duan: "节制有度则亨，过苛则难行" },
  "水雷屯": { ci: "元亨利贞，勿用有攸往，利建侯", duan: "万物初生，艰难创始，宜稳扎根基" },
  "水火既济": { ci: "亨小，利贞，初吉终乱", duan: "事已成而防乱，居安思危之象" },
  "泽火革": { ci: "己日乃孚，元亨利贞，悔亡", duan: "变革之象，除旧布新，顺势而变则吉" },
  "雷火丰": { ci: "亨，王假之，勿忧，宜日中", duan: "丰盛光明，日中则昃，盛时须惜" },
  "地火明夷": { ci: "利艰贞", duan: "光明受损，韬光养晦，守正待时" },
  "地水师": { ci: "贞，丈人吉，无咎", duan: "兴师动众，行兵用武，须有德者主之" },
  "艮为山": { ci: "艮其背，不获其身，行其庭，不见其人，无咎", duan: "止而不动，知止不殆，宜静守" },
  "山火贲": { ci: "亨，小利有攸往", duan: "文饰之美，然虚华易逝，宜实不宜浮" },
  "山天大畜": { ci: "利贞，不家食吉，利涉大川", duan: "大蓄之象，厚积薄发，利远行任重" },
  "山泽损": { ci: "有孚，元吉，无咎，可贞，利有攸往，曷之用，二簋可用享", duan: "损下益上，损己利人，诚则吉" },
  "火泽睽": { ci: "小事吉", duan: "乖离之象，异中求同，小事可为" },
  "天泽履": { ci: "履虎尾，不咥人，亨", duan: "如履虎尾，戒慎恐惧，临危则吉" },
  "风泽中孚": { ci: "豚鱼吉，利涉大川，利贞", duan: "诚信感物，中虚而实，信则通" },
  "风山渐": { ci: "女归吉，利贞", duan: "循序渐进，如鸿渐于陆，稳步则吉" },
  "震为雷": { ci: "亨，震来虩虩，笑言哑哑，震惊百里，不丧匕鬯", duan: "震惊发动，临变不惊，转危为安" },
  "雷地豫": { ci: "利建侯行师", duan: "顺时而动，和乐之象，利谋大事" },
  "雷水解": { ci: "利西南，无所往，其来复吉，有攸往，夙吉", duan: "险难消解，云开雾散，宜早图" },
  "雷风恒": { ci: "亨，无咎，利贞，利有攸往", duan: "恒久之道，守常不移，久则有成" },
  "地风升": { ci: "元亨，用见大人，勿恤，南征吉", duan: "地中生木，升进之象，得助可进" },
  "水风井": { ci: "改邑不改井，无丧无得，往来井井", duan: "井养不穷，修己安人，取之有道" },
  "泽风大过": { ci: "栋桡，利有攸往，亨", duan: "大过之时，栋梁重负，非常之举须慎" },
  "泽雷随": { ci: "元亨利贞，无咎", duan: "随时而动，从善如流，随顺则吉" },
  "巽为风": { ci: "小亨，利有攸往，利见大人", duan: "申命行事，柔顺渐进，利见贵人" },
  "风天小畜": { ci: "亨，密云不雨，自我西郊", duan: "小有积蓄，云而未雨，蓄势待发" },
  "风火家人": { ci: "利女贞", duan: "正家之道，各正其位，家道兴隆" },
  "风雷益": { ci: "利有攸往，利涉大川", duan: "损上益下，与时偕行，进有益之象" },
  "天雷无妄": { ci: "元亨利贞，其匪正有眚，不利有攸往", duan: "无妄之灾，守正则亨，妄动则有眚" },
  "火雷噬嗑": { ci: "亨，利用狱", duan: "咬合之象，明断是非，去阻则通" },
  "山雷颐": { ci: "贞吉，观颐，自求口实", duan: "颐养之道，自食其力，谨言节食" },
  "山风蛊": { ci: "元亨，利涉大川，先甲三日，后甲三日", duan: "积弊当革，拨乱反正，治蛊有功" },
  "离为火": { ci: "利贞，亨，畜牝牛吉", duan: "光明附丽，柔顺守正，文明之象" },
  "火山旅": { ci: "小亨，旅贞吉", duan: "行旅在外，谦柔自处，暂寄则吉" },
  "火风鼎": { ci: "元吉，亨", duan: "鼎新之象，去故取新，养贤任能" },
  "火水未济": { ci: "亨，小狐汔济，濡其尾，无攸利", duan: "事未成时，慎终如始，防功亏一篑" },
  "山水蒙": { ci: "亨，匪我求童蒙，童蒙求我", duan: "蒙昧待启，启蒙有道，求教则明" },
  "风水涣": { ci: "亨，王假有庙，利涉大川，利贞", duan: "涣散之时，聚拢人心，化散为聚" },
  "天水讼": { ci: "有孚窒惕，中吉，终凶，利见大人，不利涉大川", duan: "争讼之象，和为贵，讼则终凶" },
  "天火同人": { ci: "同人于野，亨，利涉大川，利君子贞", duan: "与人同心，和同于野，大公则亨" },
  "坤为地": { ci: "元亨，利牝马之贞", duan: "厚德载物，柔顺承天，安贞则吉" },
  "地雷复": { ci: "亨，出入无疾，朋来无咎，反复其道，七日来复，利有攸往", duan: "一阳来复，生机萌动，宜顺势复新" },
  "地泽临": { ci: "元亨利贞，至于八月有凶", duan: "居高临下，阳长阴消，盛时防衰" },
  "地天泰": { ci: "小往大来，吉亨", duan: "天地交泰，上下交通，安泰之象" },
  "雷天大壮": { ci: "利贞", duan: "阳刚壮盛，然壮而用正，勿恃强" },
  "泽天夬": { ci: "扬于王庭，孚号有厉，告自邑，不利即戎，利有攸往", duan: "决断之象，明扬于庭，果断去邪" },
  "水天需": { ci: "有孚，光亨，贞吉，利涉大川", duan: "需待之时，诚信守正，待时则吉" },
  "水地比": { ci: "吉，原筮元永贞，无咎，不宁方来，后夫凶", duan: "亲比之象，择善而从，亲附则吉" },
  "兑为泽": { ci: "亨，利贞", duan: "喜悦之象，和悦待人，说而正则吉" },
  "泽水困": { ci: "亨，贞，大人吉，无咎，有言不信", duan: "困穷之时，守正安命，困而不失其所" },
  "泽地萃": { ci: "亨，王假有庙，利见大人，亨利贞，用大牲吉", duan: "荟萃之象，聚众致亨，宜祭宜聚" },
  "泽山咸": { ci: "亨，利贞，取女吉", duan: "交感之象，两情相感，婚恋吉" },
  "水山蹇": { ci: "利西南，不利东北，利见大人，贞吉", duan: "蹇难之时，见险能止，求援于正" },
  "地山谦": { ci: "亨，君子有终", duan: "谦谦君子，卑以自牧，有终之吉" },
  "雷山小过": { ci: "亨，利贞，可小事，不可大事，飞鸟遗之音", duan: "小有过越，宜小不宜大，宜下不宜上" },
  "雷泽归妹": { ci: "征凶，无攸利", duan: "归妹之象，情动于私，戒妄动" },
};

export function flowYears(r: CalcDadingResult, p: DadingPillars, _sex: "男" | "女", maxAge = 84, birthYear?: number): FlowYearItem[] {
  const sa = seatAnalysis(r, p);
  const S: Record<string, SeatAnalysisItem> = {};
  sa.forEach((x) => { S[x.seat] = x; });
  const out: FlowYearItem[] = [];
  for (let age = 1; age <= maxAge; age++) {
    const gz = gzAdd(p.year, age - 1);
    const dd = dadingNum(gz);
    const st = STAGES.find((s) => age >= s.range[0] && age <= s.range[1]) ?? STAGES[3];
    const pal = S[st.seat];
    const fyWx = GUA_WX_MAP[dd.gong]; // 流年卦所属宫五行
    const dom = SEAT_DOMAINS_MAP[st.seat];
    let rel: string, score = 0, qi = "", qixie = "";
    const tips: string[] = [];
    const steps: string[] = [];
    // 推算步骤①：六神转换（流年干支 → 大定数）
    steps.push(`①六神转换：${gz}年大定数 ${dd.n}，属【${dd.gua}】卦（${dd.gong}宫${fyWx}气）`);
    // 推算步骤②：卦变（值年卦落宫）
    steps.push(`②卦变落宫：${gz} → ${dd.gua}，落${dd.gong}宫；本运行「${st.seat}」宫（${pal.empty ? "空宫" : `${pal.gua}卦${pal.gwx}气`}）`);
    if (pal.empty) { rel = "宫空"; qi = "无气可照"; score = -1; tips.push("行空宫之运，流年无依，谋事以稳为先"); }
    else {
      rel = palRel(pal.gwx, fyWx); // 以本宫为主视角
      const yj = yongJi(pal.gwx);
      // 推算步骤③：宫位生克（本宫 vs 流年卦气）
      if (rel === "气补") {
        score = 2; qi = "气补";
        steps.push(`③宫位生克：流年${fyWx}气 生扶【${pal.gua}】本宫${pal.gwx}气 —— ${dom.join("、")}得进气之助`);
        tips.push(`流年${dd.gong}宫${fyWx}气 生扶【${pal.gua}】本宫 —— ${dom.join("、")}得进气之助：` + ({ 元: "家宅祖业得助、长辈有喜", 会: "兄弟师友得力、合作有成", 运: "身强运旺、婚姻事业两利", 世: "子女有喜、收成之年" } as Record<string, string>)[st.seat]);
      } else if (rel === "比和") { score = 1; qi = "气平"; steps.push(`③宫位生克：流年${fyWx}气与本宫${pal.gwx}比和 —— 平顺守成`); tips.push("流年与本宫比和，平顺之年，循常而进，宜守成积累"); }
      else if (rel === "气泄") {
        score = 0; qi = "气泄";
        steps.push(`③宫位生克：本宫${pal.gwx}气 生泄于流年${fyWx}气 —— 付出多于所得`);
        qixie = `本宫气泄于流年 —— 【${pal.gua}】卦气属${pal.gwx}，生扶流年${dd.gong}宫${fyWx}气；本宫之${pal.gwx}气外泄，主${dom.join("、")}领域付出多于所得、精力财力两耗，宜守不宜攻`;
        tips.push(qixie);
      } else if (rel === "气制") {
        score = 0; qi = "气制";
        steps.push(`③宫位生克：本宫${pal.gwx}气 克制流年${fyWx}气 —— 可制伏外事`);
        tips.push(`本宫克制流年 —— 【${pal.gua}】${pal.gwx}气制流年${fyWx}气，可制伏外事、小有斩获，然劳心费力`);
      } else if (rel === "气克") {
        score = -2; qi = "气克";
        steps.push(`③宫位生克：流年${fyWx}气 克伤【${pal.gua}】本宫${pal.gwx}气 —— ${dom.join("、")}受流年压制`);
        qixie = `流年${fyWx}气 克伤【${pal.gua}】本宫 —— ${dom.join("、")}领域受流年压制` + ({ 元: "防家宅长辈之忧、根基动摇", 会: "防手足朋辈是非、合伙生变", 运: "防己身健康婚姻之挫、事业受阻", 世: "防子女之忧、晚景破耗" } as Record<string, string>)[st.seat];
        tips.push(qixie);
      }
      // 用神/忌神年（流年五行是否为本宫用神/忌神）
      if (yj.yong.includes(fyWx)) { tips.push(`流年${fyWx}气正是本宫用神，得生扶之力，事易成（用神年）`); score += 1; steps.push(`④用忌判定：流年${fyWx}气为本宫用神 —— 得生扶之力`); }
      else if (yj.ji.includes(fyWx)) { tips.push(`流年${fyWx}气为本宫忌神，受克制之扰，谨守为宜（忌神年）`); score -= 1; steps.push(`④用忌判定：流年${fyWx}气为本宫忌神 —— 受克制之扰`); }
    }
    // 伏吟/冲
    if (gz[1] === p.year[1] && age !== 1) { tips.push("值本命年(伏吟)，动中防险，宜守不宜攻"); steps.push(`⑤伏吟：岁支${gz[1]}与年支${p.year[1]}同 —— 值本命年，防险守成`); }
    if (CHONG[gz[1]] === p.year[1]) { tips.push("岁支冲本命年支，主变动：迁移、转职、聚散之应"); steps.push(`⑤伏吟：岁支${gz[1]}冲年支${p.year[1]} —— 主变动之应`); }
    // 五七雷风
    const dstr = String(dd.n);
    if (dstr.includes("5") && dstr.includes("7")) { tips.push("流年数见五七(雷风)，动象大，把握则贵"); steps.push(`⑤雷风数：大定数${dd.n}见五七 —— 动象大，把握则贵`); }
    // 神煞（阶段宫卦×流年干支）
    let shaJi: string[] = [], shaXiong: string[] = [];
    if (!pal.empty) {
      const gk = pal.gua! + gz[0], zk = pal.gua! + gz[1];
      const ss: SSCell[] = [];
      if (SSG[gk]) ss.push(SSG[gk]);
      if (SSZ[zk]) ss.push(SSZ[zk]);
      shaJi = ss.flatMap((s) => [...s.ji]); shaXiong = ss.flatMap((s) => [...s.xiong]);
      if (shaJi.length) {
        const tail = shaJi.includes("红鸾") ? "（红鸾为喜庆桃花星，主婚恋姻缘之喜，此年易有婚配定情之应）" : "";
        tips.push("吉煞临年：" + shaJi.join("、") + tail); score += 1;
        steps.push(`⑥神煞激活：吉煞 ${shaJi.join("、")} 临年 —— 吉庆加临`);
      }
      if (shaXiong.length) { tips.push("凶煞临年：" + shaXiong.join("、") + "，对应领域谨慎"); score -= 1; steps.push(`⑥神煞激活：凶煞 ${shaXiong.join("、")} 临年 —— 对应领域谨慎`); }
    }
    // 用忌依据（五行生克明细）
    let yjYear = "", yjWhy = "";
    if (!pal.empty) {
      yjYear = relYearYJ(pal.gwx, fyWx);
      const basis: Record<string, string> = {
        用神年: fyWx === pal.gwx ? `流年${fyWx}与本宫${pal.gwx}比和（同气辅用）` : `流年${fyWx}生本宫${pal.gwx}（生我为父母·用神）`,
        忌神年: `流年${fyWx}克本宫${pal.gwx}（克我为官鬼·忌神）`,
        泄气年: `本宫${pal.gwx}生流年${fyWx}（我生为子孙·泄气）`,
        耗财年: `本宫${pal.gwx}克流年${fyWx}（我克为妻财·耗气）`,
        平气年: `流年${fyWx}与本宫${pal.gwx}无直接生克`,
      };
      yjWhy = basis[yjYear] ?? "";
    }
    const lv: FlowYearItem["level"] = score >= 2 ? "吉" : score === 1 ? "小吉" : score === 0 ? "平" : score === -1 ? "小凶" : "凶";
    // 推算步骤⑦：条文匹配（值年卦卦辞 + 断语）
    const guaName = dd.gua;
    const ci = GUA_CI_64[guaName];
    // B181：卦辞原文+断语独立字段（打标专用源，不含逐年合成尾缀）
    const ciText = ci ? `卦辞「${ci.ci}」。${ci.duan}` : "";
    const clause = ci
      ? `值年卦「${guaName}」（${dd.gong}宫）：卦辞「${ci.ci}」。${ci.duan}；${lv === "吉" ? "岁运亨通" : lv === "小吉" ? "岁运小顺" : lv === "平" ? "岁运平进" : lv === "小凶" ? "岁运小阻" : "岁运多逆"}，${rel === "宫空" ? "流年无依，谋事以稳为先" : rel === "气补" ? "得生扶之力，所谋易成" : rel === "气泄" ? "付出多于所得，宜守不宜攻" : rel === "气制" ? "可制外事，小有斩获" : rel === "气克" ? "受流年压制，谨守为要" : "循常而进，守成积累"}。`
      : `值年卦「${guaName}」（${dd.gong}宫）：${rel === "宫空" ? "流年无依，谋事以稳为先" : "以" + rel + "论岁运"}，${lv}。`;
    steps.push(`⑦条文匹配：${clause}`);
    out.push({ age, year: birthYear ? birthYear + age - 1 : 0, gz, gua: dd.gua, gong: dd.gong, n: dd.n, stage: st.seat, rel, qi, qixie, yjYear, yjWhy, shaJi, shaXiong, level: lv, tips, clause, ciText, steps });
  }
  return out;
}

export { STAGE_DEF, SEAT_DOMAINS };
