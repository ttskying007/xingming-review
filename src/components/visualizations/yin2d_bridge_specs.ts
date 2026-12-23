/**
 * B4645 —— 2D 桥梁层的**纯函数部分**（可单测）：谁值得加文字标签、popup 文案。
 *
 * 为什么抽出来：OSM 上游不稳定（本轮多次拿到 `osmBridges 0`），
 * "有桥时会不会画/会不会标"不能只靠真机碰运气 —— 把选择逻辑做成纯函数并锁住。
 * 真机渲染仍由 `probe_b4642_yin2d_elements.mjs` 在有桥的地块上验证（`groups` + `Polyline` 计数）。
 */
export interface BridgeLike {
  coordinates?: Array<[number, number]>;
  name?: string;
  distance?: number;
}

/** 选出要加文字标签的桥（最近 N 座；distance 缺失排最后；保持原顺序输出索引） */
export function pickBridgeLabelIndices(bridges: readonly BridgeLike[] | undefined | null, cap = 5): number[] {
  const list = Array.isArray(bridges) ? bridges : [];
  const idx = list
    .map((b, i) => ({ i, d: Number.isFinite(Number(b?.distance)) ? Number(b.distance) : Number.POSITIVE_INFINITY }))
    .sort((a, b) => a.d - b.d)
    .slice(0, Math.max(0, cap))
    .map((x) => x.i);
  return idx.sort((a, b) => a - b);
}

/** 桥的 popup 文案（名称/距穴 + 固定提示） */
export function bridgePopupHtml(br: BridgeLike | undefined | null): string {
  const name = br?.name ? `·${br.name}` : '';   // 无名桥由下面的"距穴"承担信息量（B4672）
  // B5511：`!= null` 放行 NaN → 「距穴: NaNm」（label 已判有限，popup 漏了）
  const dist = Number.isFinite(Number(br?.distance)) ? `距穴: ${Math.round(Number(br?.distance))}m` : '';
  return `<b>桥梁${name}</b><br>${dist}<br><span style="color:#f59e0b">截气/渡水跨断（气脉在此过水）</span>`;
}

/**
 * 桥的文字标签内容（最多 10 字，防串行遮挡）。
 * B4672：OSM 很多桥**没有 name**，原来会渲染成「🌉 」一个空标签（占位却无信息）——
 * 无名时退化为「🌉 桥 <距穴>m」，实在没有距离才只显示「🌉 桥」。
 */
export function bridgeLabelText(br: BridgeLike | undefined | null): string {
  const n = String(br?.name ?? '').slice(0, 10).trim();
  if (n) return `🌉 ${n}`;
  const d = Number(br?.distance);
  return Number.isFinite(d) ? `🌉 桥 ${Math.round(d)}m` : '🌉 桥';
}
