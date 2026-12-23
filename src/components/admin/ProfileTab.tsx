/**
 * R15 需求⑤ — 后台管理「用户画像」Tab
 *
 * 数据源（均为 adminGuard 隔离端点，普通用户不可见）：
 *   - GET /api/admin/analytics/users        全量画像列表 + 汇总（请求/停留/录入/计算/地图/地域 Top10）
 *   - GET /api/admin/users/:userId/profile  单用户画像详情（活跃时段 24 桶 / 最近活动 20 条）
 *   - GET /api/admin/audit?type=safety      安全日志视图（登录/建删用户/改状态/重置密码/配置与文案变更）
 *
 * 布局：汇总条 → 左侧画像列表 + 右侧详情（含活跃时段条形）→ 安全日志。
 */

import React, { useCallback, useEffect, useState } from 'react';
import {
  UserSearch, RefreshCw, Loader2, Activity, Clock, MapPin, ShieldAlert, BarChart3, Flame, Hash,
} from 'lucide-react';
import {
  useAdminToken, adminFetch, box, boxStyle, btnCls,
  type AnalyticsUsersView, type UserProfileView, type UserProfileSummary,
  type AuditLogView, type UserActivityView,
} from './shared';

const fmtDate = (ms: number): string => new Date(ms).toLocaleString('zh-CN', { hour12: false });
const fmtDur = (ms: number): string => {
  if (!Number.isFinite(ms) || ms <= 0) return '—';
  const h = Math.floor(ms / 3600000);
  const m = Math.floor((ms % 3600000) / 60000);
  const s = Math.floor((ms % 60000) / 1000);
  return h > 0 ? `${h}h${m}m` : m > 0 ? `${m}m${s}s` : `${s}s`;
};

const TYPE_LABELS: Record<string, string> = {
  stay: '停留', input: '录入', calc: '计算', map: '地图', layout: '布局', geo: '寻龙', request: '请求', safety: '安全',
};
const TYPE_COLORS: Record<string, string> = {
  stay: 'text-sky-300', input: 'text-emerald-300', calc: 'text-amber-300', map: 'text-orange-300',
  layout: 'text-purple-300', geo: 'text-rose-300', request: 'text-slate-400', safety: 'text-red-300',
};

/** 活跃时段条形（24 桶，最大桶归一化；无记录显示占位） */
function ActiveHoursBar({ hours }: { hours?: number[] }) {
  const has = !!hours && hours.some(h => (h ?? 0) > 0);
  if (!has) return <div className="text-[10px] text-slate-500">暂无活跃时段数据。</div>;
  const max = Math.max(...(hours ?? []));
  return (
    <div>
      <div className="flex items-end gap-[2px] h-12">
        {(hours ?? []).map((v, i) => (
          <div key={i} title={`${i}:00-${i + 1}:00 共 ${v ?? 0} 次`}
            className="flex-1 rounded-t-sm bg-amber-500/70 hover:bg-amber-400"
            style={{ height: v > 0 ? `${Math.max(8, ((v ?? 0) / max) * 100)}%` : '2px', opacity: v > 0 ? 0.9 : 0.15 }}
          />
        ))}
      </div>
      <div className="flex justify-between text-[11px] text-slate-600 mt-0.5">
        <span>0时</span><span>6时</span><span>12时</span><span>18时</span><span>23时</span>
      </div>
    </div>
  );
}

