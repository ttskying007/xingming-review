/**
 * R10 后台管理 — 独立页面（仅 #/admin 直达，普通用户界面无任何入口）
 *
 * 安全模型：
 *  - 主应用（AuthGate/App）不渲染任何管理入口，普通用户不可见、不可达；
 *  - 仅 URL hash 为 #/admin 时由 AdminRoute 分发到本页（绕过用户登录门禁）；
 *  - 无有效 admin_token（sessionStorage）时只渲染管理员登录表单：
 *    账号密码 POST /api/admin/login 换取 2 小时会话令牌（R11）；
 *    已有会话令牌先以 /api/admin/stats 验证，401 即拒绝并清除。
 */

import React, { lazy, Suspense, useEffect, useState } from 'react';
import { ArrowLeft, Compass, Loader2, Lock, LogOut, ShieldCheck } from 'lucide-react';
import { getAdminToken, setAdminToken, clearAdminToken } from '../../utils/admin_token';
import { goHome } from '../../utils/hash_route';
import { adminFetch, box, boxStyle, inputCls, btnCls, dangerBtnCls } from './shared';

const AdminPanel = lazy(() => import('./AdminPanel.tsx'));

type Phase = 'checking' | 'login' | 'ready';

const AdminPage: React.FC = () => {
  const [phase, setPhase] = useState<Phase>('checking');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  // 已有令牌（会话级）先验证：通过进管理页，401 清除回登录表单
  useEffect(() => {
    let alive = true;
    (async () => {
      const t = getAdminToken();
      if (!t) {
        if (alive) setPhase('login');
        return;
      }
      try {
        await adminFetch('/api/admin/stats', t);
        if (alive) setPhase('ready');
      } catch {
        clearAdminToken();
        if (alive) setPhase('login');
      }
    })();
    return () => { alive = false; };
  }, []);

  // R11 账号密码登录：POST /api/admin/login 换 2h 会话令牌（404=未配置，401=凭证错，429=限流）
  const submit = async () => {
    const u = username.trim();
    const p = password;
    if (!u || !p) { setError('请输入管理员账号和密码'); return; }
    setBusy(true);
    setError('');
    try {
      const res = await fetch('/api/admin/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: u, password: p }),
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) {
        // 404：服务端未配置账号密码 → 不暴露细节，仅提示联系管理员配置
        if (res.status === 404) throw new Error('管理员登录未启用（服务端未配置 ADMIN_USERNAME/ADMIN_PASSWORD）');
        throw new Error(body?.error ?? `登录失败（${res.status}）`);
      }
      if (!body?.token) throw new Error('登录响应缺少会话令牌');
      setAdminToken(body.token);
      setPassword('');
      setPhase('ready');
    } catch (e) {
      clearAdminToken();
      setError(e instanceof Error ? e.message : '登录失败');
    } finally {
      setBusy(false);
    }
  };

  const logout = () => {
    clearAdminToken();
    setUsername('');
    setPassword('');
    setError('');
    setPhase('login');
  };

  return (
    <div className="min-h-screen bg-[#0a0a1a] text-slate-100 flex flex-col">
      {/* 顶栏：返回主应用 + 退出管理 */}
      <div className="sticky top-0 z-50 bg-slate-900/95 backdrop-blur border-b border-theme">
        <div className="flex items-center gap-3 px-4 py-2 max-w-[1400px] mx-auto w-full">
          <button
            onClick={goHome}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs text-slate-300 bg-theme-card border border-theme hover:border-amber-600/50 hover:text-slate-100 transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" /> 返回应用
          </button>
          <div className="flex items-center gap-1.5 text-sm font-bold text-slate-200">
            <ShieldCheck className="w-4 h-4 text-amber-400" /> 后台管理
          </div>
          <span className="text-[10px] text-slate-500">管理员专用 · 独立页面（管理用户 / 授权 / 前台模块 / API）</span>
          {phase === 'ready' && (
            <button onClick={logout} className={`${dangerBtnCls} ml-auto`}>
              <LogOut className="w-3.5 h-3.5" /> 退出管理
            </button>
          )}
        </div>
      </div>

      <div className="flex-1 p-4 max-w-[1400px] mx-auto w-full">
        {phase === 'checking' && (
          <div className="h-64 flex items-center justify-center gap-2 text-sm text-slate-400">
            <Loader2 className="w-4 h-4 animate-spin" /> 正在校验管理令牌…
          </div>
        )}

        {phase === 'login' && (
          <div className="max-w-sm mx-auto mt-16">
            <div className={box} style={boxStyle}>
              <div className="flex items-center gap-2 text-amber-400">
                <Lock className="w-4 h-4" />
                <span className="text-sm font-bold">管理员登录</span>
              </div>
              <p className="text-[11px] text-slate-500">
                使用服务端配置的管理员账号登录（ADMIN_USERNAME / ADMIN_PASSWORD）。普通用户无此权限。
              </p>
              <input
                value={username}
                onChange={e => setUsername(e.target.value)}
                onKeyDown={e => e.key === 'Enter' && void submit()}
                type="text"
                placeholder="管理员账号"
                className={`${inputCls} w-full`}
                autoFocus
                autoComplete="username"
              />
              <input
                value={password}
                onChange={e => setPassword(e.target.value)}
                onKeyDown={e => e.key === 'Enter' && void submit()}
                type="password"
                placeholder="管理员密码"
                className={`${inputCls} w-full`}
                autoComplete="current-password"
              />
              {error && <div className="text-xs text-red-400 break-all">{error}</div>}
              <button onClick={() => void submit()} disabled={busy || !username.trim() || !password} className={`${btnCls} w-full justify-center`}>
                {busy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Lock className="w-3.5 h-3.5" />} 登录
              </button>
            </div>
          </div>
        )}

        {phase === 'ready' && (
          <Suspense
            fallback={
              <div className="h-64 flex items-center justify-center gap-2 text-sm text-slate-400">
                <Compass className="w-5 h-5 text-amber-500 animate-spin" /> 加载后台管理…
              </div>
            }
          >
            <AdminPanel />
          </Suspense>
        )}
      </div>
    </div>
  );
};

export default AdminPage;
