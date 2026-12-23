/**
 * B2355：渊海子平《详解定真论》@22708 余段 3 判实装
 *  历批已装（grep 证实）：「干与支同损财伤妻」（p0_passages + siyan_dubu）；财多身弱/日坐空亡/
 *  坐下财官/偏财得位（liuqin_jieyao）。
 *  本批实装：
 *  ①兄弟克重：「干同以为兄弟。如乙以甲为兄，忌庚重也；甲以乙为弟，畏辛多也」——
 *    比劫透干（干同并立）且官杀透干≥2 →兄弟有损难靠（简化口径：不区分长幼位次，诚实注记）。
 *  ②火命金水月兄弟不得力：「以月为兄弟，如火命生酉戌亥子月，言兄弟不得力之断」——
 *    日干丙丁且月支∈[酉戌亥子]。
 *  ③日坐冲刑剋杀：「以日为妻，如在冲刑剋杀之地，言剋妻妾之断」——日支与年/时支六冲，
 *    或日支藏干含七杀（简化口径：刑不计，诚实注记）。
 *  查重不装（诚实登记）：择日三要/年祖月父日身时果（方法论比喻句不可操作化）；
 *  「男取剋干为嗣女取干生为子」性别分叉类历批不装；「以时为子息临死绝之乡」子息十二长生域
 *  cunjin_sousui2 官星时旺已覆盖相邻语义（简化藏干口径）。
 */
import { ZHI_CANG_GAN, getTenGod } from './bazi_engine.ts';

export interface DingzhenNote { verse: string; verdict: string; quote: string }

const CHONG: Record<string, string> = { 子: '午', 午: '子', 丑: '未', 未: '丑', 寅: '申', 申: '寅', 卯: '酉', 酉: '卯', 辰: '戌', 戌: '辰', 巳: '亥', 亥: '巳' };

export function assessDingzhen(pillars: Array<{ gan: string; zhi: string }>, dayGan: string): DingzhenNote[] {
  const out: DingzhenNote[] = [];
  if (!dayGan || !pillars || pillars.length < 4) return out;
  const dayIdx = 2;
  const tuGans = [pillars[0].gan, pillars[1].gan, pillars[3].gan];
  const god = (g: string) => getTenGod(dayGan, g);

  // ① 兄弟克重：比劫透干且官杀透干≥2
  const bijie = tuGans.filter((g) => ['比肩', '劫财'].includes(god(g)));
  const guansha = tuGans.filter((g) => ['正官', '七杀'].includes(god(g)));
  if (bijie.length >= 1 && guansha.length >= 2) {
    out.push({ verse: '兄弟克重', verdict: `比劫透干${bijie.length}次而官杀透干${guansha.length}次（忌克神重）——兄弟有损难靠`, quote: '干同以为兄弟。如乙以甲为兄，忌庚重也；甲以乙为弟，畏辛多也。' });
  }
  // ② 火命金水月兄弟不得力
  if (['丙', '丁'].includes(dayGan) && ['酉', '戌', '亥', '子'].includes(pillars[1].zhi)) {
    out.push({ verse: '火命金水月', verdict: `${dayGan}日生于${pillars[1].zhi}月（金水月）——兄弟不得力之断`, quote: '以月为兄弟，如火命生酉戌亥子月，言兄弟不得力之断。' });
  }
  // ③ 日坐冲刑剋杀：日支与年/时六冲，或日支藏干含七杀
  const dayZhi = pillars[dayIdx].zhi;
  const chongHit = [pillars[0].zhi, pillars[3].zhi].some((z) => CHONG[z] === dayZhi);
  const shaHidden = (ZHI_CANG_GAN[dayZhi] || []).some((g) => god(g) === '七杀');
  if (chongHit || shaHidden) {
    const why = chongHit ? `日支${dayZhi}逢六冲` : `日支${dayZhi}藏七杀`;
    out.push({ verse: '日坐冲刑剋杀', verdict: `${why}——剋妻妾之断（简化：刑不计）`, quote: '以日为妻，如在冲刑剋杀之地，言剋妻妾之断。' });
  }
  return out;
}
