/**
 * B1662 四言独步·金神与特例格（神峰通考 L1746-1748）六则命局级结构化
 *
 * 1. 金神带杀身旺为奇（L1746）：时柱乙丑/己巳/癸酉（金神三时）+干七杀透 → positive；
 *    「身旺为奇」身旺口径两读登记（本实装仅取金神+杀结构强判据）；「更行火地」运级登记。
 * 2. 甲乙丑月时金神月干杀双目不明（L1747）：甲/乙日+月支丑+时金神+月干七杀 → negative（健康域目疾）。
 * 3. 二庚夹丙（L1748）：年时干均庚+月或日干丙（夹位）→ positive 奇格；「遇卯伤情逢离顺境」运级登记。
 * 4. 辛日坐巳官印遇禄（L1748）：辛日+日支巳（丙戊禄在巳=官印禄地）→ positive；「顺行南方」运级登记。
 * 5. 阳金遇火透土成名/阴金遇火逢土成刑（L1748）：庚日+干火+干土 → positive；辛日+干火+干土 → negative
 *    （同构阴阳异断，双分支）。
 * 6. 壬寅壬戌阳土透干（L1748）：日柱壬寅或壬戌+干戊（阳土七杀）透+干无己（不混官星）→ positive 名崇禄显。
 *
 * 登记集：六甲生春时金神（水乡不发运级/土重名真复合两读）；乙日卯月金神刚烈（富贵比肩/财旺死绝
 * 语义缠绕两读）；天干二丙地支全寅（死见凶临寿元边缘不实装）；火旺来寅透土坐申（火旺两读+见水伤身
 * 健康复合）；六戌生寅（年份词两读）；秋金坐午（运级+寿元边缘）；庚金坐午辛金坐未（方位运级两读）；
 * 辛逢卯日时带朝阳（朝阳格定义两读）；辛日坐亥月莫临戌（水运目疾=运级条件）；酉金逢离无土月伤
 * （寿元句）；癸日巳亥杀财透露地合伤官（有劳无福复合两读）；壬癸兼金生酉申（土旺贵/水旺贫复合）；
 * 癸向巳宫（运级）。
 */
import { getTenGod } from './bazi_engine';
import type { BaziChart } from './bazi_engine';

export interface JinshenRule {
  id: string;
  hit: boolean;
  verdict: string;
  reason: string;
  citation: string;
}

export interface JinshenSeriesResult {
  ruleBasis: string;
  genderScoped: boolean;
  rules: JinshenRule[];
  coverageNote: string;
}

// 金神三时柱
const JINSHEN_HOURS = new Set(['乙丑', '己巳', '癸酉']);

