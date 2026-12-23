/**
 * 紫微流年事件独立强度分层（三系主批算轴 · 体系独立性红线）
 *
 * 【体系独立性声明】本模块与八字 event_inference_engine 的力量公式完全无关：
 *   不共享权重、门限、常量或合成结构；仅复用 EventWindow 的结构约定（tier 字段）。
 *   全部概念为紫微原生术语：主星亮度（庙旺得利平不陷）、本命/大限/流年四化飞星、
 *   大限宫重叠、流年太岁入宫。飞星层复用 ziwei_flying_star 现成历表（古籍口径，非建模）。
 *
 * 三层归因（紫微原生）：
 *   - 本命层：事件宫主星亮度基础分 + 本命四化（命宫干飞星）+ 吉辅/煞曜微调
 *   - 大限层：大限宫干四化（calcDaxianFlyingStar）禄权科入/会照事件宫加持、忌入/忌冲/忌会照压制 + 大限宫重叠
 *   - 流年层：流年干四化（calcLiunianFlyingStar）同上 + 流年太岁入宫
 *
 * 三方会照（B230 补全）：四化除入宫/冲宫外，三合会照（±4 支）同计——
 *   禄权科会照 +0.04（入宫 0.08 之半，内插非拟合）、忌会照 −0.05（轻于冲宫 −0.10）。
 *   语料锚：《全书·入命诀》「紫微女命守夫宫，三方吉拱便为荣」/「日月丑未命中逢，三方无化福难丰」/
 *   「巨门子午二宫逢……更得三方科禄照，石中隐玉是丰隆」（ziwei_quanshu_gongjue_nandou.txt）。
 *   凶向 direction=-1 语义不变：吉化会照轻压凶事件、忌会照轻确认（随整体取反）。
 *
 * 合成（developer_note，经验建模非古籍原文，比例与八字力量模型无关）：
 *   ziweiStrength = 0.4×本命 + 0.35×流年 + 0.25×大限，clamp01
 *
 * 门限（developer_note，经探针标定，非古籍原文）：
 *   - 引动门槛 ZIWEI_STRENGTH_FLOOR：低于此值不产出事件窗
 *   - 关键门槛 ZIWEI_KEY_FLOOR：达此值升 key 档
 */
import type { ZiweiChart } from './ziwei_engine.ts';
import { SIHUA_TABLE, getSihuaTable } from './ziwei_stars.ts'; // B949 版本感知四化表
import { isStrongPalace, isXianStar } from './ziwei_qiangxian.ts';
import { starPalaceRelation, twoStarRelation } from './ziwei_star_element.ts';
import { calcDaxianFlyingStar, calcLiunianFlyingStar, type FlyingStarLayer } from './ziwei_flying_star.ts';
import { getJulianDayFromUtc, sunApparentLongitudeDeg } from '../astro_ephemeris.ts';
import { TIANGAN, BRANCHES } from '../constants.ts';

/** 三层权重（developer_note：紫微原生建模，与八字力量模型无关） */
export const ZIWEI_STRENGTH_WEIGHTS = { natal: 0.4, annual: 0.35, dayun: 0.25 } as const;

/** 引动门槛：低于此强度不产出窗口（developer_note 标定 2026-08-28，41 年双盘实测：
 *   男盘 p50=0.54/p75=0.60/p90=0.62，FLOOR=0.60 → 2.6 条/年（42 年全覆盖）；
 *   女盘分布天然压缩 p50=0.58/p75=0.62，FLOOR=0.60 → 1.1 条/年（90% 覆盖）；
 *   两盘折中最优（0.57 以下女盘达标但男盘飙至 4.5+，0.62 女盘仅 0.8 条/年偏低） */
export const ZIWEI_STRENGTH_FLOOR = 0.60;

/** 关键门槛：达此值升 key 档（developer_note 标定值：保留子集内 top ~8%，少量关键） */
export const ZIWEI_KEY_FLOOR = 0.65;

/** 亮度 → 本命基础分（紫微 7 级亮度，developer_note 经验映射） */
const BRIGHTNESS_BASE: Record<string, number> = {
  '庙': 0.78, '旺': 0.72, '得': 0.65, '利': 0.55, '平': 0.48, '不': 0.35, '陷': 0.25,
  // B3979：空宫借对宫，弱基础（原先是函数里一句特判 + `?? 0.38` 两处兜底，现入表自证）
  '空宫': 0.38,
};

  /** B3979：本模块亮度基准缺项的宫位亮度值（自证/探针用；正常盘应为空） */
