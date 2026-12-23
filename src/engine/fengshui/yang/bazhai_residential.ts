/**
 * 八宅派住宅吉凶位计算引擎
 *
 * 核心逻辑：
 * 1. 根据宅卦（由坐向决定）确定宅的本命卦
 * 2. 根据命主出生年+性别计算命卦
 * 3. 宅卦 × 八方位 → 八游年变爻 → 四吉四凶
 *
 * 四吉：生气、天医、延年、伏位
 * 四凶：绝命、五鬼、六煞、祸害
 */

// B3858：24 山→八卦唯一真源（本文件此前复制了一份，与 yang/bagua.ts 可能各自漂移）
import { MOUNTAIN_TO_GUA } from '../constants'; // B3878：真源上移到 constants（断 chunk 环）

// ═══════════════════════════════════════
// 类型定义
// ═══════════════════════════════════════

export type Gua = '乾' | '兑' | '离' | '震' | '巽' | '坎' | '艮' | '坤';
export type Direction8 = '北' | '东北' | '东' | '东南' | '南' | '西南' | '西' | '西北';
export type StarName = '生气' | '天医' | '延年' | '伏位' | '绝命' | '五鬼' | '六煞' | '祸害';

export interface BazhaiPosition {
  direction: Direction8;
  starName: StarName;
  isAuspicious: boolean;
  score: number;     // 吉位正分(+10~+40) 凶位负分(-10~-40)
  description: string;
  suitableFor: string[];  // 适合放置的功能区
  avoidFor: string[];     // 不适合放置的功能区
}

export interface BazhaiResult {
  houseGua: Gua;           // 宅卦
  personalGua: Gua;        // 命卦
  houseType: '东四宅' | '西四宅';
  personalType: '东四命' | '西四命';
  isMatched: boolean;      // 宅命是否相配
  positions: BazhaiPosition[];
  /** B2747：命卦游年星序分列（《八宅明镜》以命为主口径，与 positions 同 DIRECTION_ORDER 序）——
   *  旧仅宅卦单盘，命宅不配时 UI 无命卦吉方可看 */
  mingGuaPositions?: BazhaiPosition[];
}

// ═══════════════════════════════════════
// 八卦数据
// ═══════════════════════════════════════

/** 坐向→宅卦对应表（坐什么方位即为什么卦宅） */
/**
 * B3858：**删掉这份复制的 24 山→八卦表**，改用 `bagua.ts` 的 `MOUNTAIN_TO_GUA` 唯一真源。
 * 复制表的直接后果：两份表可能只改一份；且 `SITTING_TO_GUA[sitting] || '坎'`（见 `calculateHouseGua`）
 * 遇到"乾山巽向"这类**全串**时会静默回退成坎宅（本文件下方 `normalizeSitting` 正是为它打的补丁）。
 */
const SITTING_TO_GUA: Record<string, Gua> = MOUNTAIN_TO_GUA as unknown as Record<string, Gua>;

/** 八卦对应方位 */
const GUA_DIRECTION: Record<Gua, Direction8> = {
  '坎': '北', '艮': '东北', '震': '东', '巽': '东南',
  '离': '南', '坤': '西南', '兑': '西', '乾': '西北',
};

/** 八卦序号（先天八卦数） */
const GUA_NUMBER: Record<Gua, number> = {
  '乾': 6, '兑': 7, '离': 9, '震': 3,
  '巽': 4, '坎': 1, '艮': 8, '坤': 2,
};

/** 东四卦 / 西四卦分类 */
const EAST_GROUP: Gua[] = ['坎', '离', '震', '巽'];
const WEST_GROUP: Gua[] = ['乾', '坤', '艮', '兑'];

/** 
 * 八宅游年歌诀正表（B502 逐字对拍《入地眼》游星歌修譲——原表约 60% 方位错位且两行星名重复破损）
 * 歌诀：乾六天五祸绝延生，坎五天生延绝祸六。艮六绝祸生延天五，震延生祸绝五天六。
 *      巽天五六祸生绝延，离六五绝延祸生天。坤天延绝生祸五六，兑生祸延绝六五天。
 * 解读规则：每句七字从本卦后天序下一卦起顺排（乾句坎起/坎句艮起/…）。
 * 每个宅卦对应8个方位的星名
 * 顺序：北、东北、东、东南、南、西南、西、西北
 */
const BAZHAI_TABLE: Record<Gua, StarName[]> = {
  '坎': ['伏位', '五鬼', '天医', '生气', '延年', '绝命', '祸害', '六煞'],
  '艮': ['五鬼', '伏位', '六煞', '绝命', '祸害', '生气', '延年', '天医'],
  '震': ['天医', '六煞', '伏位', '延年', '生气', '祸害', '绝命', '五鬼'],
  '巽': ['生气', '绝命', '延年', '伏位', '天医', '五鬼', '六煞', '祸害'],
  '离': ['延年', '祸害', '生气', '天医', '伏位', '六煞', '五鬼', '绝命'],
  '坤': ['绝命', '生气', '祸害', '五鬼', '六煞', '伏位', '天医', '延年'],
  '兑': ['祸害', '延年', '绝命', '六煞', '五鬼', '天医', '伏位', '生气'],
  '乾': ['六煞', '天医', '五鬼', '祸害', '绝命', '延年', '生气', '伏位'],
};

