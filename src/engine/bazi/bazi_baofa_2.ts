/**
 * B2351：渊海子平《宝法二》「杀藏官露」补漏判（yuanhai_ziping.txt @29671 附近）
 *  原文：杀藏官露，恶隐善扬；人生遇此，名振乡邦。
 *  判据（可操作化）：正官透干 + 七杀仅藏支不透（恶隐） + 伤官不透（免伤官损官）→名振乡邦。
 *  与 cunjin_sousui「官露财藏」（官透+财藏）判据互补，本判强调杀藏要素。
 *  审计（本批落账）：群兴论六节（当兴/崛起/聚兴/中兴/末兴/论兴亡）全为运依赖类——历批定案不装；
 *  宝法一/二主体（逢官看财/逢杀看印/逢印看官/逢财看杀/月令通官/财生杀旺/印拘身）bazi_baofa_1 已装；
 *  官喜露/财要藏/身旺无依/身旺印旺 cunjin_sousui 已装。
 */
import { getTenGod } from './bazi_engine.ts';

export interface Baofa2Note { verse: string; verdict: string; quote: string }

export function assessBaofa2(pillars: Array<{ gan: string; zhi: string }>, dayGan: string): Baofa2Note[] {
  const out: Baofa2Note[] = [];
  if (!dayGan || !pillars || pillars.length < 4) return out;
  const stems = [pillars[0].gan, pillars[1].gan, pillars[3].gan];
  const hidden = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥']
    .filter((z) => pillars.some((p) => p.zhi === z))
    .flatMap(() => [] as string[]);
  // 支藏干经 getTenGod 逐支判定：杀藏=某支藏干为七杀且无杀透
  const ZHI_CANG: Record<string, string[]> = {
    子: ['癸'], 丑: ['己', '癸', '辛'], 寅: ['甲', '丙', '戊'], 卯: ['乙'], 辰: ['戊', '乙', '癸'],
    巳: ['丙', '庚', '戊'], 午: ['丁', '己'], 未: ['己', '丁', '乙'], 申: ['庚', '壬', '戊'],
    酉: ['辛'], 戌: ['戊', '辛', '丁'], 亥: ['壬', '甲'],
  };
  void hidden;
  const guanTu = stems.filter((g) => getTenGod(dayGan, g) === '正官');
  const shaTu = stems.some((g) => getTenGod(dayGan, g) === '七杀');
  const shangTu = stems.some((g) => getTenGod(dayGan, g) === '伤官');
  const shaHidden = pillars.some((p) => p.zhi && (ZHI_CANG[p.zhi] || []).some((h) => getTenGod(dayGan, h) === '七杀'));
  if (guanTu.length > 0 && !shaTu && shaHidden && !shangTu) {
    out.push({ verse: '杀藏官露', verdict: `正官透干（${guanTu.join('、')}）而七杀仅藏支——恶隐善扬，名振乡邦`, quote: '杀藏官露，恶隐善扬；人生遇此，名振乡邦。' });
  }
  return out;
}
