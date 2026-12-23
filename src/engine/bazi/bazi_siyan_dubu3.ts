/**
 * B1665 四言独步·续批二（神峰通考 L1768-1770，含「身弱论」小节）六则命局级结构化
 *
 * 1. 甲己日金神（L1768）：甲日+金神时柱+干火现→positive「偏宜火地」；己日+金神时柱→positive
 *    「何劳火制」（原文独指甲己二日，与五鼠遁核验金神时柱仅甲己日可达完全契合）。
 * 2. 六甲寅月透财（L1768）：甲日+寅月+干财（戊己）现→positive「九流成业」；西北运级两读登记。
 * 3. 土生四季日坐庚辛（L1769）：日干庚/辛+日支辰戌丑未（土）→positive「何愁主弱，旺地成名」。
 * 4. 壬坐午位禄马同乡（L1769）：日柱壬午+地支寅午戌三合火局全→positive「格最高强」。
 * 5. 伤官之格女人（L1769，性别限域）：女命+干伤官≥1+干财或印现→positive「返成富贵」；
 *    女命+干伤官+无财印→negative「女人最忌」。
 * 6. 己入亥宫阴木（L1770）：己日+日支亥+干乙（阴木七杀）现+月干丙/丁（印）→positive「月逢印生
 *    自然成福」；无印→negative「怕逢阴木」。
 *
 * 登记集：阳火/阴火无根水乡（无根定义+运级两读）；年干会火日时会金己干用印（复合句主语不清）；
 * 辛金月辰庚无丑库（逆顺运级两读）；辛金坐酉财官临印（B1662 辛日坐巳同构+运级）；阳火申提（从格
 * 重叠）；六甲坐申三重见子须防横死（寿元红线）；丙临申位阳水大忌（B1331 对拍域重叠）；阴水/阳水
 * 无根火乡（无根两读运级）；阳木/乙木无根丑月水金折贵（多字计数两读）；官星桃花/煞星桃花（神煞
 * 咸池+干官杀复合，shensha_calc L169 桃花已有但格级组合语证两读）；食神生胜似财官（浊清两读）；
 * 壬寅壬戌阳土透出（B1662 规则6 重叠）；丙火无根子申全见无制无生（「无制无生」判据两读登记）；
 * 丁酉阴柔不怕多水比肩透露（干丙比肩+多水双判据复合两读）。
 */
import { getTenGod, ZHI_CANG_GAN } from './bazi_engine';
import type { BaziChart } from './bazi_engine';

export interface Siyan3Rule {
  id: string;
  hit: boolean;
  verdict: string;
  reason: string;
  citation: string;
}

export interface SiyanDubu3Result {
  ruleBasis: string;
  genderScoped: boolean;
  rules: Siyan3Rule[];
  coverageNote: string;
}

// 金神三时柱（与 bazi_jinshen_series.ts JINSHEN_HOURS 同源口径）
const JINSHEN_HOURS = new Set(['乙丑', '己巳', '癸酉']);

const TU_BRANCHES = ['辰', '戌', '丑', '未'];

