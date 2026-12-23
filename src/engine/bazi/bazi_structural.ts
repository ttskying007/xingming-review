import type { BaziChart } from './bazi_engine';
import { ZHI_CANG_GAN, getTwelveChangsheng } from './bazi_engine';

// 干支五行对照（天干+地支共用）
const ELEMENT: Record<string, string> = { '甲': '木', '乙': '木', '丙': '火', '丁': '火', '戊': '土', '己': '土', '庚': '金', '辛': '金', '壬': '水', '癸': '水', '子': '水', '丑': '土', '寅': '木', '卯': '木', '辰': '土', '巳': '火', '午': '火', '未': '土', '申': '金', '酉': '金', '戌': '土', '亥': '水' };
// 地支顺序（循环），用于拱夹中神计算
const ZHI_ORDER = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'];
// 五行相生：生我者
const SHENG: Record<string, string> = { '木': '火', '火': '土', '土': '金', '金': '水', '水': '木' };
// 五行相克表：KE[X] 为克 X 者（如 KE['木']='金'，金克木）；失令判定用 KE[dayElement]===monthElement（月令克日主）
const KE: Record<string, string> = { '木': '金', '火': '水', '土': '木', '金': '火', '水': '土' };

export interface ShiShiDeLingResult {
  dayElement: string;
  monthBenqi: string;
  deLing: boolean;
  level: '得令' | '得生' | '失令' | '无气';
  note: string;
}

/**
 * 失时得令判定：日主五行 vs 月支本气。
 * 同五行=得令；月支本气生日主=得生；月令克日主（KE[dayElement]===monthElement）=失令；其余（日主克月令/泄/无关）=无气。
 */
export function detectShiShiDeLing(chart: BaziChart): ShiShiDeLingResult {
  const dayElement = ELEMENT[chart.day.gan] || '';
  const monthBenqi = (ZHI_CANG_GAN[chart.month.zhi] || [''])[0] || '';
  const monthElement = ELEMENT[monthBenqi] || '';

  let deLing = false;
  let level: ShiShiDeLingResult['level'];
  let note = '';
  // B3868：把"两侧是否都解析成功"提成具名变量（语义更清楚，也让闸门认得出这是设防而非漏判）
  const elementsResolved = dayElement !== '' && monthElement !== '';
  if (!elementsResolved) {
    level = '无气';
    note = '日主或月支本气五行无法识别';
  } else if (elementsResolved && dayElement === monthElement) {
    deLing = true;
    level = '得令';
    note = `${chart.day.gan}日主生于${chart.month.zhi}月，月支本气${monthBenqi}与日主同五行（${dayElement}）`;
  } else if (SHENG[monthElement] === dayElement) {
    level = '得生';
    note = `${chart.day.gan}日主生于${chart.month.zhi}月，月支本气${monthBenqi}（${monthElement}）生日主（${dayElement}）`;
  } else if (KE[dayElement] === monthElement) {
    level = '失令';
    note = `${chart.day.gan}日主生于${chart.month.zhi}月，月支本气${monthBenqi}（${monthElement}）克日主（${dayElement}）`;
  } else {
    level = '无气';
    note = `${chart.day.gan}日主生于${chart.month.zhi}月，月支本气${monthBenqi}（${monthElement}）与日主（${dayElement}）为泄克或无关关系`;
  }

  return { dayElement, monthBenqi, deLing, level, note };
}

export interface GongJiaPair {
  a: string;
  b: string;
  midZhi: string;
}

export interface GongJiaResult {
  pairs: GongJiaPair[];
  gong: GongJiaPair[];
  jia: GongJiaPair[];
}

/**
 * 拱夹判定：四柱地支两两在地支序中相隔一位（index 差 2 或 10，循环等价）→ 拱/夹出中神。
 * gong = 相邻两柱对（年-月、月-日、日-时）；jia = 跨柱对（年-日、年-时、月-时）。
 */
