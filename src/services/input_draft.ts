/**
 * 输入草稿服务端缓存客户端工具（C2：输入跟账号走，跨设备恢复）
 *
 * 与 server/routes/input_draft.ts 对应：登录用户分析成功后自动 PUT 草稿，
 * App 挂载时 GET 恢复。全部方法静默失败（返回 null/false），不干扰主流程。
 */

export interface InputDraftPayload {
  /** 出生日期 YYYY-MM-DD */
  birthDate: string;
  /** 出生时间 HH:mm */
  birthTime: string;
  /** 自定义经度（城市经度或手工输入） */
  customLng: number;
  /** 自定义纬度 */
  customLat: number;
  /** 时区（如 Asia/Shanghai） */
  timeZone?: string;
  gender: 'male' | 'female';
  maritalStatus?: string;
  /** 出生地 */
  birthPlace?: string;
  /** 姓名/备注等扩展字段（可选） */
  name?: string;
  [k: string]: unknown;
}

/**
 * B3328：草稿内容指纹（稳定序列化）——用于去重，避免同一草稿因 report 对象
 * 重建/多次 setState 被连续 PUT（实机日志 15 次保存中出现 23ms/58ms 间隔的重复写）。
 */
export function buildDraftKey(draft: InputDraftPayload): string {
  const pick = ['birthDate', 'birthTime', 'customLng', 'customLat', 'timeZone', 'gender', 'maritalStatus', 'birthPlace', 'name'] as const;
  const norm: Record<string, unknown> = {};
  for (const k of pick) norm[k] = (draft as Record<string, unknown>)[k] ?? null;
  return JSON.stringify(norm);
}

/**
 * 保存草稿。
 *
 * B4918 —— **401 曾经完全静默**（台账 L843 的"input-draft 401×75，P3 未修"）。
 * 用户看到的是"换设备自动同步"，实际 token 过期后**每次改动都白存**，且**没有任何提示**。
 *
 * 本批不改 UI（产品决定），只补**可观测**：
 * - 返回 `{ ok, status }`（区分 401 与其它失败）；
 * - 401 时 `reportActivity('calc', { engine:'input-draft', ok:false, status:401 })` ——
 *   `npm run logs:activity` 会按 engine 汇总（B4229 的读者）。
 */
export type SaveDraftResult = { ok: boolean; status: number };

export async function saveInputDraft(draft: InputDraftPayload, token: string): Promise<SaveDraftResult> {
  try {
    const res = await fetch('/api/input-draft', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ draft }),
    });
    if (!res.ok && res.status === 401) {
      // 与其它 4xx/5xx 分开：401 是"令牌过期/未登录"，用户唯一的出路是重新登录
      void import('./telemetry').then(({ reportActivity }) => {
        reportActivity('calc', { engine: 'input-draft', ok: false, status: 401 });
      }).catch(() => { /* 遥测失败不影响主流程 */ });
    }
    return { ok: res.ok, status: res.status };
  } catch {
    return { ok: false, status: 0 };
  }
}

/** 加载当前用户草稿（无草稿/未登录/失败返回 null） */
export async function loadInputDraft(token: string): Promise<InputDraftPayload | null> {
  try {
    const res = await fetch('/api/input-draft', {
      method: 'GET',
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!res.ok) return null;
    const body = await res.json();
    if (body?.found && body?.draft && typeof body.draft === 'object') {
      return body.draft as InputDraftPayload;
    }
    return null;
  } catch {
    return null;
  }
}
