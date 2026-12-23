/**
 * 择日通用工具函数
 */
import type { Bazi, Pillar, DateCandidate, DateSelectionContext } from './types';
import { solarToLunarAccurate } from '../utils/lunar_calendar';
import { getGanzhiDayIndex } from '../bazi/ganzhi.ts'; // B3004：B3003 已迁 ganzhi.ts，此处同款改引免拉 engine-bazi 大 chunk

/** 天干五行 */
export const GAN_WUXING: Record<string, string> = {
  '甲': '木', '乙': '木', '丙': '火', '丁': '火',
  '戊': '土', '己': '土', '庚': '金', '辛': '金', '壬': '水', '癸': '水',
};
/** 地支五行 */
export const ZHI_WUXING: Record<string, string> = {
  '子': '水', '丑': '土', '寅': '木', '卯': '木',
  '辰': '土', '巳': '火', '午': '火', '未': '土',
  '申': '金', '酉': '金', '戌': '土', '亥': '水',
};

/** 地支六合 */
export const LIU_HE: Record<string, string> = {
  '子': '丑', '丑': '子', '寅': '亥', '亥': '寅',
  '卯': '戌', '戌': '卯', '辰': '酉', '酉': '辰',
  '巳': '申', '申': '巳', '午': '未', '未': '午',
};

/** 地支三合 */
export const SAN_HE: Record<string, string[]> = {
  '申': ['子', '辰'], '子': ['申', '辰'], '辰': ['申', '子'],
  '亥': ['卯', '未'], '卯': ['亥', '未'], '未': ['亥', '卯'],
  '寅': ['午', '戌'], '午': ['寅', '戌'], '戌': ['寅', '午'],
  '巳': ['酉', '丑'], '酉': ['巳', '丑'], '丑': ['巳', '酉'],
};

/** 地支六冲 */
export const LIU_CHONG: Record<string, string> = {
  '子': '午', '午': '子', '丑': '未', '未': '丑',
  '寅': '申', '申': '寅', '卯': '酉', '酉': '卯',
  '辰': '戌', '戌': '辰', '巳': '亥', '亥': '巳',
};

/** 地支六害 */
export const LIU_HAI: Record<string, string> = {
  '子': '未', '未': '子', '丑': '午', '午': '丑',
  '寅': '巳', '巳': '寅', '卯': '辰', '辰': '卯',
  '申': '亥', '亥': '申', '酉': '戌', '戌': '酉',
};

/** 地支三刑 */
export function getSanXing(zhi: string): string | null {
  const map: Record<string, string> = {
    '寅': '巳', '巳': '申', '申': '寅',
    '丑': '戌', '戌': '未', '未': '丑',
    '子': '卯', '卯': '子',
  };
  return map[zhi] ?? null;
}

/** 获取天干地支对应的纳音五行 */
export function getNaYin(stem: string, branch: string): string {
  const ganZhi = `${stem}${branch}`;
  // 用权威 60 甲子纳音表（与 bazi/ganzhi.ts NAYIN_MAP 同源，避免引入跨引擎依赖）
  return NAYIN_60[ganZhi] ?? '未知';
}

