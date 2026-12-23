/**
 * B2197：命海全编卷六「论起息法 / 论起变法」起息柱·起变柱注记（注记级不评分）。
 *
 * 语源：docs/gj/txt/minghai_quanbian_juan6.txt（B2197 采录）：
 * 「○論起息法，取日上天干合處，地支合處是。○假如甲子日，天干甲與巳合，又取地支子與丑合，即巳丑是息也。
 *   ○論起變法，取時上天干合處，地支合處是。〇假如丙寅時，取天干丙與辛合，地支寅與亥合，即辛亥是也。
 *   如柱中天干無辛字，地支無亥字，乃只靈邀爲是，不可拘疑。」
 *
 * 口径：
 * - 起息：日干五合之干 + 日支六合之支 → 息柱。
 * - 起变：时干五合之干 + 时支六合之支 → 变柱。
 * - 「柱中無字，不可拘疑」分支：合处干/支虽由对合得出，原文强调不拘柱中有无——照原文主判据出注记。
 * - 起通法（寅卯相通…戌亥子丑相通）语境依赖安命，语义歧义，诚实登记不实装。
 * - 注记级不评分（B2181/B2185/B2189/B2191/B2193/B2195 体例）。
 */

export interface QiXiBianNote {
  kind: '息' | '变';
  /** 原柱干支 */
  fromGZ: string;
  /** 起 出柱干支 */
  gz: string;
  quote: string;
}

export const QIXI_QUOTE = '論起息法，取日上天干合處，地支合處是';
export const QIBIAN_QUOTE = '論起變法，取時上天干合處，地支合處是';

const GAN_HE: Record<string, string> = {
  甲: '己', 己: '甲', 乙: '庚', 庚: '乙', 丙: '辛', 辛: '丙',
  丁: '壬', 壬: '丁', 戊: '癸', 癸: '戊',
};
const ZHI_HE: Record<string, string> = {
  子: '丑', 丑: '子', 寅: '亥', 亥: '寅', 卯: '戌', 戌: '卯',
  辰: '酉', 酉: '辰', 巳: '申', 申: '巳', 午: '未', 未: '午',
};

/** 起息（日柱）/起变（时柱）注记：干支均有合处方出注 */
export function assessQiXiQibian(
  dayGZ: { gan: string; zhi: string },
  hourGZ: { gan: string; zhi: string },
): QiXiBianNote[] {
  const notes: QiXiBianNote[] = [];
  const dg = GAN_HE[dayGZ.gan];
  const dz = ZHI_HE[dayGZ.zhi];
  if (dg && dz) {
    notes.push({ kind: '息', fromGZ: dayGZ.gan + dayGZ.zhi, gz: dg + dz, quote: QIXI_QUOTE });
  }
  const hg = GAN_HE[hourGZ.gan];
  const hz = ZHI_HE[hourGZ.zhi];
  if (hg && hz) {
    notes.push({ kind: '变', fromGZ: hourGZ.gan + hourGZ.zhi, gz: hg + hz, quote: QIBIAN_QUOTE });
  }
  return notes;
}
