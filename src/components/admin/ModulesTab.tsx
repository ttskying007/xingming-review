/**
 * R10 后台管理 — 前台模块管理 Tab
 *
 * 模块目录表（中文名/ID/家族/挂载路径）+ 上线/下线开关。
 * 下线语义：enforce 开启时后端拦截（403 维护中）+ 前端 ModuleGate 显示维护卡。
 */

import React, { useCallback, useEffect, useState } from 'react';
import { Boxes, RefreshCw, Loader2, Power, PowerOff, Languages, RotateCcw, Eye, EyeOff } from 'lucide-react';
import {
  useAdminToken, adminFetch, box, boxStyle, btnCls, dangerBtnCls, inputCls, type ModuleView,
} from './shared';

/** 前台功能模块行（非授权面板：仅显示/隐藏） */
interface PanelView { id: string; label: string; group: string; hidden: boolean }
import {
  parseModuleLabels, applyModuleLabels, MODULE_LABELS_CONTENT_KEY,
  type ModuleLabelEntry, type ModuleLabelMap,
} from '../../services/module_labels.ts';

const ModulesTab: React.FC = () => {
  const token = useAdminToken();
  const [modules, setModules] = useState<ModuleView[]>([]);
  const [panels, setPanels] = useState<PanelView[]>([]);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  // G41 模块文案编辑草稿（moduleId → {label,desc,hint}；空字段=沿用内置/不展示）
  const [labelDraft, setLabelDraft] = useState<ModuleLabelMap>({});

  const wrap = useCallback(async (fn: () => Promise<void>, okText?: string) => {
    setBusy(true); setMsg(null);
    try { await fn(); if (okText) setMsg({ ok: true, text: okText }); }
    catch (e) { setMsg({ ok: false, text: e instanceof Error ? e.message : '操作失败' }); }
    finally { setBusy(false); }
  }, []);

  const load = useCallback(() => wrap(async () => {
    const b = await adminFetch('/api/admin/modules', token);
    setModules(b.modules ?? []);
    // 前台功能模块（奇门/六爻/合婚/剖腹产等非授权面板）
    const pb = await adminFetch('/api/admin/panels', token);
    setPanels(pb.panels ?? []);
    // G41 同步拉取已存文案（content.moduleLabels），初始化编辑草稿
    const c = await adminFetch('/api/admin/content', token);
    const raw = (c.content ?? {})[MODULE_LABELS_CONTENT_KEY];
    setLabelDraft(parseModuleLabels(typeof raw === 'string' ? raw : null) ?? {});
  }), [token, wrap]);

  useEffect(() => { void load(); }, [load]);

  // G41 保存模块文案：清理空字段 → 落库 content.moduleLabels（全空=空串删除 key）→ 前台广播即时生效
  const saveLabels = () => {
    const clean: ModuleLabelMap = {};
    for (const [id, e] of Object.entries(labelDraft)) {
      const entry: ModuleLabelEntry = {};
      if (e.label?.trim()) entry.label = e.label.trim();
      if (e.desc?.trim()) entry.desc = e.desc.trim();
      if (e.hint?.trim()) entry.hint = e.hint.trim();
      if (Object.keys(entry).length > 0) clean[id] = entry;
    }
    void wrap(async () => {
      await adminFetch('/api/admin/content', token, {
        method: 'PUT',
        body: JSON.stringify({
          key: MODULE_LABELS_CONTENT_KEY,
          value: Object.keys(clean).length > 0 ? JSON.stringify(clean) : '',
        }),
      });
      applyModuleLabels(clean); // 前台面板监听事件后即时重读
    }, Object.keys(clean).length > 0 ? '模块文案已保存，前台即时生效' : '模块文案已清空（恢复内置默认）');
  };

  // G41 单字段编辑（全空条目自动移除，保持存储干净）
  const editField = (id: string, field: 'label' | 'desc' | 'hint') => (value: string) => {
    setLabelDraft(prev => {
      const next = { ...prev, [id]: { ...(prev[id] ?? {}), [field]: value } };
      const e = next[id]!;
      if (!e.label?.trim() && !e.desc?.trim() && !e.hint?.trim()) delete next[id];
      return next;
    });
  };

  const doToggle = useCallback((m: ModuleView, enabled: boolean) => {
    if (!window.confirm(`确定${enabled ? '恢复上线' : '下线'}「${m.label}」？\n下线后：前台显示维护中；enforce 开启时相关 API 全部拦截。`)) return;
    void wrap(async () => {
      await adminFetch('/api/admin/modules/toggle', token, {
        method: 'POST',
        body: JSON.stringify({ module: m.id, enabled }),
      });
      await load();
    }, `「${m.label}」已${enabled ? '上线' : '下线'}`);
  }, [token, wrap, load]);

  // 前台功能面板 显示/隐藏（与授权模块共用 visibility 接口）
  const doSetPanelHidden = useCallback((p: PanelView, hidden: boolean) => {
    void wrap(async () => {
      await adminFetch('/api/admin/modules/visibility', token, {
        method: 'POST',
        body: JSON.stringify({ module: p.id, hidden }),
      });
      await load();
    }, `「${p.label}」已${hidden ? '从前台隐藏' : '在前台显示'}`);
  }, [token, wrap, load]);

  // 前台显示/隐藏（独立于上下线：隐藏仅控侧边栏可见性，功能不受影响）
  const doSetHidden = useCallback((m: ModuleView, hidden: boolean) => {
    void wrap(async () => {
      await adminFetch('/api/admin/modules/visibility', token, {
        method: 'POST',
        body: JSON.stringify({ module: m.id, hidden }),
      });
      await load();
    }, `「${m.label}」已${hidden ? '从前台隐藏' : '在前台显示'}`);
  }, [token, wrap, load]);

  return (
    <div className="space-y-3">
      {msg && <div className={`text-xs ${msg.ok ? 'text-green-400' : 'text-red-400'}`}>{msg.text}</div>}

      <div className={box} style={boxStyle}>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-1.5 text-xs font-medium text-slate-200">
            <Boxes className="w-3.5 h-3.5 text-amber-400" /> 前台模块目录（{modules.length}）
          </div>
          <button onClick={load} disabled={busy} className={btnCls}>
            {busy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <RefreshCw className="w-3.5 h-3.5" />} 刷新
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-[11px]">
            <thead>
              <tr className="text-slate-500 border-b border-theme/50 text-left">
                <th className="py-1.5 pr-2 font-normal">模块</th>
                <th className="py-1.5 pr-2 font-normal">ID</th>
                <th className="py-1.5 pr-2 font-normal">家族展开</th>
                <th className="py-1.5 pr-2 font-normal">服务端挂载</th>
                <th className="py-1.5 font-normal">状态</th>
              </tr>
            </thead>
            <tbody>
              {modules.map(m => (
                <tr key={m.id} className="text-slate-300 border-b border-theme/30 align-top">
                  <td className="py-1.5 pr-2 font-medium">{m.label}</td>
                  <td className="py-1.5 pr-2 font-mono text-slate-400">{m.id}</td>
                  <td className="py-1.5 pr-2 text-slate-400">
                    {m.family.length > 0 ? m.family.join('、') : '—'}
                  </td>
                  <td className="py-1.5 pr-2 text-slate-400">
                    <div className="space-y-0.5">
                      {m.mounts.map(p => <div key={p} className="font-mono text-[10px]">{p}</div>)}
                      {m.mounts.length === 0 && <div className="text-[10px]">（家族包，聚合子模块）</div>}
                    </div>
                  </td>
                  <td className="py-1.5">
                    {m.enabled ? (
                      <button onClick={() => void doToggle(m, false)} disabled={busy} className={dangerBtnCls}>
                        <PowerOff className="w-3 h-3" /> 下线
                      </button>
                    ) : (
                      <button onClick={() => void doToggle(m, true)} disabled={busy} className={btnCls}>
                        <Power className="w-3 h-3" /> 上线
                      </button>
                    )}
                    {!m.enabled && <div className="text-[11px] text-red-400 mt-1">维护中</div>}
                  </td>
                  <td className="py-1.5">
                    {m.hidden ? (
                      <button onClick={() => void doSetHidden(m, false)} disabled={busy} className={btnCls} title="模块正常，但侧边栏不显示入口；直接访问仍可用">
                        <Eye className="w-3 h-3" /> 显示
                      </button>
                    ) : (
                      <button onClick={() => void doSetHidden(m, true)} disabled={busy} className={btnCls} title="从侧边栏隐藏该模块入口（功能与授权不受影响）">
                        <EyeOff className="w-3 h-3" /> 隐藏
                      </button>
                    )}
                    {m.hidden && <div className="text-[11px] text-slate-500 mt-1">已隐藏</div>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="text-[10px] text-slate-500">
          模块目录为静态权威清单（LICENSE_MODULES）；启停开关落库 moduleFlags，前台 /api/auth/status 实时下发。
          「下线」= 模块维护中（enforce 时 API 拦截）；「隐藏」= 仅从侧边栏隐藏入口，功能不受影响。
        </p>
      </div>

      {/* 前台功能模块（非授权面板：仅显示/隐藏） */}
      <div className={box} style={boxStyle}>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-1.5 text-xs font-medium text-slate-200">
            <Boxes className="w-3.5 h-3.5 text-sky-400" /> 前台功能模块（{panels.length}）
          </div>
          <span className="text-[10px] text-slate-500">独立功能面板，仅支持 显示/隐藏</span>
        </div>
        <div className="grid grid-cols-2 md:grid-cols-3 gap-1.5 mt-2">
          {panels.map(p => (
            <div key={p.id} className={`flex items-center gap-1.5 rounded-lg border px-2 py-1.5 ${p.hidden ? 'border-slate-800 bg-slate-900/40' : 'border-slate-700/60 bg-slate-900/60'}`}>
              <span className="text-[11px] text-slate-200 flex-1 truncate" title={`${p.label}（${p.id}）`}>
                {p.label}
                <span className="text-[11px] text-slate-500 ml-1">{p.group}</span>
              </span>
              {p.hidden ? (
                <button onClick={() => void doSetPanelHidden(p, false)} disabled={busy} className={btnCls} title="在侧边栏重新显示">
                  <Eye className="w-3 h-3" /> 显示
                </button>
              ) : (
                <button onClick={() => void doSetPanelHidden(p, true)} disabled={busy} className={btnCls} title="从侧边栏隐藏该入口">
                  <EyeOff className="w-3 h-3" /> 隐藏
                </button>
              )}
            </div>
          ))}
        </div>
        <p className="text-[10px] text-slate-500 mt-1.5">
          这些为非授权体系的前台功能面板；隐藏后侧边栏不再显示入口，直接访问仍可用。授权模块的启停见上表。
        </p>
      </div>

      {/* G41 模块文案编辑：显示名称/简介/提示语 → 落库 content.moduleLabels，前台面板优先读取 */}
      <div className={box} style={boxStyle}>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-1.5 text-xs font-medium text-slate-200">
            <Languages className="w-3.5 h-3.5 text-amber-400" /> 模块文案（显示名称/简介/提示语）
          </div>
          <button onClick={saveLabels} disabled={busy} className={btnCls}>
            {busy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : null} 保存文案（前台即时生效）
          </button>
        </div>
        <p className="text-[10px] text-slate-500">
          落库 config.json content.moduleLabels；前台各面板标题/说明优先读取，缺省回退内置文案（不改变计算调用）。
          留空字段不覆盖内置；全部留空 = 恢复内置默认。
        </p>
        <div className="overflow-x-auto">
          <table className="w-full text-[11px]">
            <thead>
              <tr className="text-slate-500 border-b border-theme/50 text-left">
                <th className="py-1.5 pr-2 font-normal">模块</th>
                <th className="py-1.5 pr-2 font-normal">显示名称（label）</th>
                <th className="py-1.5 pr-2 font-normal">简介（desc，锁定卡展示）</th>
                <th className="py-1.5 pr-2 font-normal">提示语（hint，预留）</th>
                <th className="py-1.5 font-normal">恢复默认</th>
              </tr>
            </thead>
            <tbody>
              {modules.map(m => {
                const d = labelDraft[m.id] ?? {};
                const hasDraft = !!(d.label?.trim() || d.desc?.trim() || d.hint?.trim());
                return (
                  <tr key={m.id} className="text-slate-300 border-b border-theme/30 align-top">
                    <td className="py-1.5 pr-2 font-medium whitespace-nowrap">{m.label}</td>
                    <td className="py-1.5 pr-2">
                      <input
                        value={d.label ?? ''}
                        onChange={e => editField(m.id, 'label')(e.target.value)}
                        placeholder={m.label}
                        className={inputCls + ' w-full'}
                      />
                    </td>
                    <td className="py-1.5 pr-2">
                      <input
                        value={d.desc ?? ''}
                        onChange={e => editField(m.id, 'desc')(e.target.value)}
                        placeholder="模块一句话简介"
                        className={inputCls + ' w-full'}
                      />
                    </td>
                    <td className="py-1.5 pr-2">
                      <input
                        value={d.hint ?? ''}
                        onChange={e => editField(m.id, 'hint')(e.target.value)}
                        placeholder="预留：面板提示语"
                        className={inputCls + ' w-full'}
                      />
                    </td>
                    <td className="py-1.5">
                      {hasDraft ? (
                        <button
                          onClick={() => setLabelDraft(prev => {
                            const next = { ...prev };
                            delete next[m.id];
                            return next;
                          })}
                          disabled={busy}
                          className={btnCls}
                        >
                          <RotateCcw className="w-3 h-3" /> 恢复
                        </button>
                      ) : (
                        <span className="text-[10px] text-slate-600 whitespace-nowrap">内置默认</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

export default ModulesTab;