/** 八方位顺序（对应 BAZHAI_TABLE 数组索引） */
const DIRECTION_ORDER: Direction8[] = ['北', '东北', '东', '东南', '南', '西南', '西', '西北'];

/** 星名评分 */
const STAR_SCORES: Record<StarName, number> = {
  '生气': 40,   // 最吉
  '天医': 30,   // 次吉
  '延年': 35,   // 中吉
  '伏位': 15,   // 小吉
  '绝命': -40,  // 最凶
  '五鬼': -35,  // 大凶
  '六煞': -25,  // 中凶
  '祸害': -15,  // 小凶
};

/** 星名描述 */
const STAR_DESCRIPTIONS: Record<StarName, string> = {
  '生气': '贪狼木星，主生机勃勃、人丁兴旺、精力充沛',
  '天医': '巨门土星，主身体康健、贵人相助、疾病康复',
  '延年': '武曲金星，主感情和睦、婚姻美满、长寿安康',
  '伏位': '辅弼木星，主稳定平和、无灾无祸、小康安宁',
  '绝命': '破军金星，主损丁破财、意外灾祸、绝后之忧',
  '五鬼': '廉贞火星，主火灾口舌、鬼怪作祟、盗贼侵害',
  '六煞': '文曲水星，主桃花纠纷、婚姻不顺、身体衰弱',
  '祸害': '禄存土星，主口舌是非、慢性病痛、事事不顺',
};

/** 适合/避免的功能区 */
const STAR_SUITABLE: Record<StarName, { suitable: string[]; avoid: string[] }> = {
  '生气': { suitable: ['客厅', '大门', '卧室', '书房'], avoid: ['卫生间', '厨房', '储物间'] },
  '天医': { suitable: ['卧室', '厨房', '餐厅'], avoid: ['卫生间'] },
  '延年': { suitable: ['主卧', '卧室', '客厅'], avoid: ['厨房', '卫生间'] },
  '伏位': { suitable: ['书房', '储物间', '卧室'], avoid: [] },
  '绝命': { suitable: ['卫生间', '储物间'], avoid: ['卧室', '客厅', '大门', '厨房'] },
  '五鬼': { suitable: ['卫生间', '储物间'], avoid: ['卧室', '客厅', '大门', '厨房'] },
  '六煞': { suitable: ['卫生间', '储物间'], avoid: ['卧室', '书房'] },
  '祸害': { suitable: ['卫生间', '储物间', '阳台'], avoid: ['卧室', '客厅'] },
};

// ═══════════════════════════════════════
// 核心计算函数
// ═══════════════════════════════════════

/** 根据出生年和性别计算命卦 */
export function calculatePersonalGua(birthYear: number, gender: 'male' | 'female'): Gua {
  // 计算年份个位数之和（不断加到一位数）
  let yearSum = birthYear.toString().split('').reduce((sum, d) => sum + parseInt(d), 0);
  while (yearSum >= 10) {
    yearSum = yearSum.toString().split('').reduce((sum, d) => sum + parseInt(d), 0);
  }

  let guaNumber: number;
  if (gender === 'male') {
    // 2000年前：(11 - yearSum)，2000年后：(11 - yearSum) 取9以内
    if (birthYear < 2000) {
      guaNumber = 11 - yearSum;
    } else {
      guaNumber = 9 - yearSum;
    }
  } else {
    // 女性
    if (birthYear < 2000) {
      guaNumber = yearSum + 4;
    } else {
      guaNumber = yearSum + 6;
    }
  }

  // 规范到 1-9（5归中宫：男归坤2，女归艮8）
  while (guaNumber > 9) guaNumber -= 9;
  while (guaNumber < 1) guaNumber += 9;
  if (guaNumber === 5) {
    guaNumber = gender === 'male' ? 2 : 8;
  }

  const NUMBER_TO_GUA: Record<number, Gua> = {
    1: '坎', 2: '坤', 3: '震', 4: '巽', 6: '乾', 7: '兑', 8: '艮', 9: '离',
  };
  const resolved = NUMBER_TO_GUA[guaNumber];
  if (resolved) return resolved;
  // B3859 留痕：卦数不在表内（正常不会发生：calculateMingGua 已把 5 寄坤/艮）
  mingGuaNumberFallbacks.push(guaNumber);
  return '坎';
}

/** 根据坐向计算宅卦 */
export function calculateHouseGua(sitting: string): Gua {
  const resolved = SITTING_TO_GUA[sitting];
  if (resolved) return resolved;
  // B3858：兜底行为不变（坎），但**留痕**——调用方/探针能看到"这个坐向没解析出来"
  houseGuaFallbacks.push(sitting);
  return '坎';
}

