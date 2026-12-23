/**
 * B1637 神峰通考·五阴歌（L1556-1562）福德秀气/官禄/名利/从革域限域实装
 *
 * 四条实装 + 两登记：
 * 1. 福德秀气（己巳/己酉/己丑）：己日+地支见巳酉丑任一 → positive（L1557）；
 *    「岁运冲克破荣华不久」=大运域红线仅登记（coverageNote）。
 * 2. 阴木逢牛蛇生八月：乙日+支见丑或巳+酉月 → 官禄不长/文章不足夸 negative（L1558，倾向提示）。
 * 3. 癸临酉丑：癸日+支见酉或丑 → 百事迟延/名利难望 negative（L1560）。
 * 4. 金从革火混杂：庚/辛日+地支全巳酉丑（三合金局）+天干见火 → 空门艺术倾向（L1561-1562，倾向提示非定性）。
 * 登记：阴火巳酉丑句涉寿元（红线不实装）；「阴土蛇鸡去会午」句并入福德秀气两读。
 */
import type { BaziChart } from './bazi_engine';

export interface WuyinRule {
  id: string;
  hit: boolean;
  verdict: string;
  reason: string;
  citation: string;
}

export interface WuyinResult {
  ruleBasis: string;
  rules: WuyinRule[];
  coverageNote: string;
}

const BRANCH_IN = (chart: BaziChart, set: string[]): string[] =>
  [chart.year.zhi, chart.month.zhi, chart.day.zhi, chart.hour.zhi].filter((z) => set.includes(z));

export function assessWuyinGe(chart: BaziChart): WuyinResult {
  const rules: WuyinRule[] = [];
  const dayGan = chart.day.gan;
  const branches = [chart.year.zhi, chart.month.zhi, chart.day.zhi, chart.hour.zhi];
  const gans = [chart.year.gan, chart.month.gan, chart.hour.gan];
  const monthZhi = chart.month.zhi;

  // 1. 福德秀气：己日+地支见巳酉丑任一（L1557）
  {
    const hits = BRANCH_IN(chart, ['巳', '酉', '丑']);
    const hit = dayGan === '己' && hits.length > 0;
    rules.push({
      id: '福德秀气',
      hit,
      verdict: hit ? '福德秀气真希有（贵格倾向）' : '不构成',
      reason: hit
        ? `己日${hits.join('、')}见于支——巳酉丑金局为食伤秀气；岁运冲克破则荣华不久=大运域登记不判（红线）`
        : `日干${dayGan}非己或支无巳酉丑`,
      citation: 'L1557',
    });
  }

  // 2. 阴木逢牛蛇生八月：乙日+支见丑/巳+酉月（L1558）
  {
    const hits = BRANCH_IN(chart, ['丑', '巳']);
    const hit = dayGan === '乙' && hits.length > 0 && monthZhi === '酉';
    rules.push({
      id: '阴木八月官禄',
      hit,
      verdict: hit ? '为官得禄难长久，纵有文章不足夸（倾向提示）' : '不构成',
      reason: hit
        ? `乙日${hits.join('、')}+生居八月（酉）——官杀旺而阴木弱，官禄难久`
        : `日干${dayGan}/支无丑巳/月支${monthZhi}非酉`,
      citation: 'L1558',
    });
  }

  // 3. 癸临酉丑：癸日+支见酉/丑（L1560）
  {
    const hits = BRANCH_IN(chart, ['酉', '丑']);
    const hit = dayGan === '癸' && hits.length > 0;
    rules.push({
      id: '癸酉丑迟延',
      hit,
      verdict: hit ? '百事迟延，名利平生难有望（倾向提示）' : '不构成',
      reason: hit ? `癸日${hits.join('、')}——枭印过旺埋身，行事迟延` : `日干${dayGan}非癸或支无酉丑`,
      citation: 'L1560',
    });
  }

  // 4. 金从革火混杂：庚/辛日+支全巳酉丑+天干见火（L1561-1562）
  {
    const full = ['巳', '酉', '丑'].every((z) => branches.includes(z));
    const fire = gans.filter((g) => ['丙', '丁'].includes(g));
    const hit = ['庚', '辛'].includes(dayGan) && full && fire.length > 0;
    rules.push({
      id: '从革火混杂',
      hit,
      verdict: hit ? '空门艺术倾向（倾向提示非定性）' : '不构成',
      reason: hit
        ? `${dayGan}日支全巳酉丑从革格成，天干${fire.join('、')}混杂——清格被扰，宜艺术/技艺路径`
        : `支全巳酉丑=${full ? '是' : '否'}；天干火=${fire.length > 0 ? '有' : '无'}`,
      citation: 'L1561-1562',
    });
  }

  return {
    ruleBasis: '神峰通考·五阴歌',
    rules,
    coverageNote:
      '「阴火相连巳酉丑生居木日寿难长」涉寿元域红线仅登记不实装；「阴土蛇鸡去会午」之「会午」三合两读并入福德秀气登记；官禄/名利条为倾向提示非诊断；岁运冲克=大运域登记不判。',
  };
}
