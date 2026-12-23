/**
 * B3218 命海卷六「论兄弟刑克歌」+「谕定墓库」——六亲兄弟域+墓库积财域限域实装（非诊断）
 *
 * 语源：docs/gj/txt/minghai_quanbian_juan6.txt
 * ①@2520「比肩逢禄，兄弟名高，兄弟破財」——比肩坐禄支→兄弟名高（正面判）。
 * ②@2582「月上刑冲損道行，棠棣須華少艶妝」——月支逢刑冲→兄弟（棠棣）刑克倾向；
 *   「損道行」OCR 讹字照录（疑「損兄弟」类讹，判据锚「月上刑冲」四字可靠）。
 * ③@9200 段「月家官殺，主兄弟凋零……官殺排門兄壽夭，殺官司户弟狼當」——月令官杀当令→兄弟凋零；
 *   「兄壽夭」句涉寿元仅照录不入判词（寿元红线），判词取「兄弟凋零」。
 * ④@8112「人命若還逢墓庫，積穀拘財難計數，慳貪不使一文錢，至老人呼守錢虜」——
 *   四柱多见辰戌丑未（≥3）→积谷拘财/守钱虏倾向（财富积累型人格，非诊断非寿元）。
 *
 * 登记不装：
 * ①「墓庫原來是葬神，一爲正印細推論。相生相順無相尅，富貴之中次第分」——「相生相顺」无操作定义（方法论句）
 * ②「終始兩般相逢硬，終始猶如石上[图]六。合重上吉位逢」——图片链接打断 OCR 不可正字
 * ③「我如尅彼臻福隆」——「我克彼」指比肩受日主克为常理（同我者无克战），无独立判据价值，登记
 * ④「官殺排門兄壽夭，殺官司户弟狼當」后半寿元域照录不装
 */
import type { BaziChart } from './bazi_engine';
import { ZHI_CANG_GAN } from './bazi_engine';

export interface XiongdiRule {
  id: string;
  hit: boolean;
  verdict: string;
  reason: string;
  quote: string;
  citation: string;
}

export interface XiongdiResult {
  rules: XiongdiRule[];
  ruleBasis: '命海卷六·论兄弟刑克歌+谕定墓库';
  coverageNote: string;
}

/** 十干禄位 */
const GAN_LU: Record<string, string> = {
  甲: '寅', 乙: '卯', 丙: '巳', 丁: '午', 戊: '巳',
  己: '午', 庚: '申', 辛: '酉', 壬: '亥', 癸: '子',
};

/** 六冲对 */
const CHONG: Record<string, string> = {
  子: '午', 午: '子', 丑: '未', 未: '丑', 寅: '申', 申: '寅',
  卯: '酉', 酉: '卯', 辰: '戌', 戌: '辰', 巳: '亥', 亥: '巳',
};

/** 三刑组合（含自刑不入——自刑无对宫参与） */
const SANXING: string[][] = [
  ['寅', '巳', '申'], ['丑', '戌', '未'], ['子', '卯'],
];

const GAN_WX_YIN: Record<string, boolean> = {
  甲: true, 丙: true, 戊: true, 庚: true, 壬: true,
};

function sameWxBiJian(dayGan: string, g: string): boolean {
  // 比肩=与日主同五行同阴阳（日干自身在调用侧已排除）
  const WX: Record<string, string> = {
    甲: '木', 乙: '木', 丙: '火', 丁: '火', 戊: '土',
    己: '土', 庚: '金', 辛: '金', 壬: '水', 癸: '水',
  };
  return WX[g] === WX[dayGan] && (GAN_WX_YIN[g] === GAN_WX_YIN[dayGan]);
}