/**
 * B5615 —— **坐向是否真的解析出来了**（不触发兜底留痕的只读判定）。
 *
 * 布局面板/标记的摘要文案此前写 `宅卦${houseGua}(${houseType})`：坐向未解析时
 * `houseGua` 已被兜底成「坎」、`houseType` 随之成「东四宅」，文案却像**事实陈述**。
 * 调用方用本函数决定是否改写成「未知（按坎宅推演）」。
 */
export function isSittingResolved(sitting: string): boolean {
  return Boolean(SITTING_TO_GUA[normalizeSittingToMountain(sitting)]);
}

/** B3858：最近一次"坐向未解析 ⇒ 兜底坎"的输入（空 = 全部解析成功；自证/探针可核对） */
export const houseGuaFallbacks: string[] = [];

/** B3859 留痕：最近一次"命卦数不在 1/2/3/4/6/7/8/9 内 ⇒ 兜底坎"的值 */
export const mingGuaNumberFallbacks: number[] = [];

/**
 * B1402：坐向格式归一 —— 兼容「单山名」与「X山Y向」全串格式。
 * SITTING_TO_GUA 键为二十四山单字，全串坐向（如 '乾山巽向'）直接查表会 miss 并静默回退
 * 坎宅表（伪表）；取首山名归一后重查。未知坐山原样返回（调用方诚实缺省）。
 */
export function normalizeSittingToMountain(sitting: string): string {
  if (SITTING_TO_GUA[sitting]) return sitting;
  const first = (sitting || '').charAt(0);
  return SITTING_TO_GUA[first] ? first : sitting;
}

/** 计算八宅吉凶位 */
export function calculateBazhai(
  sitting: string,
  birthYear: number,
  gender: 'male' | 'female'
): BazhaiResult {
  const houseGua = calculateHouseGua(sitting);
  const personalGua = calculatePersonalGua(birthYear, gender);

  const houseType = EAST_GROUP.includes(houseGua) ? '东四宅' : '西四宅';
  const personalType = EAST_GROUP.includes(personalGua) ? '东四命' : '西四命';
  const isMatched = (houseType === '东四宅' && personalType === '东四命') ||
                    (houseType === '西四宅' && personalType === '西四命');

  const starNames = BAZHAI_TABLE[houseGua];
  const mingStarNames = BAZHAI_TABLE[personalGua]; // B2747：命卦游年星序（《八宅明镜》以命为主）
  const positions: BazhaiPosition[] = DIRECTION_ORDER.map((dir, i) => {
    const starName = starNames[i];
    const isAuspicious = STAR_SCORES[starName] > 0;
    const { suitable, avoid } = STAR_SUITABLE[starName];

    return {
      direction: dir,
      starName,
      isAuspicious,
      score: STAR_SCORES[starName],
      description: STAR_DESCRIPTIONS[starName],
      suitableFor: suitable,
      avoidFor: avoid,
    };
  });

  // B2747：命卦星盘分列（同 DIRECTION_ORDER 序）
  const mingGuaPositions: BazhaiPosition[] = DIRECTION_ORDER.map((dir, i) => {
    const starName = mingStarNames[i];
    const isAuspicious = STAR_SCORES[starName] > 0;
    const { suitable, avoid } = STAR_SUITABLE[starName];
    return {
      direction: dir,
      starName,
      isAuspicious,
      score: STAR_SCORES[starName],
      description: STAR_DESCRIPTIONS[starName],
      suitableFor: suitable,
      avoidFor: avoid,
    };
  });

  return {
    houseGua,
    personalGua,
    houseType,
    personalType,
    isMatched,
    positions,
    mingGuaPositions,
  };
}

/**
 * 获取指定方位的吉凶评定。
 *
 * @unwired 已知未接线（B4831）：面板直接消费 `BazhaiResult.positions`（B3856 宅盘速览），
 * 该查询器未被采用；保留为纯查询 API。
 */
export function getDirectionAssessment(
  result: BazhaiResult,
  direction: Direction8
): BazhaiPosition | undefined {
  return result.positions.find(p => p.direction === direction);
}

/**
 * 获取最佳财位方向。
 *
 * @unwired 已知未接线（B4831）：同上（面板用 `wealthZones` 另一条派生链）。
 *
 * **B4831 修**：原实现 `best?.direction || '东南'` 在「无吉位」时**编造东南**
 * （B3875/B3902 同族：缺数据给具体方位）⇒ 改为 `null`。
 */
export function getBestWealthDirection(result: BazhaiResult): Direction8 | null {
  const best = result.positions
    .filter(p => p.isAuspicious)
    .sort((a, b) => b.score - a.score)[0];
  return best?.direction ?? null;
}

/**
 * 获取最佳健康位方向。
 *
 * @unwired 已知未接线（B4831）：同上。
 *
 * **B4831 修**：原实现 `tianyi?.direction || '北'` 在「无天医」时**编造正北** ⇒ 改为 `null`。
 */
export function getBestHealthDirection(result: BazhaiResult): Direction8 | null {
  const tianyi = result.positions.find(p => p.starName === '天医');
  return tianyi?.direction ?? null;
}