export function detectChaoGongFuJia(chart: BaziChart): GongJiaResult {
  const zhi = [chart.year.zhi, chart.month.zhi, chart.day.zhi, chart.hour.zhi];
  const names = ['年', '月', '日', '时'];
  const pairs: GongJiaPair[] = [];
  const gong: GongJiaPair[] = [];
  const jia: GongJiaPair[] = [];

  for (let i = 0; i < 4; i++) {
    for (let j = i + 1; j < 4; j++) {
      const a = zhi[i];
      const b = zhi[j];
      const idxA = ZHI_ORDER.indexOf(a);
      const idxB = ZHI_ORDER.indexOf(b);
      if (idxA === -1 || idxB === -1) continue;
      const gap = (idxB - idxA + 12) % 12;
      let midZhi = '';
      if (gap === 2) {
        midZhi = ZHI_ORDER[(idxA + 1) % 12];
      } else if (gap === 10) {
        midZhi = ZHI_ORDER[(idxA + 11) % 12];
      }
      if (midZhi === '') continue; // 非拱夹对（地支不相隔一位）不入 pairs
      const pair: GongJiaPair = { a: `${names[i]}${a}`, b: `${names[j]}${b}`, midZhi };
      pairs.push(pair);
      if (j === i + 1) {
        gong.push(pair); // 相邻柱
      } else {
        jia.push(pair); // 跨柱
      }
    }
  }

  return { pairs, gong, jia };
}

export interface ShunNiResult {
  mode: '顺用' | '逆用' | '中和';
  direction: string;
  note: string;
}

/**
 * 顺逆旺衰：身强顺用（喜泄耗克），身弱逆用（喜生扶），中和两可。
 * 可选 scoring.wangshuaiLevel（如 BaziScoring.wangshuaiLevel）辅助判定。
 */
export function detectShunNiWangShuai(chart: BaziChart, scoring?: { wangshuaiLevel?: string }): ShunNiResult {
  const level = scoring?.wangshuaiLevel;
  const strongLevels = ['偏旺', '旺', '太旺', '极旺'];
  const weakLevels = ['偏弱', '弱', '太弱', '极弱'];

  let mode: ShunNiResult['mode'];
  let direction: string;
  let note: string;
  if (strongLevels.includes(level || '')) {
    mode = '顺用';
    direction = '喜泄耗克';
    note = `${chart.day.gan}日主${level}，身强宜顺用，喜食伤泄秀、财星耗身、官杀制身`;
  } else if (weakLevels.includes(level || '')) {
    mode = '逆用';
    direction = '喜生扶';
    note = `${chart.day.gan}日主${level}，身弱宜逆用，喜印星生身、比劫帮扶`;
  } else {
    mode = '中和';
    direction = '两可';
    note = `${chart.day.gan}日主中和，旺衰两可，随大运流年变化取用`;
  }

  return { mode, direction, note };
}

export interface QiangRuoBaiResult {
  qiangRuo: '强' | '弱' | '中';
  wangShuai: string;
  bai: string[];
  note: string;
}

/**
 * 强弱旺衰败判定：
 * 强弱计分 = 地支通根支数（四支藏干含日主五行）+ 其余三干与日主同五行的比劫透干计数；
 * 计分 >= 2 → 强，= 0 → 弱，否则中。败地 = 日干沐浴位所在的地支。
 */
export function detectQiangRuoWangShuaiBai(chart: BaziChart): QiangRuoBaiResult {
  const dayGan = chart.day.gan;
  const dayElement = ELEMENT[dayGan] || '';
  const zhis = [chart.year.zhi, chart.month.zhi, chart.day.zhi, chart.hour.zhi];
  const otherGans = [chart.year.gan, chart.month.gan, chart.hour.gan];

  const rootCount = zhis.filter(z => (ZHI_CANG_GAN[z] || []).some(cg => ELEMENT[cg] === dayElement)).length;
  const touCount = otherGans.filter(g => ELEMENT[g] === dayElement).length;
  const score = rootCount + touCount;

  let qiangRuo: QiangRuoBaiResult['qiangRuo'];
  if (score >= 2) {
    qiangRuo = '强';
  } else if (score === 0) {
    qiangRuo = '弱';
  } else {
    qiangRuo = '中';
  }
  const wangShuai = qiangRuo === '强' ? '旺' : qiangRuo === '弱' ? '衰' : '中和';
  const bai = [...new Set(zhis.filter(z => getTwelveChangsheng(dayGan, z) === '沐浴'))];
  const note = `${dayGan}日主强弱计分 ${rootCount}(通根)+${touCount}(比劫透干)=${score} → ${qiangRuo}（${wangShuai}）${bai.length ? `；败地：${bai.join('、')}` : ''}`;

  return { qiangRuo, wangShuai, bai, note };
}
