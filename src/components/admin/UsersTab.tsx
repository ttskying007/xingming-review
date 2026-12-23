/**
 * R10 后台管理 — 用户管理 Tab
 *
 * 左侧：搜索（名字/手机/邮箱/ID）+ 用户列表（含禁用徽标）；
 * 右侧：选中用户详情 — 授权矩阵（含过期标记/撤销）、补发授权、禁用/启用、重置密码、核销记录。
 */

import React, { useCallback, useEffect, useState } from 'react';
import {
  Users, Search, RefreshCw, Loader2, Gift, Ban, CheckCircle2, KeyRound, Trash2, Receipt, UserPlus, LockOpen,
} from 'lucide-react';
import {
  useAdminToken, adminFetch, box, boxStyle, inputCls, btnCls, dangerBtnCls,
  type AdminUserView, type UserDetail,
} from './shared';
import { useModuleLabels } from '../panels/ModuleGate.tsx';

/** 授权模块静态目录（与后端 LICENSE_MODULES 对齐）：9 细分子模块 + 2 家族大包 */
const GRANT_MODULE_IDS = [
  'bazi', 'ziwei', 'qizheng', 'shenshu',
  'fs_yang', 'fs_yin', 'fs_tools',
  'fengshui', 'mingli',
] as const;

const fmtDate = (ms: number): string => new Date(ms).toLocaleString('zh-CN', { hour12: false });