export const yearlyStrengthBrightnessSkips: string[] = [];

function clamp01(x: number): number {
  return Math.max(0, Math.min(1, x));
}

/** 宫名归一：「夫妻宫」→「夫妻」，兼容 chart.palaces 的 name 口径 */
function normalizePalaceName(name: string): string {
  return name.replace(/宫$/, '');
}

/** 找事件宫的 palace 索引（按归一宫名匹配） */
function findPalaceIndex(chart: ZiweiChart, palaceName: string): number {
  const target = normalizePalaceName(palaceName);
  return chart.palaces.findIndex((p) => normalizePalaceName(p.name) === target);
}

/** 飞星层对事件宫的方向计分：禄权科入宫各 +0.08、三方会照各 +0.04；忌入 −0.18；忌冲（对宫）−0.10、忌会照 −0.05（developer_note，会照为入宫内插非拟合） */
function layerDirectionScore(layer: FlyingStarLayer, palaceIdx: number, direction: 1 | -1 = 1): number {
  let score = 0;
  for (const hua of ['化禄', '化权', '化科'] as const) {
    const p = layer.palaceMap[hua]?.palace;
    if (p === palaceIdx) score += 0.08;
    else if (p === (palaceIdx + 4) % 12 || p === (palaceIdx + 8) % 12) score += 0.04; // B230 三方会照
  }
  const ji = layer.palaceMap['化忌'];
  const jp = ji?.palace;
  if (jp === palaceIdx) score -= 0.18;
  else if (jp === (palaceIdx + 6) % 12) score -= 0.1;
  else if (jp === (palaceIdx + 4) % 12 || jp === (palaceIdx + 8) % 12) score -= 0.05; // B230 忌三方会照
  // Round 4 评审 P2：凶向事件方向反转——化忌对「婚恋裂痕/病伤」类凶事件是确认信号而非压制，
  // direction=-1 时四化方向分整体取反（developer_note 建模口径，非古籍原文）
  return direction === -1 ? -score : score;
}

/** 飞星层对事件宫的交互描述（人话版） */
function describeLayer(layer: FlyingStarLayer, palaceIdx: number): string {
  const parts: string[] = [];
  for (const hua of ['化禄', '化权', '化科'] as const) {
    const p = layer.palaceMap[hua]?.palace;
    if (p === palaceIdx) parts.push(`${layer.palaceMap[hua].star}${hua}入宫`);
    else if (p === (palaceIdx + 4) % 12 || p === (palaceIdx + 8) % 12) parts.push(`${layer.palaceMap[hua].star}${hua}三方会照`);
  }
  const ji = layer.palaceMap['化忌'];
  const jp = ji?.palace;
  if (jp === palaceIdx) parts.push(`${ji.star}化忌入宫`);
  else if (jp === (palaceIdx + 6) % 12) parts.push(`${ji.star}化忌冲宫`);
  else if (jp === (palaceIdx + 4) % 12 || jp === (palaceIdx + 8) % 12) parts.push(`${ji.star}化忌三方会照`);
  return parts.length > 0 ? parts.join('、') : '无四化直接交互';
}

/** 三层归因结果 */
export interface ZiweiLayerStrength {
  natal: number;
  dayun: number;
  annual: number;
  strength: number;
  /** 三层归因叙述（紫微术语，供 systemDetails/detail 展示） */
  summary: string;
}

/**
 * 计算某事件宫在某流年的紫微独立强度。
 * @param chart 本命紫微盘
 * @param palaceName 事件宫名（「夫妻」或「夫妻宫」均可）
 * @param year 流年公历年
 * @param birthYear 出生公历年（用于定大限年龄）
 * @param direction 事件方向：吉向 1（默认）/ 凶向 -1（化忌对凶事件是确认信号，四化方向分整体取反）
 */
