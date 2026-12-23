/**
 * B1771 水溺煞—— 《三命通会》总论诸神煞段：「此煞取丙子癸未癸丑上带咸池金刃羊刃，
 * 盖丙子纳音水又子为水旺之地未为井宿之居丑为三河之分更纳音尅身决不可免」。
 * 判据：日柱 ∈ {丙子,癸未,癸丑} 且四柱带咸池或羊刃（金刃即羊刃）。
 * 诚实登记：「一死悬梁一溺水」死亡断语不输出（与 B277 自缢杀同域同模式），
 * 仅中性防象注记；「官符大耗仍须避」细化域不实装。
 * 咸池表（三合沐浴位）：申子辰在酉、寅午戌在卯、巳酉丑在午、亥卯未在子（年支/日支两查）。
 */
export interface ShuiniResult {
  hit: boolean;
  detail: string;
}

const SHUINI_DAYS = new Set(['丙子', '癸未', '癸丑']);

const XIANCHI: Readonly<Record<string, string>> = {
  申: '酉', 子: '酉', 辰: '酉',
  寅: '卯', 午: '卯', 戌: '卯',
  巳: '午', 酉: '午', 丑: '午',
  亥: '子', 卯: '子', 未: '子',
};

/** 羊刃位（阳干帝旺位）；阴干无刃（通行口径） */
const YANGREN: Readonly<Record<string, string>> = { 甲: '卯', 丙: '午', 戊: '午', 庚: '酉', 壬: '子' };

export function assessShuiniSha(dayGz: string, pillars: { gan: string; zhi: string }[]): ShuiniResult {
  if (!SHUINI_DAYS.has(dayGz)) return { hit: false, detail: '' };
  const zhis = pillars.map((p) => p.zhi);
  const hasXianchi = zhis.some((z) => z === XIANCHI[pillars[0].zhi] || z === XIANCHI[pillars[2].zhi]);
  const hasYangren = pillars.some((p) => zhis.includes(YANGREN[p.gan] ?? ''));
  if (!hasXianchi && !hasYangren) return { hit: false, detail: '' };
  const src = hasXianchi && hasYangren ? '咸池羊刃并见' : hasXianchi ? '带咸池' : '带羊刃';
  const detail = `水溺煞（${dayGz}日${src}；通会总论诸神煞段；防象注记，死亡断语依红线不输出）`;
  return { hit: true, detail };
}
