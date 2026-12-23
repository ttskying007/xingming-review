/**
 * B2185 望斗经中篇·下篇判据引擎（A 方向·七政四余语证实装）
 * 语料：docs/gj/txt/minghai_quanbian_juan3_wangdou_lantai.txt @2100~4200 段（上篇后剩余，B2181 装上篇八线）。
 * 语证原文（OCR 照录）：「命主金，定是富貴之命。如金主遇火，火主遇木，皆尅我也，必主陋巷安居，
 * 夭折人也。」「前土遇水，火遇金，金谷園中而作主；金見火，土見木，單瓢陋巷以安身。」
 * 「日躔陰度，月鎮陽宫。逢薄蝕，早喪父母；居命宫，多尅妻孥。」「金孛爲媒多侍妾，
 * 火羅背約奪人夫。」「寡宿當臨，好守煙霞深處；孤神對照，宜居泉石林中。」
 * 判据口径：同度=mansionName 相等；星五行表复用 qizheng_hepan STAR_WUXING 口径。
 * 诚实不装：天狗临儿/地丧（已在 qizheng_guolao_dingge 子星忌格装过，防重复）；
 * 寡宿烟霞/孤神泉石（神煞位属 guanyao 域）；五鬼克身/三刑克本（五鬼定义域+OCR 释疑段混注不可靠）；
 * 燕赵秦楚晋鲁周齐分野断（分野宫表无权威对齐源）；绝处逢生（需纳音五行联批，待后续批）。
 */
import type { AstroChart } from '../types.ts';

export interface WangdouZhongxiaNote {
  rule: string;
  verdict: string;
  quote: string;
}

const STAR_WUXING: Record<string, string> = {
  太阳: '火', 太阴: '水', 火星: '火', 水星: '水', 木星: '木', 金星: '金', 土星: '土',
  罗睺: '火', 计都: '土', 紫气: '木', 月孛: '水',
};
const RULER_WUXING: Record<string, string> = { 金: '金', 木: '木', 水: '水', 火: '火', 土: '土' };
const KE: Record<string, string> = { 木: '土', 土: '水', 水: '火', 火: '金', 金: '木' };
const ZHI_ORDER = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'];

function starOf(chart: AstroChart, name: string) {
  for (const [, sp] of Object.entries(chart.stars)) {
    if (sp.name === name) return sp;
  }
  return null;
}

/** 同度判定：mansionName 相等 */
function sameMansion(chart: AstroChart, a: string, b: string): boolean {
  const sa = starOf(chart, a);
  const sb = starOf(chart, b);
  return !!(sa?.mansionName && sb?.mansionName && sa.mansionName === sb.mansionName);
}