export function assessSiyanDubu3(chart: BaziChart, gender: 'male' | 'female'): SiyanDubu3Result {
  const dayGan = chart.day.gan;
  const gans = [chart.year.gan, chart.month.gan, chart.hour.gan];
  const godOf = (g: string) => getTenGod(dayGan, g);
  const gods = gans.map(godOf);
  const countGod = (names: string[]) => gods.filter((x) => x && names.includes(x)).length;
  const hourPillar = chart.hour.gan + chart.hour.zhi;
  const rules: Siyan3Rule[] = [];

  // 1. 甲己日金神
  {
    const isJinshen = JINSHEN_HOURS.has(hourPillar);
    if (isJinshen && (dayGan === '甲' || dayGan === '己')) {
      // 原文「偏宜火地」=干火透（丙丁食伤调候制杀）
      const huoGan = ['丙', '丁'].some((g) => gans.includes(g));
      const hitJia = dayGan === '甲' && huoGan;
      const hitJi = dayGan === '己';
      const hit = hitJia || hitJi;
      rules.push({
        id: '甲己日金神',
        hit,
        verdict: hit
          ? dayGan === '己'
            ? '己日金神，何劳火制（positive）'
            : '甲日金神偏宜火地，干火透（positive）'
          : '甲日金神而干无火（行运火地倾向，原局两读登记）',
        reason: `日干${dayGan}+时柱${hourPillar}金神${dayGan === '甲' ? `+干火${huoGan ? '透' : '不透'}` : ''}`,
        citation: 'L1768',
      });
    } else {
      rules.push({
        id: '甲己日金神',
        hit: false,
        verdict: '不构成',
        reason: '时柱非金神（乙丑/己巳/癸酉）',
        citation: 'L1768',
      });
    }
  }

  // 2. 六甲寅月透财
  {
    const cai = countGod(['正财', '偏财']) >= 1;
    const hit = dayGan === '甲' && chart.month.zhi === '寅' && cai;
    rules.push({
      id: '六甲寅月透财',
      hit,
      verdict: hit ? '六甲寅月透财时节，九流成业（positive）' : '不构成',
      reason: hit
        ? `甲日+寅月+干财透${countGod(['正财', '偏财'])}位`
        : dayGan === '甲' ? '寅月或干财不满足；「西北行程」运级两读登记' : '非甲日',
      citation: 'L1768',
    });
  }

  // 3. 土生四季日坐庚辛
  {
    const hit = ['庚', '辛'].includes(dayGan) && TU_BRANCHES.includes(chart.day.zhi);
    rules.push({
      id: '土生四季日坐庚辛',
      hit,
      verdict: hit ? '土生四季日坐庚辛，何愁主弱，旺地成名（positive）' : '不构成',
      reason: hit
        ? `日柱${dayGan}${chart.day.zhi}（土支生金）`
        : '日干非庚辛或日支非辰戌丑未',
      citation: 'L1769',
    });
  }

  // 4. 壬坐午位禄马同乡
  {
    const zhis = [chart.year.zhi, chart.month.zhi, chart.day.zhi, chart.hour.zhi];
    const huoJu = ['寅', '午', '戌'].every((z) => zhis.includes(z));
    const hit = dayGan === '壬' && chart.day.zhi === '午' && huoJu;
    rules.push({
      id: '壬坐午位禄马同乡',
      hit,
      verdict: hit ? '壬坐午位禄马同乡，重遇火局，格最高强（positive）' : '不构成',
      reason: hit
        ? `壬午日+寅午戌火局（${zhis.join('')}）`
        : dayGan === '壬' ? '日支非午或火局不全' : '非壬日',
      citation: 'L1769',
    });
  }

  // 5. 伤官之格女人（性别限域）
  {
    if (gender === 'female') {
      const sg = countGod(['伤官']) >= 1;
      if (sg) {
        const cai = countGod(['正财', '偏财']) >= 1;
        const yin = countGod(['正印', '偏印']) >= 1;
        rules.push({
          id: '伤官之格女人',
          hit: true,
          verdict: cai || yin
            ? '伤官之格女命带财带印，返成富贵（positive）'
            : '伤官之格女人最忌（negative）',
          reason: cai || yin
            ? `干伤官${countGod(['伤官'])}位+${cai ? '财' : ''}${yin ? '印' : ''}并现`
            : '干伤官而财印俱不透',
          citation: 'L1769',
        });
      } else {
        rules.push({
          id: '伤官之格女人',
          hit: false,
          verdict: '不构成',
          reason: '女命干无伤官',
          citation: 'L1769',
        });
      }
    } else {
      rules.push({
        id: '伤官之格女人',
        hit: false,
        verdict: '不构成',
        reason: '性别限域规则，男命不评',
        citation: 'L1769',
      });
    }
  }

  // 6. 己入亥宫阴木
  {
    if (dayGan === '己' && chart.day.zhi === '亥') {
      const yiSha = gans.includes('乙'); // 己日乙=七杀（阴木）
      if (yiSha) {
        const yinYue = ['丙', '丁'].includes(chart.month.gan); // 月干印
        rules.push({
          id: '己入亥宫阴木',
          hit: true,
          verdict: yinYue ? '己入亥宫月逢印生，自然成福（positive）' : '己入亥宫怕逢阴木（negative）',
          reason: yinYue
            ? `己日坐亥+干乙七杀+月干${chart.month.gan}印`
            : '己日坐亥+干乙七杀而印不透',
          citation: 'L1770',
        });
      } else {
        rules.push({
          id: '己入亥宫阴木',
          hit: false,
          verdict: '不构成',
          reason: '己日坐亥而干无乙',
          citation: 'L1770',
        });
      }
    } else {
      rules.push({
        id: '己入亥宫阴木',
        hit: false,
        verdict: '不构成',
        reason: '非己日或日支非亥',
        citation: 'L1770',
      });
    }
  }

  // 占位防止 ZHI_CANG_GAN 未用告警（本批口径仅透干，藏干口径两读登记）
  void ZHI_CANG_GAN;

  return {
    ruleBasis: '神峰通考·四言独步（续批二，含身弱论小节）',
    genderScoped: true,
    rules,
    coverageNote:
      '阳火阴火无根水乡（无根两读+运级）；年干会火日时会金（复合两读）；辛金月辰庚无丑库（逆顺运级）；辛金坐酉（B1662 同构）；六甲坐申横死（寿元红线）；丙临申位（B1331 重叠）；水无根火乡（运级）；木无根丑月（计数两读）；官杀桃花（神煞复合两读）；食神浊清（两读）；壬寅壬戌（B1662 重叠）；丙火子申全见（判据两读）；丁酉多水比肩（复合两读）。',
  };
}
