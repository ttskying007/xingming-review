/**
 * B1642 神峰通考·月建生克歌（L1611-1630）命局级限域实装
 *
 * 三条实装 + 大运域登记：
 * 1. 戊己寅月官杀荣身（L1617）：戊/己日+寅月+天干甲乙≥2 → 重重官杀必荣身 positive；
 *    「身衰」两读登记。
 * 2. 丙丁卯月忌金（L1612）：丙/丁日+卯月+天干庚辛或支酉丑 → 印被伤 negative。
 * 3. 甲乙卯月金降（L1616）：甲/乙日+卯月+天干庚辛或支申酉 → 杀重身轻 negative；
 *    「火旺根深制伏强」反断两读登记。
 * 登记：全歌「水运发荣/西方行运遭殃/运到西方怕酉申」等大运域句子红线仅登记不判。
 */
import { getTenGod } from './bazi_engine';
import type { BaziChart } from './bazi_engine';

export interface YuejianRule {
  id: string;
  hit: boolean;
  verdict: string;
  reason: string;
  citation: string;
}

export interface YuejianResult {
  ruleBasis: string;
  rules: YuejianRule[];
  coverageNote: string;
}

export function assessYuejianGe(chart: BaziChart): YuejianResult {
  const dayGan = chart.day.gan;
  const monthZhi = chart.month.zhi;
  const gans = [chart.year.gan, chart.month.gan, chart.hour.gan];
  const zhis = [chart.year.zhi, chart.day.zhi, chart.hour.zhi];
  const gods = gans.map((g) => getTenGod(dayGan, g));
  const rules: YuejianRule[] = [];

  // 1. 戊己寅月官杀荣身（L1617）
  {
    const muCnt = gans.filter((g) => ['甲', '乙'].includes(g)).length;
    const hit = ['戊', '己'].includes(dayGan) && monthZhi === '寅' && muCnt >= 2;
    rules.push({
      id: '戊己寅月官杀荣身',
      hit,
      verdict: hit ? '重重官杀必荣身（positive·官杀当令透重）' : '不构成',
      reason: hit
        ? `${dayGan}日寅月，天干${gans.filter((g) => ['甲', '乙'].includes(g)).join('、')}官杀重重`
        : `日干${dayGan}/月支${monthZhi}/天干甲乙×${muCnt}（需≥2）；「身衰」两读登记`,
      citation: 'L1617',
    });
  }

  // 2. 丙丁卯月忌金（L1612）
  {
    const metalGan = gans.filter((g) => ['庚', '辛'].includes(g));
    const metalZhi = zhis.filter((z) => ['酉', '丑'].includes(z));
    const hit = ['丙', '丁'].includes(dayGan) && monthZhi === '卯' && (metalGan.length > 0 || metalZhi.length > 0);
    rules.push({
      id: '丙丁卯月忌金',
      hit,
      verdict: hit ? '大怕庚辛酉丑伤（negative·印被伤）' : '不构成',
      reason: hit
        ? `丙丁日卯月印当令，${[...metalGan, ...metalZhi].join('、')}金伤印`
        : `日干${dayGan}/月支${monthZhi}/金现=${metalGan.length + metalZhi.length}`,
      citation: 'L1612',
    });
  }

  // 3. 甲乙卯月金降（L1616）
  {
    const metalGan = gans.filter((g) => ['庚', '辛'].includes(g));
    const metalZhi = zhis.filter((z) => ['申', '酉'].includes(z));
    const hit = ['甲', '乙'].includes(dayGan) && monthZhi === '卯' && (metalGan.length > 0 || metalZhi.length > 0);
    rules.push({
      id: '甲乙卯月金降',
      hit,
      verdict: hit ? '卯宫大怕遇金降（negative·杀重身轻倾向）' : '不构成',
      reason: hit
        ? `甲乙日卯月羊刃当令，${[...metalGan, ...metalZhi].join('、')}金克木`
        : `日干${dayGan}/月支${monthZhi}/金现=${metalGan.length + metalZhi.length}；「火旺根深制伏强」反断两读登记`,
      citation: 'L1616',
    });
  }

  // 4. 午宫怕水子来冲（L1633，五月建午歌）
  {
    const ziZhi = zhis.filter((z) => z === '子');
    const hit = monthZhi === '午' && ziZhi.length > 0;
    rules.push({
      id: '午宫怕水子来冲',
      hit,
      verdict: hit ? '用火逢冲数必凶（negative·子午冲提纲）' : '不构成',
      reason: hit
        ? `月支午用火，${ziZhi.join('、')}子水冲提纲`
        : `月支${monthZhi}/其余支子×${ziZhi.length}`,
      citation: 'L1633',
    });
  }

  // 5. 甲乙秋生九月怕庚辛（L1643，九月建戌歌）
  {
    const metalGan = gans.filter((g) => ['庚', '辛'].includes(g));
    const hit = ['甲', '乙'].includes(dayGan) && monthZhi === '戌' && metalGan.length > 0;
    rules.push({
      id: '甲乙戌月忌金',
      hit,
      verdict: hit ? '火衰金旺怕庚辛（negative·金旺克木）' : '不构成',
      reason: hit
        ? `甲乙日戌月火衰金旺，${metalGan.join('、')}克身`
        : `日干${dayGan}/月支${monthZhi}/天干庚辛×${metalGan.length}`,
      citation: 'L1643',
    });
  }

  // 6. 壬日九月忌财过（L1646，九月建戌歌）
  {
    const tuGan = gans.filter((g) => ['戊', '己'].includes(g));
    const hit = dayGan === '壬' && monthZhi === '戌' && tuGan.length >= 2;
    rules.push({
      id: '壬戌月忌财过',
      hit,
      verdict: hit ? '生居九月忌财过（negative·官杀重而难任财）' : '不构成',
      reason: hit
        ? `壬日戌月，${tuGan.join('、')}官杀重重忌财`
        : `日干${dayGan}/月支${monthZhi}/天干戊己×${tuGan.length}（需≥2）；「无根」两读登记`,
      citation: 'L1646',
    });
  }

  // 7. 子宫午来冲破提纲（L1658，十一月建子歌；「寿元终」红线仅登记，取冲提纲结构）
  {
    const wuZhi = zhis.filter((z) => z === '午');
    const hit = monthZhi === '子' && wuZhi.length > 0;
    rules.push({
      id: '子宫午冲提纲',
      hit,
      verdict: hit ? '午来冲破提纲（negative·子午冲）' : '不构成',
      reason: hit
        ? `月支子，${wuZhi.join('、')}午冲提纲`
        : `月支${monthZhi}/余支午×${wuZhi.length}；「寿元终」寿元红线仅登记`,
      citation: 'L1658',
    });
  }

  // 8. 壬癸丑月有金有土（L1663，十二月建丑歌）
  {
    const jinGan = gans.filter((g) => ['庚', '辛'].includes(g));
    const tuGan2 = gans.filter((g) => ['戊', '己'].includes(g));
    const hit = ['壬', '癸'].includes(dayGan) && monthZhi === '丑' && jinGan.length > 0 && tuGan2.length > 0;
    rules.push({
      id: '壬癸丑月金土',
      hit,
      verdict: hit ? '有金有土格中奇（positive·印杀相生）' : '不构成',
      reason: hit
        ? `壬癸日丑月，天干${[...jinGan, ...tuGan2].join('、')}金土并用`
        : `日干${dayGan}/月支${monthZhi}/干金×${jinGan.length} 干土×${tuGan2.length}`,
      citation: 'L1663',
    });
  }

  // 9. 己干提丑支金局煞旺（L1665，十二月建丑歌）
  {
    const hasSi = zhis.includes('巳');
    const hasYou = zhis.includes('酉');
    const hit = dayGan === '己' && monthZhi === '丑' && hasSi && hasYou;
    rules.push({
      id: '己丑支金局煞旺',
      hit,
      verdict: hit ? '巳酉丑金局煞旺身强格局高（positive·身强两读登记）' : '不构成',
      reason: hit
        ? `己日丑月，支全巳酉丑金局`
        : `日干${dayGan}/月支${monthZhi}/支巳=${hasSi} 支酉=${hasYou}（需全）；「身强」两读登记`,
      citation: 'L1665',
    });
  }

  // 10. 庚辛丑月申居正（L1667，十二月建丑歌）
  {
    const hasShen = zhis.includes('申');
    const hit = ['庚', '辛'].includes(dayGan) && monthZhi === '丑' && hasShen;
    rules.push({
      id: '庚辛丑月禄申',
      hit,
      verdict: hit ? '庚辛丑月申居正（positive·建禄身旺）' : '不构成',
      reason: hit
        ? `庚辛日丑月，支申禄旺`
        : `日干${dayGan}/月支${monthZhi}/支申=${hasShen}`,
      citation: 'L1667',
    });
  }

  return {
    ruleBasis: '神峰通考·月建生克歌',
    rules,
    coverageNote:
      '全歌「水运发荣/西方行运遭殃/岁运宜金怕水缠/运到西方怕酉申/顺行申酉升名利/大限行来最怕寅」等大运/流年域句子红线仅登记不判；「身衰」「火旺制伏强」「无根」两读登记；丁生酉月天干癸去煞结构化模糊（B1643 登记）；命局级断语为倾向提示非定性。',
  };
}