/** 60 甲子纳音表（权威）：甲子乙丑海中金…壬戌癸亥大海水 */
const NAYIN_60: Record<string, string> = {
  '甲子': '海中金', '乙丑': '海中金', '丙寅': '炉中火', '丁卯': '炉中火', '戊辰': '大林木', '己巳': '大林木',
  '庚午': '路旁土', '辛未': '路旁土', '壬申': '剑锋金', '癸酉': '剑锋金', '甲戌': '山头火', '乙亥': '山头火',
  '丙子': '涧下水', '丁丑': '涧下水', '戊寅': '城头土', '己卯': '城头土', '庚辰': '白蜡金', '辛巳': '白蜡金',
  '壬午': '杨柳木', '癸未': '杨柳木', '甲申': '泉中水', '乙酉': '泉中水', '丙戌': '屋上土', '丁亥': '屋上土',
  '戊子': '霹雳火', '己丑': '霹雳火', '庚寅': '松柏木', '辛卯': '松柏木', '壬辰': '长流水', '癸巳': '长流水',
  '甲午': '砂石金', '乙未': '砂石金', '丙申': '山下火', '丁酉': '山下火', '戊戌': '平地木', '己亥': '平地木',
  '庚子': '壁上土', '辛丑': '壁上土', '壬寅': '金箔金', '癸卯': '金箔金', '甲辰': '覆灯火', '乙巳': '覆灯火',
  '丙午': '天河水', '丁未': '天河水', '戊申': '大驿土', '己酉': '大驿土', '庚戌': '钗钏金', '辛亥': '钗钏金',
  '壬子': '桑柘木', '癸丑': '桑柘木', '甲寅': '大溪水', '乙卯': '大溪水', '丙辰': '沙中土', '丁巳': '沙中土',
  '戊午': '天上火', '己未': '天上火', '庚申': '石榴木', '辛酉': '石榴木', '壬戌': '大海水', '癸亥': '大海水',
};

/**
 * 判断地支是否六合。
 *
 * @unwired 已知未接线（B4842）：**原签名 `(stem1, branch1, stem2, branch2)` 的两个 stem 参数从未使用**
 * ⇒ 调用方会误以为它判「天干五合」。现收敛为 `(branch1, branch2)`，语义与
 * `bazi/event_rule_common.isLiuhe` 同源（模块边界独立保留，B3924 裁定口径：同名同义可并存但须点明）。
 */
export function isHe(branch1: string, branch2: string): boolean {
  return LIU_HE[branch1] === branch2;
}

/**
 * 判断地支是否六冲。
 *
 * @unwired 已知未接线（B4842）：同 `isHe` —— 原 `stem` 参数未使用，**不判「天克地冲」**；
 * 语义与 `bazi/event_rule_common.isChong` 同义。
 */
export function isChong(branch1: string, branch2: string): boolean {
  return LIU_CHONG[branch1] === branch2;
}

/**
 * 判断地支是否六害。
 *
 * @unwired 已知未接线（B4842）：同上（stem 参数未使用）；语义与 bazi 侧六害同源。
 */
export function isHai(branch1: string, branch2: string): boolean {
  return LIU_HAI[branch1] === branch2;
}

/** 天干五合 */
export const TIAN_GAN_HE: Record<string, string> = {
  '甲': '己', '己': '甲', '乙': '庚', '庚': '乙',
  '丙': '辛', '辛': '丙', '丁': '壬', '壬': '丁',
  '戊': '癸', '癸': '戊',
};

/** 天干相冲 */
export const TIAN_GAN_CHONG: Record<string, string> = {
  '甲': '庚', '庚': '甲', '乙': '辛', '辛': '乙',
  '丙': '壬', '壬': '丙', '丁': '癸', '癸': '丁',
  '戊': '甲', '己': '乙',
};

/** 获取日柱的天干地支（正确基准：JDN 儒略日公式，与 bazi_engine.getGanzhiDayIndex 同源） */
export function getDayPillar(year: number, month: number, day: number): Pillar {
  const seq = getGanzhiDayIndex(year, month, day, 12);
  const stems = ['甲', '乙', '丙', '丁', '戊', '己', '庚', '辛', '壬', '癸'];
  const branches = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'];
  return { stem: stems[seq % 10] as any, branch: branches[seq % 12] as any };
}

/** 获取时柱 */
export function getHourPillar(dayStem: string, hour: number): Pillar {
  const stems = ['甲', '乙', '丙', '丁', '戊', '己', '庚', '辛', '壬', '癸'];
  const branches = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'];
  const branchIdx = Math.floor((hour + 1) / 2) % 12;
  const dayStemIdx = stems.indexOf(dayStem);
  // 日干推时干：甲己还加甲，乙庚丙作初...
  const startStemIdx = (dayStemIdx % 5) * 2;
  const stemIdx = (startStemIdx + branchIdx) % 10;
  return { stem: stems[stemIdx] as any, branch: branches[branchIdx] as any };
}

