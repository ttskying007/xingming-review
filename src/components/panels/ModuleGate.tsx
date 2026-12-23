/**
 * W5/R8 商业化 — 模块授权门组件
 *
 * 用法：<ModuleGate module="fs_yin"><FengshuiYinPanel /></ModuleGate>
 *      <ModuleGate module={['bazi','ziwei']}>…</ModuleGate>（数组=任一命中放行）
 * enforce 未开启（dev 默认）或已持有模块授权 → 直接渲染 children，零感知；
 * 锁定时渲染激活卡：兑换码输入（catfk.com 云猫寄售购买）＋个人收款码半自动渠道说明。
 */

import React, { useEffect, useState } from 'react';
import { Lock, KeyRound, CheckCircle2, Loader2, Wrench } from 'lucide-react';
import { Button } from '../ui/button.tsx';
import { useLicenseStore, findQuotaGrant } from '../../stores/licenseStore.ts';
import ModuleGatePay from './ModuleGatePay.tsx';
import {
  loadModuleLabels, resolveModuleLabels, getModuleLabelsMap,
  MODULE_LABELS_CHANGE_EVENT, type ModuleLabelMap,
} from '../../services/module_labels.ts';

/** 模块中文名目录（R8 细分子功能 + 家族大包），AccountPanel 共用（G41 服务端可覆盖，本常量仅作缺省回退） */
export const MODULE_LABELS: Record<string, string> = {
  fengshui: '风水全家桶',
  mingli: '命理全家桶',
  bazi: '子平八字',
  ziwei: '紫微斗数',
  qizheng: '果老星宗（七政四余）',
  shenshu: '三大神数',
  fs_yang: '阳宅风水',
  fs_yin: '阴宅风水',
  fs_tools: '风水工具',
};

// ─── G41 模块文案覆盖读取（后台 ModulesTab 编辑 content.moduleLabels） ───

/** 服务端覆盖 + 内置回退合并状态（labels=显示名称 map，entries=完整条目含 desc/hint） */
function useModuleLabelsState(): { labels: Record<string, string>; entries: ModuleLabelMap } {
  const [state, setState] = useState(() => ({
    labels: resolveModuleLabels(MODULE_LABELS),
    entries: getModuleLabelsMap(),
  }));
  useEffect(() => {
    void loadModuleLabels(); // 幂等拉取；后台保存/加载后事件重读
    const h = () => setState({
      labels: resolveModuleLabels(MODULE_LABELS),
      entries: getModuleLabelsMap(),
    });
    window.addEventListener(MODULE_LABELS_CHANGE_EVENT, h);
    return () => window.removeEventListener(MODULE_LABELS_CHANGE_EVENT, h);
  }, []);
  return state;
}

/** 模块显示名称 map（服务端 content.moduleLabels 优先，缺省回退内置 MODULE_LABELS）——各面板共用 */
export function useModuleLabels(): Record<string, string> {
  return useModuleLabelsState().labels;
}

interface ModuleGateProps {
  /** 单模块或模块数组（数组=持有任一即放行） */
  module: string | string[];
  children: React.ReactNode;
}

