/*
 * R10 后台管理 — 缓存与存储 Tab
 *
 * 分类汇总区（需求⑥ Task 1.5）：服务端业务分类（引擎推算/基础命盘/审计快照/风水/地图数据）
 * 与浏览器分类（6 类：分析/基础命盘/风水四模块/报告/审计/其他 + 地图数据独立区块）两端并排，附地图数据缓存策略说明。
 * 四区块：磁盘缓存（geo/tile/dem，可枚举/删除/清空/清扫）/ 内存 TTL 缓存
 * （server.ts 注册 3 条，可枚举/详情/删除/清空）/ 数据文件（只读 7 项，可查看内容）/
 * 计数器（只读 1 项）。端点契约对齐 server/routes/admin.ts /api/admin/cache/*。
 */

import React, { useCallback, useEffect, useState } from 'react';
import { RefreshCw, Trash2, Eye, FileText, X, Boxes } from 'lucide-react';
import { adminFetch, useAdminToken, box, boxStyle, btnCls, dangerBtnCls } from './shared';
import { cacheManager } from '../../utils/cache_service';

// ─── 类型（对齐 /api/admin/cache/* 返回结构） ───

interface CacheMemSection { id: string; label: string; max: number; ttlMs: number; entries: number; }
interface CacheDiskSection { id: string; label: string; ttlMs: number | null; files: number; bytes: number; extras?: Record<string, string | number>; }
interface CacheDataSection { id: string; label: string; files: number; bytes: number; }
interface CacheCounterSection { id: string; label: string; count: number; }
interface CacheCategory { id: string; label: string; kind: 'mem' | 'disk' | 'mixed'; count: number; bytes: number | null; ttlMs: number | null; max: number | null; members: string[]; desc: string; }
interface CacheOverview {
  mem: CacheMemSection[];
  disk: CacheDiskSection[];
  data: CacheDataSection[];
  counter: CacheCounterSection[];
  categories: CacheCategory[];
}

// ─── 浏览器缓存分类（对齐 cache_service.getCacheOverview） ───
interface BrowserCategory { id: string; label: string; count: number; sizeBytes: number; ttlLabel: string; note: string; }
interface BrowserCacheOverview {
  memory: { total: number; max: number; ttlLabel: string; categories: BrowserCategory[] };
  persistent: { total: number; categories: BrowserCategory[] };
  mapData: { demEntries: number | null; fsOsmEntries: number; ttlLabel: string; note: string };
  storageEstimate: { usage: number; quota: number } | null;
}
interface CacheEntry { key: string; bytes?: number; mtimeMs?: number; ageMs?: number; }
/** 详情统一形态：disk 仅元数据；mem 含内容摘要；data 为文件内容（无 kind）；失败 ok=false */
interface EntryDetail {
  ok: boolean;
  kind?: 'disk' | 'mem';
  meta?: CacheEntry;
  content?: string;
  bytes?: number;
  totalLines?: number;
  truncated?: boolean;
  error?: string;
}

// ─── 格式化工具（zh-CN 24h 制） ───

function fmtBytes(n?: number): string {
  if (n === undefined || Number.isNaN(n)) return '—';
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  return `${(n / 1024 / 1024).toFixed(2)} MB`;
}

function fmtTtl(ms: number | null | undefined): string {
  if (ms === null || ms === undefined) return '—';
  if (ms < 60_000) return `${Math.round(ms / 1000)} 秒`;
  if (ms < 3_600_000) return `${Math.round(ms / 60_000)} 分钟`;
  if (ms < 86_400_000) return `${Math.round(ms / 3_600_000)} 小时`;
  return `${Math.round(ms / 86_400_000)} 天`;
}

function fmtAge(ms?: number): string {
  if (ms === undefined) return '—';
  if (ms < 60_000) return `${Math.max(0, Math.round(ms / 1000))} 秒前`;
  if (ms < 3_600_000) return `${Math.round(ms / 60_000)} 分钟前`;
  if (ms < 86_400_000) return `${Math.round(ms / 3_600_000)} 小时前`;
  return `${Math.round(ms / 86_400_000)} 天前`;
}

function fmtDate(ms?: number): string {
  if (ms === undefined) return '—';
  return new Date(ms).toLocaleString('zh-CN', { hour12: false });
}

