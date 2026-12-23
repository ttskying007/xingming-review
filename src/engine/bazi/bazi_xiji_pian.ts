/**
 * B2343：渊海子平《喜忌篇》（yuanhai_ziping.txt @23221）非外格 4 判
 *  - jianLuHuiSha 建禄会杀：月支日主建禄位 + 七杀透或支藏≥2 →「月令虽逢建禄，切忌会杀为凶」
 *  - yinShengJiCai 印生忌财：月支藏正印 + 年/时干财星 →「印綬生月，岁时忌见财星」（运句不装）
 *  - jieCaiShiRen 时逢阳刃：时支阳刃位 + 劫财透 →「劫财阳刃，切忌时逢」（岁运併临句不装）
 *  - guanWangShenRuo 官旺身弱：官杀（干+支藏）≥4 且帮身（比劫印）≤2 →「柱中官星太旺，天元羸弱之名」
 * 口径：透=年月时三干（getTenGod）；建禄表/阳刃表同 bazi_qunxing_lun B2335 口径。
 * 诚实不装（查重结论）：喜忌篇外格 11 格全已装（归禄/六乙鼠贵/壬骑龙背/井栏叉/拱禄/六阴朝阳/时上偏财/丑遥巳/子遥巳/刑合格→guilu_ge/jinsheng_2/3/mingtong_geju12/gengxin_siji/liushi_rishiduan）；杀化权印/制伏太过/杀全彰（bazi_lun_qisha B2323 七判域）；日干旺甚无依（cunjin_sousui B2291 域）；贪财坏印（liushen_pian B1951 ⑪域）。
 */
import { getTenGod, ZHI_CANG_GAN } from './bazi_engine.ts';

export interface XijiNote { verse: string; verdict: string; quote: string }

const JIANLU: Record<string, string> = { 甲: '寅', 乙: '卯', 丙: '巳', 戊: '巳', 丁: '午', 己: '午', 庚: '申', 辛: '酉', 壬: '亥', 癸: '子' };
const YR_ZHI: Record<string, string> = { 甲: '卯', 丙: '午', 戊: '午', 庚: '酉', 壬: '子' };

/**
 * 喜忌篇（**条文注记版**）：逐条产出 `XijiNote[]`。
 *
 * B3930：原名 `assessXijiPian`，与 `bazi_xiji_pian1.assessXijiPian`（**规则判定版**，返回 `XijiPianResult`）
 * 同名不同义（入参/返回/来源都不同）⇒ 改为 `assessXijiPianNotes`，避免调用方拿错版本。
 */
export function assessXijiPianNotes(pillars: Array<{ gan: string; zhi: string }>, dayGan: string): XijiNote[] {
  const out: XijiNote[] = [];
  if (!dayGan || !pillars || pillars.length < 4) return out;
  const god = (g: string) => getTenGod(dayGan, g) || '';
  const tgs = [pillars[0]?.gan, pillars[1]?.gan, pillars[3]?.gan].filter((g) => g && g !== dayGan) as string[];
  const zhis = pillars.map((p) => p.zhi);
  const allGans = pillars.flatMap((p, i) => (i === 2 ? [] : [p.gan]).concat(ZHI_CANG_GAN[p.zhi] || []));

  // ① 建禄会杀
  if (JIANLU[dayGan] && pillars[1]?.zhi === JIANLU[dayGan]) {
    const shaTou = tgs.filter((g) => god(g) === '七杀');
    const shaCang = allGans.filter((g) => god(g) === '七杀');
    if (shaTou.length || shaCang.length >= 2) {
      out.push({ verse: '建禄会杀', quote: '月令虽逢建禄，切忌会杀为凶', verdict: `月支${JIANLU[dayGan]}建禄${shaTou.length ? '，七杀透干（' + shaTou.join('、') + '）' : '，支藏七杀' + shaCang.length + '次'}——会杀为凶` });
    }
  }

  // ② 印生忌财（月支藏正印 + 年/时干财星）
  const yueYin = (ZHI_CANG_GAN[pillars[1]?.zhi] || []).some((g) => god(g) === '正印');
  const suiCai = [pillars[0]?.gan, pillars[3]?.gan].filter((g) => g && god(g) === '正财' || g && god(g) === '偏财') as string[];
  if (yueYin && suiCai.length) {
    out.push({ verse: '印生忌财', quote: '印綬生月，岁时忌见财星', verdict: `月支藏正印而岁/时干见财（${suiCai.join('、')}）——财星坏印（运入财乡退身避位句不装，诚实注记）` });
  }

  // ③ 时逢阳刃劫财
  if (YR_ZHI[dayGan] && pillars[3]?.zhi === YR_ZHI[dayGan]) {
    const jie = tgs.filter((g) => god(g) === '劫财');
    if (jie.length) {
      out.push({ verse: '时逢阳刃', quote: '劫财阳刃，切忌时逢', verdict: `时支${YR_ZHI[dayGan]}阳刃+劫财透干（${jie.join('、')}）——切忌时逢（岁运併临灾殃立至句属运域不装）` });
    }
  }

  // ④ 官旺身弱
  const guanSha = allGans.filter((g) => god(g) === '正官' || god(g) === '七杀').length;
  const bang = allGans.filter((g) => ['比肩', '劫财', '正印', '偏印'].includes(god(g))).length;
  if (guanSha >= 4 && bang <= 2) {
    out.push({ verse: '官旺身弱', quote: '柱中官星太旺，天元羸弱之名', verdict: `官杀${guanSha}次而帮身仅${bang}次——柱中官星太旺，天元羸弱` });
  }
  return out;
}