/** 公历转农历日期（简化版） */
/**
 * 公历 → 农历（**择日候选展示用**字符串）
 *
 * B3926：旧实现是"按 1900-01-31 起算、固定 30/29 交替月长"的**近似**，
 * 既不处理闰月也不处理大小月差异 ⇒ 每个择日候选的「农历日期」都可能偏差数日到数周，
 * 而这个字段是**直接显示在面板上**的。
 * 现在改为调用仓内精确历法（`solarToLunarAccurate`，1857 起查表），失败时返回空串而不是假日期。
 */
/**
 * 公历 → 农历**展示字符串**（如「闰四月初五」）。
 *
 * B3936：原名 `solarToLunar`，与 `date_selection_engine.solarToLunar`（返回 `LunarDate` 结构体）同名不同返回类型 ⇒ 改名。
 * 两者现在都基于 `solarToLunarAccurate`（B3926），不会口径漂移。
 */
export function lunarLabel(year: number, month: number, day: number): string {
  const MONTH_NAMES = ['正', '二', '三', '四', '五', '六', '七', '八', '九', '十', '冬', '腊'];
  const DAY_NAMES = [
    '初一', '初二', '初三', '初四', '初五', '初六', '初七', '初八', '初九', '初十',
    '十一', '十二', '十三', '十四', '十五', '十六', '十七', '十八', '十九', '二十',
    '廿一', '廿二', '廿三', '廿四', '廿五', '廿六', '廿七', '廿八', '廿九', '三十',
  ];
  if (!Number.isFinite(year) || !Number.isFinite(month) || !Number.isFinite(day)) return '';
  try {
    const ld = solarToLunarAccurate(new Date(year, month - 1, day));
    const mName = MONTH_NAMES[ld.month - 1];
    const dName = DAY_NAMES[ld.day - 1];
    if (!mName || !dName) return '';
    return `${ld.isLeap ? '闰' : ''}${mName}月${dName}`;
  } catch {
    // 历法表范围外（早于 1857）⇒ 不编日期
    return '';
  }
}

/** 创建基础 DateCandidate */
export function createBaseCandidate(
  ctx: DateSelectionContext, year: number, month: number, day: number,
): DateCandidate {
  const dayPillar = getDayPillar(year, month, day);
  return {
    date: `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`,
    lunarDate: lunarLabel(year, month, day),
    dayPillar,
    hourPillar: { stem: '子' as any, branch: '子' as any },
    score: 50,
    auspiciousFactors: [],
    inauspiciousFactors: [],
    clauses: [],
    recommendedHours: [],
    overallAnalysis: '',
  };
}

/**
 * 判断「坐山是否本年三煞方」。
 *
 * B4543 —— **修一处判据输入错误（有原文锚）**。
 *
 * 旧实现：`isSanSha(dayBranch, sitting)` —— 用 **坐山** 去查三合表、拿 **日支** 去比，
 * 即"日支是否落在坐山所属三合局的煞方"。这与古籍口径**对不上**：
 *
 * - 警本（仓内 `src/engine/classics/zeri_passages.ts` `zr_xj_012`，出自《协纪辨方书·义例·三煞》）：
 *   「劫煞、灾煞、岁煞合称三煞。**申子辰年煞在南，寅午戌年煞在北，巳酉丑年煞在东，亥卯未年煞在西**。
 *    三煞之方忌兴造动土。」
 * - `zr_ky_006`（《御定星历考原·卷二》）亦作「申子辰杀在未…」等，**以年支三合**起煞。
 *
 * ⇒ 正解是：**以「年支」的三合局定煞方三元，再看「坐山」是否落在那三元里**。
 * 与日支无关（日支属于"日课本身"，不是煞方的定义域）。
 *
 * 本函数因此**改签名语义**（`sitting` 在前、`yearBranch` 在后），调用点同步更新；
 * 判据修正后**分数会变**，属"有原文支撑的纠错"，不是权重调整（缓存版本已 bump）。
 */
