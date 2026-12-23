/**
 * B2349：渊海子平《杂论口诀》尾部 4 判（yuanhai_ziping.txt @27150~27530）
 *  ①交驰驿马：四支驿马位≥2 →别土离乡（驿马由年/日支三合局取）
 *  ②受气：日支为日主十二长生绝位 →五行绝处即是胎元，生日逢之名曰受气
 *  ③时逢丙寅：己日丙寅时 →己以丙为正印、寅中甲官，印官同临——冠带簪缨
 *  ④化气十日：日柱∈十日清单 →虽不入格富贵盈餘（化真化假判据属运/深度域，注记引语不判）
 * 口径：驿马表 申子辰马寅/寅午戌马申/巳酉丑马亥/亥卯未马巳；getTwelveChangsheng 复用 bazi_engine。
 * 诚实不装（查重）：食神干旺/倒食（daoshi_lun、liushi_rishiduan 域）/润下稼穑（lun_xingqing、p0_passages）/子午最嫌巳亥·卯酉切忌寅申（jinding_2 注记域）/己入亥宫（shenruo_lun）/福德秀气（liushi_rishiduan、wuyin_ge）/金水双清为道·火土混浊为僧（象义玄断句，判据不可操作化）。
 */
import { getTenGod } from './bazi_engine.ts';
import { getTwelveChangsheng } from './bazi_engine.ts';

export interface Zalun2Note { verse: string; verdict: string; quote: string }

const YIMA: Record<string, string> = {
  申: '寅', 子: '寅', 辰: '寅',
  寅: '申', 午: '申', 戌: '申',
  巳: '亥', 酉: '亥', 丑: '亥',
  亥: '巳', 卯: '巳', 未: '巳',
};
const HUA_SHI_RI = ['甲申', '乙酉', '庚寅', '辛卯', '壬午', '癸未', '丙子', '丁丑', '戊午', '己丑'];

export function assessZalunKoujue2(pillars: Array<{ gan: string; zhi: string }>, dayGan: string): Zalun2Note[] {
  const out: Zalun2Note[] = [];
  if (!dayGan || !pillars || pillars.length < 4) return out;
  const zhis = pillars.map((p) => p.zhi);

  const maZhi = YIMA[zhis[0]] || YIMA[zhis[2]];
  const maCnt = maZhi ? zhis.filter((z) => z === maZhi).length : 0;
  if (maCnt >= 2) out.push({ verse: '交驰驿马', verdict: `四支见${maCnt}处${maZhi}驿马——别土离乡`, quote: '交驰驛马，别土离乡' });

  if (getTwelveChangsheng(dayGan, zhis[2]) === '绝') out.push({ verse: '受气', verdict: '日支居日主绝位——五行绝处即是胎元，生日逢之名曰受气', quote: '五行绝处，即是『胎元』；生日逢之，名曰『受气』' });

  if (dayGan === '己' && pillars[3]?.gan === '丙' && pillars[3]?.zhi === '寅') out.push({ verse: '时逢丙寅', verdict: '己日丙寅时——正印坐官，冠带簪缨', quote: '时逢丙寅，则冠带簪缨' });

  const dayPillar = pillars[2]?.gan + pillars[2]?.zhi;
  if (HUA_SHI_RI.includes(dayPillar)) out.push({ verse: '化气十日', verdict: `${dayPillar}属化者十日——八字虽不入格，富贵亦是盈餘（化真名公巨卿/化假孤儿异姓，真假判据属运域未装）`, quote: '化之真者，名公巨卿；化之假者，孤儿异姓' });
  return out;
}
