
import { ShieldCheck, Sun, Moon, BarChart3, Settings2, Activity, Clock, Key, Download, Upload, Save, FileJson, Sparkles, Phone, Database } from 'lucide-react';
import React, { useState, useEffect, useCallback, useRef } from 'react';
import EventInput from './components/EventInput.tsx';
import AnalysisPanel from './components/AnalysisPanel.tsx';
import { describeAiFailure, type FailureText } from './utils/ai_failure_text.ts';
import { capHistory } from './utils/history_store.ts';
import { resolveApiKey, saveUserApiKey } from './utils/api_key.ts';
import { RESUME_CACHE_PREFIX, pruneResumeCache, savedAtOf } from './utils/resume_cache.ts';
import { isDestinyMetaLike, isHistoryRecordLike, readEnumSafe, readJsonSafe, readTextSafe, sanitizeHistoryRecords } from './utils/local_json.ts';
/**
 * B5074 —— 图表库 `recharts`（~400KB）只在「有蜡烛图数据」时才需要，却随首屏一起下载。
 * 用 `React.lazy` 拆出独立 chunk（首屏再省 ~400KB）；无数据时连请求都不会发。
 * 注：**不能**再静态 `import LifeChart from …`（那样 recharts 会回到首屏 chunk）。
 */
const LifeChart = React.lazy(() => import('./components/LifeChart.tsx'));
import { LifeEvent, CandleData, AnalysisStatus, TimeFrame, HistoryRecord, DestinyMeta } from './types.ts';
import { generateLifeCandles, analyzeTechnicalTrendStream } from './services/geminiService.ts';
import { identifyKnowledge, KnowledgeCandidate } from './services/knowledgeService.ts';
import { profileChannelEnabled, profileDisabledResult } from './utils/profile_channel';   // B5104：配置缺失本地拦

const STORAGE_KEYS = { 
  INPUT: 'lifeKline_lastInput', 
  METADATA: 'lifeKline_metadata', 
  TIMEFRAME: 'lifeKline_timeFrame', 
  THEME: 'lifeKline_theme', 
  HISTORY: 'lifeKline_history_list' 
};

const DEFAULT_METADATA: DestinyMeta = { 
  gender: 'male', 
  firstLuckYear: 8, 
  marriageStatus: '已婚',
  relatives: [
    { id: '1', type: '父', zodiac: '鸡', notes: '' }, 
    { id: '2', type: '母', zodiac: '马', notes: '' }
  ],
  pillars: [
    { stem: '甲', branch: '子' }, 
    { stem: '丙', branch: '子' }, 
    { stem: '戊', branch: '寅' }, 
    { stem: '丁', branch: '巳' }
  ]
};

// 需求⑤：手机号客户资料库（本地 TXT 键值行格式，见 server/data/customer_profiles/*.txt）
// 六亲键与资料库约定一致（配偶而非夫/妻）；服务端支持 PROFILE_QUERY_TOKEN 鉴权（生产必配）
const PROFILE_RELATIVE_TYPES = ['父', '母', '兄', '弟', '姐', '妹', '子', '女', '配偶'];
type ProfileData = { [key: string]: string | undefined };
interface ProfileQueryResult { ok: boolean; found: boolean; phone: string; profile?: ProfileData; error?: string; }
// 生产契约：批命 dist 与 server:3000 同源或有 /api 反代；否则通过 VITE_API_BASE 指向带反代的地址
const API_BASE = ((import.meta as any).env?.VITE_API_BASE as string) || '';
const PROFILE_TOKEN = ((import.meta as any).env?.VITE_PROFILE_TOKEN as string) || ((import.meta as any).env?.DEV ? 'dev-profile-token' : '');