export function isSanSha(sitting: string, yearBranch: string): boolean {
  // 年支三合局 → 煞方三元：申子辰年煞巳午未；寅午戌年煞亥子丑；巳酉丑年煞寅卯辰；亥卯未年煞申酉戌
  const shaMap: Record<string, string[]> = {
    '申': ['巳', '午', '未'], '子': ['巳', '午', '未'], '辰': ['巳', '午', '未'],
    '寅': ['亥', '子', '丑'], '午': ['亥', '子', '丑'], '戌': ['亥', '子', '丑'],
    '巳': ['寅', '卯', '辰'], '酉': ['寅', '卯', '辰'], '丑': ['寅', '卯', '辰'],
    '亥': ['申', '酉', '戌'], '卯': ['申', '酉', '戌'], '未': ['申', '酉', '戌'],
  };
  const shas = shaMap[yearBranch] ?? [];
  return shas.includes(sitting);
}

/**
 * 判断「坐山是否为本年岁破方」。
 *
 * B4544 —— **又一处定义域错误（有原文锚）**。
 *
 * 旧实现 `isSuiPo(dayBranch, year)`：比较「**日支**」与「年支的冲」——那其实是"日与年支六冲"，
 * 同文件里已有独立判据（`LIU_CHONG[dayPillar.branch] === yearBranch` −10 分）⇒ **同一件事被扣了两次**
 * （−20 与 −10），而真正的「岁破」根本没有判。
 *
 * 原文（仓内 `classics/zeri_passages.ts`）：
 * - `zr_xj_010`（《协纪辨方书·义例·岁破》）：「岁破者**太岁所冲之辰**也，**其地**不可兴造移徙嫁娶远行…」
 * - `zr_xj_014`（义例·太岁）：「向之云者与太岁对则身居**岁破之地**也」
 * ⇒ 岁破是**方位**条件：**坐山 = 太岁所冲之辰**（即坐向正对太岁），与"日支"无关。
 */
export function isSuiPo(sitting: string, year: number): boolean {
  const idx = (((Math.trunc(year) - 4) % 12) + 12) % 12;
  const yearBranch = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'][idx];
  return LIU_CHONG[yearBranch] === sitting;
}

/** 判断是否为天德日（B447 废弃：v1 存在三重错误——①德干与日支跨轴比对恒 false；
 * ②回退子句使任意德干日在全年皆中；③月键未按公历月偏移。
 * 缺少日干无法正确判定，返回 false 消除系统性过标记；调用方必须迁移 isTianDeV2 */
export function isTianDe(_dayBranch: string, month: number): boolean {
  void month;
  return false;
}

/** 判断是否为天德合日（B447 新增，据《御定星历考原》卷三月事吉神·天德合 zr_ky_002 逐字月例：
 * 正月壬、三月丁、四月丙、六月己、七月戊、九月辛、十月庚、十二月乙；四仲之月天德居四维故无合。
 * 公历月转换同 V2 约定：寅月=公历 2 月、丑月=公历 1 月；合值皆天干，与日干比对 */
export function isTianDeHe(dayStem: string, month: number): boolean {
  const tianDeHeMap: Record<number, string> = {
    1: '乙', 2: '壬', 4: '丁', 5: '丙', 7: '己', 8: '戊', 10: '辛', 11: '庚',
  };
  return tianDeHeMap[month] === dayStem;
}

/** 判断是否为月德日（B447 废弃：月键 off-by-one（公历月当正月）+ 德干与日支跨轴比对。
 * 同上返回 false；调用方必须迁移 isYueDeV2 */
export function isYueDe(_dayBranch: string, month: number): boolean {
  void month;
  return false;
}

