/**
 * B4464 —— **注册按钮"填完了也点不动"，而且不告诉你为什么**。
 *
 * 用户反馈（2026-11-16）：注册所有信息填完后，无法点击「注册并登录」。
 * 复查 `AccountPanel` 的注册按钮：
 * ```
 * disabled={busy || !regName.trim() || !regPhone.trim() || !regEmail.trim()
 *   || regPassword.length < 8 || !regSource || (regSource === '其他' && !regSourceOther.trim())}
 * ```
 * 而**解释为什么不能提交的文案全在 `onClick` 里** —— 按钮 `disabled` 时 `onClick` 永远不会执行。
 * ⇒ 最可能的两种情形（密码不足 8 位 / 没选「从哪里知道我们」）在界面上**完全没有提示**，
 * 用户只能看到灰色按钮并以为"卡住了"。
 *
 * 处置：把"还差什么"抽成**纯函数**，按钮的 `disabled` 与提示文案**同源**（避免两套口径漂移，B3922/B4375 同族）。
 */

export interface RegisterFormState {
  name: string;
  phone: string;
  email: string;
  password: string;
  /** 注册来源下拉（'' = 未选） */
  source: string;
  /** 来源选「其他」时的补充文本 */
  sourceOther: string;
  /** 后台要求短信验证（`config.registerVerification`） */
  needSms?: boolean;
  smsCode?: string;
  /** 后台要求邮箱验证 */
  needEmail?: boolean;
  emailCode?: string;
}

export const REGISTER_MIN_PASSWORD = 8;

/**
 * B4465 —— 与服务端 `server/password_core.ts` 的 `normalizePhoneInput` **同口径**（锁里逐项对拍，防两套实现漂移）。
 * 理由：实测用户会把手机号写成 `+86 138-0000-0000` / `138 0000 0000` / `(138)0000-0000`，
 * 服务端现在会规范化后再判定；前端也要给同一结论，否则"按钮说能点、服务端说格式不对"。
 */
export function normalizePhoneInput(v: string): string {
  let t = String(v ?? '').replace(/[\s()\-]/g, '');
  if (t.startsWith('+86')) t = t.slice(3);
  else if (/^86\d{11}$/.test(t)) t = t.slice(2);
  return t;
}

/** 是否可归一化为大陆手机号（`^1\d{10}$`，与 normalizeIdentifier 同一条判据） */
export function isNormalizablePhone(v: string): boolean {
  return /^1\d{10}$/.test(normalizePhoneInput(v));
}

/**
 * 返回**用户可操作**的阻塞原因（顺序 = 表单从上到下）。
 * 空数组 ⇒ 可以提交。
 */
export function describeRegisterBlockers(s: RegisterFormState): string[] {
  const out: string[] = [];
  if (!String(s.name ?? '').trim()) out.push('请填写名字');
  const phoneRaw = String(s.phone ?? '').trim();
  if (!phoneRaw) out.push('请填写手机号');
  else if (!isNormalizablePhone(phoneRaw)) out.push('手机号无法识别（应为 11 位大陆手机号，可带空格/横线/+86）');
  if (!String(s.email ?? '').trim()) out.push('请填写邮箱');
  if (!String(s.source ?? '').trim()) out.push('请选择「从哪里知道我们」');
  else if (s.source === '其他' && !String(s.sourceOther ?? '').trim()) out.push('来源选了「其他」，请填写具体来源');

  const pwd = String(s.password ?? '');
  if (pwd.length < REGISTER_MIN_PASSWORD) {
    out.push(`密码至少 ${REGISTER_MIN_PASSWORD} 位（当前 ${pwd.length} 位）`);
  }
  if (s.needSms && !String(s.smsCode ?? '').trim()) out.push('请获取并填写短信验证码');
  if (s.needEmail && !String(s.emailCode ?? '').trim()) out.push('请获取并填写邮箱验证码');
  return out;
}

/** 一行提示文本（按钮下方常显；空 ⇒ null，不制造噪音） */
export function registerBlockersText(s: RegisterFormState): string | null {
  const b = describeRegisterBlockers(s);
  return b.length === 0 ? null : `还差：${b.join(' ｜ ')}`;
}
