/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * 罗盘尺寸状态 Hook（发布前体检：罗盘自由缩放统一入口）
 *  - localStorage 持久化（key 形如 luopan_size_{storageKey}），跨会话记住用户偏好
 *  - 异常/越界数据回退默认值；localStorage 不可用（隐私模式等）静默降级纯内存
 *  - 不侵入各罗盘组件内部逻辑，仅提供状态；ProfessionalLuopanCanvas 的 size prop
 *    已是重绘依赖（盘面缓存 key 含 size），改 size 天然重绘
 */

import { useState, useCallback, useEffect } from 'react';

export const LUOPAN_SIZE_STORAGE_PREFIX = 'luopan_size_';

/** 尺寸钳制（无效值返回 0，由调用方回退默认）；导出供单测 */
export function clampSize(v: number, min: number, max: number): number {
  if (!Number.isFinite(v)) return 0; // 无效值由调用方回退默认
  return Math.max(min, Math.min(max, Math.round(v)));
}

/** 读取持久化尺寸（损坏/越界回退默认）；导出供单测 */
export function readStoredSize(storageKey: string, defaultSize: number, min: number, max: number): number {
  try {
    if (typeof localStorage === 'undefined') return defaultSize;
    const raw = localStorage.getItem(LUOPAN_SIZE_STORAGE_PREFIX + storageKey);
    if (!raw) return defaultSize;
    const v = Number(raw);
    if (!Number.isFinite(v) || v < min || v > max) return defaultSize; // 越界/损坏回退
    return Math.round(v);
  } catch {
    return defaultSize;
  }
}

export interface LuopanSizeState {
  size: number;
  setSize: (v: number) => void;
  /** 钳制后的合法范围 */
  min: number;
  max: number;
  /** 恢复默认值 */
  reset: () => void;
}

/**
 * 罗盘尺寸状态（持久化 + 钳制）
 * @param storageKey 持久化 key 片段（如 'yang_overlay' → localStorage key 'luopan_size_yang_overlay'）
 * @param defaultSize 默认尺寸 px
 * @param min 最小尺寸 px（默认 150）
 * @param max 最大尺寸 px（默认 700）
 */
export function useLuopanSize(
  storageKey: string,
  defaultSize: number,
  min = 150,
  max = 700,
): LuopanSizeState {
  const [size, setSizeState] = useState(() => readStoredSize(storageKey, defaultSize, min, max));

  // 默认值本身钳制进合法范围（防调用方传非法默认值）
  const safeDefault = clampSize(defaultSize, min, max) || defaultSize;

  // 首次加载若存储值无效则回退默认
  useEffect(() => {
    if (size < min || size > max) setSizeState(safeDefault);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const setSize = useCallback(
    (v: number) => {
      if (!Number.isFinite(v)) return; // 无效值丢弃
      const next = clampSize(v, min, max);
      setSizeState(next);
      try {
        if (typeof localStorage !== 'undefined') {
          localStorage.setItem(LUOPAN_SIZE_STORAGE_PREFIX + storageKey, String(next));
        }
      } catch { /* 配额满/隐私模式：静默降级纯内存 */ }
    },
    [storageKey, min, max],
  );

  const reset = useCallback(() => setSize(safeDefault), [setSize, safeDefault]);

  return { size, setSize, min, max, reset };
}
