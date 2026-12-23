/**
 * R12 后台「系统配置」Tab — 读/写 server/data/config.json（全部业务配置 JSON 文件化）
 *
 *  - GET  /api/admin/config  脱敏视图：敏感字段（密码/密钥/apiKey）不回显，仅标志位
 *  - POST /api/admin/config  白名单写入：留空（null）的敏感字段不覆盖旧值，防误清空
 *  - 保存即时生效：服务端每次现读文件，无缓存漂移
 *
 * 覆盖范围：注册验证开关（邮箱/短信/模式）、授权强制开关、短信/邮箱通道模板、
 * 管理员账号密码（仅可覆盖、不可回显）、Gemini API Key（仅可覆盖）。
 */

import React, { useCallback, useEffect, useState } from 'react';
import { Save, RefreshCw, Loader2, Settings2, Megaphone, Send, QrCode, Plus, FileJson, MapIcon } from 'lucide-react';
import { useAdminToken, adminFetch } from './shared';
import { RichTextEditor } from '../ui/RichTextEditor.tsx';
import { Card, CardContent, CardHeader, CardTitle } from '../ui/card.tsx';
import { Button } from '../ui/button.tsx';
import { Input } from '../ui/input.tsx';
import { Label } from '../ui/label.tsx';
import { parseModuleLabels, applyModuleLabels } from '../../services/module_labels.ts';
import { parseUiTexts, applyUiTexts } from '../../services/ui_texts.ts';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../ui/select.tsx';

interface ChannelView { httpUrl: string; from: string; httpHeadersConfigured: boolean; mode: 'http' | 'logto'; }

interface ConfigView {
  admin: {
    tokenConfigured: boolean;
    username: string | null;
    passwordConfigured: boolean;
    mode: 'token' | 'password' | 'none';
  };
  profile: { queryTokenConfigured: boolean };
  license: { enforce: boolean; userEnforce: boolean; jwtSecretConfigured: boolean };
  register: { emailVerify: boolean; smsVerify: boolean; mode: 'none' | 'either' | 'both'; required: { email: boolean; sms: boolean } };
  sms: ChannelView;
  email: ChannelView;
  logto: { endpoint: string; appId: string; appSecretConfigured: boolean };
  gemini: { apiKeyConfigured: boolean };
  llm: { provider: string; baseUrl: string; model: string; apiKeyConfigured: boolean };
  payment: {
    personalQrImage: string;
    personalQrText: string;
    link: string;
    confirmMode: 'grant' | 'code';
    defaultDays: number;
    defaultQuota: number;
  };
  map: {
    tileSource: 'auto' | 'china' | 'global';
    satelliteSource: 'auto' | 'china' | 'global';
    demSource: 'auto' | 'china' | 'global';
    geocodeSource: 'auto' | 'china' | 'global';
    routeMode: 'proxy' | 'auto' | 'direct';
  };
}

type VerifyMode = 'none' | 'either' | 'both';

const MODE_LABELS: { id: VerifyMode; label: string; desc: string }[] = [
  { id: 'none', label: '不验证', desc: '注册无需验证码（默认，向后兼容）' },
  { id: 'either', label: '单验证', desc: '邮箱/短信任选其一验证' },
  { id: 'both', label: '双验证', desc: '邮箱 + 短信均须验证' },
];

const emptyForm = {
  verifyMode: 'none' as VerifyMode,
  emailVerify: false,
  smsVerify: false,
  enforce: false,
  userEnforce: false,
  smsUrl: '',
  smsFrom: '',
  emailUrl: '',
  emailFrom: '',
  adminUsername: '',
  adminPassword: '',
  geminiKey: '',
  llmProvider: 'openai',
  llmBaseUrl: '',
  llmModel: '',
  llmKey: '',
  emailMode: 'http' as 'http' | 'logto',
  logtoEndpoint: '',
  logtoAppId: '',
  logtoAppSecret: '',
  logtoTestEmail: '',
  logtoTestCode: '',
  paymentQrImage: '',
  paymentQrText: '',
  paymentLink: '',
  paymentConfirmMode: 'grant' as 'grant' | 'code',
  paymentDays: 30,
  paymentQuota: 100,
  mapTileSource: 'auto' as 'auto' | 'china' | 'global',
  mapSatelliteSource: 'auto' as 'auto' | 'china' | 'global',
  mapDemSource: 'auto' as 'auto' | 'china' | 'global',
  mapGeocodeSource: 'auto' as 'auto' | 'china' | 'global',
  mapRouteMode: 'proxy' as 'proxy' | 'auto' | 'direct',
};

