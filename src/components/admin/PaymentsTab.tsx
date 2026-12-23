/**
 * R10 后台管理 — 收款确认 Tab
 *
 * 待确认列表（status=pending）+ 手动刷新 + 确认弹窗（「补授权」grantDays/grantQuota 互斥二选一
 * 或「自动发码」不传参数走服务端默认）+ 拒绝（备注必填）+ 历史列表（confirmed/rejected，含 grantedCode）。
 * 数据契约对齐 server/routes/admin.ts P3 三端点（GET pay-orders join 用户信息 / confirm / reject）。
 * 挂载拉取一次 ?status=all，前端 useMemo 分两区，切 Tab 不自动刷新。
 */

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Wallet, RefreshCw, Loader2, CheckCircle2, XCircle, Copy, Check } from 'lucide-react';
import { useAdminToken, adminFetch, box, boxStyle, inputCls, btnCls, dangerBtnCls } from './shared';
import { useModuleLabels } from '../panels/ModuleGate.tsx';
import { payStatusMeta } from '../../utils/payOrders.ts';
import { type PayOrderView } from '../../stores/licenseStore.ts';

/** 后台列表视图 = 用户端 PayOrderView + join 用户信息（GET /api/admin/pay-orders 返回结构） */
interface PayOrderAdminView extends PayOrderView {
  user?: { userId: string; name: string; phone?: string; email?: string; source?: string; createdAt: number };
}

/** 确认弹窗模式：补授权（传 grantDays/grantQuota 二选一）/ 自动发码（不传参数走服务端默认） */
type ConfirmMode = 'grant' | 'code';

const PAY_CHANNEL_LABELS: Record<string, string> = {
  wx: '微信',
  alipay: '支付宝',
  card: '银行卡',
};

const shortId = (id: string): string => (id.length > 12 ? `${id.slice(0, 10)}…` : id);

