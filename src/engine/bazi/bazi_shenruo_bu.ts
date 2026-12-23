/**
 * B2435：渊海子平《身弱论》@51760 补装 2 判（其余 8 句已装：p0_passages 2889/2898/2916/2961 + bazi_congsha_shenruo B1667）
 * ①辛金身弱：日干辛+月支卯→「辛金身弱，卯提入格」（卯为辛之偏财，身弱财格）
 * ②癸酉从财：日干癸+日支酉+四柱支无水根（亥子）+透丙或丁→「癸酉主衰，见财成格」（弃命从财）
 */
export interface ShenruoHit { verse: string; verdict: string; quote: string }

const ZHI_WX: Record<string, string> = {
  子: '水', 丑: '土', 寅: '木', 卯: '木', 辰: '土', 巳: '火',
  午: '火', 未: '土', 申: '金', 酉: '金', 戌: '土', 亥: '水',
};

export function assessShenruoBu(pillars: Array<{ gan: string; zhi: string }>): ShenruoHit[] {
  const out: ShenruoHit[] = [];
  if (pillars.length < 4) return out;
  const day = pillars[2].gan;
  if (day === '辛' && pillars[1].zhi === '卯') {
    out.push({ verse: '辛金身弱卯提', verdict: '辛金身弱，卯提入格——辛生卯月财旺，身弱财格成。', quote: '辛金身弱，卯提入格' });
  }
  if (day === '癸' && pillars[2].zhi === '酉') {
    const hasRoot = pillars.some((p) => ZHI_WX[p.zhi] === '水');
    const hasCai = pillars.some((p, i) => i !== 2 && (p.gan === '丙' || p.gan === '丁'));
    if (!hasRoot && hasCai) {
      out.push({ verse: '癸酉从财', verdict: '癸酉主衰，见财成格——癸坐枭印身衰，支无水根透财，弃命从财。', quote: '癸酉主衰，见财成格' });
    }
  }
  return out;
}