const SettingsTab: React.FC = () => {
  const token = useAdminToken();
  const [cfg, setCfg] = useState<ConfigView | null>(null);
  const [form, setForm] = useState(emptyForm);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  // D3 文案管理：config.json content 区（前台 GET /api/content/:key 公开读取）
  const [contentMap, setContentMap] = useState<Record<string, string> | null>(null);
  // D8：文案 key 显示顺序（拖拽重排；存 localStorage 记住用户偏好，服务端保持 map 语义）
  const [contentOrder, setContentOrder] = useState<string[] | null>(null);
  const [dragKey, setDragKey] = useState<string | null>(null);
  const [contentKey, setContentKey] = useState('announcement');
  const [contentHtml, setContentHtml] = useState('');
  const [contentBusy, setContentBusy] = useState(false);
  const [contentMsg, setContentMsg] = useState<{ ok: boolean; text: string } | null>(null);
  // 需求 7 升级：全量 key-value 编辑器（草稿 + 逐 key 保存 + 新增/删除）
  const [contentDrafts, setContentDrafts] = useState<Record<string, string>>({});
  const [contentSaving, setContentSaving] = useState<Set<string>>(new Set());
  // 登录公告：独立编辑卡（announcement 正文 + 标题/启用/版本，保存自动 bump 版本号）
  const [annEnabled, setAnnEnabled] = useState(false);
  const [annTitle, setAnnTitle] = useState('平台公告');
  const [annBody, setAnnBody] = useState('');
  const [annSaving, setAnnSaving] = useState(false);
  // R16 Logto 实测：发码/校验请求状态
  const [logtoBusy, setLogtoBusy] = useState(false);
  const [logtoMsg, setLogtoMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const load = useCallback(async () => {
    setBusy(true); setMsg(null);
    try {
      const b = await adminFetch('/api/admin/config', token);
      const c: ConfigView = b.config;
      setCfg(c);
      setForm({
        verifyMode: c.register.mode,
        emailVerify: c.register.emailVerify,
        smsVerify: c.register.smsVerify,
        enforce: c.license.enforce,
        userEnforce: c.license.userEnforce,
        smsUrl: c.sms.httpUrl,
        smsFrom: c.sms.from,
        emailUrl: c.email.httpUrl,
        emailFrom: c.email.from,
        adminUsername: c.admin.username ?? '',
        adminPassword: '',
        geminiKey: '',
        llmProvider: c.llm.provider === 'gemini' ? 'gemini' : 'openai',
        llmBaseUrl: c.llm.baseUrl ?? '',
        llmModel: c.llm.model ?? '',
        llmKey: '',
        emailMode: c.email.mode,
        logtoEndpoint: c.logto.endpoint,
        logtoAppId: c.logto.appId,
        logtoAppSecret: '',
        logtoTestEmail: '',
        logtoTestCode: '',
        paymentQrImage: c.payment.personalQrImage ?? '',
        paymentQrText: c.payment.personalQrText ?? '',
        paymentLink: c.payment.link ?? '',
        paymentConfirmMode: c.payment.confirmMode,
        paymentDays: c.payment.defaultDays,
        paymentQuota: c.payment.defaultQuota,
        mapTileSource: c.map?.tileSource ?? 'auto',
        mapSatelliteSource: c.map?.satelliteSource ?? 'auto',
        mapDemSource: c.map?.demSource ?? 'auto',
        mapGeocodeSource: c.map?.geocodeSource ?? 'auto',
        mapRouteMode: c.map?.routeMode ?? 'proxy',
      });
    } catch (e) {
      setMsg({ ok: false, text: e instanceof Error ? e.message : '配置读取失败' });
    } finally {
      setBusy(false);
    }
  }, [token]);

  useEffect(() => { void load(); }, [load]);

  // D3 文案管理：加载全量 content map（默认选中 announcement = 首页公告）
  const loadContent = useCallback(async () => {
    setContentBusy(true); setContentMsg(null);
    try {
      const b = await adminFetch('/api/admin/content', token);
      const map = (b.content ?? {}) as Record<string, string>;
      setContentMap(map);
      // D8：恢复用户拖拽顺序（localStorage），新 key 追加到末尾（损坏数据/隐私模式静默回退）
      setContentOrder(prev => {
        let saved: string[] | null = null;
        try {
          const raw = JSON.parse(localStorage.getItem('xmsy.adminContentOrder') ?? 'null') as unknown;
          if (Array.isArray(raw)) saved = raw as string[];
        } catch { saved = null; }
        const keys = Object.keys(map);
        if (saved && saved.length > 0) {
          return [...saved.filter(k => keys.includes(k)), ...keys.filter(k => !saved.includes(k))];
        }
        return prev ?? keys;
      });
      setContentKey('announcement');
      setContentHtml(map.announcement ?? '');
      setContentDrafts({});
      setContentSaving(new Set());
      // 登录公告草稿回填
      setAnnEnabled((map['announcement-enabled'] ?? '') === 'on');
      setAnnTitle(map['announcement-title'] || '平台公告');
      setAnnBody(map.announcement ?? '');
    } catch (e) {
      setContentMsg({ ok: false, text: e instanceof Error ? e.message : '文案读取失败' });
    } finally {
      setContentBusy(false);
    }
  }, [token]);

  useEffect(() => { void loadContent(); }, [loadContent]);

  const save = async () => {
    setBusy(true); setMsg(null);
    try {
      // 白名单写入：留空（null）的敏感字段不覆盖旧值
      const payload = {
        register: { emailVerify: form.emailVerify, smsVerify: form.smsVerify, mode: form.verifyMode },
        license: { enforce: form.enforce, userEnforce: form.userEnforce },
        sms: { httpUrl: form.smsUrl.trim(), from: form.smsFrom.trim() },
        email: { httpUrl: form.emailUrl.trim(), from: form.emailFrom.trim(), mode: form.emailMode },
        logto: {
          endpoint: form.logtoEndpoint.trim(),
          appId: form.logtoAppId.trim(),
          appSecret: form.logtoAppSecret || null,
        },
        admin: { username: form.adminUsername.trim() || null, password: form.adminPassword || null },
        gemini: { apiKey: form.geminiKey || null },
        llm: {
          provider: form.llmProvider,
          baseUrl: form.llmBaseUrl.trim() || null,
          model: form.llmModel.trim() || null,
          apiKey: form.llmKey || null,
        },
        payment: {
          personalQrImage: form.paymentQrImage.trim(),
          personalQrText: form.paymentQrText.trim(),
          link: form.paymentLink.trim(),
          confirmMode: form.paymentConfirmMode,
          defaultDays: form.paymentDays,
          defaultQuota: form.paymentQuota,
        },
        map: {
          tileSource: form.mapTileSource,
          satelliteSource: form.mapSatelliteSource,
          demSource: form.mapDemSource,
          geocodeSource: form.mapGeocodeSource,
          routeMode: form.mapRouteMode,
        },
      };
      const b = await adminFetch('/api/admin/config', token, { method: 'POST', body: JSON.stringify(payload) });
      const c: ConfigView = b.config;
      setCfg(c);
      setForm(f => ({ ...f, adminUsername: c.admin.username ?? '', adminPassword: '', geminiKey: '', llmKey: '', emailMode: c.email.mode, logtoAppSecret: '', logtoTestEmail: '', logtoTestCode: '' }));
      setMsg({ ok: true, text: '配置已保存并即时生效（server/data/config.json）' });
    } catch (e) {
      setMsg({ ok: false, text: e instanceof Error ? e.message : '保存失败' });
    } finally {
      setBusy(false);
    }
  };

  // D3 文案管理：按 key 覆盖保存（空内容 = 删除该文案）
  // 需求 7：保存指定 key（供逐条保存/新增/删除复用），成功回调后置空草稿
  const saveContentKey = async (key: string, value: string): Promise<boolean> => {
    // B423：清洗放宽至 [A-Za-z0-9_-]（≤64），兼容 ui_texts/moduleLabels 驼峰下划线 key
    const clean = key.replace(/[^A-Za-z0-9_-]/g, '').slice(0, 64);
    if (!clean) return false;
    setContentSaving(prev => new Set(prev).add(clean));
    try {
      const b = await adminFetch('/api/admin/content', token, { method: 'PUT', body: JSON.stringify({ key: clean, value }) });
      const map = (b.content ?? {}) as Record<string, string>;
      setContentMap(map);
      setContentDrafts(prev => {
        const next = { ...prev };
        delete next[clean];
        return next;
      });
      if (contentKey === clean) setContentHtml(value);
      notifyContentConsumers(clean, value);
      return true;
    } catch {
      return false;
    } finally {
      setContentSaving(prev => {
        const next = new Set(prev);
        next.delete(clean);
        return next;
      });
    }
  };

  // 需求 7：全部保存（含新增与草稿；空值 = 删除该 key）
  const saveAllContent = async () => {
    const keys = new Set<string>([
      ...(contentMap ? Object.keys(contentMap) : []),
      ...Object.keys(contentDrafts),
      ...(contentKey && contentKey.trim() ? [contentKey] : []),
    ]);
    if (keys.size === 0) {
      setContentMsg({ ok: false, text: '暂无任何文案 key 可保存' });
      return;
    }
    setContentBusy(true); setContentMsg(null);
    let okCount = 0;
    let failCount = 0;
    for (const k of keys) {
      const v = contentDrafts[k] !== undefined ? contentDrafts[k] : contentMap?.[k] ?? '';
      const ok = await saveContentKey(k, v);
      if (ok) okCount++; else failCount++;
    }
    setContentBusy(false);
    setContentMsg(
      failCount === 0
        ? { ok: true, text: `全部保存完成（${okCount} 个 key），前台文案即时生效` }
        : { ok: false, text: `保存完成 ${okCount} 个，失败 ${failCount} 个（请检查 key 合法性）` }
    );
  };

  // 需求 7：删除指定 key（空值 PUT = 服务端删除）
  const deleteContentKey = async (key: string) => {
    const ok = await saveContentKey(key, '');
    if (ok) {
      setContentMsg({ ok: true, text: `文案「${key}」已删除` });
      if (contentKey === key) { setContentKey(''); setContentHtml(''); }
    } else {
      setContentMsg({ ok: false, text: `删除「${key}」失败` });
    }
  };

  // 需求 7：保存成功后通知消费方（ui_texts / moduleLabels 走内存缓存 + 事件广播，前台即时生效）
  const notifyContentConsumers = (key: string, value: string) => {
    try {
      if (key === 'ui_texts') {
        const parsed = parseUiTexts(value);
        applyUiTexts(parsed);
      } else if (key === 'moduleLabels') {
        const parsed = parseModuleLabels(value);
        // 删除（空串）/坏 JSON 也清空缓存并广播：与 ui_texts 分支对齐，前台回退内置（需求 7 即时生效）
        applyModuleLabels(parsed);
      }
    } catch { /* 解析失败保持旧缓存，前台回退内置 */ }
  };

  // R16 Logto 实测：调 /api/admin/verify/logto-test（send 发码 / verify 校验，结果透传服务端）
  // 登录公告保存：正文/标题/启用 + 自动 bump 版本号（前台按版本号决定是否重新弹出）
  const saveAnnouncement = async () => {
    setAnnSaving(true);
    try {
      await saveContentKey('announcement', annBody);
      await saveContentKey('announcement-title', annTitle);
      await saveContentKey('announcement-enabled', annEnabled ? 'on' : '');
      if (annEnabled) await saveContentKey('announcement-ver', String(Date.now()));
      setContentMsg({ ok: true, text: annEnabled ? '公告已保存并启用，用户下次进入将弹出' : '公告已保存（当前为停用状态）' });
    } finally {
      setAnnSaving(false);
    }
  };

  const logtoTest = async (action: 'send' | 'verify') => {
    const email = form.logtoTestEmail.trim();
    if (!email) { setLogtoMsg({ ok: false, text: '请先填写测试邮箱' }); return; }
    if (action === 'verify' && !/^\d{6}$/.test(form.logtoTestCode)) { setLogtoMsg({ ok: false, text: '请填写 6 位数字验证码' }); return; }
    setLogtoBusy(true); setLogtoMsg(null);
    try {
      const b = await adminFetch('/api/admin/verify/logto-test', token, {
        method: 'POST',
        body: JSON.stringify({ action, email, code: action === 'verify' ? form.logtoTestCode.trim() : undefined }),
      });
      setLogtoMsg({ ok: true, text: b.ok ? (action === 'send' ? '验证码已发送，请查收邮箱' : '验证码校验通过') : (b.error ?? '实测失败') });
    } catch (e) {
      setLogtoMsg({ ok: false, text: e instanceof Error ? e.message : '实测请求失败' });
    } finally {
      setLogtoBusy(false);
    }
  };

  const label = (t: string) => <Label className="text-[11px] text-slate-400">{t}</Label>;

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2">
        <Settings2 className="w-4 h-4 text-amber-400" />
        <span className="text-xs font-bold text-slate-200">系统配置（config.json）</span>
        <span className="text-[10px] text-slate-500">保存后即时生效 · 敏感字段不回显，留空 = 不修改</span>
        <div className="ml-auto flex items-center gap-2">
          {busy && <Loader2 className="w-3.5 h-3.5 animate-spin text-slate-400" />}
          <Button variant="outline" size="sm" onClick={() => void load()} disabled={busy}>
            <RefreshCw className="w-3.5 h-3.5" /> 刷新
          </Button>
          <Button size="sm" onClick={() => void save()} disabled={busy}>
            <Save className="w-3.5 h-3.5" /> 保存配置
          </Button>
        </div>
      </div>

      {msg && <div className={`text-xs ${msg.ok ? 'text-green-400' : 'text-red-400'}`}>{msg.text}</div>}

      {!cfg ? (
        <div className="text-xs text-slate-500 py-4">配置读取中…</div>
      ) : (
        <>
          {/* 注册验证 */}
          <Card size="sm">
            <CardHeader>
              <CardTitle className="text-xs font-bold text-amber-300">注册验证（register）</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
              {MODE_LABELS.map(m => (
                <button
                  key={m.id}
                  onClick={() => setForm(f => ({ ...f, verifyMode: m.id }))}
                  className={`rounded-lg border px-3 py-2 text-left cursor-pointer transition-colors ${
                    form.verifyMode === m.id ? 'border-amber-500 bg-amber-500/10' : 'border-theme bg-theme-inset/40'
                  }`}
                >
                  <div className="text-xs text-slate-200">{m.label}</div>
                  <div className="text-[10px] text-slate-500">{m.desc}</div>
                </button>
              ))}
            </div>
            <div className="flex flex-wrap gap-4 pt-1">
              <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.emailVerify}
                  onChange={e => setForm(f => ({ ...f, emailVerify: e.target.checked }))}
                  className="accent-amber-500"
                />
                启用邮箱验证码
              </label>
              <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.smsVerify}
                  onChange={e => setForm(f => ({ ...f, smsVerify: e.target.checked }))}
                  className="accent-amber-500"
                />
                启用短信验证码
              </label>
              <span className="text-[10px] text-slate-500 self-center">
                当前实际要求：
                {cfg.register.required.email && cfg.register.required.sms ? '邮箱 + 短信双验证'
                  : cfg.register.required.email ? '仅邮箱必验'
                  : cfg.register.required.sms ? '仅短信必验'
                  : form.verifyMode === 'either' && form.emailVerify && form.smsVerify ? '邮箱/短信择一'
                  : '无验证'}
              </span>
            </div>
            </CardContent>
          </Card>

          {/* 授权 / 通道模板 */}
          <Card size="sm">
            <CardHeader>
              <CardTitle className="text-xs font-bold text-amber-300">授权强制 & 验证通道</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
            <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={form.enforce}
                onChange={e => setForm(f => ({ ...f, enforce: e.target.checked }))}
                className="accent-amber-500"
              />
              授权强制（license.enforce）—— 开启后前台模块须持有效授权令牌
              {cfg.license.jwtSecretConfigured && <span className="text-[10px] text-green-400">JWT 密钥已配置 ✓</span>}
            </label>
            <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer pt-1">
              <input
                type="checkbox"
                checked={form.userEnforce}
                onChange={e => setForm(f => ({ ...f, userEnforce: e.target.checked }))}
                className="accent-amber-500"
              />
              用户鉴权模式（license.userEnforce）—— 开启后非注册用户禁止使用任何功能，须登录账号；已登录用户按授权/登录态使用功能
            </label>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-1">
              <div className="space-y-1.5">
                {label('短信通道（sms）— HTTP 模板 URL（POST {to, code}）')}
                <Input value={form.smsUrl} onChange={e => setForm(f => ({ ...f, smsUrl: e.target.value }))} placeholder="https://sms-provider/send" className="w-full text-xs" />
                <Input value={form.smsFrom} onChange={e => setForm(f => ({ ...f, smsFrom: e.target.value }))} placeholder="短信签名（from）" className="w-full text-xs" />
                {cfg.sms.httpHeadersConfigured && <div className="text-[10px] text-green-400">已配置附加请求头（后台不回显）</div>}
              </div>
              <div className="space-y-1.5">
                {label('邮箱通道（email）— 发送模式')}
                <Select value={form.emailMode} onValueChange={(v) => setForm(f => ({ ...f, emailMode: v as 'http' | 'logto' }))}>
                  <SelectTrigger className="w-full">
                    <SelectValue placeholder="选择发送模式" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="http">{'HTTP 模板（POST {to, code}）'}</SelectItem>
                    <SelectItem value="logto">Logto 邮箱验证码（M2M）</SelectItem>
                  </SelectContent>
                </Select>
                {form.emailMode === 'logto' ? (
                  <>
                    <Input value={form.logtoEndpoint} onChange={e => setForm(f => ({ ...f, logtoEndpoint: e.target.value }))} placeholder="Logto 服务根地址（如 https://xxx.logto.app）" className="w-full text-xs" />
                    <div className="flex gap-2">
                      <Input value={form.logtoAppId} onChange={e => setForm(f => ({ ...f, logtoAppId: e.target.value }))} placeholder="M2M App ID" className="w-full text-xs" />
                      <Input value={form.logtoAppSecret} onChange={e => setForm(f => ({ ...f, logtoAppSecret: e.target.value }))} placeholder={cfg.logto.appSecretConfigured ? 'App Secret（已配置，留空不变）' : 'App Secret'} type="password" className="w-full text-xs" autoComplete="off" />
                    </div>
                    {cfg.logto.appSecretConfigured && <div className="text-[10px] text-green-400">Logto 凭证已配置（secret 不回显）</div>}
                    <div className="flex gap-2 items-end">
                      <Input value={form.logtoTestEmail} onChange={e => setForm(f => ({ ...f, logtoTestEmail: e.target.value }))} placeholder="测试邮箱（如 422501051@qq.com）" className="w-full text-xs" />
                      <Button variant="outline" size="sm" onClick={() => void logtoTest('send')} disabled={logtoBusy || !form.logtoTestEmail.trim()}>
                        <Send className="w-3.5 h-3.5" /> 发码
                      </Button>
                    </div>
                    <div className="flex gap-2 items-end">
                      <Input value={form.logtoTestCode} onChange={e => setForm(f => ({ ...f, logtoTestCode: e.target.value }))} placeholder="6 位验证码" className="w-full text-xs" />
                      <Button variant="outline" size="sm" onClick={() => void logtoTest('verify')} disabled={logtoBusy || !/^\d{6}$/.test(form.logtoTestCode)}>
                        <Send className="w-3.5 h-3.5" /> 校验
                      </Button>
                    </div>
                    {logtoMsg && <div className={`text-[10px] ${logtoMsg.ok ? 'text-green-400' : 'text-red-400'}`}>{logtoMsg.text}</div>}
                  </>
                ) : (
                  <>
                    <Input value={form.emailUrl} onChange={e => setForm(f => ({ ...f, emailUrl: e.target.value }))} placeholder="https://mail-provider/send" className="w-full text-xs" />
                    <Input value={form.emailFrom} onChange={e => setForm(f => ({ ...f, emailFrom: e.target.value }))} placeholder="发件署名（from）" className="w-full text-xs" />
                    {cfg.email.httpHeadersConfigured && <div className="text-[10px] text-green-400">已配置附加请求头（后台不回显）</div>}
                  </>
                )}
              </div>
            </div>
            </CardContent>
          </Card>

          {/* 收款配置（P3 payment）：个人收款码图/文案 + 确认模式 + 默认天数/次数；前台经 /api/license/pay/info 脱敏下发 */}
          <Card size="sm">
            <CardHeader className="flex flex-row items-center gap-2">
              <QrCode className="w-3.5 h-3.5 text-amber-400" />
              <CardTitle className="text-xs font-bold text-amber-300">收款配置（payment）</CardTitle>
              <span className="text-[10px] text-slate-500">前台"收款渠道"页展示 · 后台参数（模式/默认值）不下发前台</span>
            </CardHeader>
            <CardContent className="space-y-3">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <div>
                  {label('个人收款码图片地址（personalQrImage，可留空）')}
                  <Input value={form.paymentQrImage} onChange={e => setForm(f => ({ ...f, paymentQrImage: e.target.value }))} placeholder="https://.../qr.png 或 /uploads/qr.png 或 dataURI" className="w-full font-mono text-[11px]" />
                  <div className="flex items-center gap-2 mt-1">
                    {cfg.payment.personalQrImage && (
                      <img src={cfg.payment.personalQrImage} alt="收款码预览" className="w-14 h-14 rounded border border-[#2a2a4e] object-contain bg-black/40" onError={e => { (e.target as HTMLImageElement).style.display = 'none'; }} />
                    )}
                    <label className="text-[10px] px-2 py-1 rounded border border-amber-500/40 text-amber-300 hover:bg-amber-500/10 cursor-pointer">
                      上传收款码图片
                      <input
                        type="file"
                        accept="image/png,image/jpeg,image/webp"
                        className="hidden"
                        onChange={e => {
                          const file = e.target.files?.[0];
                          e.target.value = '';
                          if (!file) return;
                          if (file.size > 5 * 1024 * 1024) { setMsg({ ok: false, text: '图片超过 5MB，请压缩后上传' }); return; }
                          const reader = new FileReader();
                          reader.onload = async () => {
                            try {
                              const b = await adminFetch('/api/admin/payment/qr-upload', token, { method: 'POST', body: JSON.stringify({ dataUrl: String(reader.result) }) });
                              setForm(f => ({ ...f, paymentQrImage: b.url as string }));
                              setMsg({ ok: true, text: `已上传：${b.url}（记得保存配置）` });
                            } catch (err) { setMsg({ ok: false, text: err instanceof Error ? err.message : '上传失败' }); }
                          };
                          reader.readAsDataURL(file);
                        }}
                      />
                    </label>
                    <span className="text-[11px] text-slate-500">上传后自动填入地址，保存配置后生效</span>
                  </div>
                </div>
                {label('收款备注文案（personalQrText，可留空）')}
                <Input value={form.paymentQrText} onChange={e => setForm(f => ({ ...f, paymentQrText: e.target.value }))} placeholder="如：微信扫码付款后，请备注您的设备ID" className="w-full text-xs" />
                {label('购买/兑换链接（link，可留空；前台收款区显示"前往购买/兑换页"）')}
                <Input value={form.paymentLink} onChange={e => setForm(f => ({ ...f, paymentLink: e.target.value }))} placeholder="https://你的兑换码购买页链接" className="w-full font-mono text-[11px]" />
              </div>
              <div className="space-y-1.5">
                {label('确认模式（confirmMode）')}
                <Select value={form.paymentConfirmMode} onValueChange={(v) => setForm(f => ({ ...f, paymentConfirmMode: v as 'grant' | 'code' }))}>
                  <SelectTrigger className="w-full">
                    <SelectValue placeholder="选择确认模式" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="grant">直接授权（grant）— 确认订单后自动补授权</SelectItem>
                    <SelectItem value="code">生成兑换码（code）— 确认订单后返回兑换码</SelectItem>
                  </SelectContent>
                </Select>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    {label('默认天数（defaultDays）')}
                    <Input type="number" min={1} max={3650} value={form.paymentDays} onChange={e => setForm(f => ({ ...f, paymentDays: Number(e.target.value) }))} className="w-full text-xs" />
                  </div>
                  <div>
                    {label('默认次数（defaultQuota）')}
                    <Input type="number" min={1} max={100000} value={form.paymentQuota} onChange={e => setForm(f => ({ ...f, paymentQuota: Number(e.target.value) }))} className="w-full text-xs" />
                  </div>
                </div>
              </div>
            </div>
            </CardContent>
          </Card>

          {/* 地图与数据源（管理员手工控制瓦片/DEM/地理编码/直连模式） */}
          <Card size="sm">
            <CardHeader className="flex flex-row items-center gap-2">
              <MapIcon className="w-3.5 h-3.5 text-sky-400" />
              <CardTitle className="text-xs font-bold text-sky-300">地图与数据源（map）</CardTitle>
              <span className="text-[10px] text-slate-500">后台手工控制：瓦片/DEM/地理编码源与客户端直连模式，保存即时生效</span>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  {label('瓦片源（tileSource）— 2D/卫星/增强底图')}
                  <Select value={form.mapTileSource} onValueChange={(v) => setForm(f => ({ ...f, mapTileSource: v as 'auto' | 'china' | 'global' }))}>
                    <SelectTrigger className="w-full"><SelectValue placeholder="选择瓦片源策略" /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="auto">自动（国内优先自动降级，发布默认）</SelectItem>
                      <SelectItem value="china">强制国内（高德→腾讯→OSM 兜底）</SelectItem>
                      <SelectItem value="global">强制全球（OSM/Esri 优先，国内兜底）</SelectItem>
                    </SelectContent>
                  </Select>
                  {label('3D 卫星源（satelliteSource）— Cesium 卫星3D 底图')}
                  <Select value={form.mapSatelliteSource} onValueChange={(v) => setForm(f => ({ ...f, mapSatelliteSource: v as 'auto' | 'china' | 'global' }))}>
                    <SelectTrigger className="w-full"><SelectValue placeholder="选择 3D 卫星源" /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="auto">自动（高德卫星→Esri，默认）</SelectItem>
                      <SelectItem value="china">强制国内（高德卫星优先）</SelectItem>
                      <SelectItem value="global">强制全球（Esri 优先）</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1.5">
                  {label('DEM 源（demSource）— 高程数据')}
                  <Select value={form.mapDemSource} onValueChange={(v) => setForm(f => ({ ...f, mapDemSource: v as 'auto' | 'china' | 'global' }))}>
                    <SelectTrigger className="w-full"><SelectValue placeholder="选择 DEM 源" /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="auto">自动（Copernicus→Terrarium→Open-Meteo，默认）</SelectItem>
                      <SelectItem value="china">国内（暂无国内全球 DEM 源，同自动）</SelectItem>
                      <SelectItem value="global">强制全球（Copernicus GLO-30 优先）</SelectItem>
                    </SelectContent>
                  </Select>
                  {label('地理编码源（geocodeSource）— 地址→坐标')}
                  <Select value={form.mapGeocodeSource} onValueChange={(v) => setForm(f => ({ ...f, mapGeocodeSource: v as 'auto' | 'china' | 'global' }))}>
                    <SelectTrigger className="w-full"><SelectValue placeholder="选择地理编码源" /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="auto">自动（高德优先，nominatim 兜底，默认）</SelectItem>
                      <SelectItem value="china">强制国内（高德优先）</SelectItem>
                      <SelectItem value="global">强制全球（nominatim 优先）</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <div className="space-y-1.5">
                {label('客户端直连/代理模式（routeMode）')}
                <Select value={form.mapRouteMode} onValueChange={(v) => setForm(f => ({ ...f, mapRouteMode: v as 'proxy' | 'auto' | 'direct' }))}>
                  <SelectTrigger className="w-full"><SelectValue placeholder="选择直连模式" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="proxy">恒代理（服务端唯一出站出口，发布默认）</SelectItem>
                    <SelectItem value="auto">自动探测（直连可达则直连，否则代理）</SelectItem>
                    <SelectItem value="direct">恒直连（客户端直连第三方源，生产/开发均可用）</SelectItem>
                  </SelectContent>
                </Select>
                <div className="text-[10px] text-slate-500 leading-relaxed">
                  恒代理：瓦片/DEM/地理全部经服务端 /api/tiles 代理出站（客户端零直连，防火墙友好）。
                  恒直连：客户端直接请求高德/Esri/OSM（需公网可达，适合境内自建镜像/开发）。
                  自动：运行时探测直连可达性后决定。后台保存后 ≤60s 生效（客户端配置缓存）。
                </div>
              </div>
            </CardContent>
          </Card>

          {/* 管理员凭证 */}
          <Card size="sm">
            <CardHeader>
              <CardTitle className="text-xs font-bold text-amber-300">管理员凭证（admin）</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
            <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-400">
              当前模式：
              {cfg.admin.mode === 'token' ? '直配令牌' : cfg.admin.mode === 'password' ? '账号密码' : '未配置（管理路由 404）'}
              {cfg.admin.tokenConfigured && <span className="text-green-400">直配令牌已配置 ✓</span>}
              {cfg.admin.passwordConfigured && <span className="text-green-400">账号密码已配置 ✓</span>}
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                {label('管理员账号（username）')}
                <Input
                  value={form.adminUsername}
                  onChange={e => setForm(f => ({ ...f, adminUsername: e.target.value }))}
                  placeholder="留空 = 不修改"
                  className="w-full text-xs"
                  autoComplete="off"
                />
              </div>
              <div className="space-y-1.5">
                {label('管理员密码（留空 = 不修改；不回显）')}
                <Input
                  value={form.adminPassword}
                  onChange={e => setForm(f => ({ ...f, adminPassword: e.target.value }))}
                  placeholder={cfg.admin.passwordConfigured ? '••••••••（已配置，留空不变）' : '设置新密码（≥8 位）'}
                  type="password"
                  className="w-full text-xs"
                  autoComplete="new-password"
                />
              </div>
            </div>
            </CardContent>
          </Card>

          {/* LLM / 客户资料查询（P0：provider 可切换 OpenAI 兼容 / Gemini；baseUrl 可配支持 DeepSeek/通义/Ollama） */}
          <Card size="sm">
            <CardHeader>
              <CardTitle className="text-xs font-bold text-amber-300">AI / 资料查询</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                {label('服务商（provider）')}
                <Select value={form.llmProvider} onValueChange={(v) => setForm(f => ({ ...f, llmProvider: v }))}>
                  <SelectTrigger className="w-full">
                    <SelectValue placeholder="选择服务商" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="openai">OpenAI 兼容（默认）</SelectItem>
                    <SelectItem value="gemini">Gemini（Google）</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                {label(`API Key（${cfg.llm.apiKeyConfigured || cfg.gemini.apiKeyConfigured ? '已配置 ✓，留空不变' : '未配置'}）`)}
                <Input
                  value={form.llmKey}
                  onChange={e => setForm(f => ({ ...f, llmKey: e.target.value }))}
                  placeholder="留空 = 不修改"
                  type="password"
                  className="w-full text-xs"
                  autoComplete="off"
                />
              </div>
              <div className="space-y-1.5">
                {label('Base URL（OpenAI 兼容服务根地址）')}
                <Input
                  value={form.llmBaseUrl}
                  onChange={e => setForm(f => ({ ...f, llmBaseUrl: e.target.value }))}
                  placeholder="https://api.openai.com/v1 · DeepSeek: /v1 · Ollama: http://localhost:11434/v1"
                  className="w-full font-mono text-[11px]"
                  autoComplete="off"
                />
              </div>
              <div className="space-y-1.5">
                {label('默认模型（model）')}
                <Input
                  value={form.llmModel}
                  onChange={e => setForm(f => ({ ...f, llmModel: e.target.value }))}
                  placeholder={form.llmProvider === 'gemini' ? 'gemini-2.5-flash' : 'gpt-4o-mini / deepseek-chat / qwen-plus'}
                  className="w-full text-xs"
                  autoComplete="off"
                />
              </div>
              <div className="space-y-1.5">
                {label('客户资料查询令牌（profile.queryToken，仅读）')}
                <div className="w-full rounded-lg border border-input bg-transparent px-2.5 py-1.5 text-xs text-slate-500 dark:bg-input/30">
                  {cfg.profile.queryTokenConfigured ? '已配置 ✓' : '未配置（资料查询路由 404）'}
                </div>
              </div>
            </div>
            {form.llmProvider === 'gemini' && cfg.gemini.apiKeyConfigured && (
              <div className="text-[10px] text-slate-500">
                检测到旧配置 gemini.apiKey 已配置：留空上方 Key 时将自动回退使用（零改动升级）。
              </div>
            )}
            </CardContent>
          </Card>

          {/* 登录公告：用户登录/进入即弹窗展示，内容此处编辑 */}
          <Card size="sm">
            <CardHeader className="flex flex-row items-center gap-2 flex-wrap">
              <Megaphone className="w-3.5 h-3.5 text-sky-400" />
              <CardTitle className="text-xs font-bold text-sky-300">登录公告</CardTitle>
              <span className="text-[10px] text-slate-500">用户进入平台时弹窗展示一次（按版本号去重）；保存后重新进入生效</span>
              <label className="ml-auto flex items-center gap-1.5 text-[11px] text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={annEnabled}
                  onChange={e => setAnnEnabled(e.target.checked)}
                  className="accent-emerald-500"
                />
                启用公告
              </label>
            </CardHeader>
            <CardContent className="space-y-2">
              {contentMsg && <div className={`text-xs ${contentMsg.ok ? 'text-green-400' : 'text-red-400'}`}>{contentMsg.text}</div>}
              <div>
                <label className="text-[10px] text-slate-500 block mb-1">公告标题</label>
                <input
                  value={annTitle}
                  onChange={e => setAnnTitle(e.target.value)}
                  placeholder="平台公告"
                  className="w-full rounded-md bg-theme-inset/60 border border-theme px-2.5 py-1.5 text-xs text-slate-200 outline-none focus:border-sky-500/60"
                />
              </div>
              <div>
                <label className="text-[10px] text-slate-500 block mb-1">公告内容（支持 HTML）</label>
                <textarea
                  value={annBody}
                  onChange={e => setAnnBody(e.target.value)}
                  rows={4}
                  placeholder="欢迎辞 / 更新说明 / 维护预告…"
                  className="w-full rounded-md bg-theme-inset/60 border border-theme px-2.5 py-1.5 text-xs text-slate-200 outline-none focus:border-sky-500/60 resize-y font-mono"
                />
              </div>
              <div className="flex justify-end">
                <Button size="sm" onClick={() => void saveAnnouncement()} disabled={annSaving}>
                  {annSaving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
                  保存公告
                </Button>
              </div>
            </CardContent>
          </Card>

          {/* 文案管理（D3+需求 7）：config.json content 区全量 key-value 编辑器，前台 GET /api/content/:key 公开展示 */}
          <Card size="sm">
            <CardHeader className="flex flex-row items-center gap-2 flex-wrap">
              <Megaphone className="w-3.5 h-3.5 text-amber-400" />
              <CardTitle className="text-xs font-bold text-amber-300">文案管理（content 全量 key-value）</CardTitle>
              <span className="text-[10px] text-slate-500">前台 GET /api/content/:key 展示 · 空内容保存 = 删除 · 仅展示层生效，不触计算</span>
              <div className="ml-auto flex items-center gap-2">
                {contentBusy && <Loader2 className="w-3.5 h-3.5 animate-spin text-slate-400" />}
                <Button variant="outline" size="sm" onClick={() => void loadContent()} disabled={contentBusy}>
                  <RefreshCw className="w-3.5 h-3.5" /> 刷新
                </Button>
                <Button size="sm" onClick={() => void saveAllContent()} disabled={contentBusy} title="按 key 逐个保存（含新增与删除）">
                  <Save className="w-3.5 h-3.5" /> 全部保存
                </Button>
              </div>
            </CardHeader>
            <CardContent className="space-y-3">
              {contentMsg && <div className={`text-xs ${contentMsg.ok ? 'text-green-400' : 'text-red-400'}`}>{contentMsg.text}</div>}

              {/* 现有 key 列表：草稿优先 + 编辑/删除（D8 拖拽排到） */}
              {contentMap && Object.keys(contentMap).length > 0 && (
                <div className="flex flex-col gap-1.5 max-h-[260px] overflow-y-auto pr-1 border border-theme rounded-lg p-2">
                  {(contentOrder ?? Object.keys(contentMap)).map(k => {
                    const v = contentMap[k] ?? '';
                    return (
                    <div
                      key={k}
                      draggable
                      onDragStart={e => { setDragKey(k); e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', k); }}
                      onDragOver={e => { e.preventDefault(); e.dataTransfer.dropEffect = 'move'; }}
                      onDrop={e => {
                        e.preventDefault();
                        const from = dragKey;
                        setDragKey(null);
                        if (!from || from === k) return;
                        setContentOrder(prev => {
                          const arr = [...(prev ?? Object.keys(contentMap))];
                          const i = arr.indexOf(from);
                          const j = arr.indexOf(k);
                          if (i < 0 || j < 0) return prev;
                          arr.splice(i, 1);
                          arr.splice(j, 0, from);
                          try { localStorage.setItem('xmsy.adminContentOrder', JSON.stringify(arr)); } catch { /* 隐私模式：静默跳过持久化 */ }
                          return arr;
                        });
                      }}
                      onDragEnd={() => setDragKey(null)}
                      className={`flex items-start gap-2 group rounded-md px-1 py-0.5 transition-colors cursor-grab active:cursor-grabbing ${
                        dragKey === k ? 'opacity-50 bg-sky-500/10' : ''
                      }`}
                      title="按住拖动可调整显示顺序（本地偏好）"
                    >
                      <button
                        onClick={() => { setContentKey(k); setContentHtml(contentDrafts[k] ?? v); }}
                        className={`text-[10px] px-2 py-1 rounded border font-mono shrink-0 mt-0.5 transition-colors cursor-pointer ${
                          contentKey === k ? 'border-amber-500 text-amber-300 bg-amber-500/10' : 'border-theme text-slate-400 bg-theme-inset/40 hover:border-slate-500'
                        }`}
                        title="点击载入富文本编辑器"
                      >
                        {k}
                      </button>
                      <textarea
                        value={contentDrafts[k] ?? v}
                        onChange={e => setContentDrafts(prev => ({ ...prev, [k]: e.target.value }))}
                        rows={1}
                        className="flex-1 bg-theme-inset/50 border border-theme rounded px-2 py-1 text-[10px] font-mono text-slate-300 focus:border-amber-500/60 outline-none resize-y min-h-[26px] max-h-[80px] leading-relaxed"
                        placeholder="文案内容（HTML 富文本）…"
                      />
                      {contentDrafts[k] !== undefined && contentDrafts[k] !== v && (
                        <span className="text-[11px] text-amber-400 font-bold mt-1.5 shrink-0">已改</span>
                      )}
                      {contentSaving.has(k) ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin text-slate-500 mt-1 shrink-0" />
                      ) : (
                        <div className="flex flex-col gap-0.5 shrink-0">
                          <button
                            onClick={() => void saveContentKey(k, contentDrafts[k] ?? v)}
                            className="text-[11px] text-sky-400 hover:text-sky-300 opacity-0 group-hover:opacity-100 transition-opacity"
                            title="保存此 key"
                          >
                            保存
                          </button>
                          <button
                            onClick={() => void deleteContentKey(k)}
                            className="text-[11px] text-rose-400 hover:text-rose-300 opacity-0 group-hover:opacity-100 transition-opacity"
                            title="删除此 key（空内容 = 服务端删除）"
                          >
                            删除
                          </button>
                        </div>
                      )}
                    </div>
                    );
                  })}
                </div>
              )}
              {contentMap && Object.keys(contentMap).length === 0 && (
                <div className="text-[10px] text-slate-500 border border-dashed border-theme rounded-lg p-3">
                  暂无文案。下方输入 key 与内容后点「新增/保存」创建（默认可用 key：announcement = 首页公告；ui_texts = 通用显示文案 JSON）。
                </div>
              )}

              {/* 新增/编辑 key + 富文本编辑器（保存当前选中 key） */}
              <div className="flex flex-wrap items-center gap-2 pt-1 border-t border-theme/60">
                {label('key（字母/数字/连字符/下划线）')}
                <Input
                  value={contentKey}
                  onChange={e => setContentKey(e.target.value.replace(/[^A-Za-z0-9_-]/g, '').slice(0, 64))}
                  placeholder="announcement / ui_texts / 自定义…"
                  className="w-48 font-mono text-xs"
                />
                <Button size="sm" variant="outline" onClick={() => void saveContentKey(contentKey, contentHtml)} disabled={contentBusy || !contentKey.trim()} title="保存当前 key 的内容">
                  <Plus className="w-3.5 h-3.5" /> 新增/保存此 key
                </Button>
                <span className="text-[11px] text-slate-600">ui_texts 需为 JSON（见下方提示）；moduleLabels 为 JSON（模块显示名）</span>
              </div>
              <div>
                {label('内容（HTML 富文本；ui_texts 建议用下方 JSON 编辑器）')}
                <RichTextEditor value={contentHtml} onChange={setContentHtml} minHeight={140} placeholder="输入内容…" />
              </div>

              {/* ui_texts 快捷 JSON 编辑器（通用显示名/显示内容配置层） */}
              <details className="border border-theme rounded-lg p-2">
                <summary className="text-[10px] text-slate-400 cursor-pointer flex items-center gap-1">
                  <FileJson className="w-3.5 h-3.5 text-indigo-400" /> 通用显示文案 ui_texts（JSON 批量编辑：key → 文本；保存后前台全部挂载点即时生效）
                </summary>
                <div className="mt-2 flex flex-col gap-2">
                  <textarea
                    value={contentDrafts['ui_texts'] ?? contentMap?.ui_texts ?? ''}
                    onChange={e => setContentDrafts(prev => ({ ...prev, 'ui_texts': e.target.value }))}
                    rows={6}
                    className="bg-theme-inset/50 border border-theme rounded px-2 py-1.5 text-[10px] font-mono text-slate-300 focus:border-indigo-500/60 outline-none leading-relaxed"
                    placeholder={'{\n  "app.title": "星命易学",\n  "overview.title": "综合报告",\n  "side.group.luck": "命运推演"\n}'}
                  />
                  <div className="flex items-center gap-2">
                    <Button size="sm" variant="outline" onClick={() => void saveContentKey('ui_texts', contentDrafts['ui_texts'] ?? contentMap?.ui_texts ?? '')} disabled={contentBusy}>
                      <Save className="w-3.5 h-3.5" /> 保存 ui_texts
                    </Button>
                    <span className="text-[11px] text-slate-500">内置默认 key：{['app.title','app.subtitle','overview.title','export.title','report.title','announcement','footer.disclaimer','side.group.luck','side.group.fengshui','side.group.tools'].join(' / ')}</span>
                  </div>
                </div>
              </details>
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
};

export default SettingsTab;