const UsersTab: React.FC = () => {
  const token = useAdminToken();
  // G41 模块显示名称（服务端 content.moduleLabels 优先，缺省回退内置）
  const labels = useModuleLabels();
  const [users, setUsers] = useState<AdminUserView[]>([]);
  const [q, setQ] = useState('');
  const [detail, setDetail] = useState<UserDetail | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  // 补发表单（多选模块，组合一次补发）
  const [grantModules, setGrantModules] = useState<string[]>(['bazi']);
  const [grantDays, setGrantDays] = useState(30);
  // 重置密码
  const [resetPwd, setResetPwd] = useState('');
  // R3 新增用户表单（折叠式）
  const [showCreate, setShowCreate] = useState(false);
  const [newName, setNewName] = useState('');
  const [newPhone, setNewPhone] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [newPwd, setNewPwd] = useState('');

  const wrap = useCallback(async (fn: () => Promise<void>, okText?: string) => {
    setBusy(true); setMsg(null);
    try { await fn(); if (okText) setMsg({ ok: true, text: okText }); }
    catch (e) { setMsg({ ok: false, text: e instanceof Error ? e.message : '操作失败' }); }
    finally { setBusy(false); }
  }, []);

  const loadUsers = useCallback(() => wrap(async () => {
    const b = await adminFetch(`/api/admin/users${q.trim() ? `?q=${encodeURIComponent(q.trim())}` : ''}`, token);
    setUsers(b.users ?? []);
  }), [token, q, wrap]);

  useEffect(() => { void loadUsers(); }, [loadUsers]);

  const selectUser = useCallback((userId: string) => wrap(async () => {
    const b = await adminFetch(`/api/admin/users/${encodeURIComponent(userId)}`, token);
    setDetail(b.user ?? null);
  }), [token, wrap]);

  const toggleGrantModule = useCallback((id: string) => {
    setGrantModules(prev => prev.includes(id) ? prev.filter(m => m !== id) : [...prev, id]);
  }, []);

  const doGrant = useCallback(() => {
    if (!detail || grantModules.length === 0) return;
    void wrap(async () => {
      await adminFetch('/api/admin/grant', token, {
        method: 'POST',
        body: JSON.stringify({ target: detail.phone || detail.email || detail.userId, modules: grantModules, days: grantDays }),
      });
      await selectUser(detail.userId);
      await loadUsers();
    }, `已补发 ${grantModules.length} 个模块 +${grantDays} 天`);
  }, [detail, token, grantModules, grantDays, wrap, selectUser, loadUsers]);

  const doRevoke = useCallback((module: string) => {
    if (!detail) return;
    void wrap(async () => {
      await adminFetch('/api/admin/revoke', token, {
        method: 'POST',
        body: JSON.stringify({ target: detail.phone || detail.email || detail.userId, module }),
      });
      await selectUser(detail.userId);
      await loadUsers();
    }, `已撤销 ${module} 授权`);
  }, [detail, token, wrap, selectUser, loadUsers]);

  const doSetStatus = useCallback((status: 'active' | 'disabled') => {
    if (!detail) return;
    void wrap(async () => {
      await adminFetch(`/api/admin/users/${encodeURIComponent(detail.userId)}/status`, token, {
        method: 'POST',
        body: JSON.stringify({ status }),
      });
      setDetail({ ...detail, status });
      await loadUsers();
    }, status === 'disabled' ? '账号已禁用' : '账号已启用');
  }, [detail, token, wrap, loadUsers]);

  const doUnlock = useCallback(() => {
    if (!detail) return;
    void wrap(async () => {
      await adminFetch('/api/admin/unlock-login', token, {
        method: 'POST',
        body: JSON.stringify({ identifier: detail.phone || detail.email }),
      });
    }, `已解锁「${detail.name}」的登录锁定（若曾有）`);
  }, [detail, token, wrap]);

  const doReset = useCallback(() => {
    if (!detail) return;
    void wrap(async () => {
      await adminFetch('/api/admin/reset-password', token, {
        method: 'POST',
        body: JSON.stringify({ identifier: detail.phone || detail.email, password: resetPwd }),
      });
      setResetPwd('');
    }, '密码已重置');
  }, [detail, token, resetPwd, wrap]);

  const doCreate = useCallback(() => {
    void wrap(async () => {
      await adminFetch('/api/admin/users', token, {
        method: 'POST',
        body: JSON.stringify({ name: newName, phone: newPhone || undefined, email: newEmail || undefined, password: newPwd }),
      });
      setNewName(''); setNewPhone(''); setNewEmail(''); setNewPwd('');
      setShowCreate(false);
      await loadUsers();
    }, `已创建用户「${newName}」`);
  }, [token, newName, newPhone, newEmail, newPwd, wrap, loadUsers]);

  const doDelete = useCallback(() => {
    if (!detail) return;
    if (!window.confirm(`确认删除用户「${detail.name}」？将同时清除其全部授权（核销台账保留防兑换码复用），此操作不可恢复。`)) return;
    void wrap(async () => {
      await adminFetch(`/api/admin/users/${encodeURIComponent(detail.userId)}`, token, { method: 'DELETE' });
      setDetail(null);
      await loadUsers();
    }, `已删除用户「${detail.name}」`);
  }, [detail, token, wrap, loadUsers]);

  const now = Date.now();

  return (
    <div className="space-y-3">
      {msg && <div className={`text-xs ${msg.ok ? 'text-green-400' : 'text-red-400'}`}>{msg.text}</div>}

      <div className={box} style={boxStyle}>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-1.5 text-xs font-medium text-slate-200">
            <Users className="w-3.5 h-3.5 text-amber-400" /> 用户列表
          </div>
          <div className="flex gap-2 items-center">
            <div className="relative">
              <Search className="w-3.5 h-3.5 absolute left-2 top-1/2 -translate-y-1/2 text-slate-500" />
              <input
                value={q}
                onChange={e => setQ(e.target.value)}
                onKeyDown={e => e.key === 'Enter' && void loadUsers()}
                placeholder="搜索名字/手机/邮箱/ID"
                className={`${inputCls} pl-7 w-56`}
              />
            </div>
            <button onClick={() => { setShowCreate(s => !s); setMsg(null); }} className={btnCls}>
              <UserPlus className="w-3.5 h-3.5" /> {showCreate ? '收起' : '新增用户'}
            </button>
            <button onClick={loadUsers} disabled={busy} className={btnCls}>
              {busy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <RefreshCw className="w-3.5 h-3.5" />} 刷新
            </button>
          </div>
        </div>

        {/* R3 新增用户表单（折叠式；名字/密码必填，手机邮箱至少其一） */}
        {showCreate && (
          <div className="rounded-lg bg-theme-inset/60 border border-theme/60 p-3 space-y-2">
            <div className="text-[11px] font-medium text-slate-200">新增用户（后台代建，免验证码）</div>
            <div className="grid grid-cols-1 md:grid-cols-4 gap-2">
              <input value={newName} onChange={e => setNewName(e.target.value)} placeholder="名字（必填）" className={inputCls} />
              <input value={newPhone} onChange={e => setNewPhone(e.target.value)} placeholder="手机号" className={inputCls} />
              <input value={newEmail} onChange={e => setNewEmail(e.target.value)} placeholder="邮箱" className={inputCls} />
              <input value={newPwd} onChange={e => setNewPwd(e.target.value)} type="password" placeholder="密码（8-128 位）" className={inputCls} />
            </div>
            <button
              onClick={doCreate}
              disabled={busy || !newName.trim() || !newPhone.trim() && !newEmail.trim() || newPwd.length < 8}
              className={btnCls}
            >
              <UserPlus className="w-3.5 h-3.5" /> 创建用户
            </button>
          </div>
        )}

        <div className="grid md:grid-cols-2 gap-3">
          {/* 用户列表 */}
          <div className="space-y-1 max-h-96 overflow-y-auto border border-theme/50 rounded-lg p-2">
            {users.length === 0 ? (
              <div className="text-[11px] text-slate-500 py-2 text-center">无匹配用户。</div>
            ) : (
              users.map(u => (
                <button
                  key={u.userId}
                  onClick={() => void selectUser(u.userId)}
                  className={`w-full text-left flex items-center justify-between text-[11px] text-slate-300 border-b border-theme/50 py-1.5 px-1 rounded cursor-pointer hover:bg-theme-inset/60 ${
                    detail?.userId === u.userId ? 'bg-theme-inset/80' : ''
                  }`}
                >
                  <span className="font-medium truncate">
                    {u.name}
                    {u.status === 'disabled' && <span className="ml-1.5 text-[11px] text-red-400 border border-red-500/50 rounded px-1">禁用</span>}
                  </span>
                  <span className="text-slate-500 truncate ml-2">{u.phone || u.email || u.userId}</span>
                  {/* T2 地域徽标：无归属（内网/解析失败/旧用户）灰显占位 */}
                  {u.ipRegion
                    ? <span className="text-amber-300/80 shrink-0 ml-2 truncate max-w-28" title={`地域: ${u.ipRegion}`}>{u.ipRegion}</span>
                    : <span className="text-slate-600 shrink-0 ml-2" title="未解析地域（内网/解析失败/旧用户）">—</span>}
                  <span className="text-slate-400 shrink-0 ml-2">授权 {u.activeGrants.length} 项</span>
                </button>
              ))
            )}
          </div>

          {/* 用户详情 */}
          <div className="space-y-3 max-h-96 overflow-y-auto">
            {!detail ? (
              <div className="text-[11px] text-slate-500 text-center py-6">点击左侧用户查看详情。</div>
            ) : (
              <>
                {/* 基本信息 + 状态 */}
                <div className="rounded-lg bg-theme-inset/60 border border-theme/60 p-3 space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-slate-200">{detail.name}</span>
                    <span className={`text-[10px] px-1.5 py-0.5 rounded border ${detail.status === 'disabled' ? 'text-red-400 border-red-500/50' : 'text-green-400 border-green-500/40'}`}>
                      {detail.status === 'disabled' ? '已禁用' : '正常'}
                    </span>
                  </div>
                  <div className="text-[10px] text-slate-500">
                    {detail.phone && <div>手机: {detail.phone}</div>}
                    {detail.email && <div>邮箱: {detail.email}</div>}
                    <div>ID: {detail.userId}</div>
                    {detail.source && <div>来源: {detail.source}</div>}
                    <div>注册: {fmtDate(detail.createdAt)}</div>
                    {detail.ip && <div>IP: {detail.ip}{detail.ipRegion ? `（${detail.ipRegion}）` : ''}</div>}
                    {detail.lastLoginAt ? <div>最近登录: {fmtDate(detail.lastLoginAt)}</div> : <div className="text-slate-600">最近登录: 未登录过</div>}
                  </div>
                  <div className="flex gap-2 pt-1">
                    <button onClick={doUnlock} disabled={busy} className={btnCls} title="用户连续输错密码被锁定 15 分钟时，可手工立即解锁">
                      <LockOpen className="w-3.5 h-3.5" /> 解锁登录
                    </button>
                    <button onClick={() => void doSetStatus(detail.status === 'disabled' ? 'active' : 'disabled')} disabled={busy} className={btnCls}>
                      {detail.status === 'disabled' ? <CheckCircle2 className="w-3.5 h-3.5" /> : <Ban className="w-3.5 h-3.5" />}
                      {detail.status === 'disabled' ? '启用' : '禁用'}
                    </button>
                    <button onClick={doDelete} disabled={busy} className={dangerBtnCls} title="删除用户（授权随删，不可恢复）">
                      <Trash2 className="w-3.5 h-3.5" /> 删除用户
                    </button>
                    <div className="flex gap-1.5 flex-1">
                      <input
                        value={resetPwd}
                        onChange={e => setResetPwd(e.target.value)}
                        type="password"
                        placeholder="新密码（8-128 位）"
                        className={`${inputCls} flex-1 min-w-0`}
                      />
                      <button onClick={doReset} disabled={busy || resetPwd.length < 8} className={btnCls}>
                        <KeyRound className="w-3.5 h-3.5" /> 重置密码
                      </button>
                    </div>
                  </div>
                </div>

                {/* 授权矩阵（含过期） */}
                <div className="rounded-lg bg-theme-inset/60 border border-theme/60 p-3 space-y-2">
                  <div className="text-[11px] font-medium text-slate-200">授权矩阵（含已过期）</div>
                  {detail.grants.length === 0 ? (
                    <div className="text-[10px] text-slate-500">暂无任何授权。</div>
                  ) : (
                    <ul className="space-y-1">
                      {detail.grants.map(g => {
                        const expired = g.expiresAt <= now;
                        return (
                          <li key={g.module} className="flex items-center justify-between text-[11px]">
                            <span className="text-slate-300">
                              {labels[g.module] ?? g.module}
                              {expired && <span className="ml-1.5 text-[11px] text-slate-500 border border-theme rounded px-1">已过期</span>}
                            </span>
                            <span className={`${expired ? 'text-slate-500' : 'text-amber-300'}`}>{fmtDate(g.expiresAt)}</span>
                            <button
                              onClick={() => void doRevoke(g.module)}
                              disabled={busy}
                              title={`撤销 ${g.module} 授权`}
                              className="text-slate-500 hover:text-red-400 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </li>
                        );
                      })}
                    </ul>
                  )}

                  {/* 补发授权（多选模块，组合一次补发；家族大包含全部子模块，服务端自动折叠） */}
                  <div className="pt-1 border-t border-theme/50 space-y-2">
                    <div className="flex items-center gap-1.5">
                      <Gift className="w-3.5 h-3.5 text-amber-400" />
                      <span className="text-[11px] font-medium text-slate-200">补发授权（可多选）</span>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {GRANT_MODULE_IDS.map(id => {
                        const checked = grantModules.includes(id);
                        return (
                          <label
                            key={id}
                            className={`inline-flex items-center gap-1.5 px-2 py-1 rounded-lg border cursor-pointer text-[11px] select-none ${
                              checked ? 'bg-amber-500/20 border-amber-500/60 text-amber-200' : 'border-theme/60 text-slate-400 hover:border-amber-500/40'
                            }`}
                          >
                            <input type="checkbox" className="hidden" checked={checked} onChange={() => toggleGrantModule(id)} />
                            {labels[id] ?? id}
                          </label>
                        );
                      })}
                    </div>
                    <div className="flex flex-wrap gap-1.5 items-center">
                      <span className="text-[10px] text-slate-500">时长</span>
                      <input type="number" min={1} max={3650} value={grantDays} onChange={e => setGrantDays(+e.target.value)} className={`${inputCls} w-20`} />
                      <span className="text-[10px] text-slate-500">天</span>
                      <button onClick={doGrant} disabled={busy || grantModules.length === 0} className={btnCls}>
                        补发（{grantModules.length} 模块）
                      </button>
                    </div>
                  </div>
                </div>

                {/* 核销记录 */}
                <div className="rounded-lg bg-theme-inset/60 border border-theme/60 p-3 space-y-1.5">
                  <div className="flex items-center gap-1.5 text-[11px] font-medium text-slate-200">
                    <Receipt className="w-3.5 h-3.5 text-amber-400" /> 核销记录（{detail.redemptions.length}）
                  </div>
                  {detail.redemptions.length === 0 ? (
                    <div className="text-[10px] text-slate-500">无核销记录。</div>
                  ) : (
                    <ul className="space-y-1 max-h-40 overflow-y-auto">
                      {detail.redemptions.map(r => (
                        <li key={`${r.code}_${r.redeemedAt}`} className="flex justify-between text-[10px] text-slate-400">
                          <span className="font-mono truncate">{r.code}</span>
                          <span className="text-amber-300 shrink-0 ml-2">{(r.modules ?? [r.module]).map(m => labels[m] ?? m).join(' + ')} {r.days}天 · {fmtDate(r.redeemedAt)}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default UsersTab;
