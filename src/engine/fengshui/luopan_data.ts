/**
 * 33层专业风水罗盘数据结构
 *
 * 从内到外依次排列，分为四组：
 *   core (1-5):   天池、先天八卦、洛书九宫、二十四天星、地盘正针
 *   inner (6-12): 节气、穿山七十二龙、一百二十龙、人盘、透地六十龙等
 *   middle (13-20):星次、分野、天盘、二十八宿等
 *   outer (21-33):周天度数、六十四卦、爻象、珠宝线等
 */

// ===== 类型定义 =====

export interface LuopanLayer {
  id: number;
  name: string;
  sectors: number;
  offset: number;
  labels: string[];
  colors?: string[];
  group: 'core' | 'inner' | 'middle' | 'outer';
  description?: string;
}

// ===== 基础常量 =====

const HEAVENLY_STEMS = ['甲', '乙', '丙', '丁', '戊', '己', '庚', '辛', '壬', '癸'];
const EARTHLY_BRANCHES = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'];

/** 二十四山（顺时针，从壬开始） */
const MOUNTAINS_24 = [
  '壬', '子', '癸', '丑', '艮', '寅',
  '甲', '卯', '乙', '辰', '巽', '巳',
  '丙', '午', '丁', '未', '坤', '申',
  '庚', '酉', '辛', '戌', '乾', '亥',
];

/** 60甲子纳音五行 */
const NAYIN_60: string[] = [
  '海中金', '海中金', '炉中火', '炉中火', '大林木', '大林木', '路旁土', '路旁土', '剑锋金', '剑锋金',
  '山头火', '山头火', '涧下水', '涧下水', '城头土', '城头土', '白蜡金', '白蜡金', '杨柳木', '杨柳木',
  '泉中水', '泉中水', '屋上土', '屋上土', '霹雳火', '霹雳火', '松柏木', '松柏木', '长流水', '长流水',
  '砂石金', '砂石金', '山下火', '山下火', '平地木', '平地木', '壁上土', '壁上土', '金箔金', '金箔金',
  '覆灯火', '覆灯火', '天河水', '天河水', '大驿土', '大驿土', '钗钏金', '钗钏金', '桑柘木', '桑柘木',
  '大溪水', '大溪水', '沙中土', '沙中土', '天上火', '天上火', '石榴木', '石榴木', '大海水', '大海水',
];

// ===== 辅助生成函数 =====

/** 生成60甲子 */
function gen60Jiazi(): string[] {
  const result: string[] = [];
  for (let i = 0; i < 60; i++) {
    result.push(HEAVENLY_STEMS[i % 10] + EARTHLY_BRANCHES[i % 12]);
  }
  return result;
}

/** 生成120龙（60甲子重复两遍） */
function gen120Dragons(): string[] {
  const jiazi = gen60Jiazi();
  return [...jiazi, ...jiazi];
}

/** 生成穿山72龙（60甲子 + 12空亡） */
function gen72Dragons(): string[] {
  const jiazi = gen60Jiazi();
  const branches = new Set(EARTHLY_BRANCHES);
  const result: string[] = [];
  let idx = 0;
  for (const m of MOUNTAINS_24) {
    if (branches.has(m)) {
      // 地支山：甲子 + 空亡 + 甲子
      result.push(jiazi[idx % 60] ?? '');
      result.push('空亡');
      result.push(jiazi[(idx + 1) % 60] ?? '');
      idx += 2;
    } else {
      // 天干/八卦山：三个甲子
      result.push(jiazi[idx % 60] ?? '');
      result.push(jiazi[(idx + 1) % 60] ?? '');
      result.push(jiazi[(idx + 2) % 60] ?? '');
      idx += 3;
    }
  }
  return result;
}

/** 生成60甲子带纳音 */
function gen60JiaziNayin(): string[] {
  const jiazi = gen60Jiazi();
  return jiazi.map((j, i) => `${j}${NAYIN_60[i] ?? ''}`);
}

/** 生成384爻标签（64卦 × 6爻） */
function gen384Yao(): string[] {
  const hexNames = HEXAGRAM_64_NAMES;
  const yaoPositions = ['初', '二', '三', '四', '五', '上'];
  const result: string[] = [];
  for (const name of hexNames) {
    for (const pos of yaoPositions) {
      result.push(`${name}${pos}爻`);
    }
  }
  return result;
}

// ===== 静态标签数据 =====

/** 先天八卦 */
const XIANTIAN_BAGUA = ['乾', '兑', '离', '震', '巽', '坎', '艮', '坤'];

