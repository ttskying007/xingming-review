/**
 * 门店吉凶方位综合计算引擎
 *
 * 整合多派方法输出统一的方位标注列表（编辑器画布 / 地图罗盘 / 结果栏共用）：
 * - 财位/文昌位/贵人位：八宅游年（生气=财、延年=贵人）+ 紫白四绿（文昌）
 * - 曜煞位：坐山宅卦官鬼爻（正曜煞，依林武樟《阳宅学术讲义》曜煞表）
 * - 流年吉凶方：五黄/太岁/岁破/三煞（analyzeLiunianShensha 体系）
 */

import type { FloorPlan } from './floorplan_models';
import { calculateBazhai, type Direction8 } from './bazhai_residential';
import { calculateZibaiOverlay } from './zibai_overlay';
import { analyzeLiunianShenshaByYear } from './liunian_shensha';

// ═══════════════════════════════════════
// 类型
// ═══════════════════════════════════════

export type ShopPositionKind =
  | 'wealth'        // 财位（生气方）
  | 'wenchang'      // 文昌位（四绿方）
  | 'noble'         // 贵人位（延年方）
  | 'health'        // 天医位
  | 'yaosha'        // 曜煞位（官鬼爻）
  | 'wuhuang'       // 流年五黄
  | 'taisui'        // 流年太岁
  | 'suipo'         // 流年岁破
  | 'sansha';       // 流年三煞

export interface ShopPositionMark {
  kind: ShopPositionKind;
  /** 八方位（北/东北/…） */
  direction: string;
  /** 对应二十四山（若适用） */
  mountain?: string;
  /** 吉=true 凶=false */
  auspicious: boolean;
  label: string;
  /** 布置建议 */
  suggestion: string;
  /** 户型内世界坐标（供画布标注） */
  worldX: number;
  worldY: number;
  /** 严重度/权重 1-10 */
  weight: number;
}

export interface ShopPositionResult {
  marks: ShopPositionMark[];
  /** 汇总建议（收银台/财神位/仓库/镜子摆放） */
  placementAdvice: string[];
}

// ═══════════════════════════════════════
// 常量
// ═══════════════════════════════════════

/** 八方位 → 屏幕角度（Canvas 坐标系，y 向下；北在上方） */
const DIR_SCREEN_ANGLES: Record<string, number> = {
  '北': -90, '东北': -45, '东': 0, '东南': 45,
  '南': 90, '西南': 135, '西': 180, '西北': -135,
};

/**
 * 正曜煞表：宅卦（坐山）→ 官鬼爻地支方位
 * 依《阳宅学术讲义》：乾兑金宅曜煞在午巳（火克金），坎宅在辰（土克水），
 * 震巽木宅在申酉（金克木），离宅在亥（水克火），坤艮土宅在卯寅（木克土）
 */
const YAOSHA_TABLE: Record<string, { mountain: string; direction: string }> = {
  '乾': { mountain: '午', direction: '南' },
  '坎': { mountain: '辰', direction: '东南' },
  '艮': { mountain: '寅', direction: '东北' },
  '震': { mountain: '申', direction: '西南' },
  '巽': { mountain: '酉', direction: '西' },
  '离': { mountain: '亥', direction: '西北' },
  '坤': { mountain: '卯', direction: '东' },
  '兑': { mountain: '巳', direction: '东南' },
};

/** 紫白宫位名 → 八方位（palaceName 兼容"正北"/"北"两种写法） */
function palaceNameToDir(name: string): string {
  return name.replace('正', '');
}

/** 将八方位换算为户型内的标注坐标（中心向外 38% 半径） */
function dirToWorld(direction: string, dims: { width: number; height: number }): { x: number; y: number } {
  const angle = DIR_SCREEN_ANGLES[direction.replace('正', '')];
  const cx = dims.width / 2;
  const cy = dims.height / 2;
  if (angle === undefined) return { x: cx, y: cy };
  const r = Math.min(dims.width, dims.height) * 0.38;
  const rad = angle * Math.PI / 180;
  return { x: cx + Math.cos(rad) * r, y: cy + Math.sin(rad) * r };
}

// ═══════════════════════════════════════
// 主计算
// ═══════════════════════════════════════

export interface ShopPositionInput {
  sitting: string;   // 坐山（二十四山名）
  facing: string;    // 向山
  year: number;      // 流年
  /** 店主出生年（可选，缺省用宅卦为主） */
  birthYear?: number;
  gender?: 'male' | 'female';
}

