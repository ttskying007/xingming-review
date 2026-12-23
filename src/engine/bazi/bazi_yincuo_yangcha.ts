/**
 * B1789 阴错阳差煞——《三命通会》咸池专论段（L104800+）+ 库内明文判据：
 * 「阴阳差错煞乃丙子丁丑戊寅辛卯壬辰癸巳丙午丁未戊申辛酉壬戌癸亥十二日也」。
 * 判据：日柱干支 ∈ 十二错差日表 → 命中；通会补注「最防日时年月莫相逢」
 * ——日柱外另有柱干支相逢错差表（年月或时）→ 加重注记。
 * 断语（公姑寡合/克妻/入赘/外祖）不展开，中性婚恋域注记。
 * 补注「会桃花在帝旺位惹官司因妇女」涉桃花帝旺复合，登记不实装。
 */
export interface YinCuoYangChaResult {
  hit: boolean;
  dayPillar: string;
  extraHits: string[]; // 年/月/时柱加重命中
  detail: string;
}

/** 十二错差日（库内古籍明文：《阴阳差错煞》判据表） */
export const YINCUO_YANGCHA_DAYS = new Set([
  '丙子', '丁丑', '戊寅', '辛卯', '壬辰', '癸巳',
  '丙午', '丁未', '戊申', '辛酉', '壬戌', '癸亥',
]);

export function assessYinCuoYangCha(
  pillars: Array<{ label: 'year' | 'month' | 'day' | 'hour'; gan: string; zhi: string }>
): YinCuoYangChaResult {
  const empty: YinCuoYangChaResult = { hit: false, dayPillar: '', extraHits: [], detail: '' };
  if (!Array.isArray(pillars) || pillars.length < 4) return empty;
  const day = pillars.find((p) => p.label === 'day');
  if (!day) return empty;
  const dayPillar = `${day.gan}${day.zhi}`;
  if (!YINCUO_YANGCHA_DAYS.has(dayPillar)) return empty;
  // 通会补注：日时年月莫相逢——其余柱同入错差表为加重
  const extraHits = pillars
    .filter((p) => p.label !== 'day' && YINCUO_YANGCHA_DAYS.has(`${p.gan}${p.zhi}`))
    .map((p) => ({ year: '年', month: '月', hour: '时' } as Record<string, string>)[p.label] ?? p.label);
  const detail = extraHits.length
    ? `阴错阳差煞（日柱${dayPillar}，${extraHits.join('、')}柱相逢加重）`
    : `阴错阳差煞（日柱${dayPillar}）`;
  return { hit: true, dayPillar, extraHits, detail };
}
