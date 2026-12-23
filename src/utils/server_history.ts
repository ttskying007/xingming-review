/**
 * 服务端分析历史客户端工具（R：跨设备全量缓存/历史）
 *
 * 与 server/routes/history.ts 对应：登录用户的分析结果自动落盘服务端，
 * 跨设备可恢复（GET :id 返回完整 resultFull，免重算）。
 * 全部方法静默失败（返回 null/false），不干扰主流程。
 */

export interface HistorySaveInput {
  /** 已有 id 则覆盖（同一次分析重复保存幂等） */
  id?: string;
  type: string;
  title: string;
  birthData: Record<string, unknown>;
  config: Record<string, unknown>;
  resultFull?: Record<string, unknown> | null;
  summary?: Record<string, unknown>;
}

export interface HistoryListItem {
  id: string;
  type: string;
  title: string;
  createdAt: number;
  updatedAt: number;
  summary: Record<string, unknown>;
  hasFull: boolean;
}

export interface HistoryDetail {
  id: string;
  type: string;
  title: string;
  createdAt: number;
  updatedAt: number;
  birthData: Record<string, unknown>;
  config: Record<string, unknown>;
  resultFull: Record<string, unknown> | null;
  summary: Record<string, unknown>;
  /** B3588：`hasFull` 表示服务端是否存有完整报告（与 resultFull 是否下发无关） */
  hasFull?: boolean;
  /** B3588：`metaOnly` 请求时为 true，表示"没要全文"而不是"没有全文" */
  resultFullOmitted?: boolean;
}

function authHeaders(token: string): Record<string, string> {
  return {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${token}`,
  };
}

/** 保存/更新一条历史（返回服务端 id；失败返回 null）。resultFull 超 50MB 时降级为仅存参数（防代理/网关限制） */
export async function saveAnalysisHistory(input: HistorySaveInput, token: string): Promise<string | null> {
  try {
    let resultFull = input.resultFull ?? null;
    try {
      const size = JSON.stringify(resultFull ?? {}).length;
      if (size > 50 * 1024 * 1024) resultFull = null; // 超大报告：仅存参数/摘要，避免 413
    } catch { resultFull = null; }
    const res = await fetch('/api/history', {
      method: 'PUT',
      headers: authHeaders(token),
      body: JSON.stringify({
        id: input.id,
        type: input.type,
        title: input.title,
        birthData: input.birthData,
        config: input.config,
        resultFull,
        summary: input.summary ?? {},
      }),
    });
    if (!res.ok) return null;
    const data = await res.json() as { id?: string };
    return data.id ?? null;
  } catch {
    return null;
  }
}

/** 历史列表（可选 type 过滤） */
export async function listAnalysisHistory(token: string, type?: string): Promise<HistoryListItem[]> {
  try {
    const qs = type ? `?type=${encodeURIComponent(type)}` : '';
    const res = await fetch(`/api/history${qs}`, { headers: authHeaders(token) });
    if (!res.ok) return [];
    const data = await res.json() as { history?: HistoryListItem[] };
    return data.history ?? [];
  } catch {
    return [];
  }
}

/** 单条完整历史（含 resultFull） */
/**
 * 取单条历史。`metaOnly` 只取元数据（出生信息/标题/有无全文），不下发 `resultFull`。
 *
 * B3588：界面上「云端历史 → 找回」其实只需要 `birthData` 回填排盘输入，
 * 之前却把完整报告整个拉下来——线上实测 **31MB / 2,021ms** 只为了几个字段。
 * 需要渲染整份报告时不要传 `metaOnly`（默认拿全文，行为与之前一致）。
 */
export async function loadAnalysisHistory(
  id: string,
  token: string,
  opts: { metaOnly?: boolean } = {},
): Promise<HistoryDetail | null> {
  try {
    const qs = opts.metaOnly ? '?meta=1' : '';
    const res = await fetch(`/api/history/${encodeURIComponent(id)}${qs}`, { headers: authHeaders(token) });
    if (!res.ok) return null;
    return await res.json() as HistoryDetail;
  } catch {
    return null;
  }
}

export interface ArchivedHistoryItem {
  id: string;
  type: string;
  title: string;
  createdAt: number;
  archivedAt: number;
  reason: string;
  hasFull: boolean;
}

/**
 * 列出**被裁剪归档**的历史（B3557）
 *
 * 背景：服务端从 B3554 起把裁剪改成「先归档再删」，但归档对用户不可见——
 * 列表里少了几条，用户只会以为数据丢了。这个接口让"归档"变成可见、可恢复。
 * 静默失败返回空数组（不干扰面板）。
 */
export async function listArchivedHistory(token: string): Promise<ArchivedHistoryItem[]> {
  try {
    const res = await fetch('/api/history/archived', { headers: authHeaders(token) });
    if (!res.ok) return [];
    const body = await res.json() as { archived?: ArchivedHistoryItem[] };
    return Array.isArray(body.archived) ? body.archived : [];
  } catch {
    return [];
  }
}

/** 从归档恢复到云端历史（幂等；失败返回 false） */
export async function restoreArchivedHistory(id: string, token: string): Promise<boolean> {
  try {
    const res = await fetch(`/api/history/archived/${encodeURIComponent(id)}/restore`, {
      method: 'POST',
      headers: authHeaders(token),
    });
    if (!res.ok) return false;
    const body = await res.json() as { ok?: boolean };
    return body?.ok === true;
  } catch {
    return false;
  }
}

/** 删除一条历史 */
export async function deleteAnalysisHistory(id: string, token: string): Promise<boolean> {
  try {
    const res = await fetch(`/api/history/${encodeURIComponent(id)}`, { method: 'DELETE', headers: authHeaders(token) });
    return res.ok;
  } catch {
    return false;
  }
}