// ─── 通用卡片 ───

function SectionCard({ title, sub, actions, children }: {
  title: string;
  sub?: string;
  actions?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <div className={box} style={boxStyle}>
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div>
          <div className="text-xs font-bold text-amber-300">{title}</div>
          {sub && <div className="text-[10px] text-slate-500 mt-0.5">{sub}</div>}
        </div>
        {actions && <div className="flex items-center gap-1.5">{actions}</div>}
      </div>
      {children}
    </div>
  );
}

// ─── 磁盘缓存区（geo/tile/dem） ───

function DiskSection({ s, entries, onLoad, onView, onDelete, onClear, onSweep }: {
  s: CacheDiskSection;
  entries?: CacheEntry[];
  onLoad: () => void;
  onView: (key: string) => void;
  onDelete: (key: string) => void;
  onClear: () => void;
  onSweep: () => void;
}) {
  return (
    <SectionCard
      title={s.label}
      sub={`${s.files} 个文件 · ${fmtBytes(s.bytes)} · TTL ${fmtTtl(s.ttlMs)}`}
      actions={
        <>
          <button className={btnCls} onClick={onLoad}>查看条目</button>
          <button className={btnCls} onClick={onSweep}>清扫过期</button>
          <button className={dangerBtnCls} onClick={onClear}>清空</button>
        </>
      }
    >
      {s.extras && (
        <div className="flex flex-wrap gap-1.5">
          {Object.entries(s.extras).map(([k, v]) => (
            <span key={k} className="px-2 py-0.5 rounded-md bg-theme-inset/60 border border-theme/60 text-[10px] text-slate-400">
              {k}: <span className="text-slate-200">{String(v)}</span>
            </span>
          ))}
        </div>
      )}
      {entries && (
        <div className="max-h-52 overflow-y-auto rounded-lg border border-theme/60">
          <table className="w-full text-left text-[11px]">
            <thead className="sticky top-0 bg-[#1a1a3a] text-slate-400">
              <tr>
                <th className="px-2 py-1.5 font-medium">键</th>
                <th className="px-2 py-1.5 font-medium">大小</th>
                <th className="px-2 py-1.5 font-medium">龄</th>
                <th className="px-2 py-1.5 font-medium w-20">操作</th>
              </tr>
            </thead>
            <tbody className="text-slate-300">
              {entries.length === 0 ? (
                <tr><td className="px-2 py-2 text-slate-500" colSpan={4}>无条目</td></tr>
              ) : entries.map(e => (
                <tr key={e.key} className="border-t border-theme/40">
                  <td className="px-2 py-1.5 truncate max-w-[220px]" title={e.key}>{e.key}</td>
                  <td className="px-2 py-1.5">{fmtBytes(e.bytes)}</td>
                  <td className="px-2 py-1.5">{fmtAge(e.ageMs)}</td>
                  <td className="px-2 py-1.5">
                    <div className="flex gap-1">
                      <button className="cursor-pointer text-slate-400 hover:text-amber-300" title="详情" onClick={() => onView(e.key)}><Eye className="w-3.5 h-3.5" /></button>
                      <button className="cursor-pointer text-slate-400 hover:text-red-400" title="删除" onClick={() => onDelete(e.key)}><Trash2 className="w-3.5 h-3.5" /></button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </SectionCard>
  );
}

// ─── 分类汇总区（需求⑥ Task 1.5：缓存数据归纳分类） ───

/** 服务端分类表：类别/条数/大小/有效期/说明 */
function ServerCategorySection({ categories }: { categories: CacheCategory[] }) {
  return (
    <SectionCard title='服务端缓存分类汇总' sub='进程内存 + 磁盘缓存按业务类别归纳（/api/admin/cache/overview）'>
      <table className='w-full text-left text-[11px]'>
        <thead>
          <tr className='text-slate-400'>
            <th className='px-2 py-1.5 font-medium'>类别</th>
            <th className='px-2 py-1.5 font-medium'>条数</th>
            <th className='px-2 py-1.5 font-medium'>大小</th>
            <th className='px-2 py-1.5 font-medium'>有效期</th>
            <th className='px-2 py-1.5 font-medium'>说明</th>
          </tr>
        </thead>
        <tbody className='text-slate-300'>
          {categories.map(cat => (
            <tr key={cat.id} className='border-t border-theme/40'>
              <td className='px-2 py-1.5'>
                <div className='font-medium text-amber-300'>{cat.label}</div>
                <div className='text-[10px] text-slate-500'>{cat.members.join(' / ') || '—'}</div>
              </td>
              <td className='px-2 py-1.5'>{cat.count}</td>
              <td className='px-2 py-1.5'>{fmtBytes(cat.bytes ?? undefined)}</td>
              <td className='px-2 py-1.5'>{fmtTtl(cat.ttlMs)}</td>
              <td className='px-2 py-1.5 text-slate-400'>{cat.desc}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </SectionCard>
  );
}

/** 浏览器分类表：内存层 + 持久层（IndexedDB xmsy_cache）按 key 前缀归纳 */
function BrowserCategorySection({ b }: { b: BrowserCacheOverview }) {
  return (
    <SectionCard title='浏览器缓存分类汇总' sub={'内存 ' + b.memory.total + '/' + b.memory.max + ' 条 · ' + b.memory.ttlLabel + '；持久 ' + b.persistent.total + ' 条（IndexedDB xmsy_cache，500 条上限）'}>
      <table className='w-full text-left text-[11px]'>
        <thead>
          <tr className='text-slate-400'>
            <th className='px-2 py-1.5 font-medium'>类别</th>
            <th className='px-2 py-1.5 font-medium'>条数（持久）</th>
            <th className='px-2 py-1.5 font-medium'>大小（估算）</th>
            <th className='px-2 py-1.5 font-medium'>有效期</th>
            <th className='px-2 py-1.5 font-medium'>key 说明</th>
          </tr>
        </thead>
        <tbody className='text-slate-300'>
          {b.persistent.categories.map(cat => (
            <tr key={cat.id} className='border-t border-theme/40'>
              <td className='px-2 py-1.5 font-medium text-amber-300'>{cat.label}</td>
              <td className='px-2 py-1.5'>{cat.count}</td>
              <td className='px-2 py-1.5'>{fmtBytes(cat.sizeBytes)}</td>
              <td className='px-2 py-1.5'>{cat.ttlLabel}</td>
              <td className='px-2 py-1.5 text-slate-400'>{cat.note}</td>
            </tr>
          ))}
          <tr className='border-t border-theme/40'>
            <td className='px-2 py-1.5'>地图数据（地形瓦片/地理要素）</td>
            <td className='px-2 py-1.5'>{'DEM ' + (b.mapData.demEntries ?? '—') + ' · fs_osm ' + b.mapData.fsOsmEntries}</td>
            <td className='px-2 py-1.5'>{b.mapData.ttlLabel}</td>
            <td className='px-2 py-1.5 text-slate-400'>{b.mapData.note}</td>
          </tr>
        </tbody>
      </table>
      {b.storageEstimate && (
        <div className='mt-1.5 text-[10px] text-slate-500'>
          {'浏览器存储占用：' + fmtBytes(b.storageEstimate.usage) + ' / ' + fmtBytes(b.storageEstimate.quota) + '（navigator.storage.estimate）'}
        </div>
      )}
    </SectionCard>
  );
}

/** 地图数据策略说明（需求⑥ 4：geo/tile/dem + 浏览器地形缓存的命中策略） */
function MapDataPolicyCard() {
  return (
    <SectionCard title='地图数据缓存策略' sub='服务端磁盘 + 浏览器地形瓦片汇总'>
      <ul className='text-[11px] text-slate-400 space-y-1 list-disc list-inside'>
        <li><span className='text-slate-200'>geo_cache（地理网格）</span>：geohash6 单元 JSON，24h TTL / 512MB 预算，定时 1h 清扫；命中率在磁盘区 extras 展示</li>
        <li><span className='text-slate-200'>tile_cache（地图瓦片）</span>：layer/z/x/y.png，24h TTL，定时 1h 清扫</li>
        <li><span className='text-slate-200'>dem_cache（高程）</span>：key = sha1(量化 bbox|分辨率|宽高)，30 天 TTL（bbox+resolution 键，服务端 /api/fengshui/terrain）</li>
        <li><span className='text-slate-200'>浏览器地形瓦片</span>：IndexedDB fengshui-dem-cache，30 天 TTL / 200MB 配额；地理要素 fs_osm_*（localStorage，24h）</li>
        <li><span className='text-slate-200'>代理响应缓存</span>：Overpass/高德查询 40 条 / 30 分钟（同 QL 秒回，single-flight 合并并发）</li>
      </ul>
    </SectionCard>
  );
}

// ─── 内存 TTL 缓存区 ───

function MemSection({ m, entries, onLoad, onView, onDelete, onClear }: {
  m: CacheMemSection;
  entries?: CacheEntry[];
  onLoad: () => void;
  onView: (key: string) => void;
  onDelete: (key: string) => void;
  onClear: () => void;
}) {
  return (
    <SectionCard
      title={m.label}
      sub={`${m.entries}/${m.max} 条 · TTL ${fmtTtl(m.ttlMs)}`}
      actions={
        <>
          <button className={btnCls} onClick={onLoad}>查看键</button>
          <button className={dangerBtnCls} onClick={onClear}>清空</button>
        </>
      }
    >
      {entries && (
        entries.length === 0 ? (
          <div className="text-[11px] text-slate-500">无条目</div>
        ) : (
          <div className="flex flex-wrap gap-1.5">
            {entries.map(e => (
              <div key={e.key} className="flex items-center gap-1 px-2 py-1 rounded-md bg-theme-inset/60 border border-theme/60 text-[10px] text-slate-300">
                <span className="truncate max-w-[180px]" title={e.key}>{e.key}</span>
                <button className="cursor-pointer text-slate-400 hover:text-amber-300" title="详情" onClick={() => onView(e.key)}><Eye className="w-3 h-3" /></button>
                <button className="cursor-pointer text-slate-400 hover:text-red-400" title="删除" onClick={() => onDelete(e.key)}><Trash2 className="w-3 h-3" /></button>
              </div>
            ))}
          </div>
        )
      )}
    </SectionCard>
  );
}

// ─── 数据文件区（只读） ───

function DataSection({ d, entries, onLoad, onView }: {
  d: CacheDataSection;
  entries?: CacheEntry[];
  onLoad: () => void;
  onView: (key: string) => void;
}) {
  return (
    <SectionCard
      title={d.label}
      sub={`${d.files} 个文件 · ${fmtBytes(d.bytes)} · 只读`}
      actions={<button className={btnCls} onClick={onLoad}>列出文件</button>}
    >
      {entries && (
        entries.length === 0 ? (
          <div className="text-[11px] text-slate-500">无文件</div>
        ) : (
          <div className="space-y-1">
            {entries.map(e => (
              <div key={e.key} className="flex items-center justify-between gap-2 px-2 py-1 rounded-md bg-theme-inset/60 border border-theme/60 text-[11px] text-slate-300">
                <span className="truncate" title={e.key}>{e.key}</span>
                <div className="flex items-center gap-2 shrink-0">
                  <span className="text-[10px] text-slate-500">{fmtBytes(e.bytes)} · {fmtAge(e.ageMs)}</span>
                  <button className="cursor-pointer text-slate-400 hover:text-amber-300 inline-flex items-center gap-1" onClick={() => onView(e.key)}>
                    <FileText className="w-3 h-3" /> 查看内容
                  </button>
                </div>
              </div>
            ))}
          </div>
        )
      )}
    </SectionCard>
  );
}

// ─── 主组件 ───

const CachesTab: React.FC = () => {
  const token = useAdminToken();
  const [overview, setOverview] = useState<CacheOverview | null>(null);
  const [browser, setBrowser] = useState<BrowserCacheOverview | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [entries, setEntries] = useState<Record<string, CacheEntry[]>>({});
  const [detail, setDetail] = useState<EntryDetail | null>(null);

  const wrap = useCallback(async (fn: () => Promise<void>, okText?: string) => {
    setBusy(true); setMsg(null);
    try { await fn(); if (okText) setMsg({ ok: true, text: okText }); }
    catch (e) { setMsg({ ok: false, text: e instanceof Error ? e.message : '操作失败' }); }
    finally { setBusy(false); }
  }, []);

  /** 静默刷新概览 + 已展开分区条目（写操作后调用；不设 busy，避免嵌套 wrap 互相清 msg） */
  const refreshOverview = useCallback(async () => {
    const o = await adminFetch('/api/admin/cache/overview', token);
    setOverview(o);
    const next: Record<string, CacheEntry[]> = {};
    for (const s of o.disk as CacheDiskSection[]) {
      if (entries[s.id] !== undefined) {
        const r = await adminFetch(`/api/admin/cache/entries?section=${encodeURIComponent(s.id)}&limit=100`, token);
        next[s.id] = r.entries;
      }
    }
    for (const s of o.mem as CacheMemSection[]) {
      if (entries[s.id] !== undefined) {
        const r = await adminFetch(`/api/admin/cache/entries?section=${encodeURIComponent(s.id)}&limit=100`, token);
        next[s.id] = r.entries;
      }
    }
    for (const s of o.data as CacheDataSection[]) {
      if (entries[s.id] !== undefined) {
        const r = await adminFetch(`/api/admin/cache/entries?section=${encodeURIComponent(s.id)}&limit=100`, token);
        next[s.id] = r.entries;
      }
    }
    setEntries(prev => ({ ...prev, ...next }));
  }, [token, entries]);

  const loadOverview = useCallback(() => wrap(async () => {
    const o = await adminFetch('/api/admin/cache/overview', token);
    setOverview(o);
    try {
      const b = await cacheManager.getCacheOverview();
      setBrowser(b);
    } catch { /* 浏览器缓存统计失败不阻断面板 */ }
  }), [token, wrap]);

  useEffect(() => { void loadOverview(); }, [loadOverview]);

  const loadEntries = useCallback((section: string) => wrap(async () => {
    const r = await adminFetch(`/api/admin/cache/entries?section=${encodeURIComponent(section)}&limit=100`, token);
    setEntries(prev => ({ ...prev, [section]: r.entries }));
  }), [token, wrap]);

  const viewDetail = useCallback(async (section: string, key: string) => {
    try {
      const b = await adminFetch(`/api/admin/cache/entry?section=${encodeURIComponent(section)}&key=${encodeURIComponent(key)}`, token);
      setDetail(b);
    } catch (e) { setMsg({ ok: false, text: e instanceof Error ? e.message : '读取详情失败' }); }
  }, [token]);

  const delEntry = useCallback((section: string, key: string) => wrap(async () => {
    const b = await adminFetch('/api/admin/cache/delete', token, {
      method: 'POST',
      body: JSON.stringify({ section, key }),
    });
    if (b.hit) setEntries(prev => ({ ...prev, [section]: (prev[section] ?? []).filter(e => e.key !== key) }));
    await refreshOverview();
    setMsg({ ok: true, text: b.hit ? `已删除「${key}」` : `条目「${key}」不存在` });
  }), [token, wrap, refreshOverview]);

  const clearSection = useCallback((section: string, label: string) => wrap(async () => {
    const b = await adminFetch('/api/admin/cache/clear', token, {
      method: 'POST',
      body: JSON.stringify({ section }),
    });
    await refreshOverview();
    setMsg({ ok: true, text: `${label} 已清空，移除 ${b.removed} 项` });
  }), [token, wrap, refreshOverview]);

  const sweepSection = useCallback((section: string, label: string) => wrap(async () => {
    const b = await adminFetch('/api/admin/cache/sweep', token, {
      method: 'POST',
      body: JSON.stringify({ section }),
    });
    await refreshOverview();
    setMsg({ ok: true, text: `${label} 清扫完成，移除 ${b.removed} 项` });
  }), [token, wrap, refreshOverview]);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2 text-slate-300">
          <Boxes className="w-4 h-4" />
          <span className="text-xs font-bold">缓存与存储</span>
          {busy && <RefreshCw className="w-3.5 h-3.5 animate-spin text-slate-400" />}
        </div>
        <button className={btnCls} onClick={() => void loadOverview()} disabled={busy}>
          <RefreshCw className="w-3 h-3" /> 刷新
        </button>
      </div>

      {msg && (
        <div className={`text-xs ${msg.ok ? 'text-green-400' : 'text-red-400'}`}>{msg.text}</div>
      )}

      {!overview ? (
        <div className="text-xs text-slate-500">加载中…</div>
      ) : (
        <>
          {/* 分类汇总区（需求⑥ Task 1.5：缓存数据归纳分类，服务端+浏览器两端并排） */}
          {overview.categories && overview.categories.length > 0 && (
            <div className='grid grid-cols-1 lg:grid-cols-2 gap-3'>
              <ServerCategorySection categories={overview.categories} />
              {browser && <BrowserCategorySection b={browser} />}
            </div>
          )}
          {browser && browser.mapData && <MapDataPolicyCard />}

          {/* 磁盘缓存区 */}
          <div className="space-y-3">
            {overview.disk.map(s => (
              <DiskSection
                key={s.id}
                s={s}
                entries={entries[s.id]}
                onLoad={() => void loadEntries(s.id)}
                onView={(key) => void viewDetail(s.id, key)}
                onDelete={(key) => { if (window.confirm(`删除缓存条目「${key}」？`)) void delEntry(s.id, key); }}
                onClear={() => { if (window.confirm(`清空「${s.label}」全部 ${s.files} 个文件？`)) void clearSection(s.id, s.label); }}
                onSweep={() => { if (window.confirm(`清扫「${s.label}」过期条目？`)) void sweepSection(s.id, s.label); }}
              />
            ))}
          </div>

          {/* 内存缓存区 */}
          <div className="space-y-3">
            {overview.mem.map(m => (
              <MemSection
                key={m.id}
                m={m}
                entries={entries[m.id]}
                onLoad={() => void loadEntries(m.id)}
                onView={(key) => void viewDetail(m.id, key)}
                onDelete={(key) => { if (window.confirm(`删除内存缓存「${key}」？`)) void delEntry(m.id, key); }}
                onClear={() => { if (window.confirm(`清空「${m.label}」全部内存条目？`)) void clearSection(m.id, m.label); }}
              />
            ))}
          </div>

          {/* 数据文件区（只读） */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {overview.data.map(d => (
              <DataSection
                key={d.id}
                d={d}
                entries={entries[d.id]}
                onLoad={() => void loadEntries(d.id)}
                onView={(key) => void viewDetail(d.id, key)}
              />
            ))}
          </div>

          {/* 计数器区（只读） */}
          {overview.counter.length > 0 && (
            <div className={box} style={boxStyle}>
              <div className="text-xs font-bold text-amber-300">计数器</div>
              <div className="flex flex-wrap gap-2">
                {overview.counter.map(c => (
                  <div key={c.id} className="rounded-lg bg-theme-inset/60 border border-theme/60 px-3 py-1.5">
                    <span className="text-[10px] text-slate-500">{c.label}</span>
                    <span className="ml-2 text-sm font-bold text-amber-300">{c.count}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </>
      )}

      {/* 详情弹层 */}
      {detail && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4" onClick={() => setDetail(null)}>
          <div className="w-full max-w-2xl rounded-xl" style={boxStyle} onClick={e => e.stopPropagation()}>
            <div className="flex items-center justify-between px-4 py-2 border-b border-theme/60">
              <span className="text-xs font-bold text-amber-300 truncate">{detail.meta?.key ?? '详情'}</span>
              <button className="cursor-pointer text-slate-400 hover:text-slate-200" onClick={() => setDetail(null)}>
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-4 max-h-[70vh] overflow-y-auto">
              {detail.ok && detail.kind === 'disk' && detail.meta ? (
                <pre className="text-[11px] text-slate-300 whitespace-pre-wrap">{`键：${detail.meta.key}
大小：${fmtBytes(detail.meta.bytes)}
修改时间：${fmtDate(detail.meta.mtimeMs)}
龄：${fmtAge(detail.meta.ageMs)}

（磁盘缓存仅元数据，文件内容存于磁盘）`}</pre>
              ) : detail.ok && detail.kind === 'mem' && detail.meta ? (
                <pre className="text-[11px] text-slate-300 whitespace-pre-wrap">{`键：${detail.meta.key}

${detail.content ?? ''}`}</pre>
              ) : detail.ok ? (
                <>
                  <div className="text-[10px] text-slate-500 mb-1">
                    大小 {fmtBytes(detail.bytes)} · 共 {detail.totalLines ?? '—'} 行
                    {detail.truncated ? '（仅显示尾部，已截断）' : ''}
                  </div>
                  <pre className="text-[11px] text-slate-300 whitespace-pre-wrap">{detail.content}</pre>
                </>
              ) : (
                <div className="text-xs text-red-400">{detail.error ?? '读取失败'}</div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default CachesTab;