export function assessWangdouZhongxia(chart: AstroChart): WangdouZhongxiaNote[] {
  const notes: WangdouZhongxiaNote[] = [];
  const rulerEl = RULER_WUXING[chart.mingGongRuler ?? ''] ?? null;
  if (rulerEl) {
    // 命主受克线：盘上克我之星
    const mingZhi = (chart.mingGongName ?? '')[0];
    const woKe = Object.entries(STAR_WUXING)
      .filter(([n, el]) => KE[el] === rulerEl)
      .filter(([n]) => {
        const sp = starOf(chart, n);
        return sp && mingZhi && sp.palaceName === mingZhi; // 克我之星入命宫方应（防全盘五行覆盖假阳）
      })
      .map(([n]) => n);
    if (woKe.length > 0) {
      notes.push({
        rule: '命主受克',
        verdict: `命宫主星${chart.mingGongRuler}，盘中${woKe.join('/')}尅我——陋巷安居，主贫夭之象`,
        quote: '如金主遇火，火主遇木，皆尅我也，必主陋巷安居，夭折人也',
      });
    } else {
      notes.push({
        rule: '命主得位',
        verdict: `命宫主星${chart.mingGongRuler}，盘中无尅我之曜——定是富贵之命`,
        quote: '命主金，定是富貴之命',
      });
    }
  }
  // 金谷线：土遇水 / 火遇金 同度
  if (sameMansion(chart, '土星', '水星') || sameMansion(chart, '火星', '金星')) {
    notes.push({ rule: '金谷园主', verdict: '土水相会/火金同度——金谷园中而作主，富局', quote: '前土遇水，火遇金，金谷園中而作主' });
  }
  // 陋巷线：金见火 / 土见木 同度
  if (sameMansion(chart, '金星', '火星') || sameMansion(chart, '土星', '木星')) {
    notes.push({ rule: '单瓢陋巷', verdict: '金火同度/土木同度——单瓢陋巷以安身', quote: '金見火，土見木，單瓢陋巷以安身' });
  }
  // 日躔阴度/月镇阳宫：宫支序奇=阴，偶=阳
  const sun = starOf(chart, '太阳');
  const moon = starOf(chart, '太阴');
  const yinYang = (palace?: string) => {
    const i = ZHI_ORDER.indexOf(palace ?? '');
    return i < 0 ? null : i % 2 === 0 ? '阳' : '阴';
  };
  const sunYY = yinYang(sun?.palaceName);
  const moonYY = yinYang(moon?.palaceName);
  if (sunYY === '阴' && moonYY === '阳') {
    notes.push({ rule: '日阴月阳', verdict: '日躔阴宫而月镇阳宫——早丧父母，多尅妻孥之象', quote: '日躔陰度，月鎮陽宫。逢薄蝕，早喪父母；居命宫，多尅妻孥' });
  }
  // 金孛/火罗人际线
  if (sameMansion(chart, '金星', '月孛')) {
    notes.push({ rule: '金孛为媒', verdict: '金孛同度——为媒多侍妾', quote: '金孛爲媒多侍妾' });
  }
  if (sameMansion(chart, '火星', '罗睺')) {
    notes.push({ rule: '火罗背约', verdict: '火罗同度——背约夺人夫', quote: '火羅背約奪人夫' });
  }
  // B2255 望斗经中篇续装（minghai @5200~6400 段）：
  const ZHI = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'];
  const mg0 = (chart.mingGongName ?? '')[0];
  const baseIdx = ZHI.indexOf(mg0);
  const tianZhai = baseIdx >= 0 ? ZHI[(baseIdx + 7) % 12] : null; // 田宅宫=命宫+7（与上篇 B2181 同基准）
  const inPalace = (name: string, gong: string | null) => {
    if (!gong) return false;
    const sp = starOf(chart, name);
    return !!sp?.palaceName && sp.palaceName === gong;
  };
  // W1 金木居田宅宫→承父基而发积（泛化注明：原文「金木居豳」OCR 歧义，取金/木居田宅最小判据）
  const w1 = ['金星', '木星'].filter((n) => inPalace(n, tianZhai));
  if (w1.length > 0) {
    notes.push({
      rule: '金木居田宅承父基',
      verdict: `金木居田宅宫（${tianZhai}）——承父基而发积（${w1.join('/')}）`,
      quote: '金木居豳，主到田園，承父基而發積；田來本主，守祖業以昌榮',
    });
  }
  // W2 土居四季宫→肌必丰肥（同宫级；季节令差异诚实不装）
  if (['辰', '戌', '丑', '未'].some((g) => inPalace('土星', g))) {
    const tp = starOf(chart, '土星');
    notes.push({
      rule: '土居四季肌丰肥',
      verdict: `土星居四季土宫（${tp?.palaceName ?? ''}）——肌必豐肥`,
      quote: '土旺四季，肌必豐肥',
    });
  }
  // W3 火土同宫→终作无成之子（同宫级最小判据）
  const huox = starOf(chart, '火星');
  const tux = starOf(chart, '土星');
  if (huox?.palaceName && tux?.palaceName && huox.palaceName === tux.palaceName) {
    notes.push({
      rule: '熒星近土无成',
      verdict: `火星近土星同宫（${huox.palaceName}）——終作無成之子`,
      quote: '熒星近土，終作無成之子',
    });
  }
  // W4 金星居辰宫→永为破落之徒（同宫级）
  if (inPalace('金星', '辰')) {
    notes.push({
      rule: '太白逢辰破落',
      verdict: '金星居辰宫——永為破落之徒，無發達矣',
      quote: '太白逢辰，永爲破落之徒，無發達矣',
    });
  }
  // B2257 望斗经中篇续装（minghai @6400~7600 段）：
  const CHONG: Record<string, string> = { 子: '午', 午: '子', 丑: '未', 未: '丑', 寅: '申', 申: '寅', 卯: '酉', 酉: '卯', 辰: '戌', 戌: '辰', 巳: '亥', 亥: '巳' };
  const sameGong = (a: string, b: string) => {
    const sa = starOf(chart, a); const sb = starOf(chart, b);
    return !!(sa?.palaceName && sb?.palaceName && sa.palaceName === sb.palaceName);
  };
  // V1 主宿随身→名不求而自得（命主星与太阴(身)同宫）
  if (chart.mingGongRuler && sameGong(chart.mingGongRuler, '太阴')) {
    notes.push({
      rule: '主宿随身',
      verdict: `命主星${chart.mingGongRuler}与太阴身同宫——名不求而自得`,
      quote: '主宿隨身，名不求而自得',
    });
  }
  // V2 孛欺金→妻妾用事（月孛(水)与金星同宫，水尅金最小判据）
  if (sameGong('月孛', '金星')) {
    notes.push({
      rule: '孛欺金妻用妾',
      verdict: `月孛与金星同宫（${starOf(chart, '月孛')?.palaceName}）——孛若欺金，妻用妾`,
      quote: '孛若欺金，妻用妾',
    });
  }
  // V3 炁对身→兄弟恰如秦楚（紫气居身宫六冲对照宫）
  const shen = chart.shenGongName?.[0];
  const qiGong = starOf(chart, '紫气')?.palaceName;
  if (shen && qiGong && CHONG[shen] === qiGong) {
    notes.push({
      rule: '炁对身兄弟秦楚',
      verdict: `紫气对照身宫（身${shen}/炁${qiGong}）——兄弟恰如秦楚`,
      quote: '炁字對身，兄弟恰如秦楚',
    });
  }
  // V4 计罗蔽日→父子恩疏（计都或罗睺与太阳同宫）
  const riGong = starOf(chart, '太阳')?.palaceName;
  const bi = ['计都', '罗睺'].filter((n) => sameGong(n, '太阳'));
  if (riGong && bi.length > 0) {
    notes.push({
      rule: '计罗蔽日父恩疏',
      verdict: `${bi.join('/')}与太阳同宫（${riGong}）——計羅蔽日，父子恩疏`,
      quote: '計羅蔽日，父子恩疏',
    });
  }
  return notes;
}
