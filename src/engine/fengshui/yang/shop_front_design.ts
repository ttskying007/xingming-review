/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * 门店广告牌 + 大门设计引擎（shop_front_design）
 *
 * 面向装修设计师：为门店正面（门面）输出详细设计参数——
 *  1. 广告牌/店招：尺寸（鲁班尺校验）、颜色（五行生克：门向五行 × 行业五行）、
 *     字体颜色、放置高度、照明建议、文案建议
 *  2. 大门：材质（木/玻璃/金属/复合）、颜色（五行）、尺寸（宽高鲁班尺）、
 *     单开/双开（按门面宽度与客流）、把手朝向、门槛
 *
 * 与 shop_layout_engine 的 ShopLayoutDesign 整合（新增 frontDesign 字段）。
 */
import { checkLubanDimension } from './shop_layout_engine';
import { traceMountainFallback } from './mountain_fallback_trace'; // B3860：山名兜底统一留痕

export type DoorMaterial = '实木' | '玻璃' | '金属' | '复合木' | '铝合金' | '钢化玻璃';

export interface SignboardDesign {
  /** 招牌宽（cm，鲁班尺校验） */
  widthCm: number;
  /** 招牌高（cm） */
  heightCm: number;
  /** 厚度（cm） */
  depthCm: number;
  /** 鲁班尺校验（宽） */
  lubanWidth: { auspicious: boolean; name: string };
  /** 鲁班尺校验（高） */
  lubanHeight: { auspicious: boolean; name: string };
  /** 底框颜色（五行） */
  frameColor: { wuxing: string; name: string; hex: string };
  /** 文字颜色 */
  textColor: { name: string; hex: string };
  /** 底色（主色） */
  bgColor: { wuxing: string; name: string; hex: string };
  /** 放置高度（离地，cm）——门头以上 */
  mountHeightCm: number;
  /** 照明建议 */
  lighting: string;
  /** 文案建议 */
  copySuggestions: string[];
  /** 配色依据 */
  reason: string;
}

export interface DoorDesign {
  /** 门洞宽（cm） */
  widthCm: number;
  /** 门扇高（cm） */
  heightCm: number;
  /** 鲁班尺（宽） */
  lubanWidth: { auspicious: boolean; name: string };
  /** 鲁班尺（高） */
  lubanHeight: { auspicious: boolean; name: string };
  /** 门材质 */
  material: DoorMaterial;
  /** 门颜色（五行） */
  color: { wuxing: string; name: string; hex: string };
  /** 单开/双开 */
  leafType: '单开' | '双开';
  /** 把手朝向（外开/内开） */
  swing: '外开' | '内开';
  /** 门槛（cm，风水聚气） */
  thresholdCm: number;
  /** 玻璃占比（% 透光） */
  glassRatio: number;
  /** 设计理由 */
  reason: string;
}

export interface ShopFrontDesign {
  signboard: SignboardDesign;
  door: DoorDesign;
  /** 门面整体五行依据 */
  basis: string[];
}

/** 行业五行 */
const INDUSTRY_ELEMENT: Record<string, string> = {
  '餐饮': '火', '服装': '木', '零售': '金', '美容': '木', '电子': '火',
  '房产': '土', '金融': '金', '教育': '木', '医药': '水', '汽车': '金',
  '文化': '水', '旅游': '水', '食品': '土', '家居': '木', '珠宝': '金',
};

/** 二十四山 → 五行 */
const MOUNTAIN_ELEMENT: Record<string, string> = {
  '壬': '水', '子': '水', '癸': '水', '丑': '土', '艮': '土', '寅': '木',
  '甲': '木', '卯': '木', '乙': '木', '辰': '土', '巽': '木', '巳': '火',
  '丙': '火', '午': '火', '丁': '火', '未': '土', '坤': '土', '申': '金',
  '庚': '金', '酉': '金', '辛': '金', '戌': '土', '乾': '金', '亥': '水',
};

const WUXING_COLORS: Record<string, { wuxing: string; name: string; hex: string }[]> = {
  '金': [{ wuxing: '金', name: '金色', hex: '#D4AF37' }, { wuxing: '金', name: '银色', hex: '#C0C0C0' }, { wuxing: '金', name: '白色', hex: '#F5F5F5' }],
  '木': [{ wuxing: '木', name: '绿色', hex: '#2E8B57' }, { wuxing: '木', name: '青绿', hex: '#00CED1' }, { wuxing: '木', name: '原木色', hex: '#D2B48C' }],
  '水': [{ wuxing: '水', name: '深蓝', hex: '#1E3A8A' }, { wuxing: '水', name: '黑色', hex: '#1F2937' }, { wuxing: '水', name: '藏青', hex: '#312E81' }],
  '火': [{ wuxing: '火', name: '红色', hex: '#DC2626' }, { wuxing: '火', name: '橙色', hex: '#EA580C' }, { wuxing: '火', name: '紫红', hex: '#9D174D' }],
  '土': [{ wuxing: '土', name: '黄色', hex: '#F59E0B' }, { wuxing: '土', name: '棕色', hex: '#8B5E3C' }, { wuxing: '土', name: '米色', hex: '#F5E6C8' }],
};

