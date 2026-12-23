/**
 * B2325 渊海子平·论劫财（yuanhai_ziping.txt @14353-14574《论　　劫　　财》专论）
 * 3 判：baiCai 五阳见五阴败财 / jieCai 五阴见五阳劫财 / duoCai 劫财夺财（劫财+财星同透）。
 * 口径：透干=年月时三干；劫财干=getTenGod(dayGan,X)==='劫财'（同我异阴阳）；财星=正财/偏财透干。
 * 诚实不装：性别域句「男命见劫财多剋妻，女命见伤官多剋夫」（无性别参数，历批不装清单）；
 * 「兄见弟弟见兄」伦理对举句（无条件泛判）；夷齐语气句。
 */
import { getTenGod } from './bazi_engine.ts';

export interface JieCaiPillar { gan: string; zhi: string }
export interface JieCaiNote { key: string; verse: string; quote: string; verdict: string }

const YANG = ['甲', '丙', '戊', '庚', '壬'];

export function assessLunJieCai(pillars: JieCaiPillar[], dayGan: string): JieCaiNote[] {
  const out: JieCaiNote[] = [];
  if (!pillars || pillars.length < 4) return out;
  if (!dayGan) return out;
  const push = (key: string, verse: string, quote: string, verdict: string) => out.push({ key, verse, quote, verdict });
  const stems = [pillars[0].gan, pillars[1].gan, pillars[3].gan].filter((g) => g && g !== dayGan);
  const jieTou = stems.filter((g) => getTenGod(dayGan, g) === '劫财');
  const caiTou = stems.filter((g) => ['正财', '偏财'].includes(getTenGod(dayGan, g) || ''));
  const dayYang = YANG.includes(dayGan);
  if (dayYang && jieTou.length >= 1) {
    push('baiCai', '五阳见五阴为败财', '五阳见五阴为败财，主剋妻害子', '阳日主见阴干劫财透出，亦名『逆刃』，为败财，主剋妻害子');
  }
  if (!dayYang && jieTou.length >= 1) {
    push('jieCai', '五阴见五阳为劫财', '五阴见五阳为劫财，主破耗、防小人，不剋妻', '阴日主见阳干劫财透出，亦名『逆刃』，主破耗、防小人，不剋妻');
  }
  if (jieTou.length >= 1 && caiTou.length >= 1) {
    push('duoCai', '劫财夺财', '乙以戊己为财，甲见夺己坏戊', '劫财与财星同透，劫财夺财（如丁以庚辛为财，丙能夺辛破庚），主破耗争竞');
  }
  return out;
}