/** 判断是否为月德合日（B447 新增，据《御定星历考原》 zr_ky_004 逐字月例：
 * 正五九月在辛、二六十月在巳、三七十一月在丁、四八十二月在乙。
 * 语料「巳」系「己」形讹（四库本 OCR）：按注明言「即各以月德所合之干为之」，
 * 亥卯未月德甲、甲合己，故取「己」；余三组（丙辛壬丁庚乙）均天干无疑。
 * 公历月：寅(2)午(6)戌(10)辛；卯(3)未(7)亥(11)己；辰(4)申(8)子(12)丁；巳(5)酉(9)丑(1)乙 */
export function isYueDeHe(dayStem: string, month: number): boolean {
  const yueDeHeMap: Record<number, string> = {
    1: '乙', 2: '辛', 3: '己', 4: '丁', 5: '乙', 6: '辛',
    7: '己', 8: '丁', 9: '乙', 10: '辛', 11: '己', 12: '丁',
  };
  return yueDeHeMap[month] === dayStem;
}

/** 判断是否为天德日（修正版：天德值含天干/卦位/地支，需同时收日干与日支）
 * 月键与 MONTH_JIAN 节气月建约定一致：公历 1 月=丑月(腊月)、2 月=寅月(正月)…12 月=子月。
 * 古典天德按月建：寅丁/卯坤/辰壬/巳辛/午乾/未甲/申癸/酉艮/戌丙/亥乙/子巽/丑庚。 */
export function isTianDeV2(dayStem: string, dayBranch: string, month: number): boolean {
  // 公历月→天德值（1月=丑月庚、2月=寅月丁、3月=卯月坤…12月=子月巽）
  const tianDeMap: Record<number, string> = {
    1: '庚', 2: '丁', 3: '坤', 4: '壬', 5: '辛', 6: '乾',
    7: '甲', 8: '癸', 9: '艮', 10: '丙', 11: '乙', 12: '巽',
  };
  const target = tianDeMap[month];
  if (!target) return false;
  // 天干值（丁壬辛甲癸丙乙庚）与日干比对；卦位（坤乾艮巽）与地支比对（坤=未申、乾=戌亥、艮=丑寅、巽=辰巳）
  const ganSet = ['丁', '壬', '辛', '甲', '癸', '丙', '乙', '庚'];
  if (ganSet.includes(target)) return dayStem === target;
  const guaBranchMap: Record<string, string[]> = {
    '坤': ['未', '申'], '乾': ['戌', '亥'], '艮': ['丑', '寅'], '巽': ['辰', '巳'],
  };
  return (guaBranchMap[target] ?? []).includes(dayBranch);
}

/** 判断是否为月德日（修正版：月德值为天干，需与日干比对）
 * 月键与 MONTH_JIAN 节气月建约定一致：1月=丑月、2月=寅月…12月=子月。
 * 古典月德按月建：寅午戌月丙/亥卯未月甲/申子辰月壬/巳酉丑月庚 → 公历 1月(丑)庚、2月(寅)丙… */
export function isYueDeV2(dayStem: string, _dayBranch: string, month: number): boolean {
  // 公历月→月德值（1月=丑月庚、2月=寅月丙、3月=卯月甲、4月=辰月壬…）
  const yueDeMap: Record<number, string> = {
    1: '庚', 2: '丙', 3: '甲', 4: '壬',
    5: '庚', 6: '丙', 7: '甲', 8: '壬',
    9: '庚', 10: '丙', 11: '甲', 12: '壬',
  };
  return yueDeMap[month] === dayStem;
}

