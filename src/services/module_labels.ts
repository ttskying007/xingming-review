/**
 * G41 模块文案服务端覆盖（config.json content.moduleLabels）
 *
 * 后台 ModulesTab「模块文案」编辑落库 content.moduleLabels（JSON：moduleId → {label,desc,hint}），
 * 前台各面板经本模块拉取 /api/content/moduleLabels（公开只读）并合并内置 MODULE_LABELS：
 * 有服务端配置优先显示，缺省回退内置文案；不改变任何计算调用（需求 7 边界）。
 *
 * 变更传播：后台保存成功后 applyModuleLabels 直接更新内存缓存并派发
 * MODULE_LABELS_CHANGE_EVENT，面板 hook（ModuleGate.useModuleLabels）监听后重读即时生效。
 * 纯逻辑无 React 依赖，node 环境（vitest）可安全 import；广播在无 window 时静默忽略。
 */

/** 单个模块的文案条目（任意字段可缺省：缺省 = 沿用内置/不展示） */
export interface ModuleLabelEntry {
  /** 显示名称（覆盖内置 MODULE_LABELS） */
  label?: string;
  /** 一句话简介（ModuleGate 锁定/维护卡说明区展示） */
  desc?: string;
  /** 提示语（预留：面板说明区展示；当前未消费则仅后台维护） */
  hint?: string;
}

/** moduleId → 文案条目 */
export type ModuleLabelMap = Record<string, ModuleLabelEntry>;

/** content 存储 key（后台 PUT /api/admin/content 同键落库，白名单 ^[A-Za-z0-9_-]{1,64}$ 合规（B423 放宽）） */
export const MODULE_LABELS_CONTENT_KEY = 'moduleLabels';

/** 后台保存/加载后派发的事件名（面板 hook 监听后重读合并结果；xmsy 前缀防冲突） */
export const MODULE_LABELS_CHANGE_EVENT = 'xmsy:module-labels-change';

/** 服务端覆盖缓存（null = 尚未拉取/拉取失败/未配置） */
let serverMap: ModuleLabelMap | null = null;

/** 是否已完成一次成功拉取/应用（区分「未加载」与「已加载但为空」） */
let serverLoaded = false;

/** 幂等拉取去重（并发挂载共享同一请求；失败后重置允许重试） */
let loadPromise: Promise<ModuleLabelMap | null> | null = null;

/** 派发变更事件（非浏览器环境静默忽略） */
export function notifyModuleLabelsChange(): void {
  try {
    window.dispatchEvent(new CustomEvent(MODULE_LABELS_CHANGE_EVENT));
  } catch {
    /* node/SSR：无 window 则忽略 */
  }
}

/**
 * 解析 content 原文为 ModuleLabelMap；空/坏 JSON/坏结构返回 null（绝不抛异常）。
 * 逐字段校验：仅接受非空 string；全空条目丢弃。
 */
export function parseModuleLabels(raw: string | null | undefined): ModuleLabelMap | null {
  if (!raw || !raw.trim()) return null;
  try {
    const obj: unknown = JSON.parse(raw);
    if (!obj || typeof obj !== 'object' || Array.isArray(obj)) return null;
    const out: ModuleLabelMap = {};
    for (const [id, v] of Object.entries(obj as Record<string, unknown>)) {
      if (!v || typeof v !== 'object' || Array.isArray(v)) continue;
      const e = v as Record<string, unknown>;
      const entry: ModuleLabelEntry = {};
      if (typeof e.label === 'string' && e.label.trim()) entry.label = e.label.trim();
      if (typeof e.desc === 'string' && e.desc.trim()) entry.desc = e.desc.trim();
      if (typeof e.hint === 'string' && e.hint.trim()) entry.hint = e.hint.trim();
      if (Object.keys(entry).length > 0) out[id] = entry;
    }
    return out;
  } catch {
    return null;
  }
}

/**
 * 拉取并缓存服务端覆盖（GET /api/content/moduleLabels 公开只读）。
 * 幂等：并发调用共享同一请求；404/失败/未配置返回 null 且允许后续重试。
 * 成功拉取到配置后广播一次（面板 hook 立即重读）。
 */
export async function loadModuleLabels(force = false): Promise<ModuleLabelMap | null> {
  if (serverLoaded && !force) return serverMap;
  if (!loadPromise || force) {
    const p = (async (): Promise<ModuleLabelMap | null> => {
      try {
        const res = await fetch(`/api/content/${MODULE_LABELS_CONTENT_KEY}`);
        if (!res.ok) {
          // 404/未配置：标记为“已加载但为空”，本会话不再重复请求（避免每次面板挂载刷 404）；
          // 后台保存走内存缓存 applyModuleLabels + 事件广播，无需网络重拉；force=true 可强制重试。
          serverMap = null;
          serverLoaded = true;
          return null;
        }
        const body = (await res.json().catch(() => null)) as { html?: unknown } | null;
        const parsed = parseModuleLabels(typeof body?.html === 'string' ? body.html : null);
        serverMap = parsed;
        serverLoaded = true;
        if (parsed) notifyModuleLabelsChange();
        return parsed;
      } catch {
        serverMap = null;
        serverLoaded = false;
        return null;
      }
    })();
    loadPromise = p;
    const result = await p;
    if (result === null) loadPromise = null; // 失败/未配置：允许后续重试
    return result;
  }
  return loadPromise;
}

/** 当前服务端覆盖快照（未加载返回空对象） */
export function getModuleLabelsMap(): ModuleLabelMap {
  return serverMap ?? {};
}

/** 同步读取某模块服务端 entry（未加载/未配置返回 null） */
export function getModuleEntry(id: string): ModuleLabelEntry | null {
  return serverMap?.[id] ?? null;
}

/** 合并内置回退与服务端覆盖的最终 label map（服务端 label 优先，缺省保留内置） */
export function resolveModuleLabels(base: Record<string, string>): Record<string, string> {
  const out: Record<string, string> = { ...base };
  if (serverMap) {
    for (const [id, e] of Object.entries(serverMap)) {
      if (e.label) out[id] = e.label;
    }
  }
  return out;
}

/** 后台保存成功后直接应用（免二次拉取）并广播，前台即时生效；传 null 表示删除/清空，回退内置 */
export function applyModuleLabels(map: ModuleLabelMap | null): void {
  serverMap = map;
  serverLoaded = true;
  notifyModuleLabelsChange();
}

/** 重置为未加载状态（测试隔离/热更新用；生产流程无需调用） */
export function resetModuleLabels(): void {
  serverMap = null;
  serverLoaded = false;
  loadPromise = null;
}