export function calculateShopPositions(
  floorPlan: FloorPlan,
  input: ShopPositionInput,
): ShopPositionResult {
  const dims = floorPlan.dimensions;
  const marks: ShopPositionMark[] = [];
  const advice: string[] = [];

  // ── 1. 八宅游年：财位（生气）/贵人（延年）/天医 ──
  try {
    const bazhai = calculateBazhai(input.sitting, input.birthYear ?? 1984, input.gender ?? 'male');
    for (const pos of bazhai.positions) {
      if (pos.starName === '生气') {
        const p = dirToWorld(pos.direction, dims);
        marks.push({
          kind: 'wealth', direction: pos.direction, auspicious: true,
          label: `财位·生气(${pos.direction})`,
          suggestion: '宜设收银台、财神位、招财摆件；忌堆杂物、设厕所',
          worldX: p.x, worldY: p.y, weight: 9,
        });
        advice.push(`收银台/财神位宜安在${pos.direction}方（生气财位）`);
      } else if (pos.starName === '延年') {
        const p = dirToWorld(pos.direction, dims);
        marks.push({
          kind: 'noble', direction: pos.direction, auspicious: true,
          label: `贵人位·延年(${pos.direction})`,
          suggestion: '宜设洽谈区、贵宾席、老板位，利人际客源',
          worldX: p.x, worldY: p.y, weight: 7,
        });
      } else if (pos.starName === '天医') {
        const p = dirToWorld(pos.direction, dims);
        marks.push({
          kind: 'health', direction: pos.direction, auspicious: true,
          label: `天医位(${pos.direction})`,
          suggestion: '宜设员工休息区、茶水间，安定人事',
          worldX: p.x, worldY: p.y, weight: 6,
        });
      }
    }
  } catch { /* 坐山不在映射表时跳过八宅 */ }

  // ── 2. 紫白四绿文昌方（宅盘山星4优先，其次流年4绿） ──
  try {
    const zibai = calculateZibaiOverlay(input.sitting, input.year, 1);
    const wenchangPalace = zibai.palaces.find(p => p.yearStar === 4 && p.palaceId !== 5)
      ?? zibai.palaces.find(p => p.mountainStar === 4 && p.palaceId !== 5);
    if (wenchangPalace) {
      const dir = palaceNameToDir(wenchangPalace.palaceName);
      const p = dirToWorld(dir, dims);
      marks.push({
        kind: 'wenchang', direction: dir, auspicious: true,
        label: `文昌位·四绿(${dir})`,
        suggestion: '宜设办公桌、签约区、书架，利文书合同',
        worldX: p.x, worldY: p.y, weight: 6,
      });
    }
  } catch { /* 忽略 */ }

  // ── 3. 曜煞位（宅卦官鬼爻） ──
  const sittingGuaChar = sittingToGuaChar(input.sitting);
  const yaosha = sittingGuaChar ? YAOSHA_TABLE[sittingGuaChar] : undefined;
  if (yaosha) {
    const p = dirToWorld(yaosha.direction, dims);
    marks.push({
      kind: 'yaosha', direction: yaosha.direction, mountain: yaosha.mountain, auspicious: false,
      label: `曜煞位(${yaosha.mountain})`,
      suggestion: `曜煞在${yaosha.mountain}方：忌开门、忌安灶、忌尖角物冲射、忌电机震动，犯之主意外是非`,
      worldX: p.x, worldY: p.y, weight: 8,
    });
    advice.push(`${yaosha.mountain}方为本宅曜煞，勿设炉灶/机电设备，忌门路直冲`);
  }

  // ── 4. 流年凶方：五黄/太岁/岁破/三煞 ──
  try {
    const ln = analyzeLiunianShenshaByYear(input.year, input.sitting, input.facing);
    const wuhuangDir = ln.wuhuang.direction.replace('正', '');
    const pw = dirToWorld(wuhuangDir, dims);
    marks.push({
      kind: 'wuhuang', direction: wuhuangDir, auspicious: false,
      label: `五黄煞(${wuhuangDir})`,
      suggestion: `${input.year}年五黄到${wuhuangDir}：忌动土装修、忌重物压顶经营区，宜静不宜动`,
      worldX: pw.x, worldY: pw.y, weight: 9,
    });
    const pt = dirToWorld(ln.taisui.direction.replace('正', ''), dims);
    marks.push({
      kind: 'taisui', direction: ln.taisui.direction, mountain: ln.taisui.mountain, auspicious: false,
      label: `太岁方(${ln.taisui.mountain})`,
      suggestion: '太岁方宜静，忌装修动工与嘈杂陈设',
      worldX: pt.x, worldY: pt.y, weight: 7,
    });
    const ps = dirToWorld(ln.suipo.direction.replace('正', ''), dims);
    marks.push({
      kind: 'suipo', direction: ln.suipo.direction, mountain: ln.suipo.mountain, auspicious: false,
      label: `岁破方(${ln.suipo.mountain})`,
      suggestion: '岁破方忌开门纳客、忌收银台，主耗财',
      worldX: ps.x, worldY: ps.y, weight: 7,
    });
    const p3 = dirToWorld(ln.sansha.direction.replace('正', ''), dims);
    marks.push({
      kind: 'sansha', direction: ln.sansha.direction, auspicious: false,
      label: `三煞方(${ln.sansha.mountains.join('')})`,
      suggestion: '三煞方忌坐（背靠），可向不可坐；忌员工久坐办公',
      worldX: p3.x, worldY: p3.y, weight: 8,
    });
    advice.push(`${input.year}年五黄在${wuhuangDir}、三煞在${ln.sansha.direction}，此二方忌动土与久坐`);
  } catch { /* 忽略流年计算失败 */ }

  // ── 5. 镜子/仓库摆放通则 ──
  advice.push('镜子忌正对大门与收银台（反射财气），宜置侧墙拓展空间感');
  advice.push('仓库宜置凶方（绝命/五鬼方压凶），出入口避开曜煞与五黄');

  return { marks, placementAdvice: advice };
}

/** 坐山（二十四山）→ 宅卦单字 */
function sittingToGuaChar(sitting: string): string | undefined {
  const map: Record<string, string> = {
    '壬': '坎', '子': '坎', '癸': '坎',
    '丑': '艮', '艮': '艮', '寅': '艮',
    '甲': '震', '卯': '震', '乙': '震',
    '辰': '巽', '巽': '巽', '巳': '巽',
    '丙': '离', '午': '离', '丁': '离',
    '未': '坤', '坤': '坤', '申': '坤',
    '庚': '兑', '酉': '兑', '辛': '兑',
    '戌': '乾', '乾': '乾', '亥': '乾',
  };
  return map[sitting];
}
