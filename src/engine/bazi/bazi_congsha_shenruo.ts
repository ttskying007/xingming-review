/**
 * B1667 身弱论补三日柱+弃命从杀格首段（神峰通考 L1780/L1783-1789）五则命局级结构化
 *
 * 1. 癸酉见财成格（L1780）：癸酉日+干丙或丁（财）现→positive「见财成格」。
 * 2. 癸巳火土透财（L1780）：癸巳日+干火土≥2+干丙丁（财）透→positive「透财名彰」；
 *    支亥/子（癸露根）→negative「露根则贱」（宽口径，露根计数两读登记）。
 * 3. 甲乙无根申酉目疾（L1783，健康域目疾可评 B1662 先例）：甲/乙日+支申酉全+干庚辛（杀官）
 *    现+支无亥卯未寅（根气）→negative「杀合逢之双目必朽」。
 * 4. 戊己亥月身弱为美（L1786）：戊/己日+月支亥（财月身弱）→positive；卯月同推嫌根劫比
 *    （月支卯+干戊己比劫≥1→negative）。双分支。
 * 5. 庚金寅官火局（L1787）：庚日+支含寅+寅午戌三合火局全→positive「南方有贵」；
 *    尾句「须防寿促」寿元红线登记不评（只登记不判）。
 *
 * 登记集：辛未卯提入格（何格两读）；甲乙木五月水多金多（计数两读，B1608 已有丑月同构）；
 * 乙木酉月见水为奇（B1664 规则2 重叠）；乙木坐酉庚丁透露（孤神得失两读）；丙火申提从杀
 * （从格+寿促红线）；阴火酉月弃命就财（从财格+运级）；辛巳休囚官杀运限加金（运级）；
 * 壬日戌提癸干未月（运级+逢冲则绝红线）；弃命从财/从杀总纲（bazi_patterns 从格已实现，
 * B492 geju_break 域重叠）；五言独步段（L1790 起另批）。
 */
import { getTenGod } from './bazi_engine';
import type { BaziChart } from './bazi_engine';

export interface CongshaRule {
  id: string;
  hit: boolean;
  verdict: string;
  reason: string;
  citation: string;
}

export interface CongshaShenruoResult {
  ruleBasis: string;
  genderScoped: boolean;
  rules: CongshaRule[];
  coverageNote: string;
}

