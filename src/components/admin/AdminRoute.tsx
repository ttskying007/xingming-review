/**
 * R10 后台管理 — 独立页路由分发（hash 驱动，零依赖）
 *
 * URL hash 为 #/admin 时渲染独立管理页（懒加载，不进入主包），
 * 完全绕过 AuthGate（用户登录门禁）——管理鉴权由 AdminPage 内的
 * ADMIN_TOKEN 门禁独立承担；其余路径原样渲染主应用。
 */

import React, { lazy, Suspense, useEffect, useState } from 'react';
import { Compass } from 'lucide-react';
import { isAdminHash } from '../../utils/hash_route';

const AdminPage = lazy(() => import('./AdminPage.tsx'));

interface AdminRouteProps {
  children: React.ReactNode;
}

const AdminRoute: React.FC<AdminRouteProps> = ({ children }) => {
  const [isAdmin, setIsAdmin] = useState<boolean>(() => isAdminHash());

  useEffect(() => {
    const onHash = () => setIsAdmin(isAdminHash());
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  if (isAdmin) {
    return (
      <Suspense
        fallback={
          <div className="h-screen w-screen flex flex-col items-center justify-center gap-3" style={{ backgroundColor: 'var(--bg-primary, #0a0a1a)', color: 'var(--text-primary, #e0e0e0)' }}>
            <Compass className="w-10 h-10 text-amber-500 animate-spin" />
            <div className="text-sm text-slate-400">正在进入后台管理…</div>
          </div>
        }
      >
        <AdminPage />
      </Suspense>
    );
  }

  return <>{children}</>;
};

export default AdminRoute;