export function computeZiweiYearlyStrength(
  chart: ZiweiChart,
  palaceName: string,
  year: number,
  birthYear: number,
  direction: 1 | -1 = 1,
  opts?: { refMonth?: number; refDay?: number; refYear?: number },
): ZiweiLayerStrength {
  const palaceIdx = findPalaceIndex(chart, palaceName);
  if (palaceIdx < 0) {
    return { natal: 0.5, dayun: 0.5, annual: 0.5, strength: 0.5, summary: '事件宫未入本命盘，按中性 0.5 计' };
  }
  const palace = chart.palaces[palaceIdx];
  const pName = normalizePalaceName(palaceName);

  // ── 本命层：亮度 + 本命四化（命宫干飞星）+ 吉煞微调 ──
  // B3979：亮度未解析 ⇒ 取中性 0.48 **但登记**（这是第三份亮度表；ziwei_scoring / jiazhao 各有口径）
  const brightnessBaseResolved = Object.prototype.hasOwnProperty.call(BRIGHTNESS_BASE, palace.brightness);
  if (!brightnessBaseResolved && !yearlyStrengthBrightnessSkips.includes(palace.brightness || '(空)')) {
    yearlyStrengthBrightnessSkips.push(palace.brightness || '(空)');
  }
  // 已入表（含空宫 0.38）⇒ 命中即取表值；未解析 ⇒ 中性 0.48 并登记
  const natalBase = brightnessBaseResolved ? BRIGHTNESS_BASE[palace.brightness] : 0.48;
  let natal = natalBase;
  // B3961：出生年干缺失不再兜「甲」（不拿甲年四化当本命飞星）；buildNatalMap 对空干不产生飞化
  const birthGan = chart.yearGanzhi?.[0] ?? ''; // Round 4 评审：不回退 mingGanzhi（那是命宫干支非生年干，标签会失真）
  const natalLayer = { palaceMap: buildNatalMap(chart, birthGan), sourceLabel: '本命（生年干飞星）' } as FlyingStarLayer;
  natal += layerDirectionScore(natalLayer, palaceIdx, direction) * 0.6;
  natal += Math.min(0.06, palace.auxStars.length * 0.03) - Math.min(0.09, palace.shaStars.length * 0.045);
  // ── 强宫/落闲（B115 补全：《紫微斗数全书》定十二宫弱强/星辰落闲） ──
  // 男命强宫财官福德迁移田宅、女命强宫夫妻子女财田福；命坐强宫细察制化（全书）。
  // 星曜落闲宫（紫微子辰亥等 8 组）则减其力。
  const isFemaleQ = chart.gender === "female";
  const genderQ = isFemaleQ ? "女" : "男";
  if (isStrongPalace(pName, genderQ)) natal += 0.02;
  for (const main of palace.mainStars ?? []) {
    if (isXianStar(main, palaceIdx)) natal -= 0.025;
  }
  // ── 星辰生克制化（B117 补全：《紫微斗数全书》论星辰生克制化） ──
  // 「廉真属火在寅宫乃木乡能生廉真之火」星居生宫得力；
  // 「武曲金星与廉真同度则武曲为财而无用」金火同度被克失用。
  const palaceZhiStr = chart.palaces[palaceIdx]?.dizhi ?? "";
  if (palaceZhiStr) {
    for (const main of palace.mainStars ?? []) {
      const rel = starPalaceRelation(main, palaceZhiStr);
      if (rel === "得生") natal += 0.02;
      else if (rel === "受克") natal -= 0.02;
      else if (rel === "泄气") natal -= 0.01;
    }
    // 同度互克（武曲金与廉贞火同宫 → 金被火克失用）
    const mains = palace.mainStars ?? [];
    for (let i = 0; i < mains.length; i++) {
      for (let j = i + 1; j < mains.length; j++) {
        const rel2 = twoStarRelation(mains[i], mains[j]);
        if (rel2 === "克") natal -= 0.015;
      }
    }
  }
  natal = clamp01(natal);

  // ── 大限层：大限宫干四化（calcDaxianFlyingStar 古籍历表）+ 大限宫重叠 ──
  const age = Math.max(1, year - birthYear + 1);
  let dayun = 0.5;
  let dayunDesc = '大限未配置，按中性计';
  try {
    const daxian = chart.daxian.find((d) => age >= d.startAge && age <= d.endAge);
    if (daxian) {
      const layer = calcDaxianFlyingStar(chart, chart.daxian.indexOf(daxian));
      if (layer) {
        const overlap = daxian.palace === palaceIdx;
        dayun = clamp01(0.5 + layerDirectionScore(layer, palaceIdx, direction) * 0.8 + (overlap ? 0.08 : 0));
        dayunDesc = `${layer.sourceLabel}，${describeLayer(layer, palaceIdx)}${overlap ? `；大限宫重叠${pName}` : ''}`;
      }
    }
  } catch { /* 大限异常按中性 */ }

  // ── 流年层：流年干四化（calcLiunianFlyingStar 古籍历表）+ 太岁入宫 ──
  // B487（P1）：流年干支按立春界修正——本引擎 natal 层年干支取自八字（baziChart.year，
  // 立春界太阳黄经判定），旧流年层用公历年整 ((year-4)%10)，1/1~立春前段与 natal 口径
  // 错位一年（四化表/流年命宫全错）。修正：有事件月份时用太阳黄经判定立春前→回退一年，
  // 复用 bazi_engine 同款 [270,315) 黄经段判定（B420 修正版，防 3 月下旬绕回误判）。
  // 无 ref（整年聚合）保持公历年整并在描述中诚实标注。
  const liunian = resolveLiunianGanZhi(year, opts?.refMonth, opts?.refDay, opts?.refYear);
  const yearG = liunian.gan;
  // B496：adjusted 仅表示「判定日期在立春前」；跨年窗（refYear=year+1）回退后干支
  // 可能仍等于公历年干支（腊月窗：甲辰流年的次年 1 月段），此时不标「回退」。
  const pubGanZhi = `${TIANGAN[(((year - 4) % 10) + 10) % 10]}${BRANCHES[(((year - 4) % 12) + 12) % 12]}`;
  const actuallyShifted = liunian.ganZhi !== pubGanZhi;
  let annual: number;
  let annualDesc: string;
  try {
    const layer = calcLiunianFlyingStar(chart, yearG);
    annual = clamp01(0.5 + layerDirectionScore(layer, palaceIdx, direction) * 0.8);
    annualDesc = `流年${liunian.ganZhi}干，${describeLayer(layer, palaceIdx)}${actuallyShifted ? '（立春前，年干支回退）' : ''}`;
  } catch {
    annual = 0.5;
    annualDesc = '流年四化计算异常，按中性计';
  }
  // B495（P1）：太岁入宫支同步立春界——旧码 zhiIdx 用公历年整 ((year-4)%12)，立春前与
  // 已回退的流年干（liunian.gan）错位一年（干回退支不退，干支不同步）。改用 liunian.zhi。
  const zhiIdx = BRANCHES.indexOf(liunian.zhi); // 与流年干支同源（0=子）
  if (zhiIdx === palaceIdx) {
    annual = clamp01(annual + 0.08);
    annualDesc += `；流年太岁入${pName}`;
  }

  const strength = clamp01(
    ZIWEI_STRENGTH_WEIGHTS.natal * natal
    + ZIWEI_STRENGTH_WEIGHTS.annual * annual
    + ZIWEI_STRENGTH_WEIGHTS.dayun * dayun,
  );

  const summary = `本命层：${palace.mainStars.join('、') || '空宫'}（${palace.brightness}）${describeLayer(natalLayer, palaceIdx) === '无四化直接交互' ? '' : '，' + describeLayer(natalLayer, palaceIdx)}；大限层：${dayunDesc}；流年层：${annualDesc}`;
  return {
    natal: Math.round(natal * 100) / 100,
    dayun: Math.round(dayun * 100) / 100,
    annual: Math.round(annual * 100) / 100,
    strength: Math.round(strength * 100) / 100,
    summary,
  };
}

