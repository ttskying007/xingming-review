/**
 * R10 后台管理 — 兑换码 Tab
 *
 * 批量生成（模块下拉从后端 /api/admin/modules 拉取，修复旧硬编码 7 模块与后端不一致）+ 结果复制；
 * 兑换台账（核销记录，q 过滤）。
 */

import React, { useCallback, useEffect, useState } from 'react';
import { Ticket, Receipt, Search, RefreshCw, Loader2, Copy, CheckCircle2 } from 'lucide-react';
import {
  useAdminToken, adminFetch, box, boxStyle, inputCls, btnCls,
  type RedemptionRow,
} from './shared';
import { useModuleLabels } from '../panels/ModuleGate.tsx';

/** 出码模块静态目录（与后端 LICENSE_MODULES 对齐）：9 细分子模块 + 2 家族大包 */
const GRANT_MODULE_IDS = [
  'bazi', 'ziwei', 'qizheng', 'shenshu',
  'fs_yang', 'fs_yin', 'fs_tools',
  'fengshui', 'mingli',
] as const;

/** D2 次数码快捷档位（可自定义输入覆盖） */
const QUOTA_PRESETS = [10, 50, 100];

const CodesTab: React.FC = () => {
  const token = useAdminToken();
  // G41 模块显示名称（服务端 content.moduleLabels 优先，缺省回退内置）
  const labels = useModuleLabels();
  const [genModules, setGenModules] = useState<string[]>(['fengshui']);
  const [genDays, setGenDays] = useState(30);
  const [genCount, setGenCount] = useState(50);
  const [genType, setGenType] = useState<'days' | 'quota'>('days');
  const [genQuota, setGenQuota] = useState(100);
  const [codes, setCodes] = useState<string[]>([]);
  const [copied, setCopied] = useState(false);
  const [redemptions, setRedemptions] = useState<RedemptionRow[]>([]);
  const [q, setQ] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const wrap = useCallback(async (fn: () => Promise<void>, okText?: string) => {
    setBusy(true); setMsg(null);
    try { await fn(); if (okText) setMsg({ ok: true, text: okText }); }
    catch (e) { setMsg({ ok: false, text: e instanceof Error ? e.message : '操作失败' }); }
    finally { setBusy(false); }
  }, []);

  const loadRedemptions = useCallback(() => wrap(async () => {
    const b = await adminFetch(`/api/admin/redemptions${q.trim() ? `?q=${encodeURIComponent(q.trim())}` : ''}`, token);
    setRedemptions(b.redemptions ?? []);
  }), [token, q, wrap]);

  useEffect(() => { void loadRedemptions(); }, [loadRedemptions]);

  const toggleGenModule = useCallback((id: string) => {
    setGenModules(prev => prev.includes(id) ? prev.filter(m => m !== id) : [...prev, id]);
  }, []);

  const doGenerate = useCallback(() => wrap(async () => {
    if (genModules.length === 0) return;
    const b = await adminFetch('/api/admin/generate-codes', token, {
      method: 'POST',
      body: JSON.stringify({
        modules: genModules,
        // D2 双轨：类型二选一（未选类型的字段序列化后不存在）
        days: genType === 'days' ? genDays : undefined,
        quota: genType === 'quota' ? genQuota : undefined,
        count: genCount,
      }),
    });
    setCodes(b.codes ?? []);
    setCopied(false);
  }, `已生成 ${genCount} 个兑换码`), [token, genModules, genDays, genCount, genType, genQuota, wrap]);

  const copyAll = useCallback(async () => {
    try {
      await navigator.clipboard.writeText(codes.join('\n'));
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      // 剪贴板不可用（非 https/权限）：提示手动选择
      setMsg({ ok: false, text: '复制失败，请手动全选下方文本复制' });
    }
  }, [codes]);

  return (
    <div className="space-y-3">
      {msg && <div className={`text-xs ${msg.ok ? 'text-green-400' : 'text-red-400'}`}>{msg.text}</div>}

      {/* 批量生成 */}
      <div className={box} style={boxStyle}>
        <div className="flex items-center gap-1.5 text-xs font-medium text-slate-200">
          <Ticket className="w-3.5 h-3.5 text-amber-400" /> 批量生成兑换码
        </div>
        <div className="space-y-2">
          <div className="flex flex-wrap gap-1.5">
            {GRANT_MODULE_IDS.map(id => {
              const checked = genModules.includes(id);
              return (
                <label
                  key={id}
                  className={`inline-flex items-center gap-1.5 px-2 py-1 rounded-lg border cursor-pointer text-[11px] select-none ${
                    checked ? 'bg-amber-500/20 border-amber-500/60 text-amber-200' : 'border-theme/60 text-slate-400 hover:border-amber-500/40'
                  }`}
                >
                  <input type="checkbox" className="hidden" checked={checked} onChange={() => toggleGenModule(id)} />
                  {labels[id] ?? id}（{id}）
                </label>
              );
            })}
          </div>
          <div className="flex flex-wrap gap-2 items-center">
            {/* D2 类型切换：时间码（天数）/ 次数码（次数）二选一 */}
            <div className="flex rounded-lg border border-theme/60 overflow-hidden">
              <button
                onClick={() => setGenType('days')}
                className={`px-2.5 py-1.5 text-[11px] cursor-pointer ${genType === 'days' ? 'bg-amber-500/20 text-amber-200' : 'text-slate-400 hover:text-slate-200'}`}
              >
                时间码
              </button>
              <button
                onClick={() => setGenType('quota')}
                className={`px-2.5 py-1.5 text-[11px] cursor-pointer ${genType === 'quota' ? 'bg-amber-500/20 text-amber-200' : 'text-slate-400 hover:text-slate-200'}`}
              >
                次数码
              </button>
            </div>
            {genType === 'days' ? (
              <>
                <input type="number" min={1} max={3650} value={genDays} onChange={e => setGenDays(+e.target.value)} className={`${inputCls} w-20`} title="天数" />
                <span className="text-[10px] text-slate-500">天（缺省 30）</span>
              </>
            ) : (
              <>
                {QUOTA_PRESETS.map(p => (
                  <button
                    key={p}
                    onClick={() => setGenQuota(p)}
                    className={`px-2 py-1 rounded-lg border text-[11px] cursor-pointer ${genQuota === p ? 'bg-amber-500/20 border-amber-500/60 text-amber-200' : 'border-theme/60 text-slate-400 hover:border-amber-500/40'}`}
                  >
                    {p}
                  </button>
                ))}
                <input type="number" min={1} max={100000} value={genQuota} onChange={e => setGenQuota(+e.target.value)} className={`${inputCls} w-24`} title="自定义次数（1-100000）" />
                <span className="text-[10px] text-slate-500">次（≤100000）</span>
              </>
            )}
            <input type="number" min={1} max={1000} value={genCount} onChange={e => setGenCount(+e.target.value)} className={`${inputCls} w-24`} title="数量" />
            <span className="text-[10px] text-slate-500">个（≤1000）</span>
            <button onClick={doGenerate} disabled={busy || genModules.length === 0} className={btnCls}>
              {busy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Ticket className="w-3.5 h-3.5" />} 生成
            </button>
            {codes.length > 0 && (
              <button onClick={copyAll} className={btnCls}>
                {copied ? <CheckCircle2 className="w-3.5 h-3.5 text-green-300" /> : <Copy className="w-3.5 h-3.5" />}
                {copied ? '已复制' : '全部复制'}
              </button>
            )}
          </div>
        </div>
        {codes.length > 0 && (
          <textarea
            readOnly
            value={codes.join('\n')}
            rows={Math.min(8, codes.length)}
            className={`${inputCls} w-full font-mono text-[10px] leading-relaxed`}
          />
        )}
        <p className="text-[10px] text-slate-500">
          每码解锁全部勾选模块（组合码，一码多模块）；已签名（与核销侧同密钥），可直接导出至兑换码平台寄售；核销前不入库。
          时间码按天计、次数码按次计（二选一，缺省时间码 30 天）。
        </p>
      </div>

      {/* 兑换台账 */}
      <div className={box} style={boxStyle}>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-1.5 text-xs font-medium text-slate-200">
            <Receipt className="w-3.5 h-3.5 text-amber-400" /> 兑换台账
          </div>
          <div className="flex gap-2 items-center">
            <div className="relative">
              <Search className="w-3.5 h-3.5 absolute left-2 top-1/2 -translate-y-1/2 text-slate-500" />
              <input
                value={q}
                onChange={e => setQ(e.target.value)}
                onKeyDown={e => e.key === 'Enter' && void loadRedemptions()}
                placeholder="设备ID/账号标识"
                className={`${inputCls} pl-7 w-56`}
              />
            </div>
            <button onClick={loadRedemptions} disabled={busy} className={btnCls}>
              {busy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <RefreshCw className="w-3.5 h-3.5" />} 刷新
            </button>
          </div>
        </div>
        {redemptions.length === 0 ? (
          <div className="text-[11px] text-slate-500">暂无核销记录。</div>
        ) : (
          <div className="max-h-72 overflow-y-auto">
            <table className="w-full text-[11px]">
              <thead>
                <tr className="text-slate-500 border-b border-theme/50 text-left">
                  <th className="py-1 pr-2 font-normal">时间</th>
                  <th className="py-1 pr-2 font-normal">类型</th>
                  <th className="py-1 pr-2 font-normal">模块</th>
                  <th className="py-1 pr-2 font-normal">期限</th>
                  <th className="py-1 pr-2 font-normal">目标（设备/账号）</th>
                  <th className="py-1 font-normal">兑换码</th>
                </tr>
              </thead>
              <tbody>
                {redemptions.map((r, i) => (
                  <tr key={`${r.code}_${i}`} className="text-slate-300 border-b border-theme/30">
                    <td className="py-1 pr-2 text-slate-500 whitespace-nowrap">{new Date(r.redeemedAt).toLocaleString('zh-CN', { hour12: false })}</td>
                    <td className="py-1 pr-2">
                      {r.quota != null ? (
                        <span className="px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-300">N</span>
                      ) : (
                        <span className="px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-300">D</span>
                      )}
                    </td>
                    <td className="py-1 pr-2 text-amber-300">{(r.modules ?? [r.module]).map(m => labels[m] ?? m).join(' + ')}</td>
                    <td className="py-1 pr-2">{r.quota != null ? `${r.quota} 次` : `${r.days} 天`}</td>
                    <td className="py-1 pr-2 text-slate-400 truncate max-w-[140px]">{r.userName || r.userId || r.deviceId}</td>
                    <td className="py-1 font-mono text-slate-400 truncate max-w-[160px]">{r.code}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};

export default CodesTab;