const App: React.FC = () => {
  const [events, setEvents] = useState<LifeEvent[]>([]);
  const [candles, setCandles] = useState<CandleData[]>([]);
  const [status, setStatus] = useState<AnalysisStatus>(AnalysisStatus.IDLE);
  const [failure, setFailure] = useState<FailureText | null>(null);

  // B4280：清理"断点续跑"残留（成功收尾才删缓存，失败/关页的残留会永久累积，吃满 localStorage）
  useEffect(() => {
    try {
      const entries: Array<{ key: string; raw: string; savedAt: number }> = [];
      for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i);
        if (!key || !key.startsWith(RESUME_CACHE_PREFIX)) continue;
        const raw = localStorage.getItem(key) || '';
        entries.push({ key, raw, savedAt: savedAtOf(raw) });
      }
      if (!entries.length) return;
      const decision = pruneResumeCache(entries);
      decision.drop.forEach((k) => localStorage.removeItem(k));
      if (decision.drop.length) {
        console.warn('[resume-cache] 已清理续跑残留', {
          dropped: decision.drop.length,
          kept: decision.keep.length,
          keptBytes: decision.keptBytes,
        });
      }
    } catch (e) {
      console.warn('[resume-cache] 清理失败（忽略）', e);
    }
  }, []);
  const [analysis, setAnalysis] = useState<string>('');
  const [feedbackHistory, setFeedbackHistory] = useState<string[]>([]);
  const [tab, setTab] = useState<'events' | 'archive'>('events');
  // B4283：枚举型设置不再 `as any` 直接信 localStorage（非法值会让 UI/提示词静默降级）
  const [theme, setTheme] = useState<'dark' | 'light'>(() =>
    readEnumSafe<'dark' | 'light'>(localStorage, STORAGE_KEYS.THEME, ['dark', 'light'], 'dark', (raw) =>
      console.warn('[settings] 非法主题值，已回退 dark', { raw }),
    ),
  );
  const [timeFrame, setTimeFrame] = useState<TimeFrame>(() =>
    readEnumSafe<TimeFrame>(localStorage, STORAGE_KEYS.TIMEFRAME, ['dayun', 'year', 'month'], 'dayun', (raw) =>
      console.warn('[settings] 非法时间粒度，已回退 dayun', { raw }),
    ),
  );
  const [lastInput, setLastInput] = useState<string>(() => readTextSafe(localStorage, STORAGE_KEYS.INPUT, '全命局深度扫描'));
  // B4281：坏 JSON 不得让首屏崩（旧写法是裸 JSON.parse，抛错即在首次渲染挂掉、连清空入口都进不去）
  const [history, setHistory] = useState<HistoryRecord[]>(() => {
    const raw = readJsonSafe<unknown>(localStorage, STORAGE_KEYS.HISTORY, []);
    const { records, dropped } = sanitizeHistoryRecords<HistoryRecord>(raw);
    if (dropped > 0) console.warn('[history] 已过滤结构不完整的历史记录', { dropped, kept: records.length });
    return records;
  });
  // B4282：元数据同样是"首次渲染就读"，坏 JSON / 结构不全都会崩或导致后续 meta.pillars.map 抛错
  const [metadata, setMetadata] = useState(() => {
    const raw = readJsonSafe<unknown>(localStorage, STORAGE_KEYS.METADATA, DEFAULT_METADATA);
    if (isDestinyMetaLike(raw)) return raw as DestinyMeta;
    console.warn('[metadata] 本地元数据不完整，已回退默认值');
    return DEFAULT_METADATA;
  });
  // B4291：初值要与"实际能否拿到 key"一致（旧实现恒 true —— 没 key 时既不提示也不弹录入，
  // 要等第一次生成失败才知道）。本机密钥或构建期内联任一存在即视为已就绪。
  const [hasKey, setHasKey] = useState<boolean>(() =>
    resolveApiKey(
      process.env.GEMINI_API_KEY,
      typeof localStorage !== 'undefined' ? localStorage : null,
    ).source !== 'none',
  );
  const [profilePhone, setProfilePhone] = useState('');
  const [profileBusy, setProfileBusy] = useState(false);
  const [profileResult, setProfileResult] = useState<ProfileQueryResult | null>(null);
  // R4：知识库关键字识别候选（命主/其他人员身份判断，见 services/knowledgeService.ts）
  const [kbCandidates, setKbCandidates] = useState<KnowledgeCandidate[]>([]);
  const [kbBusy, setKbBusy] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.THEME, theme);
  }, [theme]);

  useEffect(() => {
    const checkKey = async () => {
      if (window.aistudio?.hasSelectedApiKey) {
        const selected = await window.aistudio.hasSelectedApiKey();
        setHasKey(selected);
      }
    };
    checkKey();
  }, []);

  const handleOpenKey = async () => {
    if (window.aistudio?.openSelectKey) {
      await window.aistudio.openSelectKey();
      setHasKey(true);
      return;
    }
    // B4290：独立部署没有 AI Studio 宿主 shim —— 允许把 key 存在**本机浏览器**（localStorage），
    // 这样生产构建无需把密钥内联进 bundle。
    const input = typeof window !== 'undefined' && window.prompt
      ? window.prompt('请输入 Gemini API Key（仅保存在本机浏览器，不会上传）', '')
      : null;
    if (input === null) return;
    const ok = saveUserApiKey(localStorage as never, input);
    if (!ok) {
      setFailure({ kind: 'no-key', title: '密钥格式无效', hint: '密钥太短或保存失败，请重试。', retryable: false });
      return;
    }
    setHasKey(true);
    setFailure(null);
  };

  const handleGenerate = useCallback(async (text: string, tf: TimeFrame, meta: any, fb?: string) => {
    // B4291：不再用 `window.aistudio` 作为前置条件 —— 独立部署没有该 shim 时，
    // 也要走 handleOpenKey() 的本机录入兜底（否则没 key 的用户永远拿不到输入入口）。
    if (!hasKey) {
      await handleOpenKey();
      if (!resolveApiKey(process.env.GEMINI_API_KEY, typeof localStorage !== 'undefined' ? localStorage : null).key) {
        setStatus(AnalysisStatus.ERROR);
        setFailure({ kind: 'no-key', title: '尚未配置 API 密钥', hint: '请点击右上角「SELECT KEY」填入密钥后重试。', retryable: false });
        return;
      }
    }

    const curFeedback = fb ? [...feedbackHistory, fb] : feedbackHistory;
    setStatus(AnalysisStatus.LOADING);
    
    try {
      const { events: e, candles: c } = await generateLifeCandles(text, tf, meta, fb);
      setFailure(null);
      setEvents(e); 
      setCandles(c);

      // B4279：用 stream 的**返回值**，不要用闭包里的旧 `analysis`（存历史时会写成上一条命书）
      const finalAnalysis = await analyzeTechnicalTrendStream(c, meta, curFeedback, (currentText, currentStatus) => {
        setAnalysis(currentText);
        setStatus(currentStatus);
      });
      setAnalysis(finalAnalysis);

      if (fb) setFeedbackHistory(curFeedback);
      
      const record: HistoryRecord = { 
        id: Math.random().toString(36).substr(2,9), 
        timestamp: Date.now(), 
        name: meta.pillars.map((p: any) => p.stem + p.branch).join(''), 
        metadata: meta, 
        timeFrame: tf, 
        candles: c, 
        events: e, 
        analysis: finalAnalysis,
        feedbackHistory: curFeedback 
      };
      const updatedHistory = [record, ...history].slice(0, 50);
      setHistory(updatedHistory);
      // B4279：落盘独立 try/catch —— 超限（QuotaExceeded）**不得**把成功推演报成"推演失败"；
      // 先按体积裁掉最旧记录重试一次，仍失败只告警（并保留历史上限 10 条）。
      try {
        localStorage.setItem(STORAGE_KEYS.HISTORY, JSON.stringify(updatedHistory));
      } catch (quotaErr) {
        const capped = capHistory(updatedHistory);
        const smaller = capped.records.slice(0, 10);
        try {
          localStorage.setItem(STORAGE_KEYS.HISTORY, JSON.stringify(smaller));
          setHistory(smaller);
          console.warn('[history] 存储超限，已裁剪历史', { dropped: capped.dropped, kept: smaller.length });
        } catch (again) {
          console.warn('[history] 保存失败（空间不足），本次未入档', again);
        }
      }
      try {
        localStorage.setItem(STORAGE_KEYS.INPUT, text);
        localStorage.setItem(STORAGE_KEYS.METADATA, JSON.stringify(meta));
      } catch (e2) {
        console.warn('[history] 输入/元数据保存失败', e2);
      }
    } catch (err: any) {
      if (err.message?.includes('Requested entity was not found')) {
        setHasKey(false);
      }
      // B4278：不再把错误吞掉导致空白页 —— 转成可读提示交给面板展示
      setFailure(describeAiFailure(err));
      setStatus(AnalysisStatus.ERROR);
    }
  }, [feedbackHistory, history, hasKey, analysis]);

  // 需求⑤：查询手机号客户资料（GET /api/customer-profile）
  const handleQueryProfile = async () => {
    const phone = profilePhone.trim();
    if (!/^1\d{10}$/.test(phone)) {
      setProfileResult({ ok: false, found: false, phone, error: '手机号格式不正确（应为 11 位数字）' });
      return;
    }
    // B5104：通道未配置时**本地拒绝**，不要把请求打出去换一个 404（那会被读成“查不到这个人”）
    if (!profileChannelEnabled(PROFILE_TOKEN)) {
      setProfileResult(profileDisabledResult(phone));
      return;
    }
    setProfileBusy(true);
    try {
      const res = await fetch(`${API_BASE}/api/customer-profile?phone=${encodeURIComponent(phone)}`, {
        headers: PROFILE_TOKEN ? { 'X-Profile-Token': PROFILE_TOKEN } : {},
      });
      const data = await res.json().catch(() => null);
      setProfileResult(res.ok ? (data as ProfileQueryResult) : { ok: false, found: false, phone, error: data?.error || `查询失败（HTTP ${res.status}）` });
    } catch {
      setProfileResult({ ok: false, found: false, phone, error: '无法连接资料服务' });
    } finally {
      setProfileBusy(false);
    }
  };

  // R4：把档案载入 metadata.relatives + 参考文本注入 lastInput → 立即推演
  // subject.identity='命主' → 六亲全面合并（原手机号资料库逻辑）；'其他人员'（六亲/配偶）→ 作为命主{relation}注入
  const loadProfileAndGenerate = (p: ProfileData, subject: { identity: string; relation: string; name: string }) => {
    const meta = metadata || DEFAULT_METADATA;
    const existing = Array.isArray(meta.relatives) ? meta.relatives : [];
    const additions: any[] = [];
    const refParts: string[] = [];
    const pick = (k: string) => p[k];
    if (subject.identity === '命主') {
      for (const t of PROFILE_RELATIVE_TYPES) {
        const name = p[t];
        if (name && name !== '无') {
          const zodiac = p[`${t}属相`] || '';
          if (!existing.some((r: any) => r.type === t && r.notes === name)) {
            additions.push({ id: `prof-${t}-${Date.now()}`, type: t, zodiac: zodiac || '未知', notes: name });
          }
        }
      }
      if (pick('姓名')) refParts.push(`姓名${pick('姓名')}`);
      if (pick('属相')) refParts.push(`属相${pick('属相')}`);
      if (pick('出生年月')) refParts.push(`出生于${pick('出生年月')}`);
      if (pick('出生地')) refParts.push(`出生地${pick('出生地')}`);
      if (pick('家庭地址')) refParts.push(`现居${pick('家庭地址')}`);
      if (pick('婚姻')) refParts.push(`婚姻状况${pick('婚姻')}`);
      for (const t of PROFILE_RELATIVE_TYPES) {
        const name = pick(t);
        if (name && name !== '无') {
          refParts.push(pick(`${t}属相`) ? `${t}${name}（属${pick(`${t}属相`)}）` : `${t}${name}`);
        }
      }
      if (pick('兄弟')) refParts.push(`兄弟${pick('兄弟')}`);
      if (pick('子女')) refParts.push(`子女${pick('子女')}`);
      if (pick('工作')) refParts.push(`工作${pick('工作')}`);
      if (pick('备注')) refParts.push(`备注：${pick('备注')}`);
    } else {
      // 其他人员：仅带自身可用字段（属相/出生年月/家庭地址/工作），避免把命主档案张冠李戴
      const r = subject.relation || '亲属';
      const zodiac = pick('属相') || '';
      if (!existing.some((x: any) => x.type === r && x.notes === subject.name)) {
        additions.push({ id: `prof-${r}-${Date.now()}`, type: r, zodiac: zodiac || '未知', notes: subject.name });
      }
      refParts.push(`命主${r}${subject.name}${zodiac ? `（属${zodiac}）` : ''}`);
      if (pick('出生年月')) refParts.push(`${subject.name}出生于${pick('出生年月')}`);
      if (pick('家庭地址')) refParts.push(`现居${pick('家庭地址')}`);
      if (pick('工作')) refParts.push(`${subject.name}工作${pick('工作')}`);
    }
    const refText = refParts.length ? `\n【客户档案参考】${refParts.join('，')}` : '';
    // 去重：若 lastInput 已含旧参考块则先剥离，避免重复点击/跨会话时提示词与 localStorage 单调膨胀
    const newInput = `${lastInput.split('\n【客户档案参考】')[0]}${refText}`;
    const newMeta = { ...meta, relatives: [...existing, ...additions] };
    setMetadata(newMeta);
    setLastInput(newInput);
    handleGenerate(newInput, timeFrame, newMeta);
  };

  // 需求⑤：载入手机号客户资料（TXT 直查命中 → 命主视角）
  const handleLoadProfile = async () => {
    const p = profileResult?.profile;
    if (!p) return;
    loadProfileAndGenerate(p, { identity: '命主', relation: '', name: p['姓名'] || '' });
  };

  // R4：关键字识别（统一入口）——知识库识别；输入为 11 位手机号且知识库无命中时回退 TXT 资料库直查
  const handleIdentifyProfile = async () => {
    const text = profilePhone.trim();
    if (!text) {
      setProfileResult({ ok: false, found: false, phone: text, error: '请输入手机号或姓名/昵称/邮箱/QQ 等关键字' });
      return;
    }
    if (!profileChannelEnabled(PROFILE_TOKEN)) {
      setProfileResult(profileDisabledResult(text));
      return;
    }
    setKbBusy(true);
    setKbCandidates([]);
    try {
      const r = await identifyKnowledge(text, PROFILE_TOKEN, API_BASE);
      if (!r.ok) {
        setProfileResult({ ok: false, found: false, phone: text, error: r.error });
        return;
      }
      if (r.candidates.length > 0) {
        setKbCandidates(r.candidates);
        setProfileResult(null); // 候选模式：隐藏手机号直查结果
        return;
      }
      if (/^1\d{10}$/.test(text)) {
        await handleQueryProfile(); // 知识库未收录 → 兼容旧 TXT 资料库
      } else {
        setProfileResult({ ok: false, found: false, phone: text, error: '未识别到相关档案（可补充手机号/身份证号等唯一信息）' });
      }
    } finally {
      setKbBusy(false);
    }
  };

  // R4：选中知识库候选 → 载入并推演（命主走六亲合并，其他人员走关系注入）
  const handleLoadCandidate = (c: KnowledgeCandidate) => {
    loadProfileAndGenerate({ ...c.person.profile, 姓名: c.person.name }, {
      identity: c.person.identity,
      relation: c.person.relation,
      name: c.person.name,
    });
  };

  return (
    <div className={`flex flex-col h-screen overflow-hidden ${theme === 'dark' ? 'bg-[#050505] text-[#e4e4e7]' : 'bg-slate-50 text-slate-900'}`}>
      <header className={`h-11 border-b flex items-center px-4 justify-between shrink-0 z-50 ${theme === 'dark' ? 'bg-[#09090b] border-[#27272a]' : 'bg-white border-slate-200'}`}>
        <div className="flex items-center gap-4">
          <div className="flex items-center gap-2">
            <div className="w-5 h-5 bg-indigo-600 rounded flex items-center justify-center text-white"><Activity size={12} /></div>
            <h1 className="text-[11px] font-black font-mono tracking-tighter uppercase">LIFEKLINE TERMINAL v5.0</h1>
          </div>
          <nav className="flex items-center gap-1">
            {(['dayun', 'year', 'month'] as TimeFrame[]).map(tf => (
              <button 
                key={tf} 
                onClick={() => { setTimeFrame(tf); handleGenerate(lastInput, tf, metadata); }} 
                className={`px-2 py-0.5 text-[10px] uppercase font-mono transition-all ${timeFrame === tf ? 'text-indigo-400 font-bold border-b border-indigo-400' : 'text-gray-500 hover:text-gray-300'}`}
              >
                {tf}
              </button>
            ))}
          </nav>
        </div>
        <div className="flex items-center gap-2">
          {!hasKey && (
            <button onClick={handleOpenKey} className="flex items-center gap-1.5 px-3 py-1 rounded bg-amber-500/10 border border-amber-500/30 text-amber-500 text-[10px] font-bold">
              <Key size={12} /> SELECT KEY
            </button>
          )}
          <button onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')} className="p-1.5 rounded-full hover:bg-white/10 transition-colors">
            {theme === 'dark' ? <Sun size={14} className="text-yellow-400" /> : <Moon size={14} className="text-indigo-600" />}
          </button>
          <div className="flex px-2 py-1 rounded border text-[9px] font-bold gap-1 bg-emerald-500/5 border-emerald-500/20 text-emerald-500/70 uppercase">
            <ShieldCheck size={10} /> QUANT-DESTINY
          </div>
        </div>
      </header>

      <main className="flex-1 overflow-hidden p-2 grid grid-cols-1 lg:grid-cols-12 gap-2">
        <section className={`lg:col-span-3 rounded-lg border flex flex-col overflow-hidden ${theme === 'dark' ? 'bg-[#09090b] border-[#27272a]' : 'bg-white border-slate-200'}`}>
          <div className="px-4 py-2 border-b flex items-center justify-between bg-[#0c0c0e]/80">
            <div className="flex items-center gap-2">
              <Settings2 size={12} className="text-indigo-500" />
              <span className="text-[10px] font-bold uppercase text-gray-500 tracking-wider">命主核心档案</span>
            </div>
          </div>
          <div className="px-3 py-2 border-b bg-[#0c0c0e]/50 space-y-1.5">
            <div className="flex items-center gap-1.5">
              <Database size={10} className="text-emerald-500" />
              <span className="text-[9px] font-bold uppercase text-gray-500 tracking-wider flex-1">本地知识库 · 关键字识别</span>
            </div>
            <div className="flex gap-1.5">
              <input
                value={profilePhone}
                onChange={e => {
                  // 手机号粘贴清洗（+86 138 0013 8000 → 13800138000）；姓名/邮箱/QQ 等关键字原样保留
                  const v = e.target.value;
                  if (/^[\d\s+-]*$/.test(v)) {
                    const digits = v.replace(/\D/g, '');
                    const cleaned = digits.startsWith('86') && digits.length === 13 ? digits.slice(2) : digits;
                    setProfilePhone(cleaned.slice(0, 20));
                  } else {
                    setProfilePhone(v.slice(0, 200));
                  }
                }}
                placeholder="手机号 / 姓名 / 昵称 / 邮箱 / QQ 等"
                className={`flex-1 min-w-0 px-2 py-1 text-[10px] rounded border outline-none font-mono ${theme === 'dark' ? 'bg-[#18181b] border-[#27272a] text-white' : 'bg-slate-50 border-slate-200 text-slate-900'}`}
              />
              <button onClick={handleIdentifyProfile} disabled={kbBusy || profileBusy} className="px-2.5 py-1 rounded text-[9px] font-bold bg-indigo-600/80 text-white hover:bg-indigo-500 transition-colors disabled:opacity-50 flex items-center gap-1">
                <Phone size={9} /> {kbBusy || profileBusy ? '识别中' : '识别'}
              </button>
            </div>
            {kbCandidates.length > 0 && (
              <div className="space-y-1.5">
                {kbCandidates.slice(0, 3).map(c => (
                  <div key={c.person.id} className={`rounded border p-1.5 ${theme === 'dark' ? 'border-[#27272a] bg-[#18181b]/60' : 'border-slate-200 bg-slate-50'}`}>
                    <div className="flex items-center gap-1">
                      <span className={`text-[8px] px-1 py-0.5 rounded font-bold ${c.person.identity === '命主' ? 'bg-emerald-500/15 text-emerald-400' : 'bg-sky-500/15 text-sky-400'}`}>
                        {c.person.identity}{c.person.relation ? ` · ${c.person.relation}` : ''}
                      </span>
                      <span className="text-[10px] font-bold flex-1 truncate">{c.person.name}</span>
                      <span className="text-[8px] font-mono text-zinc-500">{Math.round(c.confidence * 100)}%</span>
                    </div>
                    <div className="text-[8px] text-zinc-500 mt-0.5 truncate">命中：{c.matched.map(m => m.dimension).join(' / ')}</div>
                    <button onClick={() => handleLoadCandidate(c)} className="w-full mt-1 px-2 py-1 rounded text-[9px] font-bold bg-emerald-600/80 text-white hover:bg-emerald-500 transition-colors">
                      载入{c.person.identity === '命主' ? '命主档案' : '该人员资料'}并推演
                    </button>
                  </div>
                ))}
              </div>
            )}
            {profileResult && !profileResult.ok && (
              <div className="text-[9px] text-rose-500">{profileResult.error}</div>
            )}
            {profileResult?.ok && !profileResult.found && (
              <div className="text-[9px] text-zinc-500">未找到 {profileResult.phone} 的资料（server/data/customer_profiles/）</div>
            )}
            {profileResult?.ok && profileResult.found && profileResult.profile && (
              <div className="space-y-1">
                <div className="text-[9px] text-emerald-400 font-bold flex items-center gap-1">
                  ✓ 命中：{profileResult.profile['姓名'] || '未命名'}（属{profileResult.profile['属相'] || '?'}）
                </div>
                <div className="text-[9px] text-zinc-400 leading-relaxed">
                  配偶{profileResult.profile['配偶'] || '—'} · 子女{profileResult.profile['子女'] || '—'} · {profileResult.profile['家庭地址'] || ''}
                </div>
                <button onClick={handleLoadProfile} className="w-full px-2 py-1.5 rounded text-[9px] font-bold bg-emerald-600/80 text-white hover:bg-emerald-500 transition-colors">
                  载入六亲资料并推演
                </button>
              </div>
            )}
          </div>
          <div className="flex-1 overflow-y-auto custom-scrollbar">
            <EventInput 
              theme={theme} 
              onGenerate={(text, meta) => { setMetadata(meta); handleGenerate(text, timeFrame, meta); }} 
              isGenerating={status !== AnalysisStatus.IDLE && status !== AnalysisStatus.SUCCESS && status !== AnalysisStatus.ERROR} 
              initialMetadata={metadata} 
            />
          </div>
        </section>

        <section className="lg:col-span-6 flex flex-col gap-2 h-full overflow-hidden">
          <div className={`flex-1 rounded-lg border overflow-hidden relative ${theme === 'dark' ? 'bg-[#09090b] border-[#27272a]' : 'bg-white border-slate-200'}`}>
            <AnalysisPanel 
              theme={theme} 
              status={status} 
              analysis={analysis} 
              feedbackHistory={feedbackHistory} 
              onAnalyze={(fb) => handleGenerate(lastInput, timeFrame, metadata, fb)} 
              canAnalyze={true} 
              failure={failure}
              onRetry={() => handleGenerate(lastInput, timeFrame, metadata)}
            />
          </div>
          {/* 需求⑨：蜡烛图（吉凶区间底色 + 事件星标）——有数据时挂载 */}
          {candles.length > 0 && (
            <div className={`h-52 shrink-0 rounded-lg border overflow-hidden ${theme === 'dark' ? 'bg-[#09090b] border-[#27272a]' : 'bg-white border-slate-200'}`}>
              <React.Suspense fallback={<div className="h-full flex items-center justify-center text-[10px] text-gray-500">图表加载中…</div>}>
                <LifeChart data={candles} theme={theme} />
              </React.Suspense>
            </div>
          )}
        </section>

        <section className={`lg:col-span-3 rounded-lg border flex flex-col overflow-hidden ${theme === 'dark' ? 'bg-[#09090b] border-[#27272a]' : 'bg-white border-slate-200'}`}>
          <div className="flex border-b bg-[#0c0c0e]/80">
            <button onClick={() => setTab('events')} className={`flex-1 py-2 text-[10px] font-bold uppercase transition-all ${tab === 'events' ? 'text-indigo-500 border-b-2 border-indigo-500' : 'text-gray-500 hover:text-gray-400'}`}>编年简表</button>
            <button onClick={() => setTab('archive')} className={`flex-1 py-2 text-[10px] font-bold uppercase transition-all ${tab === 'archive' ? 'text-indigo-500 border-b-2 border-indigo-500' : 'text-gray-500 hover:text-gray-400'}`}>推演历史</button>
          </div>
          <div className="flex-1 overflow-y-auto p-4 custom-scrollbar">
            {tab === 'events' ? (
              events.length > 0 ? events.map(ev => (
                <div key={ev.id} className="mb-3 pl-4 border-l border-zinc-800 relative group transition-all">
                  <div className={`absolute -left-1 top-1 w-2 h-2 rounded-full ring-2 ring-black ${ev.score >= 50 ? 'bg-emerald-500' : 'bg-rose-500'}`}></div>
                  <div className="flex items-center gap-2">
                    <div className="text-[10px] font-bold text-indigo-400 group-hover:text-indigo-300 flex-1">{ev.age}岁 - {ev.title}</div>
                    <span className={`text-[8px] font-mono ${ev.score >= 50 ? 'text-emerald-500/80' : 'text-rose-500/80'}`}>{ev.score}</span>
                  </div>
                  <div className="mt-1 h-1 rounded-full bg-zinc-800 overflow-hidden">
                    <div className={`h-full rounded-full ${ev.score >= 50 ? 'bg-emerald-500/70' : 'bg-rose-500/70'}`} style={{ width: `${Math.min(100, Math.max(0, ev.score))}%` }} />
                  </div>
                  <p className="text-[10px] text-zinc-500 line-clamp-2 leading-relaxed mt-1">{ev.description}</p>
                </div>
              )) : (
                <div className="h-full flex flex-col items-center justify-center text-zinc-600 italic text-[10px]">
                  <Sparkles size={24} className="mb-2 opacity-20" />等待模拟数据...
                </div>
              )
            ) : (
              history.length > 0 ? history.map(h => (
                <div key={h.id} onClick={() => { if (!isHistoryRecordLike(h)) { console.warn('[history] 该记录结构不完整，已跳过'); return; } setMetadata(h.metadata); setCandles(h.candles); setEvents(h.events || []); setAnalysis(h.analysis); setFeedbackHistory(h.feedbackHistory || []); setStatus(AnalysisStatus.SUCCESS); }} className="p-3 mb-2 rounded border border-zinc-800 cursor-pointer hover:border-indigo-500 transition-all bg-zinc-900/50 hover:bg-zinc-900">
                  <div className="flex justify-between items-start">
                    <div className="text-[11px] font-bold text-indigo-400">{h.name}</div>
                    <span className="text-[8px] bg-indigo-500/10 text-indigo-400 px-1 rounded uppercase font-mono">{h.timeFrame}</span>
                  </div>
                  <div className="text-[9px] text-zinc-600 font-mono mt-1 flex items-center gap-1"><Clock size={10} />{new Date(h.timestamp).toLocaleString()}</div>
                </div>
              )) : (
                <div className="h-full flex flex-col items-center justify-center text-zinc-600 italic text-[10px]"><Clock size={24} className="mb-2 opacity-20" />暂无历史推演</div>
              )
            )}
          </div>
        </section>
      </main>
    </div>
  );
};

export default App;
