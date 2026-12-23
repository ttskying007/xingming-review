/**
 * P3 个人收款购买流程（ModuleGate 锁定卡内三段式）
 *
 * ① 查看收款码（GET /api/license/pay/info：收款码图 + 说明；未配置则提示渠道未开通）
 * ② 提交凭证（模块选择 + 交易单号 + 可选金额 → POST /api/license/pay/orders，前端预校验）
 * ③ 查询状态（GET /api/license/pay/orders：订单列表 + 状态徽标）
 *
 * 登录态提交自动关联账号（授权入账号轨道）；匿名提交绑定当前设备。
 */
import React, { useEffect, useState } from 'react';
import { QrCode, Send, ListChecks, CheckCircle2, XCircle, Loader2 } from 'lucide-react';
import { Button } from '../ui/button.tsx';
import { useModuleLabels } from './ModuleGate.tsx';
import { useLicenseStore, type LicenseUser, type PayOrderView } from '../../stores/licenseStore.ts';
import { payStatusMeta, validatePaySubmit, sortPayOrdersDesc } from '../../utils/payOrders.ts';

interface ModuleGatePayProps {
  /** 本门可购模块（ModuleGate 传入；单一=固定展示，多选=下拉切换） */
  modules: string[];
  /** 当前登录用户（null=匿名；登录态提交关联账号可跨设备） */
  user: LicenseUser | null;
}

