/**
 * 手机号客户资料查询服务（需求⑤：本地 TXT 资料库通道，主 App 侧预留）
 *
 * 消费端点：GET /api/customer-profile?phone=13800138000（server/routes/customer_profile.ts）
 * 资料存放：server/data/customer_profiles/{手机号}.txt，键值行格式（中英文冒号均可）。
 * 约定键：姓名 / 性别 / 属相 / 出生年月 / 出生地 / 家庭地址 / 婚姻 / 配偶 / 配偶属相 /
 *        父 / 父属相 / 母 / 母属相 / 兄 / 兄属相 / 弟 / 姐 / 妹 / 子 / 子属相 / 女 / 女属相 /
 *        兄弟 / 子女 / 工作 / 备注（键可自行扩展，未知键原样保留）。
 *
 * 预留用途：批命关键事件参考 —— 六亲/属相/家庭地址/备注注入神数六亲、八字生克、紫微流年分析；
 * 当前仅提供查询函数与类型定义，主 App 消费点由后续界面需求决定。
 */

export interface CustomerProfile {
  /** 姓名 */
  姓名?: string;
  /** 性别 */
  性别?: string;
  /** 属相 */
  属相?: string;
  /** 出生年月（自由文本，如 1988年6月） */
  出生年月?: string;
  /** 出生地 */
  出生地?: string;
  /** 家庭地址 */
  家庭地址?: string;
  /** 婚姻状态 */
  婚姻?: string;
  /** 配偶姓名 */
  配偶?: string;
  配偶属相?: string;
  /** 六亲姓名与属相（父/母/兄/弟/姐/妹/子/女 + 各属相键） */
  父?: string;
  父属相?: string;
  母?: string;
  母属相?: string;
  兄?: string;
  兄属相?: string;
  弟?: string;
  姐?: string;
  妹?: string;
  子?: string;
  子属相?: string;
  女?: string;
  女属相?: string;
  /** 兄弟 / 子女人数描述 */
  兄弟?: string;
  子女?: string;
  /** 工作信息 */
  工作?: string;
  /** 关键事件备注 */
  备注?: string;
  /** 自定义扩展键（原样保留） */
  [key: string]: string | undefined;
}

export interface CustomerProfileResult {
  ok: boolean;
  found: boolean;
  phone: string;
  profile?: CustomerProfile;
  error?: string;
}

const PHONE_RE = /^1\d{10}$/;

/**
 * 按手机号查询本地客户资料。
 * - 手机号格式非法 → 抛 TypeError（调用方自行拦截输入）
 * - 未注册 → { ok: true, found: false }
 * - 命中 → { ok: true, found: true, profile }
 * - token：服务端 PROFILE_QUERY_TOKEN 鉴权令牌（生产必配；开发缺省 dev-profile-token）
 */
export async function fetchCustomerProfile(phone: string, token?: string): Promise<CustomerProfileResult> {
  const trimmed = String(phone ?? '').trim();
  if (!PHONE_RE.test(trimmed)) {
    throw new TypeError(`手机号格式不正确（应为 11 位数字）：${trimmed || '(空)'}`);
  }
  const res = await fetch(`/api/customer-profile?phone=${encodeURIComponent(trimmed)}`, {
    headers: token ? { 'X-Profile-Token': token } : {},
  });
  if (!res.ok) {
    const body = await res.json().catch(() => null);
    return {
      ok: false,
      found: false,
      phone: trimmed,
      error: body?.error ?? `查询失败（HTTP ${res.status}）`,
    };
  }
  return (await res.json()) as CustomerProfileResult;
}

/** 将客户资料整理为一段自然语言参考文本（供批命提示词注入） */
export function profileToReferenceText(profile: CustomerProfile): string {
  const parts: string[] = [];
  const pick = (key: string) => profile[key];
  if (pick('姓名')) parts.push(`姓名${pick('姓名')}`);
  if (pick('性别')) parts.push(`性别${pick('性别')}`);
  if (pick('属相')) parts.push(`属相${pick('属相')}`);
  if (pick('出生年月')) parts.push(`出生于${pick('出生年月')}`);
  if (pick('出生地')) parts.push(`出生地${pick('出生地')}`);
  if (pick('家庭地址')) parts.push(`现居${pick('家庭地址')}`);
  if (pick('婚姻')) parts.push(`婚姻状况${pick('婚姻')}`);
  const spouse = pick('配偶');
  if (spouse) parts.push(pick('配偶属相') ? `配偶${spouse}（属${pick('配偶属相')}）` : `配偶${spouse}`);
  for (const key of ['父', '母', '兄', '弟', '姐', '妹', '子', '女'] as const) {
    const name = pick(key);
    if (name && name !== '无') {
      const z = pick(`${key}属相`);
      parts.push(z ? `${key}${name}（属${z}）` : `${key}${name}`);
    }
  }
  if (pick('兄弟')) parts.push(`兄弟${pick('兄弟')}`);
  if (pick('子女')) parts.push(`子女${pick('子女')}`);
  if (pick('工作')) parts.push(`工作${pick('工作')}`);
  if (pick('备注')) parts.push(`备注：${pick('备注')}`);
  return parts.length ? parts.join('，') : '';
}