const SHENG: Record<string, string> = { '金': '水', '水': '木', '木': '火', '火': '土', '土': '金' };
const KE: Record<string, string> = { '金': '木', '木': '土', '土': '水', '水': '火', '火': '金' };

/** 门材质可选表 */
const DOOR_MATERIALS: DoorMaterial[] = ['实木', '玻璃', '金属', '复合木', '铝合金', '钢化玻璃'];

/** 文字颜色（与底色对比度） */
const TEXT_COLORS = [
  { name: '金色', hex: '#D4AF37' },
  { name: '白色', hex: '#FFFFFF' },
  { name: '深红', hex: '#B91C1C' },
  { name: '黑色', hex: '#111827' },
];

/**
 * 门店门面设计主入口
 * @param doorMountain 门向二十四山（如 '午'）
 * @param industry 行业（如 '餐饮'）
 * @param facadeWidthCm 门面宽度（cm）
 * @param opts 可选项
 */
export function designShopFront(
  doorMountain: string,
  industry: string,
  facadeWidthCm: number,
  opts?: {
    /** 目标门宽（cm，默认按门面比例） */
    doorWidthCm?: number;
    /** 已有招牌宽（cm，默认门面×0.9） */
    signWidthCm?: number;
  },
): ShopFrontDesign {
  const basis: string[] = [];
  // B3860 留痕：门山五行兜底「土」会进「门主灶」生克判定
  const doorEl = MOUNTAIN_ELEMENT[doorMountain] ?? traceMountainFallback('element', doorMountain, '土');
  const indEl = INDUSTRY_ELEMENT[industry] ?? '土';

  // ── 招牌主色：行业五行 → 生行业/比和之五行色 ──
  // 五行配色法：主色取行业五行（同气），辅色取生行业之五行（得助）
  const mainEl = indEl;
  const helperEl = Object.keys(SHENG).find(k => SHENG[k] === indEl) ?? '土'; // 生行业者
  const mainColors = WUXING_COLORS[mainEl] ?? WUXING_COLORS['土']!;
  const helperColors = WUXING_COLORS[helperEl] ?? WUXING_COLORS['土']!;
  const frameColor = helperColors[0];
  const bgColor = mainColors[0];
  // 文字色：与底色对比（主色深则白/金，浅则深）
  const darkBg = ['深蓝', '黑色', '藏青', '红色', '紫红', '棕色', '绿色'].includes(bgColor.name);
  const textColor = darkBg ? TEXT_COLORS[0] : TEXT_COLORS[2];

  // ── 招牌尺寸：鲁班尺 ──
  const signW = opts?.signWidthCm ?? Math.max(200, facadeWidthCm * 0.9);
  const signH = Math.max(60, Math.round(signW * 0.3));
  const signD = 18;
  const lubanW = checkLubanDimension(signW);
  const lubanH = checkLubanDimension(signH);
  const mountHeightCm = 280; // 门头以上 2.8m

  // ── 门设计 ──
  const doorW = opts?.doorWidthCm ?? Math.max(120, Math.min(360, facadeWidthCm * 0.55));
  const doorH = 240; // 标准门高
  const lubanDoorW = checkLubanDimension(doorW);
  const lubanDoorH = checkLubanDimension(doorH);
  // 材质：按五行 + 行业（火行业用金属门显旺？— 木行业实木、金融金属、餐饮玻璃展示）
  let material: DoorMaterial = '复合木';
  if (indEl === '木') material = '实木';
  else if (indEl === '金') material = '金属';
  else if (indEl === '火') material = '钢化玻璃';
  else if (indEl === '水') material = '玻璃';
  else material = '复合木';
  // 门色：生门向五行（门向喜生扶）
  const doorColorEl = Object.keys(SHENG).find(k => SHENG[k] === doorEl) ?? doorEl;
  const doorColors = WUXING_COLORS[doorColorEl] ?? WUXING_COLORS['土']!;
  const doorColor = doorColors[0];
  // 单双开：门宽 > 180 双开，否则单开（餐饮/零售宽门面双开显大气）
  const leafType: '单开' | '双开' = doorW >= 180 ? '双开' : '单开';
  const swing: '外开' | '内开' = leafType === '双开' ? '外开' : '内开';
  const thresholdCm = 3; // 门槛 3cm 聚气
  const glassRatio = material === '钢化玻璃' || material === '玻璃' ? 85 : material === '金属' ? 30 : 15;

  basis.push(`门向${doorMountain}（五行${doorEl}），行业「${industry}」（五行${indEl}）。`);
  basis.push(`招牌主色取行业五行「${mainEl}」（${bgColor.name}），辅色取生行业之「${helperEl}」（${frameColor.name}），五行得生扶，旺门面人气（《阳宅十书》配色论）。`);
  basis.push(`大门宽${Math.round(doorW)}cm 经鲁班尺校验为「${lubanDoorW.name}」${lubanDoorW.auspicious ? '（吉）' : '（凶）'}，高240cm为「${lubanDoorH.name}」。${lubanDoorW.auspicious ? '' : '建议微调尺寸入吉格。'}`);
  basis.push(`门材质选「${material}」（行业${indEl}五行${indEl === '木' ? '喜实木' : indEl === '金' ? '喜金属' : indEl === '火' ? '喜通透展示' : indEl === '水' ? '喜玻璃水感' : '喜复合稳重'}），门色${doorColor.name}（生门向五行${doorEl}）。`);
  basis.push(`门宽${Math.round(doorW)}cm ≥180cm 选${leafType}，${swing}。门槛${thresholdCm}cm 聚气（《鲁班经》）。`);

  return {
    signboard: {
      widthCm: Math.round(signW),
      heightCm: Math.round(signH),
      depthCm: signD,
      lubanWidth: lubanW,
      lubanHeight: lubanH,
      frameColor,
      textColor,
      bgColor,
      mountHeightCm,
      lighting: '暖白LED灯带（3000K-4000K），招牌底沿均匀打光，避免眩光；夜间亮度 ≥ 环境 3 倍',
      copySuggestions: buildCopySuggestions(industry, indEl),
      reason: `主色${bgColor.name}（${bgColor.hex}，行业五行${mainEl}）+ 边框${frameColor.name}（${frameColor.hex}，生行业${helperEl}）`,
    },
    door: {
      widthCm: Math.round(doorW),
      heightCm: doorH,
      lubanWidth: lubanDoorW,
      lubanHeight: lubanDoorH,
      material,
      color: doorColor,
      leafType,
      swing,
      thresholdCm,
      glassRatio,
      reason: `${material}门、${doorColor.name}、${leafType}，鲁班尺「${lubanDoorW.name}」宽「${lubanDoorH.name}」高`,
    },
    basis,
  };
}

