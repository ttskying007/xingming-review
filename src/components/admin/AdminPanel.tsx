/**
 * R10 后台管理面板 — 多 Tab 管理页（独立页 #/admin 内渲染）
 *
 * 总览（统计/引擎健康/配置）/ 用户管理 / 兑换码 / 前台模块 / 缓存与存储 /
 * API 管理 / 操作日志 / 用户画像 / 系统配置。
 * 由 AdminPage 门禁校验通过后挂载（ADMIN_TOKEN 验证），普通用户界面无入口；
 * 令牌不落库、不入代码，随请求 Bearer 头发送；后端 ADMIN_TOKEN 未配置则 404。
 */

import React, { useCallback, useEffect, useState } from 'react';
import {
  ShieldAlert, ShieldCheck, LayoutDashboard, Users, Ticket, Boxes, Braces, ScrollText, Settings2, Loader2, UserSearch, Database, Wallet, ClipboardList, Activity,
} from 'lucide-react';
import { useAdminToken, adminFetch, box, boxStyle, type StatsView } from './shared';

const OverviewTab = React.lazy(() => import('./OverviewTab'));
const UsersTab = React.lazy(() => import('./UsersTab'));
const CodesTab = React.lazy(() => import('./CodesTab'));
const LicenseUsageTab = React.lazy(() => import('./LicenseUsageTab'));
const PaymentsTab = React.lazy(() => import('./PaymentsTab'));
const ModulesTab = React.lazy(() => import('./ModulesTab'));
const CachesTab = React.lazy(() => import('./CachesTab'));
const ApiTab = React.lazy(() => import('./ApiTab'));
const LogsTab = React.lazy(() => import('./LogsTab'));
const SettingsTab = React.lazy(() => import('./SettingsTab'));
const ProfileTab = React.lazy(() => import('./ProfileTab'));
const FallbackAuditTab = React.lazy(() => import('./FallbackAuditTab'));
const MonitorTab = React.lazy(() => import('./MonitorTab'));

type TabId = 'overview' | 'users' | 'license' | 'codes' | 'payments' | 'modules' | 'caches' | 'api' | 'logs' | 'settings' | 'profile' | 'fallbacks' | 'monitor';

const TABS: { id: TabId; label: string; icon: React.ReactNode }[] = [
  { id: 'overview', label: '总览', icon: <LayoutDashboard className="w-3.5 h-3.5" /> },
  { id: 'users', label: '用户管理', icon: <Users className="w-3.5 h-3.5" /> },
  { id: 'license', label: '授权监管', icon: <ShieldCheck className="w-3.5 h-3.5" /> },
  { id: 'codes', label: '兑换码', icon: <Ticket className="w-3.5 h-3.5" /> },
  { id: 'payments', label: '收款确认', icon: <Wallet className="w-3.5 h-3.5" /> },
  { id: 'modules', label: '前台模块', icon: <Boxes className="w-3.5 h-3.5" /> },
  { id: 'caches', label: '缓存与存储', icon: <Database className="w-3.5 h-3.5" /> },
  { id: 'api', label: 'API 管理', icon: <Braces className="w-3.5 h-3.5" /> },
  { id: 'logs', label: '操作日志', icon: <ScrollText className="w-3.5 h-3.5" /> },
  { id: 'monitor', label: '实时监视', icon: <Activity className="w-3.5 h-3.5" /> },
  { id: 'fallbacks', label: '兜底审计', icon: <ClipboardList className="w-3.5 h-3.5" /> },
  { id: 'profile', label: '用户画像', icon: <UserSearch className="w-3.5 h-3.5" /> },
  { id: 'settings', label: '系统配置', icon: <Settings2 className="w-3.5 h-3.5" /> },
];

const STAT_CARDS: { key: keyof StatsView; label: string; accent?: boolean }[] = [
  { key: 'users', label: '用户' },
  { key: 'devices', label: '设备' },
  { key: 'redemptions', label: '兑换数' },
  { key: 'activeGrants', label: '有效授权' },
  { key: 'disabledUsers', label: '禁用用户', accent: true },
  { key: 'disabledModules', label: '下线模块', accent: true },
];

const AdminPanel: React.FC = () => {
  const token = useAdminToken();
  const [tab, setTab] = useState<TabId>('overview');
  const [stats, setStats] = useState<StatsView | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const wrap = useCallback(async (fn: () => Promise<void>, okText?: string) => {
    setBusy(true); setMsg(null);
    try { await fn(); if (okText) setMsg({ ok: true, text: okText }); }
    catch (e) { setMsg({ ok: false, text: e instanceof Error ? e.message : '操作失败' }); }
    finally { setBusy(false); }
  }, []);

  const loadStats = useCallback(() => wrap(async () => {
    const b = await adminFetch('/api/admin/stats', token);
    setStats(b);
  }), [token, wrap]);

  useEffect(() => {
    void loadStats();
  }, [loadStats]);

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2 text-red-300">
        <ShieldAlert className="w-4 h-4" />
        <h3 className="text-sm font-bold">后台管理</h3>
        <span className="text-[10px] text-slate-500">（管理员令牌已检测）</span>
        {busy && <Loader2 className="w-3.5 h-3.5 animate-spin text-slate-400" />}
      </div>

      {msg && (
        <div className={`text-xs ${msg.ok ? 'text-green-400' : 'text-red-400'}`}>{msg.text}</div>
      )}

      {/* 统计概览条 */}
      {stats && (
        <div className={box} style={boxStyle}>
          <div className="grid grid-cols-3 md:grid-cols-6 gap-2">
            {STAT_CARDS.map(c => (
              <div key={c.key} className="rounded-lg bg-theme-inset/60 border border-theme/60 px-3 py-2">
                <div className={`text-base font-bold ${c.accent && (stats[c.key] as number) > 0 ? 'text-red-400' : 'text-amber-300'}`}>
                  {String(stats[c.key])}
                </div>
                <div className="text-[10px] text-slate-500">{c.label}</div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Tab 导航 */}
      <div className="flex flex-wrap gap-1 p-1 rounded-lg bg-[#141432]">
        {TABS.map(t => (
          <button
            key={t.id}
            onClick={() => setTab(t.id)}
            className={`flex items-center gap-1 px-3 py-1.5 rounded-md text-xs font-medium cursor-pointer transition-colors ${
              tab === t.id ? 'bg-amber-500/90 text-slate-900' : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            {t.icon} {t.label}
            {t.id === 'payments' && !!stats?.pendingPayOrders && (
              <span className="ml-1 px-1.5 py-0.5 rounded-full bg-red-500 text-white text-[10px] font-bold leading-none">
                {stats.pendingPayOrders}
              </span>
            )}
          </button>
        ))}
      </div>

      <React.Suspense fallback={<div className="text-xs text-slate-500 py-4">加载中…</div>}>
        {tab === 'overview' && <OverviewTab />}
        {tab === 'users' && <UsersTab />}
        {tab === 'license' && <LicenseUsageTab />}
        {tab === 'codes' && <CodesTab />}
        {tab === 'payments' && <PaymentsTab />}
        {tab === 'modules' && <ModulesTab />}
        {tab === 'caches' && <CachesTab />}
        {tab === 'api' && <ApiTab />}
        {tab === 'logs' && <LogsTab />}
        {tab === 'fallbacks' && <FallbackAuditTab />}
        {tab === 'profile' && <ProfileTab />}
        {tab === 'settings' && <SettingsTab />}
        {tab === 'monitor' && <MonitorTab />}
      </React.Suspense>
    </div>
  );
};

export default AdminPanel;

