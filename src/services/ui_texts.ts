/**
 * 通用「显示名/显示内容」配置层（需求 7：后台可视化编辑，仅展示层生效，不触任何计算）
 *
 * 后台 SettingsTab「文案管理」以 key → HTML 形式落库 config.json content 区；
 * 本模块提供通用 UI 文案层：内置默认文案 + 服务端覆盖（GET /api/content/ui_texts 公开只读），
 * 有服务端配置优先显示，缺省回退内置默认值。挂载点任意（标题/说明/公告/页脚均可）。
 *
 * 变更传播：后台保存成功后 applyUiTexts 直接更新内存缓存并派发 UI_TEXTS_CHANGE_EVENT，
 * 前端 hook（useUiTexts）监听后重读即时生效。纯逻辑无 React 依赖，node 环境可安全 import。
 *
 * ⚠ 边界（与 module_labels 一致）：仅影响展示文案，绝不参与排盘/评分/引擎计算。
 */

/** 内置默认文案（key → 文本/HTML）。新增挂载点在此登记默认值，后台即可覆盖。 */
export const UI_TEXT_DEFAULTS: Record<string, string> = {
  // 顶栏 / 品牌
  "app.title": "星命易学",
  "app.subtitle": "高精度命理推演平台",
  // 面板标题（综合报告 / 报告导出 / 总览）
  "overview.title": "综合报告",
  "overview.subtitle": "五大系统评分雷达图 + 综合批断摘要 + 关键指标卡片 + 交叉验证状态灯",
  "export.title": "报告导出",
  "export.subtitle": "HTML / Word / PDF 三格式导出（R7 管线）",
  "report.title": "报告模式",
  // 公告/免责声明（首页与底栏可消费）
  "announcement": "<p>欢迎使用星命易学命盘分析系统。本站内容基于传统命理文化研究，分析结果仅供学习与参考，请理性看待。</p>",
  "footer.disclaimer": "本系统分析结果仅供传统文化研究与娱乐参考，不构成任何决策依据。",
  // 侧栏分组（命运推演 / 风水堪舆 / 工具服务）
  "side.group.luck": "命运推演",
  "side.group.fengshui": "风水堪舆",
  "side.group.tools": "工具与服务",
};

/** content 存储 key（后台 PUT /api/admin/content 同键落库，白名单 ^[A-Za-z0-9_-]{1,64}$ 合规（B423 放宽）） */
export const UI_TEXTS_CONTENT_KEY = "ui_texts";

/** 后台保存/加载后派发的事件名（xmsy 前缀防冲突） */
export const UI_TEXTS_CHANGE_EVENT = "xmsy:ui-texts-change";

/** 服务端覆盖缓存（null = 尚未拉取/拉取失败/未配置） */
let serverMap: Record<string, string> | null = null;

/** 是否已完成一次成功拉取/应用（区分「未加载」与「已加载但为空」） */
let serverLoaded = false;

/** 幂等拉取去重（并发挂载共享同一请求；失败后重置允许重试） */
let loadPromise: Promise<Record<string, string> | null> | null = null;

/** 派发变更事件（非浏览器环境静默忽略） */
export function notifyUiTextsChange(): void {
  try {
    window.dispatchEvent(new CustomEvent(UI_TEXTS_CHANGE_EVENT));
  } catch {
    /* node/SSR：无 window 则忽略 */
  }
}

/**
 * 解析 content 原文为 Record<string,string>；空/坏 JSON/坏结构返回 null（绝不抛异常）。
 * 逐字段校验：仅接受非空 string（HTML 富文本允许，含 JSON 中 \n 转义）。
 */
export function parseUiTexts(raw: string | null | undefined): Record<string, string> | null {
  if (!raw || !raw.trim()) return null;
  try {
    const obj: unknown = JSON.parse(raw);
    if (!obj || typeof obj !== "object" || Array.isArray(obj)) return null;
    const out: Record<string, string> = {};
    for (const [k, v] of Object.entries(obj as Record<string, unknown>)) {
      if (typeof v === "string" && v.trim()) out[k] = v;
    }
    return Object.keys(out).length > 0 ? out : null;
  } catch {
    return null;
  }
}

/**
 * 拉取并缓存服务端覆盖（GET /api/content/ui_texts 公开只读）。
 * 幂等：并发调用共享同一请求；网络失败返回 null 且允许后续重试。
 *
 * B4023：服务端已把「key 合法但无覆盖」从 **404** 改为 **200 + `{html:null, hasOverride:false}`**
 * （此前每次页面加载都留一条 404，浏览器网络面板红字会被误读成故障）。
 * ⇒ 现在 `!res.ok` 只剩「真异常」（key 非法/服务端故障），把它当“已加载但无覆盖”并**不再无限重试**
 * 仍是正确的；网络层 catch 分支保留重试语义。
 * 读到覆盖后广播一次（hook 立即重读）。
 */
export async function loadUiTexts(force = false): Promise<Record<string, string> | null> {
  if (serverLoaded && !force) return serverMap;
  if (!loadPromise || force) {
    const p = (async (): Promise<Record<string, string> | null> => {
      try {
        const res = await fetch(`/api/content/${UI_TEXTS_CONTENT_KEY}`);
        if (!res.ok) {
          serverMap = null;
          serverLoaded = true;
          return null;
        }
        const body = (await res.json().catch(() => null)) as { html?: unknown } | null;
        const parsed = parseUiTexts(typeof body?.html === "string" ? body.html : null);
        serverMap = parsed;
        serverLoaded = true;
        if (parsed) notifyUiTextsChange();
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
export function getUiTextsMap(): Record<string, string> {
  return serverMap ?? {};
}

/** 解析最终文案：服务端覆盖优先，缺省回退内置默认值 */
export function resolveUiText(key: string): string {
  return serverMap?.[key] ?? UI_TEXT_DEFAULTS[key] ?? "";
}

/** 后台保存成功后直接应用（免二次拉取）并广播，前台即时生效 */
export function applyUiTexts(map: Record<string, string> | null): void {
  serverMap = map && Object.keys(map).length > 0 ? map : null;
  serverLoaded = true;
  notifyUiTextsChange();
}

/** 重置为未加载状态（测试隔离/热更新用；生产流程无需调用） */
export function resetUiTexts(): void {
  serverMap = null;
  serverLoaded = false;
  loadPromise = null;
}