/** 招牌文案建议（按行业） */
function buildCopySuggestions(industry: string, indEl: string): string[] {
  const core: Record<string, string[]> = {
    '餐饮': ['主打菜名+品类（如「老灶火锅」）', '特色标语（如「人间烟火气」）', '营业时间'],
    '服装': ['品牌名+风格（如「简约女装」）', '当季主题（如「夏上新」）', '促销信息'],
    '金融': ['机构名+服务（如「财富管理」）', '专业背书（如「持牌机构」）', '服务热线'],
    '美容': ['品牌名+项目（如「焕颜美肤」）', '效果承诺（如「一客一械」）', '预约电话'],
    '教育': ['机构名+科目（如「优才数学」）', '师资亮点（如「名师执教」）', '试听优惠'],
    '零售': ['品类名（如「进口零食」）', '价格锚点（如「全场5折起」）', '会员福利'],
    '电子': ['品牌+品类（如「华为授权店」）', '新品首发（如「新品到店」）', '售后服务'],
    '房产': ['楼盘名+定位（如「滨江府·高端住宅」）', '核心卖点（如「地铁旁现房」）', '咨询热线'],
  };
  const industryCopy = core[industry] ?? [`${industry}招牌：品牌名+主品类`, '一句话卖点', '联系方式'];
  const elementCopy = indEl === '火' ? ['暖色系文案（如「火热开业」）']
    : indEl === '水' ? ['清凉意象（如「润泽八方」）']
    : indEl === '木' ? ['生机意象（如「生意兴隆」）']
    : indEl === '金' ? ['财富意象（如「财源广进」）']
    : ['稳重意象（如「厚德载物」）'];
  return [...industryCopy, ...elementCopy];
}