export function assessXiongdiXingke(chart: BaziChart): XiongdiResult {
  const dayGan = chart.day?.gan ?? '';
  const gans = [chart.year?.gan, chart.month?.gan, chart.day?.gan, chart.hour?.gan]
    .filter(Boolean) as string[];
  const zhis = [chart.year?.zhi, chart.month?.zhi, chart.day?.zhi, chart.hour?.zhi]
    .filter(Boolean) as string[];
  const monthZhi = chart.month?.zhi ?? '';
  const yearZhi = chart.year?.zhi ?? '';
  const dayZhi = chart.day?.zhi ?? '';

  const rules: XiongdiRule[] = [];

  // 判1: 月上刑冲——月支与年/日支六冲，或月支入三刑
  const chongWith: string[] = [];
  if (monthZhi && CHONG[monthZhi] === yearZhi) chongWith.push(`月${monthZhi}冲年${yearZhi}`);
  if (monthZhi && CHONG[monthZhi] === dayZhi) chongWith.push(`月${monthZhi}冲日${dayZhi}`);
  const inSanxing = SANXING.some((trio) => trio.includes(monthZhi)
    && trio.every((z) => z === monthZhi || zhis.includes(z)));
  const hit1 = chongWith.length > 0 || inSanxing;
  rules.push({
    id: '月上刑冲',
    hit: hit1,
    verdict: hit1 ? '兄弟刑克倾向：月上刑冲，棠棣受损（兄弟缘分受阻，宜早离乡自立）（倾向注记·非诊断）' : '不构成',
    reason: hit1
      ? [...chongWith, ...(inSanxing ? [`月${monthZhi}入三刑`] : [])].join('，')
      : '月支无冲无三刑',
    quote: '月上刑冲損道行，棠棣須華少艶妝',
    citation: '命海卷六·论兄弟刑克歌',
  });

  // 判2: 比肩逢禄——天干（非日干位）有比肩且四柱地支见其禄位
  const bijianLu: string[] = [];
  for (let i = 0; i < gans.length; i++) {
    if (i === 2) continue; // 日干位=日主自身，非比肩
    const g = gans[i];
    if (sameWxBiJian(dayGan, g) && GAN_LU[g]) {
      const luZhi = GAN_LU[g];
      if (zhis.includes(luZhi)) bijianLu.push(`${g}坐禄${luZhi}`);
    }
  }
  rules.push({
    id: '比肩逢禄',
    hit: bijianLu.length > 0,
    verdict: bijianLu.length > 0 ? '兄弟名高：比肩逢禄，兄弟有成有名（正面判）' : '不构成',
    reason: bijianLu.length > 0 ? bijianLu.join('，') : '无比肩坐禄',
    quote: '比肩逢禄，兄弟名高',
    citation: '命海卷六·论兄弟刑克歌',
  });

  // 判3: 月家官杀——月支藏干主气为日主之官杀（异五行克我者）
  const WX: Record<string, string> = {
    甲: '木', 乙: '木', 丙: '火', 丁: '火', 戊: '土',
    己: '土', 庚: '金', 辛: '金', 壬: '水', 癸: '水',
  };
  // 克我者为官杀：克日主之五行（金克木/木克土/土克水/水克火/火克金）
  const KE: Record<string, string> = { 木: '金', 土: '木', 水: '土', 火: '水', 金: '火' };
  const dayWx = WX[dayGan] ?? '';
  const guanShaWx = KE[dayWx] ?? '';
  const monthQi = (ZHI_CANG_GAN[monthZhi] ?? [])[0] ?? '';
  const hit3 = !!monthQi && WX[monthQi] === guanShaWx;
  rules.push({
    id: '月家官杀',
    hit: hit3,
    verdict: hit3 ? '兄弟凋零：月家官杀当令，主兄弟凋零少助（倾向注记·非诊断）' : '不构成',
    reason: hit3
      ? `月支${monthZhi}主气${monthQi}为${guanShaWx}（克${dayGan}日主）官杀当令`
      : `月支${monthZhi || '?'}主气非官杀`,
    quote: '月家官殺，主兄弟凋零……官殺排門兄壽夭，殺官司户弟狼當',
    citation: '命海卷六·新增六亲论',
  });

  // 判4: 命逢墓库——辰戌丑未 ≥3
  const muku = zhis.filter((z) => ['辰', '戌', '丑', '未'].includes(z));
  const hit4 = muku.length >= 3;
  rules.push({
    id: '命逢墓库',
    hit: hit4,
    verdict: hit4 ? '积谷拘财：命逢墓库多现，积谷拘财难计数，悭贪守财（守钱虏倾向·人格注记）' : '不构成',
    reason: hit4 ? `四柱墓库支（辰戌丑未）${muku.length}个：${muku.join('')}` : `墓库支仅${muku.length}个（<3）`,
    quote: '人命若還逢墓庫，積穀拘財難計數，慳貪不使一文錢，至老人呼守錢虜',
    citation: '命海卷六·谕定墓库',
  });

  return {
    rules,
    ruleBasis: '命海卷六·论兄弟刑克歌+谕定墓库',
    coverageNote: '「相生相顺富贵次第」方法论句+「终始两般」图片断文本+「我克彼臻福隆」均登记不装；「兄寿夭」句涉寿元仅照录不入判词（寿元红线）；「损道行」OCR 讹字照录（判据锚「月上刑冲」）',
  };
}
