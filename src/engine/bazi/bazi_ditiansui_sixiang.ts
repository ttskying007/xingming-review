// B3240 滴天髓阐微·君臣母子四象机判（君象/臣象/母象/子象）
// 语料：ditiansui_chanwei_clean.txt @126707-131200（卷二十君象/二十一臣象/二十二母象/二十三子象，原文+原注+任氏曰）。
// 判据面（语例回归校准）：同党五行计数（天干+地支本气）≥4 且异党总数≤3（满局口径）→ 四象注记；
// 各象目标五行=异党 1-2 气（干透或支本气）。
// 与 bazi_patterns 从格（congge）域互补——从格判「从」，四象判「君臣母子损益结构」注记，可并存。
// 甄别不装：性情章（卷二十四五气中和——泛总论无触发结构）；合局章「合多不为奇」（依赖喜忌用神体系不可静态机判）。
// 「此四章虽主木论，火土金水亦如之」（任氏）——按五行通则实现，不限木。

export interface SixiangNote {
  xiang: string;
  verdict: string;
  quote: string;
  negative?: boolean;
}

const GAN_WUXING: Record<string, string> = {
  甲: '木', 乙: '木', 丙: '火', 丁: '火', 戊: '土', 己: '土', 庚: '金', 辛: '金', 壬: '水', 癸: '水',
};
const ZHI_WUXING: Record<string, string> = {
  寅: '木', 卯: '木', 巳: '火', 午: '火', 辰: '土', 戌: '土', 丑: '土', 未: '土', 申: '金', 酉: '金', 子: '水', 亥: '水',
};
const WX_LIST = ['木', '火', '土', '金', '水'];
const SHENG: Record<string, string> = { 木: '水', 火: '木', 土: '火', 金: '土', 水: '金' }; // key 生 value
const WO_SHENG: Record<string, string> = { 木: '火', 火: '土', 土: '金', 金: '水', 水: '木' };
const KE_WO: Record<string, string> = { 木: '金', 火: '水', 土: '木', 金: '火', 水: '土' };
const WO_KE: Record<string, string> = { 木: '土', 火: '金', 土: '水', 金: '木', 水: '火' };

export function assessDitiansuiSixiang(pillars: Array<{ gan: string; zhi: string }>): SixiangNote[] {
  const notes: SixiangNote[] = [];
  if (pillars.length < 4) return notes;
  const dg = pillars[2].gan;
  const wx = GAN_WUXING[dg];
  if (!wx) return notes;
  const mu = SHENG[wx], zi = WO_SHENG[wx], jun = KE_WO[wx], chen = WO_KE[wx];

  const ZHI_CANG: Record<string, string[]> = {
    寅: ['甲', '丙', '戊'], 卯: ['乙'], 辰: ['戊', '乙', '癸'], 巳: ['丙', '戊', '庚'],
    午: ['丁', '己'], 未: ['己', '丁', '乙'], 申: ['庚', '壬'], 酉: ['辛'],
    戌: ['戊', '辛', '丁'], 亥: ['壬', '甲'], 子: ['癸'], 丑: ['己', '癸', '辛'],
  };
  const counts: Record<string, number> = { 木: 0, 火: 0, 土: 0, 金: 0, 水: 0 };
  const selfGanRootZhi = new Set<number>(); // 同党藏根支索引
  for (let i = 0; i < pillars.length; i++) {
    const p = pillars[i];
    counts[GAN_WUXING[p.gan]] = (counts[GAN_WUXING[p.gan]] || 0) + 1;
    counts[ZHI_WUXING[p.zhi]] = (counts[ZHI_WUXING[p.zhi]] || 0) + 1;
    if (ZHI_CANG[p.zhi]?.some((g) => GAN_WUXING[g] === wx)) selfGanRootZhi.add(i);
  }
  // 满局口径（语例校准）：同党=干+支本气+支藏根（去重）；异党=异党干透数≤2（支异党不论，拱合化气域）
  const selfCount = counts[wx] + selfGanRootZhi.size;
  const otherGan = pillars.filter((p) => GAN_WUXING[p.gan] !== wx).length;
  if (selfCount < 4 || otherGan > 2) return notes; // 非满局结构不注

  if (counts[jun] >= 1 && counts[jun] <= 3) {
    const hasTongGuan = counts[zi] >= 1; // 食伤泄上益下
    notes.push({
      xiang: '君象',
      verdict: hasTongGuan
        ? `满局${wx}而官星一二——君盛臣衰，得${zi}泄上益下，上不抗君下得安臣`
        : `满局${wx}而官星一二且无${zi}通关——君盛臣衰无以益臣，群比争财上安下难全`,
      quote: '君不可抗也贵乎损上以益下',
      negative: !hasTongGuan,
    });
  }
  if (counts[chen] >= 1 && counts[chen] <= 3) {
    const guanZhiYin = SHENG[jun]; // 生君者=官之印，化之以德通关
    const hasHua = counts[guanZhiYin] >= 1;
    notes.push({
      xiang: '臣象',
      verdict: hasHua
        ? `满局${wx}而财星一二——臣盛君衰，化之以德（${guanZhiYin}通关）臣顺君安`
        : `满局${wx}而财星一二无通关——臣不可过，宜存君之子一路顺行，纯用土金激之有害`,
      quote: '臣不可过也贵乎损下而益上',
      negative: !hasHua,
    });
  }
  if (counts[zi] >= 1 && counts[zi] <= 3) {
    const hasYin = counts[mu] >= 1; // 母之母=印，见则子伤（任注：一不可见水见水子必伤）
    notes.push({
      xiang: '母象',
      verdict: hasYin
        ? `满局${wx}而${zi}一二又见${mu}——母多了病，见${mu}子必伤母情有变`
        : `满局${wx}而${zi}一二——母旺子孤，宜助子势行${zi}${chen}之地则母慈子昌`,
      quote: '知慈母恤孤之道始有瓜瓞无疆之庆',
      negative: hasYin,
    });
  }
  if (counts[mu] >= 1 && counts[mu] <= 3) {
    const hasCai = counts[chen] >= 1; // 子恋财不顾母（任注：见土则子恋妇不顾母）
    const anMu = SHENG[mu]; // 生母者（木例=金，金不克木而生水）
    notes.push({
      xiang: '子象',
      verdict: hasCai
        ? `满局${wx}而${mu}一二又见${chen}——子众母衰，见${chen}子恋妇而不顾母母不安`
        : `满局${wx}而${mu}一二——子众母衰，须安母之心行带${zi}之${anMu}运成大顺之风`,
      quote: '知孝子奉亲之方始克谐成大顺之风',
      negative: hasCai,
    });
  }
  return notes;
}