const PaymentsTab: React.FC = () => {
  const token = useAdminToken();
  // G41 模块显示名称（服务端 content.moduleLabels 优先，缺省回退内置）
  const labels = useModuleLabels();
  const [orders, setOrders] = useState<PayOrderAdminView[]>([]);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  // 确认弹窗状态
  const [confirmTarget, setConfirmTarget] = useState<PayOrderAdminView | null>(null);
  const [confirmMode, setConfirmMode] = useState<ConfirmMode>('grant');
  const [grantDays, setGrantDays] = useState('');
  const [grantQuota, setGrantQuota] = useState('');
  const [copiedCode, setCopiedCode] = useState('');
  const [copied, setCopied] = useState(false);
  // 拒绝弹窗状态
  const [rejectTarget, setRejectTarget] = useState<PayOrderAdminView | null>(null);
  const [rejectNote, setRejectNote] = useState('');

  const wrap = useCallback(async (fn: () => Promise<void>, okText?: string) => {
    setBusy(true); setMsg(null);
    try { await fn(); if (okText) setMsg({ ok: true, text: okText }); }
    catch (e) { setMsg({ ok: false, text: e instanceof Error ? e.message : '操作失败' }); }
    finally { setBusy(false); }
  }, []);

  const loadOrders = useCallback(() => wrap(async () => {
    const b = await adminFetch('/api/admin/pay-orders?status=all', token);
    setOrders(b.orders ?? []);
  }), [token, wrap]);

  useEffect(() => { void loadOrders(); }, [loadOrders]);

  // 挂载时拉取一次；前端分两区（零额外请求）
  const pending = useMemo(() => orders.filter(o => o.status === 'pending'), [orders]);
  const done = useMemo(() => orders.filter(o => o.status !== 'pending'), [orders]);

  const openConfirm = useCallback((o: PayOrderAdminView) => {
    setConfirmTarget(o);
    setConfirmMode('grant');
    setGrantDays('');
    setGrantQuota('');
    setCopiedCode('');
  }, []);

  const doConfirm = useCallback(() => wrap(async () => {
    if (!confirmTarget) return;
    const days = grantDays.trim();
    const quota = grantQuota.trim();
    const body: Record<string, string> = {};
    if (days) body.grantDays = days;
    if (quota) body.grantQuota = quota;
    const b = await adminFetch(`/api/admin/pay-orders/${confirmTarget.id}/confirm`, token, {
      method: 'POST',
      body: JSON.stringify(body),
    });
    if (b.code) {
      // 自动发码（或服务端 code 模式）：展示码待复制，弹窗保持打开
      setCopiedCode(b.code);
    } else {
      setConfirmTarget(null);
      setMsg({ ok: true, text: `订单 ${shortId(confirmTarget.id)} 已确认并授权` });
      await loadOrders();
    }
  }), [confirmTarget, grantDays, grantQuota, token, wrap, loadOrders]);

  const doReject = useCallback(() => wrap(async () => {
    if (!rejectTarget) return;
    const note = rejectNote.trim();
    if (!note) { setMsg({ ok: false, text: '请填写拒绝备注' }); return; }
    await adminFetch(`/api/admin/pay-orders/${rejectTarget.id}/reject`, token, {
      method: 'POST',
      body: JSON.stringify({ adminNote: note }),
    });
    setRejectTarget(null);
    setRejectNote('');
    setMsg({ ok: true, text: `订单 ${shortId(rejectTarget.id)} 已拒绝` });
    await loadOrders();
  }), [rejectTarget, rejectNote, token, wrap, loadOrders]);

  const copyCode = useCallback(async (code: string) => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      // 剪贴板不可用（非 https/权限）：提示手动选择
      setMsg({ ok: false, text: '复制失败，请手动选择文本复制' });
    }
  }, []);

  return (
    <div className="space-y-3">
      {msg && <div className={`text-xs ${msg.ok ? 'text-green-400' : 'text-red-400'}`}>{msg.text}</div>}

      {/* 待确认列表 */}
      <div className={box} style={boxStyle}>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-1.5 text-xs font-medium text-slate-200">
            <Wallet className="w-3.5 h-3.5 text-amber-400" /> 待确认订单
            <span className="text-[10px] text-slate-500">（{pending.length}）挂载自动拉取，切 Tab 不自动刷新</span>
          </div>
          <button onClick={loadOrders} disabled={busy} className={btnCls}>
            {busy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <RefreshCw className="w-3.5 h-3.5" />} 刷新
          </button>
        </div>
        {pending.length === 0 ? (
          <div className="text-[11px] text-slate-500">暂无待确认订单。</div>
        ) : (
          <div className="space-y-2 max-h-72 overflow-y-auto">
            {pending.map(o => (
              <div key={o.id} className="rounded-lg bg-theme-inset/60 border border-amber-500/20 px-3 py-2 space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="text-[11px] font-medium text-amber-200">{labels[o.module] ?? o.module}</span>
                    <span className="text-[10px] text-slate-500">
                      {PAY_CHANNEL_LABELS[o.payChannel] ?? o.payChannel}
                      {o.amount ? ` · ¥${o.amount}` : ''}
                    </span>
                    <span className="text-[10px] text-slate-500 whitespace-nowrap">
                      {new Date(o.submittedAt).toLocaleString('zh-CN', { hour12: false })}
                    </span>
                  </div>
                  <div className="flex gap-1.5 shrink-0">
                    <button onClick={() => openConfirm(o)} disabled={busy} className={btnCls}>
                      <CheckCircle2 className="w-3 h-3" /> 确认
                    </button>
                    <button onClick={() => setRejectTarget(o)} disabled={busy} className={dangerBtnCls}>
                      <XCircle className="w-3 h-3" /> 拒绝
                    </button>
                  </div>
                </div>
                <div className="text-[10px] text-slate-400 truncate">
                  目标：{o.user ? `${o.user.name}（${o.user.phone ?? o.user.email ?? o.user.userId}）` : o.deviceId}
                  {o.note ? ` · 口令：${o.note}` : ''}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* 历史列表 */}
      <div className={box} style={boxStyle}>
        <div className="flex items-center gap-1.5 text-xs font-medium text-slate-200">
          <CheckCircle2 className="w-3.5 h-3.5 text-green-400" /> 历史订单（{done.length}）
        </div>
        {done.length === 0 ? (
          <div className="text-[11px] text-slate-500">暂无已处理订单。</div>
        ) : (
          <div className="max-h-72 overflow-y-auto">
            <table className="w-full text-[11px]">
              <thead>
                <tr className="text-slate-500 border-b border-theme/50 text-left">
                  <th className="py-1 pr-2 font-normal">时间</th>
                  <th className="py-1 pr-2 font-normal">模块</th>
                  <th className="py-1 pr-2 font-normal">状态</th>
                  <th className="py-1 pr-2 font-normal">目标</th>
                  <th className="py-1 pr-2 font-normal">授权码</th>
                  <th className="py-1 font-normal">备注</th>
                </tr>
              </thead>
              <tbody>
                {done.map(o => {
                  const meta = payStatusMeta(o.status);
                  const toneCls = meta.tone === 'green'
                    ? 'bg-green-500/15 text-green-400'
                    : meta.tone === 'amber'
                      ? 'bg-amber-500/15 text-amber-400'
                      : 'bg-red-500/15 text-red-400';
                  return (
                    <tr key={o.id} className="text-slate-300 border-b border-theme/30">
                      <td className="py-1 pr-2 text-slate-500 whitespace-nowrap">
                        {new Date(o.confirmedAt ?? o.submittedAt).toLocaleString('zh-CN', { hour12: false })}
                      </td>
                      <td className="py-1 pr-2 text-amber-300">{labels[o.module] ?? o.module}</td>
                      <td className="py-1 pr-2">
                        <span className={`px-1.5 py-0.5 rounded text-[10px] ${toneCls}`}>{meta.label}</span>
                      </td>
                      <td className="py-1 pr-2 text-slate-400 truncate max-w-[120px]">
                        {o.user ? o.user.name : o.deviceId}
                      </td>
                      <td className="py-1 pr-2">
                        {o.grantedCode ? (
                          <span className="inline-flex items-center gap-1 font-mono text-amber-300">
                            <span className="truncate max-w-[110px]">{o.grantedCode}</span>
                            <button onClick={() => copyCode(o.grantedCode!)} className="text-slate-500 hover:text-slate-300 cursor-pointer shrink-0" title="复制授权码">
                              {copied ? <Check className="w-3 h-3 text-green-400" /> : <Copy className="w-3 h-3" />}
                            </button>
                          </span>
                        ) : (
                          <span className="text-slate-600">—</span>
                        )}
                      </td>
                      <td className="py-1 text-slate-500 truncate max-w-[140px]">{o.adminNote ?? o.note ?? ''}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* 确认弹窗 */}
      {confirmTarget && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center" onClick={() => setConfirmTarget(null)}>
          <div className="bg-[#141432] border border-[#2a2a4e] rounded-xl p-4 w-[440px] max-w-[90vw] space-y-3" onClick={e => e.stopPropagation()}>
            <div className="flex items-center justify-between">
              <div className="text-xs font-medium text-slate-200">
                <Wallet className="w-3.5 h-3.5 inline mr-1 text-amber-400" /> 确认订单 {shortId(confirmTarget.id)}
              </div>
              <button onClick={() => setConfirmTarget(null)} className="text-slate-500 hover:text-slate-300 text-xs cursor-pointer">✕</button>
            </div>
            <div className="text-[11px] text-slate-400">
              {labels[confirmTarget.module] ?? confirmTarget.module} · {PAY_CHANNEL_LABELS[confirmTarget.payChannel] ?? confirmTarget.payChannel}
              {confirmTarget.amount ? ` · ¥${confirmTarget.amount}` : ''} · {new Date(confirmTarget.submittedAt).toLocaleString('zh-CN', { hour12: false })}
            </div>
            {confirmTarget.note && <div className="text-[11px] text-slate-400">订单口令：{confirmTarget.note}</div>}

            <div className="flex gap-1 p-1 rounded-lg bg-[#0d0d24]">
              <button
                onClick={() => setConfirmMode('grant')}
                className={`flex-1 px-3 py-1.5 rounded-md text-xs font-medium cursor-pointer transition-colors ${confirmMode === 'grant' ? 'bg-amber-500/90 text-slate-900' : 'text-slate-400 hover:text-slate-200'}`}
              >补授权</button>
              <button
                onClick={() => setConfirmMode('code')}
                className={`flex-1 px-3 py-1.5 rounded-md text-xs font-medium cursor-pointer transition-colors ${confirmMode === 'code' ? 'bg-amber-500/90 text-slate-900' : 'text-slate-400 hover:text-slate-200'}`}
              >自动发码</button>
            </div>

            {confirmMode === 'grant' ? (
              <div className="space-y-2">
                <div className="flex gap-2 items-center">
                  <input
                    type="number" min={1} max={3650} value={grantDays}
                    onChange={e => { setGrantDays(e.target.value); if (e.target.value) setGrantQuota(''); }}
                    placeholder="天数（1-3650）" className={`${inputCls} flex-1`}
                  />
                </div>
                <div className="flex gap-2 items-center">
                  <input
                    type="number" min={1} max={100000} value={grantQuota}
                    onChange={e => { setGrantQuota(e.target.value); if (e.target.value) setGrantDays(''); }}
                    placeholder="次数（1-100000）" className={`${inputCls} flex-1`}
                  />
                </div>
                <p className="text-[10px] text-slate-500">
                  天数与次数二选一，互斥；都留空按系统默认（30 天）。次数轨授权按剩余次数判定，到期视为已用完。落轨方式（直接授权/生成码）由服务端收款模式配置决定。
                </p>
              </div>
            ) : (
              <p className="text-[11px] text-slate-400">
                不手动指定授权参数，完全按服务端默认执行：直接授权模式按默认 30 天落轨；发码模式生成默认时间码。若生成码，确认后在此展示并复制，由用户在前台核销激活（不入台账）。
              </p>
            )}

            {copiedCode && (
              <div className="rounded-lg bg-[#0d0d24] border border-amber-500/40 p-2 flex items-center justify-between gap-2">
                <span className="font-mono text-[11px] text-amber-300 break-all">{copiedCode}</span>
                <button onClick={() => copyCode(copiedCode)} className={btnCls}>
                  {copied ? <Check className="w-3 h-3 text-green-300" /> : <Copy className="w-3 h-3" />}
                  {copied ? '已复制' : '复制'}
                </button>
              </div>
            )}

            <div className="flex justify-end gap-2">
              <button onClick={() => setConfirmTarget(null)} className="px-3 py-1.5 rounded-lg text-xs text-slate-400 hover:text-slate-200 cursor-pointer">取消</button>
              <button onClick={doConfirm} disabled={busy} className={btnCls}>
                {busy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <CheckCircle2 className="w-3.5 h-3.5" />} 确认收款
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 拒绝弹窗 */}
      {rejectTarget && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center" onClick={() => setRejectTarget(null)}>
          <div className="bg-[#141432] border border-[#2a2a4e] rounded-xl p-4 w-[440px] max-w-[90vw] space-y-3" onClick={e => e.stopPropagation()}>
            <div className="flex items-center justify-between">
              <div className="text-xs font-medium text-slate-200">
                <XCircle className="w-3.5 h-3.5 inline mr-1 text-red-400" /> 拒绝订单 {shortId(rejectTarget.id)}
              </div>
              <button onClick={() => setRejectTarget(null)} className="text-slate-500 hover:text-slate-300 text-xs cursor-pointer">✕</button>
            </div>
            <div className="text-[11px] text-slate-400">
              {labels[rejectTarget.module] ?? rejectTarget.module} · {PAY_CHANNEL_LABELS[rejectTarget.payChannel] ?? rejectTarget.payChannel}
              {rejectTarget.amount ? ` · ¥${rejectTarget.amount}` : ''} · {new Date(rejectTarget.submittedAt).toLocaleString('zh-CN', { hour12: false })}
            </div>
            <textarea
              value={rejectNote}
              onChange={e => setRejectNote(e.target.value)}
              rows={3}
              placeholder="拒绝备注（必填，≤200 字，写入操作日志）"
              className={`${inputCls} w-full resize-none`}
            />
            <div className="flex justify-end gap-2">
              <button onClick={() => setRejectTarget(null)} className="px-3 py-1.5 rounded-lg text-xs text-slate-400 hover:text-slate-200 cursor-pointer">取消</button>
              <button onClick={doReject} disabled={busy} className={dangerBtnCls}>
                {busy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <XCircle className="w-3.5 h-3.5" />} 确认拒绝
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default PaymentsTab;