/** 洛书九宫 */
const LUOSHU_9 = ['一白', '二黑', '三碧', '四绿', '五黄', '六白', '七赤', '八白', '九紫'];

/** 二十四天星 */
const HEAVENLY_STARS_24 = [
  '天帝', '天枢', '天璇', '天机', '天权', '玉衡',
  '开阳', '摇光', '天衡', '天罡', '天乙', '天任',
  '天蓬', '天芮', '天冲', '天辅', '天禽', '天心',
  '天柱', '天任', '天英', '天蓬', '天芮', '天柱',
];

/** 二十四节气（从立春开始） */
const SOLAR_TERMS_24 = [
  '立春', '雨水', '惊蛰', '春分', '清明', '谷雨',
  '立夏', '小满', '芒种', '夏至', '小暑', '大暑',
  '立秋', '处暑', '白露', '秋分', '寒露', '霜降',
  '立冬', '小雪', '大雪', '冬至', '小寒', '大寒',
];

/** 十二次 */
const STAR_REGIONS_12 = [
  '星纪', '玄枵', '娵訾', '降娄', '大梁', '实沈',
  '鹑首', '鹑火', '鹑尾', '寿星', '大火', '析木',
];

/** 十二分野 */
const FENYE_12 = [
  '吴越', '齐', '卫', '鲁', '赵', '晋',
  '秦', '周', '楚', '郑', '宋', '燕',
];

/** 二十八宿（顺时针排列） */
const MANSIONS_28 = [
  '角', '亢', '氐', '房', '心', '尾', '箕',
  '斗', '牛', '女', '虚', '危', '室', '壁',
  '奎', '娄', '胃', '昴', '毕', '觜', '参',
  '井', '鬼', '柳', '星', '张', '翼', '轸',
];

/** 二十八宿度数 */
const MANSION_DEGREES_28 = [
  12, 9, 16, 5, 6, 18, 10,
  24, 7, 11, 9, 16, 18, 10,
  17, 12, 15, 11, 16, 1, 10,
  30, 5, 17, 8, 18, 20, 18,
];

/** 二十八宿五行 */
const MANSION_WUXING_28 = [
  '木', '金', '土', '日', '月', '火', '水',
  '木', '金', '土', '日', '月', '火', '水',
  '木', '金', '土', '日', '月', '火', '水',
  '木', '金', '土', '日', '月', '火', '水',
];

/** 二十八宿吉凶 */
const MANSION_LUCK_28 = [
  '吉', '凶', '凶', '吉', '凶', '吉', '吉',
  '吉', '凶', '凶', '凶', '凶', '吉', '吉',
  '凶', '凶', '吉', '凶', '吉', '凶', '吉',
  '吉', '凶', '吉', '凶', '吉', '凶', '吉',
];

/** 六十四卦名（文王序） */
const HEXAGRAM_64_NAMES_LIST = [
  '乾', '坤', '屯', '蒙', '需', '讼', '师', '比',
  '小畜', '履', '泰', '否', '同人', '大有', '谦', '豫',
  '随', '蛊', '临', '观', '噬嗑', '贲', '剥', '复',
  '无妄', '大畜', '颐', '大过', '坎', '离', '咸', '恒',
  '遁', '大壮', '晋', '明夷', '家人', '睽', '蹇', '解',
  '损', '益', '夬', '姤', '萃', '升', '困', '井',
  '革', '鼎', '震', '艮', '渐', '归妹', '丰', '旅',
  '巽', '兑', '涣', '节', '中孚', '小过', '既济', '未济',
];

/** 六十四卦卦象符号（Unicode ䷀-䷿） */
const HEXAGRAM_64_SYMBOLS_LIST = HEXAGRAM_64_NAMES_LIST.map((_, i) =>
  String.fromCodePoint(0x4DC0 + i),
);

/** 六十四卦六亲配（循环分配） */
const SIX_RELATIVES = ['父母', '兄弟', '子孙', '妻财', '官鬼'];
const HEXAGRAM_64_RELATIVES = HEXAGRAM_64_NAMES_LIST.map((_, i) =>
  SIX_RELATIVES[i % SIX_RELATIVES.length],
);

/** 六十四卦九星配（循环分配） */
const NINE_STARS = ['贪狼', '巨门', '禄存', '文曲', '廉贞', '武曲', '破军', '左辅', '右弼'];
const HEXAGRAM_64_NINE_STAR = HEXAGRAM_64_NAMES_LIST.map((_, i) =>
  NINE_STARS[i % NINE_STARS.length],
);

