/**
 * 登录公告弹窗（用户登录/进入平台即展示一次）
 *
 * 数据源：/api/content/announcement{,-title,-enabled,-ver}（后台 SettingsTab 登录公告卡编辑）。
 * 去重策略：localStorage 记住已读版本号（announcement-ver），版本号变化才重新弹出。
 * 关闭即视为已读；停用（-enabled 非 'on'）或内容为空时不弹（零侵入）。
 */
import React, { useEffect, useState } from 'react';
import { Megaphone, X } from 'lucide-react';

const SEEN_KEY = 'xmsy_announcement_seen_ver';
// B1762：公告四端点缓存（运行日志审计 20260925/26：App 每次挂载 4 请求 ×2 轮，日 360+ 次）
// sessionStorage TTL 缓存：5 分钟内重复挂载零请求；写失败静默降级为原直拉
const ANN_CACHE_KEY = 'xmsy_announcement_cache';
const ANN_CACHE_TTL_MS = 5 * 60 * 1000;

interface AnnouncementQuad { enabled: boolean; title: string; body: string; ver: string }

/** 命中包装：区分「缓存了 null 结果」与「未命中」 */
function readAnnCache(): { hit: true; data: AnnouncementQuad | null } | { hit: false } {
  try {
    const raw = sessionStorage.getItem(ANN_CACHE_KEY);
    if (!raw) return { hit: false };
    const j = JSON.parse(raw) as { ts: number; data: AnnouncementQuad | null };
    if (typeof j.ts !== 'number' || Date.now() - j.ts > ANN_CACHE_TTL_MS) return { hit: false };
    return { hit: true, data: j.data };
  } catch {
    return { hit: false };
  }
}

function writeAnnCache(data: AnnouncementQuad | null): void {
  try {
    sessionStorage.setItem(ANN_CACHE_KEY, JSON.stringify({ ts: Date.now(), data }));
  } catch {
    // 隐私模式/配额：静默降级
  }
}

/** 并行拉取公告四元组；任一失败按缺省回退；B1762 起带 TTL 缓存 */
export async function fetchAnnouncement(force = false): Promise<AnnouncementQuad | null> {
  if (!force) {
    const cached = readAnnCache();
    if (cached.hit) return cached.data;
  }
  const get = async (key: string): Promise<string> => {
    try {
      const r = await fetch(`/api/content/${key}`);
      if (!r.ok) return '';
      const j = await r.json();
      return typeof j.html === 'string' ? j.html : '';
    } catch {
      return '';
    }
  };
  // B1866：优先走四元组合并端点（1 req 替代 4 req）；失败回退逐键
  try {
    const qr = await fetch('/api/content/announcement-quad');
    if (qr.ok) {
      const qj = await qr.json();
      if (qj && typeof qj === 'object' && 'body' in qj) {
        const q = qj as { body: string; title: string; enabled: string; ver: string };
        const result = !String(q.body ?? '').trim() || q.enabled !== 'on' ? null
          : { enabled: true, title: q.title || '平台公告', body: q.body, ver: q.ver || q.body.length.toString() };
        writeAnnCache(result);
        return result;
      }
    }
  } catch { /* 合并端点失败回退逐键 */ }
  const [body, title, enabled, ver] = await Promise.all([
    get('announcement'), get('announcement-title'), get('announcement-enabled'),
    get('announcement-ver'),
  ]);
  const result = !body.trim() || enabled !== 'on' ? null
    : { enabled: true, title: title || '平台公告', body, ver: ver || body.length.toString() };
  writeAnnCache(result);
  return result;
}

export default function AnnouncementModal() {
  const [ann, setAnn] = useState<{ title: string; body: string; ver: string } | null>(null);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      const a = await fetchAnnouncement();
      if (cancelled || !a) return;
      let seen = '';
      try { seen = localStorage.getItem(SEEN_KEY) ?? ''; } catch { /* 隐私模式忽略 */ }
      if (seen !== a.ver) setAnn({ title: a.title, body: a.body, ver: a.ver });
    })();
    return () => { cancelled = true; };
  }, []);

  const dismiss = () => {
    if (ann) {
      try { localStorage.setItem(SEEN_KEY, ann.ver); } catch { /* 隐私模式忽略 */ }
    }
    setAnn(null);
  };

  if (!ann) return null;

  return (
    <div className="fixed inset-0 z-[1900] flex items-center justify-center bg-black/60 backdrop-blur-sm" onClick={dismiss}>
      <div
        className="w-[520px] max-w-[92vw] max-h-[75vh] overflow-auto rounded-xl border border-slate-700 bg-[#0d1225] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-label={ann.title}
      >
        <div className="flex items-center justify-between px-4 py-3 border-b border-slate-800">
          <div className="flex items-center gap-2 text-sm font-semibold text-slate-100">
            <Megaphone className="w-4 h-4 text-sky-400" />
            {ann.title}
          </div>
          <button onClick={dismiss} className="text-slate-500 hover:text-slate-300 cursor-pointer" aria-label="关闭公告">
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="p-4">
          {/* 后台编辑的 HTML 富文本（config.json content 区，管理员输入可信） */}
          <div
            className="prose prose-invert prose-sm max-w-none text-slate-300 text-xs leading-relaxed [&_p]:mb-2"
            dangerouslySetInnerHTML={{ __html: ann.body }}
          />
        </div>
        <div className="px-4 pb-4 flex justify-end">
          <button
            type="button"
            onClick={dismiss}
            className="px-4 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-xs font-semibold transition-colors cursor-pointer"
          >
              我知道了
          </button>
        </div>
      </div>
    </div>
  );
}
