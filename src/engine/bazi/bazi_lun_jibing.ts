/**
 * B2327 渊海子平·论疾病（yuanhai_ziping.txt @3159 起《论　　疾　　病》专论）
 * 5 判（克我五行偏多则相应脏腑病）：muJinShang 木被金伤/huoShuiShang 火遭水克/tuMuShang 土虚木旺/jinHuoShang 金弱火炎/shuiTuShang 水值土伤。
 * 口径：日主五行（木命=甲乙日主）；「多」=克我干（天干）+克我支（地支字，含日支）合计 ≥3；诚实注记频次口径。
 * 诚实不装：脏腑内外细目清单（癆瘵呕血/左瘫右痪等象义罗列，判据粒度不足）；女生堕胎/小儿急慢惊风（性别年龄域）；天干内府/外支所属歌（另域）；《论性情》体貌段（体貌玄断类不装清单，B1959 zengai_xingqing 查重后另批）。
 */
import { JieCaiPillar } from './bazi_lun_jiecai.ts';

export interface JiBingNote { key: string; verse: string; quote: string; verdict: string }

const GAN_WUXING: Record<string, string> = { 甲: '木', 乙: '木', 丙: '火', 丁: '火', 戊: '土', 己: '土', 庚: '金', 辛: '金', 壬: '水', 癸: '水' };
const KE_GAN: Record<string, string[]> = { 木: ['庚', '辛'], 火: ['壬', '癸'], 土: ['甲', '乙'], 金: ['丙', '丁'], 水: ['戊', '己'] };
const KE_ZHI: Record<string, string[]> = { 木: ['申', '酉'], 火: ['亥', '子'], 土: ['寅', '卯'], 金: ['巳', '午'], 水: ['辰', '戌', '丑', '未'] };

export function assessLunJiBing(pillars: JieCaiPillar[], dayGan: string): JiBingNote[] {
  const out: JiBingNote[] = [];
  if (!pillars || pillars.length < 4) return out;
  if (!dayGan || !GAN_WUXING[dayGan]) return out;
  const push = (key: string, verse: string, quote: string, verdict: string) => out.push({ key, verse, quote, verdict });
  const wx = GAN_WUXING[dayGan];
  const keGans = KE_GAN[wx];
  const keZhis = KE_ZHI[wx];
  let cnt = 0;
  for (const p of pillars) {
    if (p.gan && keGans.includes(p.gan)) cnt++;
    if (p.zhi && keZhis.includes(p.zhi)) cnt++;
  }
  if (cnt < 3) return out;
  if (wx === '木') push('muJinShang', '木被金伤', '筋骨疼痛，盖因木被金伤', '木命见庚辛申酉多（频次 ≥3），主肝胆病：惊精虚怯、头眩目暗、筋骨疼痛等（脏腑细目从略）');
  else if (wx === '火') push('huoShuiShang', '火遭水克', '眼暗目昏，多是火遭水剋', '火命见水及亥子旺地（频次 ≥3），主小肠心经之患：口心疼痛、眼暗失明等（脏腑细目从略）');
  else if (wx === '土') push('tuMuShang', '土虚木旺', '土虚乘木旺之乡，脾伤定论', '土命见木及寅卯旺乡（频次 ≥3），主脾胃经受伤：翻胃气噎、泄泻脾伤等（脏腑细目从略）');
  else if (wx === '金') push('jinHuoShang', '金弱火炎', '金弱遇火炎之地，血疾无疑', '金命见火及巳午旺处（频次 ≥3），主大肠肺经受病：咳嗽喘吐、肠风痔漏等（脏腑细目从略）');
  else push('shuiTuShang', '水值土伤', '下元冷疾，只缘水值土伤', '水命见土及四季旺月（频次 ≥3），主膀胱肾经受病：遗精白浊、虚损耳聋等（脏腑细目从略）');
  return out;
}