/** 六十四卦三元（循环分配） */
const SAN_YUAN = ['天元', '人元', '地元'];
const HEXAGRAM_64_SAN_YUAN = HEXAGRAM_64_NAMES_LIST.map((_, i) =>
  SAN_YUAN[i % SAN_YUAN.length],
);

/** 龙门八局 */
const LONGMEN_8 = ['生气', '天医', '延年', '伏位', '绝命', '五鬼', '六煞', '祸害'];

/** 坐山劫曜煞（二十四山） */
const JIEYAO_SHA_24 = [
  '巽煞', '艮煞', '巽煞', '卯煞', '坎煞', '离煞',
  '乾煞', '坤煞', '震煞', '兑煞', '艮煞', '乾煞',
  '坎煞', '离煞', '震煞', '巽煞', '艮煞', '兑煞',
  '离煞', '坎煞', '巽煞', '震煞', '艮煞', '乾煞',
];

/** 太阳到向盘（二十四节气对应的太阳到山到向，index 与二十四山壬起对齐） */
export const TAIYANG_24 = [
  '雨水', '春分', '谷雨', '小满', '夏至', '大暑',
  '处暑', '秋分', '霜降', '小雪', '冬至', '大寒',
  '立春', '惊蛰', '清明', '立夏', '芒种', '小暑',
  '立秋', '白露', '寒露', '立冬', '大雪', '小寒',
];

/** 紫白飞星（外圈辅助层） */
const ZIBAI_24 = [
  '一白', '二黑', '三碧', '四绿', '五黄', '六白',
  '七赤', '八白', '九紫', '一白', '二黑', '三碧',
  '四绿', '五黄', '六白', '七赤', '八白', '九紫',
  '一白', '二黑', '三碧', '四绿', '五黄', '六白',
];

/** 珠宝线标识（红圈黑点交替） */
const JEWELRY_MARKS_24 = MOUNTAINS_24.map((_, i) =>
  i % 2 === 0 ? '○' : '●',
);

/** 六十四卦名导出（供 gen384Yao 使用） */
export const HEXAGRAM_64_NAMES = HEXAGRAM_64_NAMES_LIST;

// ===== 颜色方案 =====

const COLOR_CORE_BG = '#1a1a3a';
const COLOR_INNER_BG = '#1e1e42';
const COLOR_MIDDLE_BG = '#222250';
const COLOR_OUTER_BG = '#262660';
const COLOR_LINE = '#4a4a8a';
const COLOR_TEXT = '#e0e0f0';
const COLOR_TEXT_ACCENT = '#f0c060';

const GROUP_COLORS: Record<string, string[]> = {
  core: [COLOR_CORE_BG, COLOR_CORE_BG],
  inner: [COLOR_INNER_BG, COLOR_INNER_BG],
  middle: [COLOR_MIDDLE_BG, COLOR_MIDDLE_BG],
  outer: [COLOR_OUTER_BG, COLOR_OUTER_BG],
};

// ===== 33层数据定义 =====

