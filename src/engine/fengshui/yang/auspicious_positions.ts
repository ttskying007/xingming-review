/**
 * 吉凶位综合计算引擎
 *
 * 整合八宅派 + 紫白飞星 + 九星飞泊的多维数据，
 * 输出最终的吉凶位标注数据（供 FengshuiMarkers 渲染）
 */

import type { FloorPlan } from './floorplan_models';
import { calculateBazhai, isSittingResolved, type BazhaiResult, type Direction8 } from './bazhai_residential';
import { calculateZibaiOverlay, type ZibaiResult } from './zibai_overlay';
import type { MarkerData, MarkerType } from '../../../components/visualizations/FengshuiMarkers';

// ═══════════════════════════════════════
// 类型
// ═══════════════════════════════════════

export interface AuspiciousInput {
  sitting: string;
  facing: string;
  birthYear: number;
  gender: 'male' | 'female';
  currentYear: number;
  currentMonth?: number;
}

export interface AuspiciousResult {
  bazhai: BazhaiResult;
  zibai: ZibaiResult;
  markers: MarkerData[];
  wealthPosition: Direction8;
  healthPosition: Direction8;
  overallScore: number;
  summary: string;
}

// ═══════════════════════════════════════
// 方位角度映射
// ═══════════════════════════════════════

const DIRECTION_ANGLES: Record<Direction8, number> = {
  '北': 270, '东北': 315, '东': 0, '东南': 45,
  '南': 90, '西南': 135, '西': 180, '西北': 225,
};

/** 将方位转换为户型中的世界坐标 */
function directionToWorldPos(
  direction: Direction8,
  dimensions: { width: number; height: number }
): { x: number; y: number } {
  const cx = dimensions.width / 2;
  const cy = dimensions.height / 2;
  const radius = Math.min(dimensions.width, dimensions.height) * 0.35;
  const angle = DIRECTION_ANGLES[direction] * Math.PI / 180;

  return {
    x: cx + Math.cos(angle) * radius,
    y: cy + Math.sin(angle) * radius,
  };
}

// ═══════════════════════════════════════
// 核心计算
// ═══════════════════════════════════════

/** 综合计算吉凶位 */
export function calculateAuspiciousPositions(
  floorPlan: FloorPlan,
  input: AuspiciousInput
): AuspiciousResult {
  // 1. 八宅计算
  const bazhai = calculateBazhai(input.sitting, input.birthYear, input.gender);

  // 2. 紫白飞星计算
  const zibai = calculateZibaiOverlay(input.sitting, input.currentYear, input.currentMonth || 1);

  // 3. 综合标注生成
  const markers: MarkerData[] = [];
  const dimensions = floorPlan.dimensions;

  // 八宅四吉位标注
  for (const pos of bazhai.positions) {
    if (!pos.isAuspicious) continue;
    const worldPos = directionToWorldPos(pos.direction, dimensions);
    const type: MarkerType = pos.starName === '生气' ? 'wealth' :
      pos.starName === '天医' ? 'health' :
      pos.starName === '延年' ? 'auspicious' : 'auspicious';

    markers.push({
      id: `bazhai_${pos.direction}`,
      type,
      worldX: worldPos.x,
      worldY: worldPos.y,
      label: pos.starName,
      score: Math.round(50 + pos.score),
      detail: pos.description,
      subLabel: `八宅·${pos.direction}`,
    });
  }

  // 八宅四凶位标注
  for (const pos of bazhai.positions) {
    if (pos.isAuspicious) continue;
    const worldPos = directionToWorldPos(pos.direction, dimensions);
    markers.push({
      id: `bazhai_bad_${pos.direction}`,
      type: 'inauspicious',
      worldX: worldPos.x,
      worldY: worldPos.y,
      label: pos.starName,
      score: Math.round(50 + pos.score),
      detail: pos.description,
      subLabel: `八宅·${pos.direction}`,
    });
  }

  // 紫白飞星旺位叠加标注（只标注最佳和最差）
  const bestPalace = zibai.palaces.reduce((a, b) => a.combinedScore > b.combinedScore ? a : b);
  const worstPalace = zibai.palaces.reduce((a, b) => a.combinedScore < b.combinedScore ? a : b);

  // 飞星宫位对应方向
  const palaceDirections: Record<number, Direction8> = {
    1: '北', 2: '西南', 3: '东', 4: '东南',
    5: '北', 6: '西北', 7: '西', 8: '东北', 9: '南',
  };

  if (bestPalace.combinedScore >= 70) {
    const dir = palaceDirections[bestPalace.palaceId] || '北';
    const pos = directionToWorldPos(dir, dimensions);
    // 避免与八宅标注重叠，微调位置
    markers.push({
      id: `zibai_best`,
      type: 'wealth',
      worldX: pos.x + 30,
      worldY: pos.y + 20,
      label: `飞星旺位`,
      score: bestPalace.combinedScore,
      detail: `${bestPalace.palaceName}: 向星${bestPalace.facingStar} 山星${bestPalace.mountainStar} — ${bestPalace.assessment}`,
      subLabel: `玄空·${period(zibai.period)}运`,
    });
  }

  if (worstPalace.combinedScore <= 35) {
    const dir = palaceDirections[worstPalace.palaceId] || '南';
    const pos = directionToWorldPos(dir, dimensions);
    markers.push({
      id: `zibai_worst`,
      type: 'inauspicious',
      worldX: pos.x - 30,
      worldY: pos.y - 20,
      label: `飞星煞位`,
      score: worstPalace.combinedScore,
      detail: `${worstPalace.palaceName}: 向星${worstPalace.facingStar} 山星${worstPalace.mountainStar} — ${worstPalace.assessment}`,
      subLabel: `玄空·${period(zibai.period)}运`,
    });
  }

  // 4. 确定财位和健康位
  const wealthDir = bazhai.positions
    .filter(p => p.starName === '生气')
    .map(p => p.direction)[0] || '东南';
  const healthDir = bazhai.positions
    .filter(p => p.starName === '天医')
    .map(p => p.direction)[0] || '北';

  // 5. 综合评分
  const bazhaiScore = bazhai.isMatched ? 70 : 45;
  const zibaiScore = zibai.overallScore;
  const overallScore = Math.round(bazhaiScore * 0.4 + zibaiScore * 0.6);

  // 6. 总结
  /**
   * B5615：坐向未解析 ⇒ `houseGua`/`houseType` 是**兜底坎宅**算出来的，不能当事实写。
   * 与 `bazhai.ts` 插件侧（houseGuaProvenance）同口径：标「按坎宅推演」。
   */
  const sittingAssumed = !isSittingResolved(input.sitting);
  const assumedNote = sittingAssumed ? '（坐山未解析，宅卦按坎宅推演）' : '';
  const summary = [
    sittingAssumed
      ? `宅卦未知（按坎宅推演），命卦${bazhai.personalGua}(${bazhai.personalType})`
      : `宅卦${bazhai.houseGua}(${bazhai.houseType})，命卦${bazhai.personalGua}(${bazhai.personalType})`,
    (bazhai.isMatched ? '宅命相配，居住有利' : '宅命不配，需注意化解') + assumedNote,
    `当前${zibai.period}运，最旺方位：${zibai.bestDirection}`,
    `财位在${wealthDir}，健康位在${healthDir}`,
  ].join('；');

  return {
    bazhai,
    zibai,
    markers,
    wealthPosition: wealthDir,
    healthPosition: healthDir,
    overallScore,
    summary,
  };
}

function period(p: number): string {
  return `${p === 9 ? '九' : p === 8 ? '八' : p === 7 ? '七' : String(p)}`;
}