/**
 * B487：紫微流年干支立春界判定（B3005 起实现迁 ziwei_liunian_ganzhi.ts——
 * 依赖仅 ephemeris-light+app-core，八字侧轻消费方免拉 engine-ziwei 全家）。
 */
import { resolveLiunianGanZhi } from './ziwei_liunian_ganzhi.ts';
export { resolveLiunianGanZhi };

/** 本命层飞星（生年干四化落宫，内联构造避免依赖 chart.daxian）
 *  B949：四化表改为**版本感知**（getSihuaTable(chart.sihuaVersion)）——原注释自称「复用
 *  SIHUA_TABLE 北派」，在中州派/钦天门配置下生年四化会错版。 */
function buildNatalMap(chart: ZiweiChart, gan: string): FlyingStarLayer['palaceMap'] {
  const find = (star: string) => {
    const idx = chart.palaces.findIndex(
      (p) => p.mainStars.includes(star) || p.auxStars.includes(star) || p.shaStars.includes(star),
    );
    return { star, palace: idx, palaceName: idx >= 0 ? chart.palaces[idx].name : '' };
  };
  const sihuaTable = getSihuaTable(chart.sihuaVersion);
  // B3961：缺表项不再兜甲年四化（空干 ⇒ t 为空对象 ⇒ 四项 find('') 均不得宫）
  const t = sihuaTable[gan] ?? SIHUA_TABLE[gan] ?? { lu: '', quan: '', ke: '', ji: '' };
  return { '化禄': find(t.lu), '化权': find(t.quan), '化科': find(t.ke), '化忌': find(t.ji) };
}