export const LUOPAN_33_LAYERS: LuopanLayer[] = [
  // --- 核心组 (1-5) ---
  {
    id: 1,
    name: '天池',
    sectors: 1,
    offset: 0,
    labels: ['天池'],
    group: 'core',
    description: '罗盘中心指针区，内置指南针',
  },
  {
    id: 2,
    name: '先天八卦',
    sectors: 8,
    offset: -22.5,
    labels: XIANTIAN_BAGUA,
    colors: GROUP_COLORS.core,
    group: 'core',
    description: '伏羲先天八卦方位，乾南坤北',
  },
  {
    id: 3,
    name: '洛书九宫',
    sectors: 9,
    offset: 0,
    labels: LUOSHU_9,
    colors: GROUP_COLORS.core,
    group: 'core',
    description: '洛书九宫配紫白九星',
  },
  {
    id: 4,
    name: '二十四天星',
    sectors: 24,
    offset: 0,
    labels: HEAVENLY_STARS_24,
    colors: GROUP_COLORS.core,
    group: 'core',
    description: '二十四山对应天星名',
  },
  {
    id: 5,
    name: '地盘正针二十四山',
    sectors: 24,
    offset: 0,
    labels: [...MOUNTAINS_24],
    colors: GROUP_COLORS.core,
    group: 'core',
    description: '地盘正针，立向之根本，子午正针',
  },

  // --- 内组 (6-12) ---
  {
    id: 6,
    name: '二十四节气',
    sectors: 24,
    offset: 0,
    labels: SOLAR_TERMS_24,
    colors: GROUP_COLORS.inner,
    group: 'inner',
    description: '二十四节气对应二十四山',
  },
  {
    id: 7,
    name: '穿山七十二龙',
    sectors: 72,
    offset: 0,
    labels: gen72Dragons(),
    colors: GROUP_COLORS.inner,
    group: 'inner',
    description: '穿山七十二龙，六十甲子配十二空亡',
  },
  {
    id: 8,
    name: '地盘一百二十龙',
    sectors: 120,
    offset: 0,
    labels: gen120Dragons(),
    colors: GROUP_COLORS.inner,
    group: 'inner',
    description: '地盘一百二十分金，每龙三度',
  },
  {
    id: 9,
    name: '人盘中针二十四山',
    sectors: 24,
    offset: -7.5,
    labels: [...MOUNTAINS_24],
    colors: GROUP_COLORS.inner,
    group: 'inner',
    description: '人盘中针，赖布衣所创，偏西7.5度，论砂',
  },
  {
    id: 10,
    name: '人盘一百二十龙',
    sectors: 120,
    offset: -7.5,
    labels: gen120Dragons(),
    colors: GROUP_COLORS.inner,
    group: 'inner',
    description: '人盘一百二十龙分金',
  },
  {
    id: 11,
    name: '透地六十龙',
    sectors: 60,
    offset: 0,
    labels: gen60Jiazi(),
    colors: GROUP_COLORS.inner,
    group: 'inner',
    description: '透地六十龙，六十甲子配二十四山',
  },
  {
    id: 12,
    name: '透地六十分金',
    sectors: 60,
    offset: 0,
    labels: gen60JiaziNayin(),
    colors: GROUP_COLORS.inner,
    group: 'inner',
    description: '透地六十龙分金，配纳音五行',
  },

  // --- 中组 (13-20) ---
  {
    id: 13,
    name: '十二次盘',
    sectors: 12,
    offset: 0,
    labels: STAR_REGIONS_12,
    colors: GROUP_COLORS.middle,
    group: 'middle',
    description: '十二星次，对应十二地支方位',
  },
  {
    id: 14,
    name: '十二分野',
    sectors: 12,
    offset: 0,
    labels: FENYE_12,
    colors: GROUP_COLORS.middle,
    group: 'middle',
    description: '十二分野，天上星次对应地上区域',
  },
  {
    id: 15,
    name: '天盘缝针二十四山',
    sectors: 24,
    offset: 7.5,
    labels: [...MOUNTAINS_24],
    colors: GROUP_COLORS.middle,
    group: 'middle',
    description: '天盘缝针，偏东7.5度，论水',
  },
  {
    id: 16,
    name: '天盘一百二十龙',
    sectors: 120,
    offset: 7.5,
    labels: gen120Dragons(),
    colors: GROUP_COLORS.middle,
    group: 'middle',
    description: '天盘一百二十龙分金',
  },
  {
    id: 17,
    name: '盈缩六十龙',
    sectors: 60,
    offset: 0,
    labels: gen60Jiazi(),
    colors: GROUP_COLORS.middle,
    group: 'middle',
    description: '盈缩六十龙，依二十八宿度数宽窄排列',
  },
  {
    id: 18,
    name: '浑天星度五行',
    sectors: 28,
    offset: 0,
    labels: MANSION_WUXING_28,
    colors: GROUP_COLORS.middle,
    group: 'middle',
    description: '二十八宿对应五行属性',
  },
  {
    id: 19,
    name: '二十八宿度数',
    sectors: 28,
    offset: 0,
    labels: MANSIONS_28.map((m, i) => `${m}${MANSION_DEGREES_28[i]}度`),
    colors: GROUP_COLORS.middle,
    group: 'middle',
    description: '二十八宿名及所占度数',
  },
  {
    id: 20,
    name: '二十八宿吉凶',
    sectors: 28,
    offset: 0,
    labels: MANSIONS_28.map((m, i) => `${m}${MANSION_LUCK_28[i]}`),
    colors: GROUP_COLORS.middle,
    group: 'middle',
    description: '二十八宿吉凶断验',
  },

  // --- 外组 (21-33) ---
  {
    id: 21,
    name: '周天360度',
    sectors: 360,
    offset: 0,
    labels: Array.from({ length: 360 }, (_, i) => `${i}度`),
    colors: GROUP_COLORS.outer,
    group: 'outer',
    description: '周天三百六十度刻度盘',
  },
  {
    id: 22,
    name: '六十四卦卦名',
    sectors: 64,
    offset: 0,
    labels: [...HEXAGRAM_64_NAMES_LIST],
    colors: GROUP_COLORS.outer,
    group: 'outer',
    description: '六十四卦文王序卦名',
  },
  {
    id: 23,
    name: '六十四卦卦象',
    sectors: 64,
    offset: 0,
    labels: [...HEXAGRAM_64_SYMBOLS_LIST],
    colors: GROUP_COLORS.outer,
    group: 'outer',
    description: '六十四卦卦象符号（Unicode六十四卦符）',
  },
  {
    id: 24,
    name: '六十四卦六亲爻',
    sectors: 64,
    offset: 0,
    labels: [...HEXAGRAM_64_RELATIVES],
    colors: GROUP_COLORS.outer,
    group: 'outer',
    description: '六十四卦配六亲（父母兄弟子孙妻财官鬼）',
  },
  {
    id: 25,
    name: '六十四卦九星配',
    sectors: 64,
    offset: 0,
    labels: [...HEXAGRAM_64_NINE_STAR],
    colors: GROUP_COLORS.outer,
    group: 'outer',
    description: '六十四卦配九星（贪狼至右弼）',
  },
  {
    id: 26,
    name: '六十四卦三元',
    sectors: 64,
    offset: 0,
    labels: [...HEXAGRAM_64_SAN_YUAN],
    colors: GROUP_COLORS.outer,
    group: 'outer',
    description: '六十四卦配三元（天地人元）',
  },
  {
    id: 27,
    name: '384爻分金',
    sectors: 384,
    offset: 0,
    labels: gen384Yao(),
    colors: GROUP_COLORS.outer,
    group: 'outer',
    description: '六十四卦×六爻=384爻分金',
  },
  {
    id: 28,
    name: '珠宝线标识',
    sectors: 24,
    offset: 0,
    labels: JEWELRY_MARKS_24,
    colors: GROUP_COLORS.outer,
    group: 'outer',
    description: '珠宝线红圈黑点标识，标示分金吉度',
  },
  {
    id: 29,
    name: '龙门八局',
    sectors: 8,
    offset: 0,
    labels: LONGMEN_8,
    colors: GROUP_COLORS.outer,
    group: 'outer',
    description: '龙门八局（生气天医延年伏位绝命五鬼六煞祸害）',
  },
  {
    id: 30,
    name: '坐山劫曜煞',
    sectors: 24,
    offset: 0,
    labels: JIEYAO_SHA_24,
    colors: GROUP_COLORS.outer,
    group: 'outer',
    description: '坐山劫曜煞方，各山对应煞方',
  },
  {
    id: 31,
    name: '太阳到向盘',
    sectors: 24,
    offset: 0,
    labels: TAIYANG_24,
    colors: GROUP_COLORS.outer,
    group: 'outer',
    description: '太阳到山到向，二十四节气对应',
  },
  {
    id: 32,
    name: '易卦爻象综合层',
    sectors: 64,
    offset: 0,
    labels: HEXAGRAM_64_NAMES_LIST.map((n, i) => `${n}${HEXAGRAM_64_SAN_YUAN[i]}${HEXAGRAM_64_NINE_STAR[i]}`),
    colors: GROUP_COLORS.outer,
    group: 'outer',
    description: '六十四卦综合三元九星信息',
  },
  {
    id: 33,
    name: '外圈辅助层',
    sectors: 24,
    offset: 0,
    labels: ZIBAI_24,
    colors: GROUP_COLORS.outer,
    group: 'outer',
    description: '紫白飞星等辅助信息',
  },
];

// ===== 导出工具函数 =====

/** 根据组名获取该组的缩放阈值 */
export function getGroupZoomThreshold(group: LuopanLayer['group']): number {
  switch (group) {
    case 'core': return 0;
    case 'inner': return 1.2;
    case 'middle': return 1.8;
    case 'outer': return 2.5;
    default: return 0;
  }
}

/** 获取某层在指定缩放级别下是否可见 */
export function isLayerVisible(layer: LuopanLayer, zoom: number): boolean {
  return zoom >= getGroupZoomThreshold(layer.group);
}

/** 根据角度和扇区数计算扇区索引 */
export function degreeToSectorIndex(degree: number, sectors: number, offset: number): number {
  const adjusted = ((degree - offset) % 360 + 360) % 360;
  return Math.floor((adjusted / 360) * sectors) % sectors;
}

/** 根据扇区索引和扇区数计算扇区中心角度 */
export function sectorToCenterDegree(sectorIndex: number, sectors: number, offset: number): number {
  const sectorWidth = 360 / sectors;
  return ((sectorIndex * sectorWidth + sectorWidth / 2 + offset) % 360 + 360) % 360;
}
