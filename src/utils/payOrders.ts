/**
 * P3 收款订单展示纯逻辑（ModuleGatePay 三段式依赖；无 React 依赖可 node 直测）
 */

export type PayOrderStatus = 'pending' | 'confirmed' | 'rejected';

/** 状态徽标元数据：label 文案 + tone 色调（amber=待确认 / green=已确认 / red=已拒绝） */
export const PAY_STATUS_META: Record<PayOrderStatus, { label: string; tone: 'amber' | 'green' | 'red' }> = {
  pending: { label: '待确认', tone: 'amber' },
  confirmed: { label: '已确认', tone: 'green' },
  rejected: { label: '已拒绝', tone: 'red' },
};

/** 状态 → 徽标元数据（未知状态兜底：label 原样返回、红色警示） */
export function payStatusMeta(status: string): { label: string; tone: 'amber' | 'green' | 'red' } {
  return PAY_STATUS_META[status as PayOrderStatus] ?? { label: status, tone: 'red' };
}

/**
 * 提交预校验（与服务端 license.ts POST /api/license/pay/orders 校验对齐：
 * note 必填 ≤64、amount 可选正数 ≤100000）。返回错误文案；null=通过。
 */
export function validatePaySubmit(note: string, amount: number | undefined): string | null {
  const trimmed = note.trim();
  if (!trimmed) return '请输入交易单号';
  if (trimmed.length > 64) return '交易单号过长（≤64 字符）';
  if (amount !== undefined && (!Number.isFinite(amount) || amount <= 0 || amount > 100000)) {
    return '金额非法（可选，正数且 ≤100000）';
  }
  return null;
}

/** 订单列表按提交时间倒序（服务端已倒序，前端兜底；不改变原数组） */
export function sortPayOrdersDesc<T extends { submittedAt: number }>(orders: T[]): T[] {
  return [...orders].sort((a, b) => b.submittedAt - a.submittedAt);
}
