/**
 * useUiTexts — 通用显示内容 hook（需求 7：后台可视化编辑，仅展示层生效）
 *
 * 用法：
 *   const title = useUiText("overview.title");          // 服务端覆盖优先，缺省回退内置默认
 *   const { title, subtitle } = useUiTexts(["overview.title", "overview.subtitle"]);
 *
 * 挂载时幂等拉取 /api/content/ui_texts；后台保存后经 UI_TEXTS_CHANGE_EVENT 广播重读，
 * 全局即时生效，无需刷新。
 */

import { useSyncExternalStore } from "react";
import {
  getUiTextsMap,
  loadUiTexts,
  resolveUiText,
  UI_TEXT_DEFAULTS,
  UI_TEXTS_CHANGE_EVENT,
} from "../services/ui_texts.ts";

/** 合并快照缓存：仅在服务端覆盖变化时重建引用（满足 useSyncExternalStore 引用稳定性契约，防无限重渲染） */
let cachedSnapshot: Record<string, string> | null = null;

function buildSnapshot(): Record<string, string> {
  return { ...UI_TEXT_DEFAULTS, ...getUiTextsMap() };
}

/** 订阅服务端覆盖变更（含首次挂载拉取；拉取完成后若覆盖有变则重建快照并通知） */
function subscribeUiTexts(cb: () => void): () => void {
  void loadUiTexts()
    .then(() => {
      // 拉取完成（首次可能晚于首个 getSnapshot）：仅在实际内容变化时重建引用并通知
      const current = cachedSnapshot;
      if (current) {
        const merged = buildSnapshot();
        const changed =
          Object.keys(merged).length !== Object.keys(current).length ||
          Object.keys(merged).some((k) => merged[k] !== current[k]);
        if (changed) {
          cachedSnapshot = merged;
          cb();
        }
      } else {
        cachedSnapshot = buildSnapshot();
        cb();
      }
    })
    .catch(() => { /* 拉取失败静默：保持当前快照 */ });
  try {
    const onEvent = () => {
      cachedSnapshot = null; // 服务端覆盖变化 → 下次 getSnapshot 重建引用
      cb();
    };
    window.addEventListener(UI_TEXTS_CHANGE_EVENT, onEvent);
    return () => window.removeEventListener(UI_TEXTS_CHANGE_EVENT, onEvent);
  } catch {
    return () => undefined;
  }
}

/** 取当前合并快照（稳定引用：仅覆盖变化时重建） */
function getSnapshot(): Record<string, string> {
  if (!cachedSnapshot) cachedSnapshot = buildSnapshot();
  return cachedSnapshot;
}

/** 订阅单 key（返回最终文案字符串） */
export function useUiText(key: string): string {
  return useSyncExternalStore(
    subscribeUiTexts,
    () => resolveUiText(key),
    () => UI_TEXT_DEFAULTS[key] ?? ""
  );
}

/** 订阅多 key（返回最终文案映射；key 列表变化需外部稳定，建议模块级常量） */
export function useUiTexts(keys: readonly string[]): Record<string, string> {
  const map = useSyncExternalStore(subscribeUiTexts, getSnapshot, () => ({ ...UI_TEXT_DEFAULTS }));
  const out: Record<string, string> = {};
  for (const k of keys) out[k] = map[k] ?? "";
  return out;
}
