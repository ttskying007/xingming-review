/**
 * R14 用户鉴权模式 — App 级登录门组件
 *
 * 用法：userEnforce===true 且未登录时，renderMainPanel 渲染本组件替代业务面板
 *      （「账户」面板除外，登录/注册入口保留可用）。
 *
 * 与服务端全局登录守卫双保险：前端门控拦截 UI 层，服务端对非白名单 /api/*
 * 业务端点一律要求登录态令牌（未登录 401），未注册用户无法使用任何功能。
 */

import React from 'react';
import { UserRound, KeyRound, ChevronRight } from 'lucide-react';
import { Button } from '../ui/button.tsx';

interface LoginGateProps {
  /** 跳转到「账户」面板（登录/注册页） */
  onGoAccount: () => void;
  /** 面板名（仅展示，非必需） */
  panelLabel?: string;
}

const LoginGate: React.FC<LoginGateProps> = ({ onGoAccount, panelLabel }) => {
  // B2543：JWT 真·过期标记（licenseStore R8 过期分支写入）——引导重登以恢复账号已购授权
  const [authExpired, setAuthExpired] = React.useState(false);
  React.useEffect(() => {
    try { setAuthExpired(sessionStorage.getItem('xmsy_auth_expired') === '1'); } catch { /* 忽略 */ }
  }, []);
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
          <UserRound className="w-5 h-5" />
          <h2 className="text-base font-bold">请先登录账号{panelLabel ? `：${panelLabel}` : ''}</h2>
        </div>
        <p className="text-xs text-slate-400 leading-relaxed">
          系统已开启「用户鉴权模式」，未登录访客暂不能使用任何功能。
          请先前往「账户」页登录已有账号；没有账号可即时注册（注册成功自动登录）。
        </p>

        {authExpired && (
          <p className="text-[11px] text-amber-300 bg-amber-950/30 rounded p-2 leading-relaxed">
            ⚠ 上次登录已过期。重新登录后，您账号下已兑换的授权（含跨设备记录）会自动恢复。
          </p>
        )}

        <Button
          variant="outline"
          onClick={onGoAccount}
          className="w-full flex items-center justify-center gap-2 px-4 py-2.5 h-auto rounded-lg text-sm font-medium bg-amber-500/90 hover:bg-amber-500 text-slate-900 hover:text-slate-900 transition-colors border-transparent"
        >
          <KeyRound className="w-4 h-4" />
          前往登录 / 注册
          <ChevronRight className="w-4 h-4" />
        </Button>

        <div className="text-[10px] text-slate-500 leading-relaxed border-t border-[#2a2a4e] pt-3">
          提示：登录后授权绑定账号，可跨设备使用；未开启「授权强制」时，登录即可使用全部已开放功能。
        </div>
      </div>
    </div>
  );
};

export default LoginGate;
