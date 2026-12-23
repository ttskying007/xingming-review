/**
 * B2365：渊海子平《喜忌篇》续批 1 判（pian1 B2343 已装 4 判之补漏）
 *  - beiLuXiCai 背禄喜财：食神透（年/月/时干）+ 财星（正财/偏财）透或支藏≥1 →「十干背禄，岁时喜见财星」（背禄=食神别称，格喜财生护）。
 * 口径：透=年月时三干（getTenGod）；支藏财=四支藏干含财星（日干跳过、日支藏干仍计）。
 * 诚实不装（查重结论）：运至比肩背禄逐马（运域）；五行正贵忌冲刑/四柱喜三合六合（泛化总纲无独立判据）；官杀两停存憎弃（去留舒配 geju8 ⑤域）；贪合忘官（geju15 ②丁日壬众）；戊日午月勿作刃看（geju9 ③戊午转印）；制伏太过贫儒（lun_qisha zhiFuGuoShen）；七杀全彰身旺极贫（lun_qisha 域）；性别类（无杀女人一贵/贵众合多师妮娼婢）。
 */
import { getTenGod, ZHI_CANG_GAN } from './bazi_engine.ts';

export interface Xiji2Note { verse: string; verdict: string; quote: string }

export function assessXijiPian2(pillars: Array<{ gan: string; zhi: string }>, dayGan: string): Xiji2Note[] {
  const out: Xiji2Note[] = [];
  const tgans = [pillars[0].gan, pillars[1].gan, pillars[3].gan];
  const shiShenTou = tgans.some((g) => g && getTenGod(dayGan, g) === '食神');
  let cai = 0;
  for (let i = 0; i < 4; i++) {
    if (i === 2) continue;
    const g = pillars[i].gan;
    if (g && (getTenGod(dayGan, g) === '正财' || getTenGod(dayGan, g) === '偏财')) cai++;
    for (const cg of ZHI_CANG_GAN[pillars[i].zhi] || []) {
      const tg = getTenGod(dayGan, cg);
      if (tg === '正财' || tg === '偏财') cai++;
    }
  }
  if (shiShenTou && cai >= 1) {
    out.push({
      verse: '背禄喜财',
      verdict: '食神（背禄）透干而柱见财星，岁时喜之，财以生食、格成富局。',
      quote: '十干背禄，岁时喜见财星',
    });
  }
  return out;
}