export function assessCongshaShenruo(chart: BaziChart): CongshaShenruoResult {
  const dayGan = chart.day.gan;
  const gans = [chart.year.gan, chart.month.gan, chart.hour.gan];
  const zhis = [chart.year.zhi, chart.month.zhi, chart.day.zhi, chart.hour.zhi];
  const rules: CongshaRule[] = [];

  // 1. 癸酉见财成格
  {
    const hit = dayGan === '癸' && chart.day.zhi === '酉' && ['丙', '丁'].some((g) => gans.includes(g));
    rules.push({
      id: '癸酉见财成格',
      hit,
      verdict: hit ? '癸酉身弱见财成格（positive）' : '不构成',
      reason: hit ? `癸酉日+干财${gans.filter((g) => g === '丙' || g === '丁').join('')}透` : '非癸酉日或干无丙丁财',
      citation: 'L1780',
    });
  }

  // 2. 癸巳火土透财
  {
    if (dayGan === '癸' && chart.day.zhi === '巳') {
      const huotu = gans.filter((g) => ['丙', '丁', '戊', '己'].includes(g)).length;
      const caiTou = ['丙', '丁'].some((g) => gans.includes(g));
      const luGen = ['亥', '子'].some((z) => zhis.includes(z));
      if (huotu >= 2 && caiTou && !luGen) {
        rules.push({
          id: '癸巳火土透财',
          hit: true,
          verdict: '癸巳火土重见透财名彰（positive）',
          reason: `干火土${huotu}见+干财透+支无亥子露根`,
          citation: 'L1780',
        });
      } else if (luGen) {
        rules.push({
          id: '癸巳火土透财',
          hit: true,
          verdict: '癸巳露根则贱（negative）',
          reason: `支${luGen ? zhis.filter((z) => z === '亥' || z === '子').join('') : ''}癸水露根`,
          citation: 'L1780',
        });
      } else {
        rules.push({
          id: '癸巳火土透财',
          hit: false,
          verdict: '不构成',
          reason: '干火土不足2或财不透；「露根」计数两读登记',
          citation: 'L1780',
        });
      }
    } else {
      rules.push({
        id: '癸巳火土透财',
        hit: false,
        verdict: '不构成',
        reason: '非癸巳日',
        citation: 'L1780',
      });
    }
  }

  // 3. 甲乙无根申酉目疾（健康域）
  {
    if (dayGan === '甲' || dayGan === '乙') {
      const shenYou = ['申', '酉'].every((z) => zhis.includes(z));
      const shaGuan = gans.some((g) => ['庚', '辛'].includes(getTenGod(dayGan, g) === '七杀' || getTenGod(dayGan, g) === '正官' ? g : ''));
      const wuGen = !['亥', '卯', '未', '寅'].some((z) => zhis.includes(z));
      if (shenYou && shaGuan && wuGen) {
        rules.push({
          id: '甲乙无根申酉目疾',
          hit: true,
          verdict: '甲乙无根杀合逢之，双目必朽（negative，健康域目疾）',
          reason: `${dayGan}日+支申酉全+干庚辛杀官透+支无亥卯未寅根气`,
          citation: 'L1783',
        });
      } else {
        rules.push({
          id: '甲乙无根申酉目疾',
          hit: false,
          verdict: '不构成',
          reason: `申酉${shenYou ? '全' : '不全'}/${shaGuan ? '杀官透' : '杀官不透'}/${wuGen ? '无根' : '有根'}`,
          citation: 'L1783',
        });
      }
    } else {
      rules.push({
        id: '甲乙无根申酉目疾',
        hit: false,
        verdict: '不构成',
        reason: '非甲乙日',
        citation: 'L1783',
      });
    }
  }

  // 4. 戊己亥月身弱为美
  {
    if (dayGan === '戊' || dayGan === '己') {
      const biJie = gans.filter((g) => g === '戊' || g === '己').length;
      if (chart.month.zhi === '亥') {
        rules.push({
          id: '戊己亥月身弱为美',
          hit: true,
          verdict: '戊己亥月身弱为美（positive）',
          reason: `${dayGan}日+亥月（财月）`,
          citation: 'L1786',
        });
      } else if (chart.month.zhi === '卯' && biJie >= 1) {
        rules.push({
          id: '戊己亥月身弱为美',
          hit: true,
          verdict: '戊己卯月嫌根劫比（negative）',
          reason: `卯月同推+干比劫${biJie}位`,
          citation: 'L1786',
        });
      } else {
        rules.push({
          id: '戊己亥月身弱为美',
          hit: false,
          verdict: '不构成',
          reason: '月支非亥/卯（卯月无比劫不触发）',
          citation: 'L1786',
        });
      }
    } else {
      rules.push({
        id: '戊己亥月身弱为美',
        hit: false,
        verdict: '不构成',
        reason: '非戊己日',
        citation: 'L1786',
      });
    }
  }

  // 5. 庚金寅官火局
  {
    if (dayGan === '庚') {
      const huoJu = ['寅', '午', '戌'].every((z) => zhis.includes(z));
      const hit = zhis.includes('寅') && huoJu;
      rules.push({
        id: '庚金寅官火局',
        hit,
        verdict: hit
          ? '庚金无根寅官火局，南方有贵（positive；尾句须防寿促寿元红线登记不判）'
          : '不构成',
        reason: hit ? `庚日+支寅+寅午戌火局（${zhis.join('')}）` : '火局不全或支无寅',
        citation: 'L1787',
      });
    } else {
      rules.push({
        id: '庚金寅官火局',
        hit: false,
        verdict: '不构成',
        reason: '非庚日',
        citation: 'L1787',
      });
    }
  }

  return {
    ruleBasis: '神峰通考·身弱论补+弃命从杀格首段',
    genderScoped: false,
    rules,
    coverageNote:
      '辛未卯提入格（两读）；甲乙五月水金计数（B1608 同构）；乙木酉月见水（B1664 重叠）；乙木坐酉庚丁（两读）；丙火申提从杀（从格+寿促红线）；阴火弃命就财（运级）；辛巳运限加金（运级）；壬戌提癸未月（运级+绝红线）；弃命从财从杀总纲（bazi_patterns 从格重叠）；五言独步（L1790 起另批）。',
  };
}
