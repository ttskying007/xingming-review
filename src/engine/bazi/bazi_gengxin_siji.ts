/**
 * B2311 三命通会·论庚辛（十干四季用神续，语料 @134477-137473）
 * 判据口径：月令=月支季节域（春寅卯/夏巳午未/秋申酉/冬亥子丑）；透干=年月时三干；频次=全盘干+支藏干（FQ 标注）；
 * 火有无=全盘干+藏干经 WX_OF 映射（火0 判定）。去重：井栏叉格=明通 geju 域/B2005、金水伤官喜见官=B2297 心镜歌域（本批 K8 为「寒无火」反面警示，另立不冲突）。
 * 诚实不装：运依赖句（行南/入北/行水地/岁运冲刑）、命例引证（己丑庚午庚午丁丑巨富/辛丑庚寅例）、夹丘飞禄运忌、两干无火木不成器复合断、五阴干颠倒论。
 */
import { ZHI_CANG_GAN, getTenGod } from './bazi_engine.ts';

const WX_OF: Record<string, string> = { 甲: '木', 乙: '木', 丙: '火', 丁: '火', 戊: '土', 己: '土', 庚: '金', 辛: '金', 壬: '水', 癸: '水' };

export interface GengxinInput { dayGan: string; pillars: { gan: string; zhi: string }[]; }
export interface GengxinNote { verse: string; verdict: string; quote: string; }

const Q = {
  K1: '庚辛春月正逢财最忌干头比刼来',
  K2: '官煞要分嫌混杂',
  K3: '庚遇亥壬煞喜制',
  K4: '辛逢丙合利名成',
  K5: '遇煞最吉',
  K6: '遇丙二三则吉',
  K7: '孤立一丙乃小人',
  K8: '丁丙无逢金水寒',
  K9: '丙丁若来庚更暖',
  K10: '丁巳齐明両可宜',
  K11: '辛未辛卯坐支财最宜丁丙向干来',
  K12: '贵乎丙火擢元神',
  K13: '庚日都宜丑亥时',
};

const SEASON: Record<string, string> = { 寅: '春', 卯: '春', 巳: '夏', 午: '夏', 未: '夏', 申: '秋', 酉: '秋', 亥: '冬', 子: '冬', 丑: '冬' };

export function assessGengxinSiji(inp: GengxinInput): GengxinNote[] {
  const out: GengxinNote[] = [];
  const { dayGan, pillars } = inp;
  if (dayGan !== '庚' && dayGan !== '辛') return out;
  const stems = [pillars[0].gan, pillars[1].gan, pillars[3].gan];
  const zhis = pillars.map((p) => p.zhi);
  const season = SEASON[pillars[1].zhi];
  const tou = (names: string[]) => stems.map((g) => getTenGod(dayGan, g)).filter((god) => names.includes(god));
  const cnt = (names: string[]) => {
    let n = 0;
    for (const p of pillars) { for (const g of [p.gan, ...(ZHI_CANG_GAN[p.zhi] || [])]) if (names.includes(getTenGod(dayGan, g))) n++; }
    return n;
  };
  const all = pillars.flatMap((p) => [p.gan, ...(ZHI_CANG_GAN[p.zhi] || [])]);
  const wxCnt = (wx: string) => all.filter((g) => WX_OF[g] === wx).length;
  const caiTou = tou(['正财', '偏财']);
  const biJieTou = tou(['比肩', '劫财']);
  const shuiTou = tou(['食神', '伤官']);
  const hasFireAll = wxCnt('火') >= 1;
  const whole = (g: string, z: string) => pillars.some((p) => p.gan === g && p.zhi === z);
  const FQ = '频次口径';
  const TD = '透干口径';

  if (season === '春' && caiTou.length >= 1 && biJieTou.length >= 1) out.push({ verse: '春财忌比劫', verdict: '庚辛春月财透而比劫同透——最忌干头比劫来（' + TD + '）', quote: Q.K1 });
  if (season === '春' && tou(['正官']).length >= 1 && tou(['七杀']).length >= 1) out.push({ verse: '春官煞混杂', verdict: '庚辛春月官煞透干混杂——官煞要分嫌混杂（' + TD + '）', quote: Q.K2 });
  if (dayGan === '庚' && season === '夏' && tou(['七杀']).length >= 1 && shuiTou.length >= 1) out.push({ verse: '庚夏煞喜制', verdict: '庚夏月煞透而壬癸食伤透制——庚遇亥壬煞喜制（' + TD + '）', quote: Q.K3 });
  if (dayGan === '辛' && season === '夏' && stems.includes('丙')) out.push({ verse: '辛夏丙合', verdict: '辛夏月丙透相合——辛逢丙合利名成（' + TD + '）', quote: Q.K4 });
  if (dayGan === '庚' && season === '秋' && cnt(['七杀', '正官']) >= 1 && shuiTou.length >= 1) out.push({ verse: '庚秋煞最吉', verdict: '庚秋月官煞透而壬癸透制引——遇煞最吉（' + TD + '）', quote: Q.K5 });
  if (dayGan === '辛' && season === '秋' && cnt(['正官']) >= 2) out.push({ verse: '辛秋多丙吉', verdict: '辛秋月丙（正官）' + cnt(['正官']) + '次——遇丙二三则吉（' + FQ + '）', quote: Q.K6 });
  if (dayGan === '辛' && season === '秋' && cnt(['正官']) === 1 && tou(['七杀']).length === 0) out.push({ verse: '辛秋孤丙', verdict: '辛秋月仅一丙孤立且无丁煞——孤立一丙乃小人（警示语，' + FQ + '）', quote: Q.K7 });
  if (season === '冬' && !hasFireAll) out.push({ verse: '金水寒', verdict: '庚辛冬月全盘无火（干+藏干）——丁丙无逢金水寒（金水伤官域警示）', quote: Q.K8 });
  if (dayGan === '庚' && season === '冬' && (stems.includes('丙') || stems.includes('丁'))) out.push({ verse: '庚冬火暖', verdict: '庚冬月丙丁透照——丙丁若来庚更暖（' + TD + '）', quote: Q.K9 });
  if (whole('庚', '午') && pillars[1].zhi === '午' && stems.includes('丁')) out.push({ verse: '庚午官印明', verdict: '庚午日生五月丁透——丁巳齐明官印俱明（整柱域）', quote: Q.K10 });
  if ((pillars[2].zhi === '未' || pillars[2].zhi === '卯') && pillars[2].gan === '辛' && (stems.includes('丁') || stems.includes('丙'))) out.push({ verse: '辛未卯坐财', verdict: '辛未/辛卯日坐财而丁丙透——辛未辛卯坐支财最宜丁丙向干来（坐基域）', quote: Q.K11 });
  if (dayGan === '辛' && ['巳', '戌', '寅'].includes(pillars[1].zhi) && stems.includes('丙') && !stems.includes('壬') && !zhis.includes('亥')) out.push({ verse: '辛巳戌寅贵', verdict: '辛日巳戌寅月透丙一贵无壬亥坏格——贵乎丙火擢元神（月令域）', quote: Q.K12 });
  if (dayGan === '庚' && ['申', '酉', '亥', '子', '丑'].includes(pillars[1].zhi) && ['丑', '亥'].includes(pillars[3].zhi) && tou(['食神', '伤官']).length >= 1) out.push({ verse: '庚丑亥时', verdict: '庚日秋冬丑亥时而壬癸食伤透——庚日都宜丑亥时（时柱域）', quote: Q.K13 });
  return out;
}
