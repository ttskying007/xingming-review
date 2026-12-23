/**
 * B3716 — **前端也要在提交前拦一次**（别让用户拿"出生时间不合法"这种技术文案猜错在哪）
 *
 * 由来：服务端 B3711 起对出生时间做了严格校验（非法即 400 + `detail`）。
 * 但用户把时间框清空时，前端会拼出 `1996-06-22T:00` 直接发出去 →
 * 用户看到的是「出生时间不合法，请检查后重试（期望格式 YYYY-MM-DD HH:mm）」，
 * 而他只是**忘了选时间**。拦在提交前，用"该选什么"的说法，比让他读格式说明好。
 *
 * 与服务端校验同口径（`server/birth_input_validation.ts`）：本文件只做**提交前提示**，
 * 不作为信任边界——服务端仍然独立校验（前端校验永远只是 UX）。
 */

export interface BirthInputGuardResult {
  ok: boolean;
  /** 直接展示给用户的提示 */
  message?: string;
  /** 指向具体输入框的 id（便于聚焦） */
  focusId?: string;
}

/** 与 `server/birth_input_validation.ts` 的年份区间保持一致（引擎农历查表 1857–2100） */
export const MIN_BIRTH_YEAR = 1857;
export const MAX_BIRTH_YEAR = 2100;

export function guardBirthInput(params: { birthDate?: string; birthTime?: string }): BirthInputGuardResult {
  const date = (params.birthDate ?? '').trim();
  const time = (params.birthTime ?? '').trim();
  if (!date) return { ok: false, message: '请先选择出生日期', focusId: 'birth_date_input' };
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date);
  if (!m) return { ok: false, message: `出生日期格式不对（${date.slice(0, 12)}）`, focusId: 'birth_date_input' };
  const year = Number(m[1]);
  if (year < MIN_BIRTH_YEAR || year > MAX_BIRTH_YEAR) {
    return { ok: false, message: `出生年份需在 ${MIN_BIRTH_YEAR}–${MAX_BIRTH_YEAR} 之间（农历查表范围）`, focusId: 'birth_date_input' };
  }
  if (!time) return { ok: false, message: '请选择出生时间（时辰不详会影响时柱，请尽量填写）', focusId: 'birth_time_input' };
  // `<input type="time">` 可能给出 `HH:mm` 或 `HH:mm:ss`
  const t = /^(\d{2}):(\d{2})(?::(\d{2}))?$/.exec(time);
  if (!t) return { ok: false, message: `出生时间格式不对（${time.slice(0, 12)}）`, focusId: 'birth_time_input' };
  const hour = Number(t[1]);
  const minute = Number(t[2]);
  if (hour > 23 || minute > 59) return { ok: false, message: '出生时间超出 00:00–23:59', focusId: 'birth_time_input' };
  return { ok: true };
}