const ProfileTab: React.FC = () => {
  const token = useAdminToken();
  const [analytics, setAnalytics] = useState<AnalyticsUsersView | null>(null);
  const [detail, setDetail] = useState<UserProfileView | null>(null);
  const [safetyLogs, setSafetyLogs] = useState<AuditLogView[]>([]);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const wrap = useCallback(async (fn: () => Promise<void>, okText?: string) => {
    setBusy(true); setMsg(null);
    try { await fn(); if (okText) setMsg({ ok: true, text: okText }); }
    catch (e) { setMsg({ ok: false, text: e instanceof Error ? e.message : '操作失败' }); }
    finally { setBusy(false); }
  }, []);

  const loadAll = useCallback(() => wrap(async () => {
    const [a, safety] = await Promise.all([
      adminFetch('/api/admin/analytics/users', token),
      adminFetch('/api/admin/audit?type=safety&limit=100', token),
    ]);
    setAnalytics(a);
    setSafetyLogs(safety.logs ?? []);
  }), [token, wrap]);

  useEffect(() => { void loadAll(); }, [loadAll]);

  /**
   * B4387 —— **匿名行不可点**。
   *
   * 证据（`user_activity-20261113`）：`404 GET /api/admin/users/anonymous/profile ×4`。
   * 后台画像列表把 `anonymous`（未登录请求在遥测里落的名字）当成普通用户列出来，
   * 点一下必然 404 —— 既是"可点但一定失败"的 UI，也在日志里制造 4 条 404 噪声。
   * 处置：匿名/无 userId 的行渲染成**不可点的说明行**（不发起请求），其余照旧。
   */
  const isRealUser = (id: string | undefined | null): boolean =>
    typeof id === 'string' && id.length > 0 && !id.toLowerCase().startsWith('anonymous');
  const selectUser = useCallback((userId: string) => wrap(async () => {
    if (!isRealUser(userId)) return;   // 双保险：即便被误调用也不发 404**
    const b = await adminFetch(`/api/admin/users/${encodeURIComponent(userId)}/profile`, token);
    setDetail(b.user ?? null);
  }), [token, wrap]);

  const s = analytics?.summary;
  const profiles = analytics?.profiles ?? [];

  return (
    <div className="space-y-3">
      {msg && <div className={`text-xs ${msg.ok ? 'text-green-400' : 'text-red-400'}`}>{msg.text}</div>}

      {/* 汇总统计条 */}
      <div className={box} style={boxStyle}>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-1.5 text-xs font-medium text-slate-200">
            <BarChart3 className="w-3.5 h-3.5 text-amber-400" /> 用户画像汇总
          </div>
          <button onClick={loadAll} disabled={busy} className={btnCls}>
            {busy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <RefreshCw className="w-3.5 h-3.5" />} 刷新
          </button>
        </div>
        <div className="grid grid-cols-3 md:grid-cols-6 gap-2">
          {[
            { label: '画像用户', value: s ? String(s.users) : '—' },
            { label: '总请求', value: s ? String(s.totalRequests) : '—' },
            { label: '总停留', value: s ? fmtDur(s.totalStayMs) : '—' },
            { label: '平均停留', value: s ? fmtDur(s.avgStayMs) : '—' },
            { label: '录入/计算/地图', value: s ? `${s.totalInput}/${s.totalCalc}/${s.totalMap}` : '—' },
          ].map(c => (
            <div key={c.label} className="rounded-lg bg-theme-inset/60 border border-theme/60 px-3 py-2">
              <div className="text-sm font-bold text-amber-300">{c.value}</div>
              <div className="text-[10px] text-slate-500">{c.label}</div>
            </div>
          ))}
          <div className="rounded-lg bg-theme-inset/60 border border-theme/60 px-3 py-2">
            <div className="flex items-center gap-1 text-[10px] text-slate-500 mb-0.5"><MapPin className="w-3 h-3" /> 地域 Top3</div>
            {(s?.topRegions ?? []).slice(0, 3).map(r => (
              <div key={r.region} className="text-[10px] text-slate-300 truncate">{r.region} ×{r.count}</div>
            ))}
            {(s?.topRegions ?? []).length === 0 && <div className="text-[10px] text-slate-600">暂无</div>}
          </div>
        </div>
      </div>

      <div className="grid md:grid-cols-2 gap-3">
        {/* 画像用户列表 */}
        <div className={box} style={boxStyle}>
          <div className="flex items-center gap-1.5 text-xs font-medium text-slate-200">
            <UserSearch className="w-3.5 h-3.5 text-amber-400" /> 有活跃记录的用户（{profiles.length}）
          </div>
          <div className="space-y-1 max-h-96 overflow-y-auto border border-theme/50 rounded-lg p-2">
            {profiles.length === 0 ? (
              <div className="text-[11px] text-slate-500 py-2 text-center">暂无画像数据（登录/请求/面板行为产生）。</div>
            ) : (
              profiles.map(p => (isRealUser(p.userId) ? (
                <button
                  key={p.userId}
                  data-testid="profile_user_row"
                  onClick={() => void selectUser(p.userId)}
                  className={`w-full text-left flex items-center justify-between text-[11px] text-slate-300 border-b border-theme/50 py-1.5 px-1 rounded cursor-pointer hover:bg-theme-inset/60 ${detail?.userId === p.userId ? 'bg-theme-inset/80' : ''}`}
                >
                  <span className="font-mono truncate max-w-[150px]">{p.userId}</span>
                  <span className="text-slate-500 shrink-0 ml-2">请求 {p.totalRequests} · 停留 {fmtDur(p.totalStayMs)}</span>
                  <span className="text-slate-500 shrink-0 ml-2">最近 {fmtDate(p.lastSeen)}</span>
                </button>
              ) : (
                <div
                  key={p.userId}
                  data-testid="profile_anon_row"
                  title="未登录请求（无 userId），没有可查看的画像详情"
                  className="w-full flex items-center justify-between text-[11px] text-slate-500 border-b border-theme/50 py-1.5 px-1 rounded opacity-70 cursor-not-allowed"
                >
                  <span className="font-mono truncate max-w-[150px]">{p.userId}</span>
                  <span className="shrink-0 ml-2">匿名 · 无画像详情</span>
                  <span className="text-slate-600 shrink-0 ml-2">最近 {fmtDate(p.lastSeen)}</span>
                </div>
              )))
            )}
          </div>
        </div>

        {/* 用户画像详情 */}
        <div className="space-y-3 max-h-96 overflow-y-auto">
          {!detail ? (
            <div className="text-[11px] text-slate-500 text-center py-6">点击左侧用户查看画像详情。</div>
          ) : (
            <>
              <div className="rounded-lg bg-theme-inset/60 border border-theme/60 p-3 space-y-1">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-200">{detail.name || '（未命名）'}</span>
                  <span className={`text-[10px] px-1.5 py-0.5 rounded border ${detail.status === 'disabled' ? 'text-red-400 border-red-500/50' : 'text-green-400 border-green-500/40'}`}>
                    {detail.status === 'disabled' ? '已禁用' : '正常'}
                  </span>
                </div>
                <div className="text-[10px] text-slate-500">
                  <div>ID: {detail.userId}</div>
                  {detail.phone && <div>手机: {detail.phone}</div>}
                  {detail.email && <div>邮箱: {detail.email}</div>}
                  <div>注册: {fmtDate(detail.createdAt)}</div>
                </div>
              </div>

              {detail.profile ? <ProfileCard p={detail.profile} /> : (
                <div className="rounded-lg bg-theme-inset/60 border border-theme/60 p-3 text-[11px] text-slate-500">
                  该账号暂无画像数据（无登录/请求/面板行为记录）。
                </div>
              )}

              {/* 最近活动 */}
              <div className="rounded-lg bg-theme-inset/60 border border-theme/60 p-3 space-y-1">
                <div className="flex items-center gap-1 text-[11px] font-medium text-slate-200">
                  <Activity className="w-3 h-3 text-amber-400" /> 最近活动（{detail.recentActivity.length} 条，当日日志尾部）
                </div>
                {detail.recentActivity.length === 0 ? (
                  <div className="text-[10px] text-slate-500">无活动明细。</div>
                ) : (
                  <div className="space-y-1 max-h-44 overflow-y-auto">
                    {detail.recentActivity.map((r, i) => (
                      <RecentActivityRow key={`${r.ts}-${i}`} r={r} />
                    ))}
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      </div>

      {/* 安全日志 */}
      <div className={box} style={boxStyle}>
        <div className="flex items-center gap-1.5 text-xs font-medium text-slate-200">
          <ShieldAlert className="w-3.5 h-3.5 text-red-400" /> 安全日志（登录 / 建删用户 / 状态 / 重置密码 / 配置变更，最近 {safetyLogs.length} 条）
        </div>
        {safetyLogs.length === 0 ? (
          <div className="text-[11px] text-slate-500">暂无安全类操作记录。</div>
        ) : (
          <div className="max-h-48 overflow-y-auto space-y-1">
            {safetyLogs.map(l => (
              <div key={l.id} className="flex items-center justify-between text-[11px] text-slate-300 border-b border-theme/30 py-1">
                <span className="text-slate-500 whitespace-nowrap">{fmtDate(l.at)}</span>
                <span className="font-medium text-red-300">{l.action}</span>
                <span className="font-mono text-slate-400 truncate max-w-[160px]">{l.target}</span>
                <span className="text-slate-500 truncate flex-1 text-right pl-2">{l.detail}</span>
              </div>
            ))}
          </div>
        )}
        <p className="text-[10px] text-slate-500">画像与日志仅管理员可见（adminGuard 隔离）；IP 归属由服务端解析，不进入客户端响应。</p>
      </div>
    </div>
  );
};

/** 画像聚合卡片 */
function ProfileCard({ p }: { p: UserProfileSummary }) {
  return (
    <div className="rounded-lg bg-theme-inset/60 border border-theme/60 p-3 space-y-2">
      <div className="flex items-center gap-1 text-[11px] font-medium text-slate-200">
        <Flame className="w-3 h-3 text-amber-400" /> 画像聚合
      </div>
      <div className="grid grid-cols-4 gap-2 text-center">
        <div><div className="text-sm font-bold text-amber-300">{p.totalRequests}</div><div className="text-[11px] text-slate-500">请求数</div></div>
        <div><div className="text-sm font-bold text-amber-300">{fmtDur(p.totalStayMs)}</div><div className="text-[11px] text-slate-500">总停留</div></div>
        <div><div className="text-sm font-bold text-amber-300">{fmtDur(p.avgStayMs)}</div><div className="text-[11px] text-slate-500">均停留</div></div>
        <div><div className="text-sm font-bold text-amber-300">{p.activeDays}</div><div className="text-[11px] text-slate-500">活跃天数</div></div>
        <div><div className="text-sm font-bold text-amber-300">{p.inputCount}</div><div className="text-[11px] text-slate-500">录入</div></div>
        <div><div className="text-sm font-bold text-amber-300">{p.calcCount}</div><div className="text-[11px] text-slate-500">计算</div></div>
        <div><div className="text-sm font-bold text-amber-300">{p.mapCount}</div><div className="text-[11px] text-slate-500">地图</div></div>
        <div><div className="text-sm font-bold text-amber-300">{fmtDate(p.lastSeen)}</div><div className="text-[11px] text-slate-500">最后活跃</div></div>
      </div>
      <div>
        <div className="flex items-center gap-1 text-[10px] text-slate-400 mb-1"><Clock className="w-3 h-3" /> 活跃时段分布（24 小时）</div>
        <ActiveHoursBar hours={p.activeHours} />
      </div>
      <div className="grid grid-cols-2 gap-2">
        <div>
          <div className="text-[10px] text-slate-400 mb-0.5">高频路径</div>
          <div className="flex flex-wrap gap-1">
            {(p.topPaths ?? []).map(path => (
              <span key={path} className="text-[11px] px-1.5 py-0.5 rounded bg-theme-inset border border-theme text-slate-300">{path}</span>
            ))}
            {(p.topPaths ?? []).length === 0 && <span className="text-[11px] text-slate-600">暂无</span>}
          </div>
        </div>
        <div>
          <div className="text-[10px] text-slate-400 mb-0.5">地域（IP 归属）</div>
          <div className="flex flex-wrap gap-1">
            {(p.topRegions ?? []).map(r => (
              <span key={r} className="text-[11px] px-1.5 py-0.5 rounded bg-theme-inset border border-theme text-slate-300">{r}</span>
            ))}
            {(p.topRegions ?? []).length === 0 && <span className="text-[11px] text-slate-600">暂无</span>}
          </div>
        </div>
      </div>
    </div>
  );
}

/** 活动明细行 */
function RecentActivityRow({ r }: { r: UserActivityView }) {
  const extra = r.payload && Object.keys(r.payload).length > 0
    ? Object.entries(r.payload).slice(0, 4).map(([k, v]) => `${k}=${typeof v === 'object' ? JSON.stringify(v) : String(v)}`).join(' ')
    : r.path ?? '';
  const loc = r.ipRegion || r.ip || '';
  return (
    <div className="flex items-center justify-between text-[10px] text-slate-300 border-b border-theme/30 py-1">
      <span className="text-slate-500 whitespace-nowrap">{fmtDate(r.ts)}</span>
      <span className={`font-medium ${TYPE_COLORS[r.type] ?? 'text-slate-300'}`}>{TYPE_LABELS[r.type] ?? r.type}</span>
      {r.durationMs != null && <span className="flex items-center gap-0.5 text-slate-400"><Clock className="w-2.5 h-2.5" />{fmtDur(r.durationMs)}</span>}
      {loc && <span className="flex items-center gap-0.5 text-cyan-300/90"><MapPin className="w-2.5 h-2.5" />{loc}</span>}
      <span className="text-slate-500 truncate flex-1 text-right pl-2">
        <Hash className="w-2.5 h-2.5 inline mr-0.5 text-slate-600" />{extra || '—'}
      </span>
    </div>
  );
}

export default ProfileTab;
