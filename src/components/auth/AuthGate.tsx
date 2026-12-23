/**
 * 全局认证门禁（R1 item9）
 *
 * 逻辑：
 *  1. 挂载即触发 licenseStore.init()（探测 enforce + 恢复会话）。
 *  2. init 完成前（enforce===null 或 initializing）渲染加载态。
 *  3. init 完成后，若 REQUIRE_LOGIN && user===null → 仅渲染登录/注册页（AccountPanel），
 *     不渲染主应用与侧边栏（默认首页即认证页）。
 *  4. 已登录（user!==null）或 REQUIRE_LOGIN=false → 放行主应用。
 *
 * 服务不可达时 init 会把 enforce 置为 false（不锁死），但登录门禁仍由 REQUIRE_LOGIN 独立控制；
 * 为避免服务异常导致「永久无法进入」，此处提供 30s 加载超时兜底：超时后放行并提示。
 */

import React, { useEffect, useState, Suspense } from 'react';
import { Compass, Loader2 } from 'lucide-react';
import { useLicenseStore } from '../../stores/licenseStore.ts';
import { REQUIRE_LOGIN, resolveAuthGate } from '../../config/app_access.ts';

const AccountPanel = React.lazy(() => import('../panels/AccountPanel.tsx'));

interface AuthGateProps {
  children: React.ReactNode;
}

const AuthGate: React.FC<AuthGateProps> = ({ children }) => {
  const { enforce, initializing, user, init } = useLicenseStore();
  const [timedOut, setTimedOut] = useState(false);

  useEffect(() => {
    void init();
  }, [init]);

  // 加载超时兜底：30s 后即使 init 未回也放行（防服务异常死锁）
  useEffect(() => {
    if (enforce !== null) return;
    const t = setTimeout(() => setTimedOut(true), 30000);
    return () => clearTimeout(t);
  }, [enforce]);

  const decision = resolveAuthGate(enforce, initializing, user, REQUIRE_LOGIN, timedOut);

  // ① 探测中：加载态
  if (decision === 'loading') {
    return (
      <div
        className="h-screen w-screen flex flex-col items-center justify-center gap-3"
        style={{ backgroundColor: 'var(--bg-primary, #0a0a1a)', color: 'var(--text-primary, #e0e0e0)' }}
      >
        <Compass className="w-10 h-10 text-amber-500 animate-spin" />
        <div className="flex items-center gap-2 text-sm text-slate-400">
          <Loader2 className="w-4 h-4 animate-spin" /> 正在校验登录状态…
        </div>
      </div>
    );
  }

  // ② 需登录且未登录：仅渲染认证页（登录/注册），不渲染主应用
  if (decision === 'login') {
    return (
      <div
        className="h-screen w-screen flex flex-col overflow-hidden"
        style={{ backgroundColor: 'var(--bg-primary, #0a0a1a)', color: 'var(--text-primary, #e0e0e0)' }}
      >
        <div className="shrink-0 flex items-center gap-2 px-5 py-3 border-b border-[#1a1a3e]">
          <Compass className="w-5 h-5 text-amber-500" />
          <span className="text-sm font-bold text-slate-200">星命易学平台</span>
          <span className="ml-auto text-[10px] text-slate-500">请先登录或注册以继续</span>
        </div>
        <div className="flex-1 min-h-0 overflow-y-auto">
          <Suspense
            fallback={
              <div className="h-full flex items-center justify-center text-slate-400 text-sm gap-2">
                <Loader2 className="w-4 h-4 animate-spin" /> 加载登录页…
              </div>
            }
          >
            <AccountPanel />
          </Suspense>
        </div>
      </div>
    );
  }

  // ③ 放行主应用
  return <>{children}</>;
};

export default AuthGate;
