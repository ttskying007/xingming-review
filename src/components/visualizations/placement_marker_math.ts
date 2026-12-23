/**
 * 3D 摆件摆放标识几何：朝向箭头方向 + 离地高度基准线端点。
 * 场景约定：House3DScene 像素 y → 场景 z（北=south 朝上 → 场景 z 负向），
 * facing 文本（朝X/正对X）→ 八方位单位向量，无方位词返回 null（不画箭头）。
 */

const FACING_VECTORS: Record<string, { dx: number; dz: number }> = {
  北: { dx: 0, dz: -1 },
  东北: { dx: 1, dz: -1 },
  东: { dx: 1, dz: 0 },
  东南: { dx: 1, dz: 1 },
  南: { dx: 0, dz: 1 },
  西南: { dx: -1, dz: 1 },
  西: { dx: -1, dz: 0 },
  西北: { dx: -1, dz: -1 },
};

export function computePlacementGuide(
  facing: string | undefined,
  heightCm?: number,
  heightScale = 1 / 50, // House3DScene 场景单位/像素：S=14/max(dim)，此处由调用方传入实际缩放
): { arrow: { dx: number; dz: number } | null; heightLine: number } | null {
  if (!facing) return null;
  // 复合方位（东北/东南/西南/西北）必须排在单字前，否则"朝东北"会被"东"吞并成死代码
  const m = facing.match(/朝(东北|东南|西南|西北|[南北东西])/);
  if (!m) return null; // 无明确方位 → 不画箭头
  const arrow = FACING_VECTORS[m[1]] ?? null;
  return {
    arrow,
    heightLine: heightCm ? Math.max(0, heightCm * heightScale) : 0,
  };
}

/**
 * 摆件"具体怎么摆"完整文案：目的/物品/方位/坐标/离地/朝向/鲁班尺/忌/出处/降级/理由。
 * 供 3D 点击信息卡与列表卡片复用，保持指引文案单源。
 */
export function buildPlacementGuideText(plan: {
  item: string; purpose: string; targetPalace: string;
  position: { x: number; y: number }; heightCm: number;
  facing?: string; luban?: { name: string }; taboos?: string[]; citations?: string[];
  downgraded?: boolean; reason?: string;
}): string {
  const lines = [
    `【${plan.purpose}】${plan.item}`,
    `方位：${plan.targetPalace}方（${Math.round(plan.position.x)},${Math.round(plan.position.y)}）`,
    `离地高度：${plan.heightCm}cm`,
  ];
  if (plan.facing) lines.push(`朝向/摆放：${plan.facing}`);
  if (plan.luban) lines.push(`鲁班尺：${plan.luban.name}格`);
  if (plan.taboos?.length) lines.push(`忌：${plan.taboos.join('；')}`);
  if (plan.citations?.length) lines.push(`出处：${plan.citations.join(' / ')}`);
  if (plan.reason) lines.push(`理由：${plan.reason}`);
  if (plan.downgraded) lines.push('⚠ 已降级（首选位被忌位排除）');
  return lines.join('\n');
}