const ModuleGate: React.FC<ModuleGateProps> = ({ module, children }) => {
  const { enforce, initializing, init, redeem, hasModule, grants, user, isModuleDisabled } = useLicenseStore();
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    void init();
  }, [init]);

  const modules = Array.isArray(module) ? module : [module];
  const { labels, entries } = useModuleLabelsState();
  // G41 服务端配置的模块简介（锁定/维护卡说明区展示；缺省不显示）
  const desc = entries[modules[0]]?.desc;
  const label = modules.map(m => labels[m] ?? m).join(' / ');
  // D5 双轨展示：命中模块的次数轨授权（锁定卡剩余次数提示用；时间轨不返回）
  const quotaGrant = modules.map(m => findQuotaGrant(grants, m)).find(Boolean) ?? null;
  const remaining = quotaGrant ? quotaGrant.quota! - (quotaGrant.used ?? 0) : 0;

  // R10 模块启停：模块被管理员下线 → 优先显示维护中（不展示兑换表单）
  if (modules.some(m => isModuleDisabled(m))) {
    return (
      <div className="flex items-center justify-center h-full p-6">
        <div
          className="w-full max-w-md rounded-xl p-6 space-y-4"
          style={{
            background: 'rgba(10,10,26,0.90)',
            border: '1px solid rgba(42,42,78,0.6)',
            backdropFilter: 'blur(8px)',
          }}
        >
          <div className="flex items-center gap-2 text-amber-400">
            <Wrench className="w-5 h-5" />
            <h2 className="text-base font-bold">「{label}」模块维护中</h2>
          </div>
          {desc && <p className="text-xs text-slate-300 leading-relaxed">{desc}</p>}
          <p className="text-xs text-slate-400 leading-relaxed">
            该模块正在维护中，请稍后再试。已购买用户不受影响，维护完成后即可正常使用。
          </p>
        </div>
      </div>
    );
  }

  // 未开启鉴权 / 探测中 / 已授权任一 → 直接放行（探测期间不闪锁定卡）
  if (modules.some(m => hasModule(m))) return <>{children}</>;
  if (enforce === null || initializing) {
    return (
      <div className="flex items-center justify-center h-full text-slate-400 text-sm gap-2">
        <Loader2 className="w-4 h-4 animate-spin" /> 正在校验授权…
      </div>
    );
  }

  const handleRedeem = async () => {
    if (busy) return;
    setBusy(true);
    setMessage(null);
    const result = await redeem(code);
    setBusy(false);
    if (result.ok) {
      setMessage({ ok: true, text: '兑换成功，模块已激活！' });
      setCode('');
    } else {
      setMessage({ ok: false, text: result.error ?? '兑换失败' });
    }
  };

  return (
    <div className="flex items-center justify-center h-full p-6">
      <div
        className="w-full max-w-md rounded-xl p-6 space-y-4"
        style={{
          background: 'rgba(10,10,26,0.90)',
          border: '1px solid rgba(42,42,78,0.6)',
          backdropFilter: 'blur(8px)',
        }}
      >
        <div className="flex items-center gap-2 text-amber-400">
          <Lock className="w-5 h-5" />
          <h2 className="text-base font-bold">「{label}」模块需要激活</h2>
        </div>
        {quotaGrant && (
          <p className="text-[11px] text-amber-300/90">
            本模块为次数授权，剩余 {remaining} 次
            {remaining <= 0 && '，次数已用完，请购买新的次数码'}
          </p>
        )}
        {desc && <p className="text-xs text-slate-300 leading-relaxed">{desc}</p>}
        <p className="text-xs text-slate-400 leading-relaxed">
          该模块为付费功能。请在兑换码销售页购买对应模块兑换码（格式如
          <code className="mx-1 text-amber-300">XM-FENGSHUI-30D-XXXXXXXX-XXXXXXXXXX</code>
          ），输入后即可绑定本设备激活。
        </p>

        <div className="flex gap-2">
          <div className="relative flex-1">
            <KeyRound className="w-4 h-4 absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-500" />
            <input
              value={code}
              onChange={e => setCode(e.target.value)}
              onKeyDown={e => e.key === 'Enter' && handleRedeem()}
              placeholder="粘贴兑换码"
              className="w-full pl-8 pr-2 py-2 rounded-lg text-xs text-slate-200 bg-[#141432] border border-[#2a2a4e] focus:border-amber-500 outline-none font-mono"
              spellCheck={false}
            />
          </div>
          <Button
            variant="outline"
            onClick={handleRedeem}
            disabled={busy || !code.trim()}
            className="px-4 py-2 h-auto rounded-lg text-xs font-medium bg-amber-500/90 hover:bg-amber-500 text-slate-900 hover:text-slate-900 disabled:opacity-40 shrink-0 border-transparent"
          >
            {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : '激活'}
          </Button>
        </div>

        {message && (
          <div className={`flex items-center gap-1.5 text-xs ${message.ok ? 'text-green-400' : 'text-red-400'}`}>
            {message.ok && <CheckCircle2 className="w-3.5 h-3.5" />}
            {message.text}
          </div>
        )}

        {grants.length > 0 && (
          <div className="text-[10px] text-slate-500 space-y-0.5">
            <div>当前设备已激活：</div>
            {grants.map(g => (
              <div key={g.module}>
                {labels[g.module] ?? g.module}
                {g.quota != null
                  ? `（剩余 ${g.quota - (g.used ?? 0)} 次）`
                  : `（至 ${new Date(g.expiresAt).toLocaleDateString()}）`}
              </div>
            ))}
          </div>
        )}

        <ModuleGatePay modules={modules} user={user} />

        <div className="text-[10px] text-slate-500 leading-relaxed border-t border-[#2a2a4e] pt-3">
          兑换码平台购买：catfk.com 云猫寄售在线自动发码（推荐，即时激活）。
          {!user && (
            <span className="block mt-1 text-amber-400/80">
              提示：先在「账户」页登录后再兑换，授权将绑定账号，可跨设备使用。
            </span>
          )}
        </div>
      </div>
    </div>
  );
};

export default ModuleGate;