const ModuleGatePay: React.FC<ModuleGatePayProps> = ({ modules, user }) => {
  // G41 模块显示名称（服务端 content.moduleLabels 优先，缺省回退内置）
  const labels = useModuleLabels();
  const { payInfo, submitPayOrder, listPayOrders } = useLicenseStore();
  const [step, setStep] = useState<'info' | 'submit' | 'list'>('info');
  const [pay, setPay] = useState<{ enabled: boolean; personalQrImage?: string; personalQrText?: string; link?: string } | null>(null);
  const [orders, setOrders] = useState<PayOrderView[]>([]);
  const [module, setModule] = useState(modules[0]);
  const [note, setNote] = useState('');
  const [amount, setAmount] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);

  // ① 进入组件/切回第一步时拉取收款码配置
  useEffect(() => {
    if (step === 'info') void payInfo().then(setPay);
  }, [step, payInfo]);

  const loadOrders = async () => {
    setBusy(true);
    const r = await listPayOrders();
    setBusy(false);
    if (r.ok) setOrders(sortPayOrdersDesc(r.orders ?? []));
    else setMessage({ ok: false, text: r.error ?? '查询失败' });
  };

  // ③ 切入列表步骤时自动拉取
  useEffect(() => {
    if (step === 'list') void loadOrders();
  }, [step]);

  const handleSubmit = async () => {
    if (busy) return;
    const parsedAmount = amount.trim() ? Number(amount) : undefined;
    const err = validatePaySubmit(note, parsedAmount);
    if (err) {
      setMessage({ ok: false, text: err });
      return;
    }
    setBusy(true);
    setMessage(null);
    const r = await submitPayOrder({ module, note: note.trim(), ...(parsedAmount !== undefined ? { amount: parsedAmount } : {}) });
    setBusy(false);
    if (r.ok) {
      setMessage({ ok: true, text: '凭证已提交，等待人工确认' });
      setNote('');
      setAmount('');
      setStep('list');
    } else {
      setMessage({ ok: false, text: r.error ?? '提交失败' });
    }
  };

  // 渠道未开通（未配置收款码）→ 只提示，不展示表单
  if (pay && !pay.enabled) {
    return (
      <div className="text-[11px] text-slate-400 leading-relaxed border-t border-[#2a2a4e] pt-3">
        个人收款渠道未开通，请通过兑换码平台购买激活。
      </div>
    );
  }

  return (
    <div className="border-t border-[#2a2a4e] pt-3 space-y-3">
      <div className="flex items-center gap-1.5 text-[11px] text-slate-400">
        {[
          { id: 'info' as const, label: '① 查看收款码', icon: QrCode },
          { id: 'submit' as const, label: '② 提交凭证', icon: Send },
          { id: 'list' as const, label: '③ 查询状态', icon: ListChecks },
        ].map(t => (
          <button
            key={t.id}
            onClick={() => setStep(t.id)}
            className={`px-2 py-1 rounded-md flex items-center gap-1 transition-colors ${step === t.id ? 'bg-amber-500/15 text-amber-300' : 'text-slate-500 hover:text-slate-300'}`}
          >
            <t.icon className="w-3.5 h-3.5" />
            {t.label}
          </button>
        ))}
      </div>

      {step === 'info' && (
        <div className="space-y-2">
          {pay?.personalQrImage && (
            <img
              src={pay.personalQrImage}
              alt="收款码"
              className="w-40 h-40 rounded-lg border border-[#2a2a4e] mx-auto block object-contain"
            />
          )}
          {pay?.personalQrText && <p className="text-[11px] text-slate-400 leading-relaxed">{pay.personalQrText}</p>}
          {pay?.link && (
            <a href={pay.link} target="_blank" rel="noreferrer" className="block text-center text-[11px] text-amber-400 hover:underline cursor-pointer">
              → 前往购买/兑换页（外部链接）
            </a>
          )}
          <Button
            variant="outline"
            onClick={() => setStep('submit')}
            className="w-full h-auto py-2 rounded-lg text-xs font-medium bg-amber-500/90 hover:bg-amber-500 text-slate-900 hover:text-slate-900 border-transparent"
          >
            我已完成转账，去提交凭证
          </Button>
        </div>
      )}

      {step === 'submit' && (
        <div className="space-y-2">
          {modules.length > 1 ? (
            <select
              value={module}
              onChange={e => setModule(e.target.value)}
              className="w-full px-2 py-1.5 rounded-lg text-xs bg-[#141432] border border-[#2a2a4e] text-slate-200 outline-none focus:border-amber-500"
            >
              {modules.map(m => (
                <option key={m} value={m}>{labels[m] ?? m}</option>
              ))}
            </select>
          ) : (
            <div className="text-xs text-slate-300">{labels[module] ?? module}</div>
          )}
          <input
            value={note}
            onChange={e => setNote(e.target.value)}
            placeholder="交易单号（必填，≤64 字符）"
            spellCheck={false}
            className="w-full px-2 py-1.5 rounded-lg text-xs bg-[#141432] border border-[#2a2a4e] text-slate-200 outline-none focus:border-amber-500"
          />
          <input
            value={amount}
            onChange={e => setAmount(e.target.value)}
            placeholder="金额（可选）"
            inputMode="decimal"
            className="w-full px-2 py-1.5 rounded-lg text-xs bg-[#141432] border border-[#2a2a4e] text-slate-200 outline-none focus:border-amber-500"
          />
          <Button
            variant="outline"
            onClick={handleSubmit}
            disabled={busy || !note.trim()}
            className="w-full h-auto py-2 rounded-lg text-xs font-medium bg-amber-500/90 hover:bg-amber-500 text-slate-900 hover:text-slate-900 disabled:opacity-40 border-transparent"
          >
            {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : '提交凭证'}
          </Button>
          {!user && (
            <p className="text-[10px] text-amber-400/80">未登录提交的订单将绑定当前设备；登录后授权可跨设备。</p>
          )}
        </div>
      )}

      {step === 'list' && (
        <div className="space-y-2">
          {orders.length === 0 && !busy && <div className="text-[11px] text-slate-500">暂无订单记录</div>}
          {orders.map(o => {
            const meta = payStatusMeta(o.status);
            const toneCls =
              meta.tone === 'green'
                ? 'text-green-400 border-green-500/40'
                : meta.tone === 'red'
                  ? 'text-red-400 border-red-500/40'
                  : 'text-amber-400 border-amber-500/40';
            return (
              <div key={o.id} className="text-[11px] text-slate-300 bg-[#141432] rounded-lg p-2 space-y-1 border border-[#2a2a4e]">
                <div className="flex items-center justify-between gap-2">
                  <span>{labels[o.module] ?? o.module}</span>
                  <span className={`px-1.5 py-0.5 rounded border shrink-0 ${toneCls}`}>{meta.label}</span>
                </div>
                <div className="text-slate-500 break-all">
                  单号：{o.note}
                  {o.amount != null ? ` · ${o.amount} 元` : ''}
                </div>
                <div className="text-slate-500">
                  {new Date(o.submittedAt).toLocaleString()}
                  {o.confirmedAt ? ` · 确认于 ${new Date(o.confirmedAt).toLocaleString()}` : ''}
                </div>
                {o.grantedCode && <div className="text-green-400/90 break-all">兑换码：{o.grantedCode}</div>}
                {o.adminNote && <div className="text-slate-500">备注：{o.adminNote}</div>}
              </div>
            );
          })}
          <Button
            variant="outline"
            onClick={loadOrders}
            disabled={busy}
            className="w-full h-auto py-1.5 rounded-lg text-[11px] text-slate-300 bg-transparent border border-[#2a2a4e]"
          >
            {busy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : '重新查询'}
          </Button>
        </div>
      )}

      {message && (
        <div className={`flex items-center gap-1.5 text-[11px] ${message.ok ? 'text-green-400' : 'text-red-400'}`}>
          {message.ok ? <CheckCircle2 className="w-3.5 h-3.5" /> : <XCircle className="w-3.5 h-3.5" />}
          {message.text}
        </div>
      )}
    </div>
  );
};

export default ModuleGatePay;