export function assessJinshenSeries(chart: BaziChart): JinshenSeriesResult {
  const dayGan = chart.day.gan;
  const gans = [chart.year.gan, chart.month.gan, chart.hour.gan];
  const godOf = (g: string) => getTenGod(dayGan, g);
  const gods = gans.map(godOf);
  const countGod = (names: string[]) => gods.filter((x) => x && names.includes(x)).length;
  const hourPillar = `${chart.hour.gan}${chart.hour.zhi}`;
  const rules: JinshenRule[] = [];

  // 1. 金神带杀身旺为奇
  {
    const isJinshen = JINSHEN_HOURS.has(hourPillar);
    const sha = countGod(['七杀']);
    const hit = isJinshen && sha >= 1;
    rules.push({
      id: '金神带杀身旺为奇',
      hit,
      verdict: hit ? '金神带杀，身旺为奇（positive）' : '不构成',
      reason: hit
        ? `时柱${hourPillar}金神+干七杀透`
        : isJinshen ? '时柱金神但干七杀不透' : `时柱${hourPillar}非金神三时；身旺口径两读登记`,
      citation: 'L1746',
    });
  }

  // 2. 甲乙丑月时金神月干杀（目疾）
  {
    const isJiaYi = ['甲', '乙'].includes(dayGan);
    // 「见杀」取官杀宽口径：甲日七杀=庚而庚丑月柱历法非法（五鼠遁），辛丑正官可达
    const god = getTenGod(dayGan, chart.month.gan);
    const sha = god === '七杀' || god === '正官';
    const hit = isJiaYi && chart.month.zhi === '丑' && JINSHEN_HOURS.has(hourPillar) && sha;
    rules.push({
      id: '甲乙丑月金神见杀目不明',
      hit,
      verdict: hit ? '甲乙丑月时带金神，月干见杀，双目不明（negative 健康域）' : '不构成',
      reason: hit
        ? `甲乙日+丑月+时金神${hourPillar}+月干七杀`
        : `条件链（甲乙日=${isJiaYi}/丑月=${chart.month.zhi === '丑'}/时金神=${JINSHEN_HOURS.has(hourPillar)}/月干杀=${sha}）未全中`,
      citation: 'L1747',
    });
  }

  // 3. 二庚夹丙
  {
    const hit =
      chart.year.gan === '庚' && chart.hour.gan === '庚' &&
      (chart.month.gan === '丙' || chart.day.gan === '丙');
    rules.push({
      id: '二庚夹丙',
      hit,
      verdict: hit ? '金旺秋时二庚夹丙，奇格（positive）' : '不构成',
      reason: hit
        ? `年时二庚夹${chart.day.gan === '丙' ? '日' : '月'}干丙`
        : '年时干非二庚或丙不在月日夹位；「遇卯伤情逢离顺境」运级登记',
      citation: 'L1748',
    });
  }

  // 4. 辛日坐巳官印遇禄
  {
    const hit = dayGan === '辛' && chart.day.zhi === '巳';
    rules.push({
      id: '辛日坐巳官印遇禄',
      hit,
      verdict: hit ? '辛日坐巳，官印遇禄，显贵荣福（positive）' : '不构成',
      reason: hit
        ? '辛日+日支巳（丙戊禄在巳=官印禄地）'
        : '辛日或日支巳不满足；「顺行南方」运级登记',
      citation: 'L1748',
    });
  }

  // 5. 阳金遇火透土成名/阴金遇火逢土成刑（双分支）
  {
    // 按五行判：干火现+干土现
    const ELEM: Record<string, string> = {
      甲: '木', 乙: '木', 丙: '火', 丁: '火', 戊: '土',
      己: '土', 庚: '金', 辛: '金', 壬: '水', 癸: '水',
    };
    const gansAll = [chart.year.gan, chart.month.gan, chart.hour.gan];
    const huoXian = gansAll.some((g) => ELEM[g] === '火');
    const tuXian = gansAll.some((g) => ELEM[g] === '土');
    const isYangJin = dayGan === '庚';
    const isYinJin = dayGan === '辛';
    if ((isYangJin || isYinJin) && huoXian && tuXian) {
      rules.push({
        id: '金遇火透土',
        hit: true,
        verdict: isYangJin
          ? '阳金遇火透土成名（positive）'
          : '阴金遇火逢土成刑（negative）',
        reason: `${isYangJin ? '庚（阳金）' : '辛（阴金）'}日+干火土并透`,
        citation: 'L1748',
      });
    } else {
      rules.push({
        id: '金遇火透土',
        hit: false,
        verdict: '不构成',
        reason: `非庚辛日或干火(${huoXian})土(${tuXian})不并透`,
        citation: 'L1748',
      });
    }
  }

  // 6. 壬寅壬戌阳土透干不混官星
  {
    const dayPillar = `${dayGan}${chart.day.zhi}`;
    const isDay = dayPillar === '壬寅' || dayPillar === '壬戌';
    const wuTou = countGod(['七杀']) >= 1 && gans.includes('戊');
    const noHun = !gans.includes('己');
    const hit = isDay && wuTou && noHun;
    rules.push({
      id: '壬寅壬戌阳土透干',
      hit,
      verdict: hit ? '壬寅壬戌阳土透干不混官星，名崇禄显（positive）' : '不构成',
      reason: hit
        ? `日柱${dayPillar}+干戊（阳土七杀）透+无己混官`
        : `日柱${dayPillar}需壬寅/壬戌，或戊不透/己混官（${noHun ? '未混' : '混'}）`,
      citation: 'L1748',
    });
  }

  return {
    ruleBasis: '神峰通考·四言独步（金神与特例格）',
    genderScoped: false,
    rules,
    coverageNote:
      '六甲生春时金神（运级+复合两读）；乙日卯月金神刚烈两读；二丙全寅寿元边缘不实装；火旺来寅复合两读；六戌生寅年份词两读；秋金坐午运级+寿元；庚坐午辛坐未方位运级；辛卯朝阳格两读；辛坐亥水运目疾运级条件；酉金逢离寿元句；癸巳亥地合伤官两读；壬癸兼金复合；癸向巳宫运级。',
  };
}