/** 判断是否为天赦日 */
export function isTianShe(month: number, dayStem: string, dayBranch: string): boolean {
  // 天赦日：春戊寅、夏甲午、秋戊申、冬甲子（需同时校验日干+日支）
  const map: Record<number, { stem: string; branch: string }> = {
    1: { stem: '戊', branch: '寅' }, 2: { stem: '戊', branch: '寅' }, 3: { stem: '戊', branch: '寅' },
    4: { stem: '甲', branch: '午' }, 5: { stem: '甲', branch: '午' }, 6: { stem: '甲', branch: '午' },
    7: { stem: '戊', branch: '申' }, 8: { stem: '戊', branch: '申' }, 9: { stem: '戊', branch: '申' },
    10: { stem: '甲', branch: '子' }, 11: { stem: '甲', branch: '子' }, 12: { stem: '甲', branch: '子' },
  };
  const target = map[month];
  if (!target) return false;
  return target.stem === dayStem && target.branch === dayBranch;
}
// ═══ B448：日凶神算法（历例皆四库逐字，公历月键同 V2 约定：1=丑月、2=寅月…） ═══

const ZHI_12 = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'];

/** 五墓日（协纪辨方书 zr_wm 历例逐字：「正二月乙未四五月丙戌七八月辛丑十月十一月壬辰四季月戊辰」。
 * 日柱干支俱临本行墓辰；四季月=辰未戌丑（公历 4/7/10/1） */
export function isWuMu(dayStem: string, dayBranch: string, month: number): boolean {
  const m: Record<number, string> = {
    2: '乙未', 3: '乙未', 5: '丙戌', 6: '丙戌', 8: '辛丑', 9: '辛丑',
    11: '壬辰', 12: '壬辰', 4: '戊辰', 7: '戊辰', 10: '戊辰', 1: '戊辰',
  };
  return m[month] === dayStem + dayBranch;
}

/** 四废日（协纪历例逐字：「春庚申辛酉夏壬子癸亥秋甲寅乙卯冬丙午丁巳」，干支俱绝）。
 * 春=寅卯辰月（公历 2/3/4）、夏=5/6/7、秋=8/9/10、冬=11/12/1 */
export function isSiFei(dayStem: string, dayBranch: string, month: number): boolean {
  const s = month >= 2 && month <= 4 ? 0 : month >= 5 && month <= 7 ? 1 : month >= 8 && month <= 10 ? 2 : 3;
  const pairs = [['庚申', '辛酉'], ['壬子', '癸亥'], ['甲寅', '乙卯'], ['丙午', '丁巳']][s];
  return pairs.includes(dayStem + dayBranch);
}

/** 往亡日（御定星历考原 zr_ky 历例逐字：「正月在寅二月在巳三月在申四月在亥五月在卯六月在午七月在酉八月在子九月在辰十月在未十一月在戌十二月在丑」）。
 * 历例「正月」=寅月=公历 2 月 */
export function isWangWang(dayBranch: string, month: number): boolean {
  const m: Record<number, string> = {
    2: '寅', 3: '巳', 4: '申', 5: '亥', 6: '卯', 7: '午', 8: '酉', 9: '子',
    10: '辰', 11: '未', 12: '戌', 1: '丑',
  };
  return m[month] === dayBranch;
}

/** 归忌日（协纪历例逐字：「孟月丑仲月寅季月子」，忌远行归家移徙娶妇） */
export function isGuiJi(dayBranch: string, month: number): boolean {
  const want = month % 3 === 2 ? '丑' : month % 3 === 0 ? '寅' : '子';
  return want === dayBranch;
}

/** 天贼日（协历例逐字：「正月在丑逆行十二辰」，月中盗神忌远行） */
export function isTianZei(dayBranch: string, month: number): boolean {
  // 寅月(2)丑、卯月(3)子、…丑月(1)寅：逆行
  const idx = (12 - ((month - 2 + 12) % 12) + 1) % 12;
  return ZHI_12[idx] === dayBranch;
}

/** 血支日（考原历例逐字：「血支者正月在丑顺行十二辰」，忌针刺出血） */
export function isXueZhi(dayBranch: string, month: number): boolean {
  // 寅月(2)丑顺行：丑月(1)→子、寅月(2)→丑…
  const idx = (month - 2 + 13) % 12;
  return ZHI_12[idx] === dayBranch;
}
