/**
 * 十字星标同步纯函数（门店选址地图）
 *
 * 从 FengshuiStoreLayoutPanel 抽出以便单测覆盖全部时序路径：
 * - 地图 load 前点击（marker 未创建）→ 不崩、等待补同步
 * - 点击后立即显示并定位
 * - 城市定位（未点击过）→ 保持隐藏
 * - 先点击 A 再切城市 B → 保留已选十字标
 */

export interface CrosshairMarkerLike {
  getElement(): { style: { visibility: string } };
  setLngLat(lngLat: [number, number]): void;
}

export type CrosshairState = 'visible' | 'hidden';

/** 同步结果（供测试断言） */
export interface CrosshairSyncResult {
  state: CrosshairState;
  lngLat?: [number, number];
}

/**
 * 计算十字星标应有的可见性与位置（不直接操作 DOM，返回意图由调用方执行）。
 * @param hasSetPos 用户是否真实点击过地图落点
 */
export function computeCrosshairSync(
  hasSetPos: boolean,
  selectedLat: number,
  selectedLng: number,
): CrosshairSyncResult {
  if (!hasSetPos) return { state: 'hidden' };
  // 经纬度有效性防御：未选点（0,0 缺省）不显示
  if (!Number.isFinite(selectedLat) || !Number.isFinite(selectedLng)) return { state: 'hidden' };
  if (selectedLat === 0 && selectedLng === 0) return { state: 'hidden' };
  return { state: 'visible', lngLat: [selectedLng, selectedLat] };
}

/** 将同步意图应用到 marker（调用方持有 marker；不存在时静默跳过——load 前点击窗口） */
export function applyCrosshairSync(
  marker: CrosshairMarkerLike | null,
  intent: CrosshairSyncResult,
): void {
  if (!marker) return;
  const el = marker.getElement();
  el.style.visibility = intent.state === 'visible' ? 'visible' : 'hidden';
  if (intent.lngLat) marker.setLngLat(intent.lngLat);
}
