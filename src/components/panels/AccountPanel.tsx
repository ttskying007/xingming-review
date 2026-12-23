/**
 * R8 商业化 — 账户面板（登录/注册/授权总览）
 *
 * 登录/注册双 Tab 表单 + 已登录视图（名字、模块授权与到期日、退出登录）。
 * enforce 未开启（dev）时仍可注册登录（授权展示为空），不影响功能使用。
 * R12 注册验证：按后台开关渲染邮箱/短信验证码输入（either 双开 → 择一）。
 * 注：R10 后台管理已迁出为独立页（#/admin 直达 + ADMIN_TOKEN 门禁），
 *     本面板不再渲染任何管理入口（普通用户不可见）。
 * P3 收款码购买：已登录视图在兑换码区下方展示收款码（GET /api/license/pay/info 脱敏配置：
 *     图 + 说明；未配置则提示走兑换码渠道）。node 环境无 jsdom，渲染行为由浏览器实测验收清单覆盖。
 */

import React, { useEffect, useState } from 'react';
import { UserCircle2, LogIn, UserPlus, LogOut, Loader2, CheckCircle2, KeyRound, ShieldCheck, QrCode, History, Trash2, RotateCcw } from 'lucide-react';
import { useLicenseStore } from '../../stores/licenseStore.ts';
import { describeRegisterBlockers, registerBlockersText, REGISTER_MIN_PASSWORD, normalizePhoneInput } from './register_blockers';
import { useModuleLabels } from './ModuleGate.tsx';
import { isGrantActive } from '../../utils/licenseDualTrack.ts';
import {
  listAnalysisHistory, deleteAnalysisHistory, loadAnalysisHistory,
  listArchivedHistory, restoreArchivedHistory,
  type HistoryListItem, type ArchivedHistoryItem,
} from '../../utils/server_history.ts';
import { useBirthInputStore } from '../../stores/birthInputStore.ts';

const inputCls =
  'w-full px-3 py-2 rounded-lg text-xs text-slate-200 bg-[#141432] border border-[#2a2a4e] focus:border-amber-500 outline-none';

const AccountPanel: React.FC = () => {
  // G41 模块显示名称（服务端 content.moduleLabels 优先，缺省回退内置）
  const labels = useModuleLabels();
  const { user, grants, enforce, init, login, register, logout, redeem, deviceId, registerVerify, sendVerifyCode, payInfo, clockSkew } = useLicenseStore();
  const [tab, setTab] = useState<'login' | 'register'>('login');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  // R：云端历史（服务端全量缓存）
  const [history, setHistory] = useState<HistoryListItem[] | null>(null);
  // B3557：被裁剪归档的历史——服务端「先归档再删」后必须对用户可见，否则等于静默少了几条
  const [archived, setArchived] = useState<ArchivedHistoryItem[]>([]);
  const [historyBusy, setHistoryBusy] = useState(false);
  // P3 收款码配置（脱敏：enabled + 图/文案；未配置 enabled=false）
  const [pay, setPay] = useState<{ enabled: boolean; personalQrImage?: string; personalQrText?: string; link?: string } | null>(null);

  // 登录表单
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  // 注册表单
  const [regName, setRegName] = useState('');
  const [regPhone, setRegPhone] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regPassword, setRegPassword] = useState('');
  // R12 注册验证码（邮箱/短信 + 发送倒计时）
  const [regEmailCode, setRegEmailCode] = useState('');
  const [regSmsCode, setRegSmsCode] = useState('');
  // R16 注册来源（下拉 + 「其他」自由输入）
  const [regSource, setRegSource] = useState(''); // 当前选中项（''=未选择）
  const [regSourceOther, setRegSourceOther] = useState(''); // 「其他」自由输入
  const [verifyBusy, setVerifyBusy] = useState(false);
  const [countdown, setCountdown] = useState(0);
  // 兑换码
  const [code, setCode] = useState('');

  useEffect(() => {
    void init();
  }, [init]);

  // P3 拉取收款码配置（挂载时一次；与 ModuleGatePay 同源 /api/license/pay/info）
  useEffect(() => {
    void payInfo().then(setPay);
  }, [payInfo]);

  // R：登录后拉取云端历史列表
  useEffect(() => {
    if (!user) { setHistory(null); return; }
    const token = useLicenseStore.getState().token;
    if (!token) return;
    setHistoryBusy(true);
    void Promise.all([listAnalysisHistory(token), listArchivedHistory(token)])
      .then(([h, a]) => { setHistory(h); setArchived(a); setHistoryBusy(false); });
  }, [user]);

  /** R：恢复历史到排盘输入（回填出生信息，提示重新排盘） */
  const restoreHistory = async (id: string) => {
    const token = useLicenseStore.getState().token;
    if (!token) return;
    setHistoryBusy(true);
    // B3588：找回只回填出生输入 → 只取元数据（不必拉 31MB 完整报告，线上实测 2.0s → 数十毫秒）
    const detail = await loadAnalysisHistory(id, token, { metaOnly: true });
    setHistoryBusy(false);
    if (!detail) { setMessage({ ok: false, text: '历史记录加载失败' }); return; }
    const b = detail.birthData as Record<string, any>;
    if (typeof b?.birthDate === 'string' && typeof b?.birthTime === 'string') {
      const [yy, mm, dd] = b.birthDate.split('-').map(Number);
      const [hh, mi] = b.birthTime.split(':').map(Number);
      if (!yy || !mm || !dd || hh == null) {
        setMessage({ ok: false, text: '该记录出生信息格式异常，无法恢复' });
        return;
      }
      useBirthInputStore.getState().setBirthData({
        year: yy, month: mm, day: dd,
        hour: hh, minute: mi ?? 0,
        ...(b.gender === 'female' || b.gender === 'male' ? { gender: b.gender } : {}),
      });
      setMessage({ ok: true, text: `已恢复「${detail.title}」的排盘输入，请前往排盘面板重新分析` });
    } else {
      setMessage({ ok: false, text: '该记录缺少完整出生信息，无法恢复' });
    }
  };

  /** R：删除云端历史 */
  const removeHistory = async (id: string) => {
    const token = useLicenseStore.getState().token;
    if (!token) return;
    const ok = await deleteAnalysisHistory(id, token);
    if (ok) {
      setHistory((h) => (h ?? []).filter((x) => x.id !== id));
      setMessage({ ok: true, text: '已删除' });
    } else {
      setMessage({ ok: false, text: '删除失败' });
    }
  };


  // R12 注册验证需求推导：required 必验通道；either+双开 → 择一（两通道都渲染）
  const rv = registerVerify;
  const needEmail = !!rv && (rv.required.email || (rv.mode === 'either' && rv.emailVerify && rv.smsVerify));
  const needSms = !!rv && (rv.required.sms || (rv.mode === 'either' && rv.emailVerify && rv.smsVerify));
  const verifyHint = rv?.mode === 'none'
    ? ''
    : rv?.required.email && rv?.required.sms ? '注册须通过邮箱 + 短信双验证'
    : rv?.required.email ? '注册须通过邮箱验证'
    : rv?.required.sms ? '注册须通过短信验证'
    : rv?.mode === 'either' && rv?.emailVerify && rv?.smsVerify ? '注册须通过邮箱或短信任一验证'
    : '';

  /** 发送验证码（通道开关由后台 config.json 控制；失败提示引导后台配置） */
  const sendCode = async (channel: 'email' | 'sms') => {
    const to = channel === 'email' ? regEmail.trim() : regPhone.trim();
    if (!to) { setMessage({ ok: false, text: channel === 'email' ? '请先填写邮箱' : '请先填写手机号' }); return; }
    if (verifyBusy || countdown > 0) return;
    setVerifyBusy(true);
    setMessage(null);
    const r = await sendVerifyCode(channel, to);
    setVerifyBusy(false);
    if (!r.ok) {
      setMessage({ ok: false, text: r.error ?? '验证码发送失败' });
      return;
    }
    setMessage({ ok: true, text: `验证码已发送至${channel === 'email' ? '邮箱' : '手机'}，10 分钟内有效` });
    setCountdown(60);
  };

  const run = async (fn: () => Promise<{ ok: boolean; error?: string; attemptsLeft?: number }>, okText: string) => {
    if (busy) return;
    setBusy(true);
    setMessage(null);
    const result = await fn();
    setBusy(false);
    // B2630：锁定前剩余尝试次数预警（后 2 次提示）
    const warn = !result.ok && result.attemptsLeft ? `（还可尝试 ${result.attemptsLeft} 次，超将被锁 15 分钟）` : '';
    setMessage(result.ok ? { ok: true, text: okText } : { ok: false, text: (result.error ?? '操作失败') + warn });
  };

  const now = Date.now();
  // D2 双轨过滤：次数轨 expiresAt 恒为 0，须按 isGrantActive 判定（时间未到期 OR 次数未用完）
  const activeGrants = grants.filter(g => isGrantActive(g, now));

  /**
   * B4464：注册按钮的 `disabled` 与「还差什么」提示**同源**（同一个纯函数），
   * 否则"填完还点不动、也没有提示"会再次出现（旧实现把解释全写在 onClick 里，disabled 时永远不执行）。
   */
  const registerBlockers = describeRegisterBlockers({
    name: regName, phone: regPhone, email: regEmail, password: regPassword,
    source: regSource, sourceOther: regSourceOther,
    needSms, smsCode: regSmsCode, needEmail, emailCode: regEmailCode,
  });
  const registerBlockersHint = registerBlockersText({
    name: regName, phone: regPhone, email: regEmail, password: regPassword,
    source: regSource, sourceOther: regSourceOther,
    needSms, smsCode: regSmsCode, needEmail, emailCode: regEmailCode,
  });

  return (
    <div className="h-full overflow-y-auto p-6">
      <div className="max-w-md mx-auto space-y-4">
        <div className="flex items-center gap-2 text-amber-400">
          <UserCircle2 className="w-5 h-5" />
          <h2 className="text-base font-bold">账户中心</h2>
        </div>

        {user ? (
          /* ── 已登录视图 ── */
          <div
            className="rounded-xl p-5 space-y-4"
            style={{ background: 'rgba(10,10,26,0.90)', border: '1px solid rgba(42,42,78,0.6)' }}
          >
            <div className="flex items-center justify-between">
              <div>
                <div className="text-sm font-bold text-slate-200">{user.name}</div>
                <div className="text-[10px] text-slate-500 mt-0.5">已登录 · 授权跟随账号可跨设备使用</div>
                {/* 时钟偏差提示：本地与服务器时钟差 >2min 会影响授权到期判定，提醒用户校准系统时间 */}
                {Math.abs(clockSkew ?? 0) > 2 * 60 * 1000 && (
                  <div className="text-[10px] text-amber-400/90 mt-1">
                    ⚠ 本地与服务器时间偏差 {Math.round(Math.abs(clockSkew!) / 60000)} 分钟（授权到期判定以服务器为准，请校准设备系统时间）
                  </div>
                )}
              </div>
              <button
                onClick={() => { logout(); setMessage(null); }}
                className="flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs text-slate-300 bg-theme-card border border-theme hover:border-red-500/60 cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" /> 退出
              </button>
            </div>

            <div className="border-t border-theme pt-3 space-y-2">
              <div className="flex items-center gap-1.5 text-xs text-slate-300 font-medium">
                <ShieldCheck className="w-3.5 h-3.5 text-green-400" /> 模块授权
              </div>
              {enforce === false && (
                <div className="text-[10px] text-slate-500">当前部署未开启授权校验，全部功能可用。</div>
              )}
              {activeGrants.length === 0 ? (
                <div className="text-[10px] text-slate-500">暂无有效授权，可在下方输入兑换码激活。</div>
              ) : (
                <ul className="space-y-1">
                  {activeGrants.map(g => (
                    <li key={g.module} className="flex justify-between text-[11px] text-slate-300">
                      <span>{labels[g.module] ?? g.module}</span>
                      <span className="text-slate-500">
                        {g.quota != null
                          ? `剩余 ${g.quota - (g.used ?? 0)} 次`
                          : `至 ${new Date(g.expiresAt).toLocaleDateString()}`}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {/* 登录态兑换：授权入账号 */}
            <div className="border-t border-theme pt-3 space-y-2">
              <div className="flex items-center gap-1.5 text-xs text-slate-300 font-medium">
                <KeyRound className="w-3.5 h-3.5 text-amber-400" /> 兑换码激活（绑定账号）
              </div>
              <div className="flex gap-2">
                <input
                  value={code}
                  onChange={e => setCode(e.target.value)}
                  placeholder="XM-XXX-30D-XXXXXXXX-XXXXXXXXXX"
                  className={`${inputCls} font-mono`}
                  spellCheck={false}
                />
                <button
                  onClick={() => run(async () => { const r = await redeem(code); if (r.ok) setCode(''); return r; }, '兑换成功，授权已绑定账号！')}
                  disabled={busy || !code.trim()}
                  className="px-4 py-2 rounded-lg text-xs font-medium bg-amber-500/90 hover:bg-amber-500 text-slate-900 disabled:opacity-40 cursor-pointer shrink-0"
                >
                  {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : '兑换'}
                </button>
              </div>
            </div>

            {/* P3 收款码购买（Task 3.2：账户下方收款码/兑换码展示；未配置则提示走兑换码渠道） */}
            <div className="border-t border-theme pt-3 space-y-2">
              <div className="flex items-center gap-1.5 text-xs text-slate-300 font-medium">
                <QrCode className="w-3.5 h-3.5 text-amber-400" /> 收款码购买
              </div>
              {pay && !pay.enabled ? (
                <div className="text-[10px] text-slate-500 leading-relaxed">个人收款渠道未开通，请通过兑换码平台购买激活。</div>
              ) : (
                <div className="space-y-2">
                  {pay?.personalQrImage && (
                    <img
                      src={pay.personalQrImage}
                      alt="收款码"
                      className="w-36 h-36 rounded-lg border border-[#2a2a4e] mx-auto block object-contain"
                    />
                  )}
                  {pay?.personalQrText && <p className="text-[10px] text-slate-400 leading-relaxed">{pay.personalQrText}</p>}
                  {pay?.link && (
                    <a href={pay.link} target="_blank" rel="noreferrer" className="inline-block text-[11px] text-amber-400 hover:underline cursor-pointer">
                      → 前往购买/兑换页（外部链接）
                    </a>
                  )}
                  <p className="text-[10px] text-slate-500 leading-relaxed">转账后请提交付款凭证（模块锁定卡内「购买」入口），或使用上方兑换码直接激活授权。</p>
                </div>
              )}
            </div>

            {/* R：云端历史（服务端全量缓存，跨设备可恢复） */}
            <div className="border-t border-theme pt-3 space-y-2">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1.5 text-xs text-slate-300 font-medium">
                  <History className="w-3.5 h-3.5 text-sky-400" /> 云端历史
                  <span className="text-[11px] text-slate-500 font-normal">（服务端全量缓存 · 跨设备可恢复）</span>
                </div>
                <button
                  onClick={() => {
                    const t = useLicenseStore.getState().token; if (!t) return;
                    setHistoryBusy(true);
                    void Promise.all([listAnalysisHistory(t), listArchivedHistory(t)])
                      .then(([h, a]) => { setHistory(h); setArchived(a); setHistoryBusy(false); });
                  }}
                  className="text-[10px] text-sky-400 hover:underline cursor-pointer"
                >
                  {historyBusy ? '刷新中…' : '刷新'}
                </button>
              </div>
              {historyBusy && history === null ? (
                <div className="flex items-center gap-1.5 text-[10px] text-slate-500">
                  <Loader2 className="w-3 h-3 animate-spin" /> 加载历史…
                </div>
              ) : !history || history.length === 0 ? (
                <div className="text-[10px] text-slate-500">暂无云端历史。登录状态下每次分析结果会自动存至服务端，换设备登录同一账号即可查看恢复。</div>
              ) : (
                <div className="max-h-48 overflow-y-auto space-y-1 pr-1 custom-scrollbar">
                  {history.map((h) => (
                    <div key={h.id} className="flex items-center gap-2 rounded-lg border border-[#2a2a4e] bg-[#141432]/60 px-2 py-1.5">
                      <div className="flex-1 min-w-0">
                        <div className="text-[11px] text-slate-200 truncate">{h.title}</div>
                        <div className="text-[11px] text-slate-500">
                          {new Date(h.createdAt).toLocaleString()}{h.hasFull ? ' · 含完整结果' : ' · 仅参数'}
                        </div>
                      </div>
                      <button
                        onClick={() => void restoreHistory(h.id)}
                        className="flex items-center gap-0.5 text-[10px] text-sky-400 hover:underline cursor-pointer shrink-0"
                        title="回填出生信息并重新分析"
                      >
                        <RotateCcw className="w-3 h-3" /> 恢复
                      </button>
                      <button
                        onClick={() => void removeHistory(h.id)}
                        className="flex items-center text-[10px] text-red-400 hover:underline cursor-pointer shrink-0"
                        title="删除"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
              {archived.length > 0 && (
                <div className="mt-2 rounded-lg border border-amber-500/30 bg-amber-500/5 px-2 py-1.5 space-y-1">
                  <div className="text-[10px] text-amber-300/90">
                    已归档 {archived.length} 条（服务端为控制体积从热列表移出，数据未删除，可随时找回）
                  </div>
                  <div className="max-h-32 overflow-y-auto space-y-1 pr-1 custom-scrollbar">
                    {archived.map((a) => (
                      <div key={a.id} className="flex items-center gap-2 rounded border border-[#2a2a4e] bg-[#141432]/60 px-2 py-1">
                        <div className="flex-1 min-w-0">
                          <div className="text-[10px] text-slate-300 truncate">{a.title}</div>
                          <div className="text-[11px] text-slate-500">
                            {new Date(a.archivedAt).toLocaleString()} 归档 · {a.reason === 'volume' ? '超体积上限' : '超条数上限'}
                          </div>
                        </div>
                        <button
                          onClick={() => {
                            const t = useLicenseStore.getState().token; if (!t) return;
                            void restoreArchivedHistory(a.id, t).then((ok) => {
                              if (!ok) { setMessage({ ok: false, text: '找回失败，请稍后重试' }); return; }
                              setMessage({ ok: true, text: '已找回，见上方云端历史' });
                              void Promise.all([listAnalysisHistory(t), listArchivedHistory(t)])
                                .then(([h, ar]) => { setHistory(h); setArchived(ar); });
                            });
                          }}
                          className="flex items-center gap-0.5 text-[10px] text-amber-300 hover:underline cursor-pointer shrink-0"
                          title="放回云端历史"
                        >
                          <RotateCcw className="w-3 h-3" /> 找回
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        ) : (
          /* ── 未登录：登录/注册双 Tab ── */
          <div
            className="rounded-xl p-5 space-y-4"
            style={{ background: 'rgba(10,10,26,0.90)', border: '1px solid rgba(42,42,78,0.6)' }}
          >
            <div className="flex gap-1 p-1 rounded-lg bg-[#141432]">
              {(['login', 'register'] as const).map(t => (
                <button
                  key={t}
                  onClick={() => { setTab(t); setMessage(null); }}
                  className={`flex-1 flex items-center justify-center gap-1 py-1.5 rounded-md text-xs font-medium cursor-pointer ${
                    tab === t ? 'bg-amber-500/90 text-slate-900' : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {t === 'login' ? <LogIn className="w-3.5 h-3.5" /> : <UserPlus className="w-3.5 h-3.5" />}
                  {t === 'login' ? '登录' : '注册'}
                </button>
              ))}
            </div>

            {tab === 'login' ? (
              <div className="space-y-2">
                <input value={identifier} onChange={e => setIdentifier(e.target.value)} placeholder="手机号或邮箱" className={inputCls} />
                <input
                  value={password}
                  onChange={e => setPassword(e.target.value)}
                  onKeyDown={e => e.key === 'Enter' && run(() => login(identifier, password), '登录成功！')}
                  type="password"
                  placeholder="密码"
                  className={inputCls}
                />
                <button
                  onClick={() => run(() => login(identifier, password), '登录成功！')}
                  disabled={busy || !identifier.trim() || !password}
                  className="w-full py-2 rounded-lg text-xs font-medium bg-amber-500/90 hover:bg-amber-500 text-slate-900 disabled:opacity-40 cursor-pointer"
                >
                  {busy ? <Loader2 className="w-4 h-4 animate-spin mx-auto" /> : '登录'}
                </button>
                <p className="text-[10px] text-slate-500">登录后本设备已有授权自动并入账号。忘记密码请联系客服人工重置。</p>
              </div>
            ) : (
              <div className="space-y-2">
                <input value={regName} onChange={e => setRegName(e.target.value)} placeholder="名字（必填）" className={inputCls} />
                <input value={regPhone} onChange={e => setRegPhone(e.target.value)} placeholder="手机号（必填）" className={inputCls} />
                <input value={regEmail} onChange={e => setRegEmail(e.target.value)} placeholder="邮箱（必填）" className={inputCls} />
                {/* R16 注册来源（必填；「其他」自由输入 ≤32 字） */}
                <select value={regSource} onChange={e => setRegSource(e.target.value)} className={inputCls}>
                  <option value="" disabled>从哪里知道我们（必填）</option>
                  <option value="小红书">小红书</option>
                  <option value="抖音">抖音</option>
                  <option value="X（推特）">X（推特）</option>
                  <option value="朋友推荐">朋友推荐</option>
                  <option value="其他">其他</option>
                </select>
                {regSource === '其他' && (
                  <input value={regSourceOther} onChange={e => setRegSourceOther(e.target.value)} placeholder="请填写具体来源（≤32 字）" className={inputCls} maxLength={32} />
                )}
                {/* R12 注册验证码（后台开关控制；either 双开 → 择一） */}
                {needSms && (
                  <div className="flex gap-2">
                    <input value={regSmsCode} onChange={e => setRegSmsCode(e.target.value)} placeholder="短信验证码" className={inputCls} inputMode="numeric" maxLength={6} />
                    <button
                      onClick={() => void sendCode('sms')}
                      disabled={verifyBusy || countdown > 0}
                      className="px-3 py-2 rounded-lg text-xs font-medium bg-theme-card border border-theme hover:border-amber-500/60 text-slate-300 disabled:opacity-40 cursor-pointer shrink-0"
                    >
                      {verifyBusy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : countdown > 0 ? `${countdown}s` : '发送验证码'}
                    </button>
                  </div>
                )}
                {needEmail && (
                  <div className="flex gap-2">
                    <input value={regEmailCode} onChange={e => setRegEmailCode(e.target.value)} placeholder="邮箱验证码" className={inputCls} inputMode="numeric" maxLength={6} />
                    <button
                      onClick={() => void sendCode('email')}
                      disabled={verifyBusy || countdown > 0}
                      className="px-3 py-2 rounded-lg text-xs font-medium bg-theme-card border border-theme hover:border-amber-500/60 text-slate-300 disabled:opacity-40 cursor-pointer shrink-0"
                    >
                      {verifyBusy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : countdown > 0 ? `${countdown}s` : '发送验证码'}
                    </button>
                  </div>
                )}
                {verifyHint && <div className="text-[10px] text-amber-400/80">{verifyHint}</div>}
                <input value={regPassword} onChange={e => setRegPassword(e.target.value)} type="password" placeholder={`密码（至少 ${REGISTER_MIN_PASSWORD} 位，必填）`} className={inputCls} />
                {regPassword.length > 0 && regPassword.length < REGISTER_MIN_PASSWORD && (
                  <div data-testid="register_password_hint" className="text-[10px] text-slate-500">
                    密码 {regPassword.length}/{REGISTER_MIN_PASSWORD} 位
                  </div>
                )}
                <button
                  onClick={() => {
                    // R9 四项全必填：前端先行校验，避免无谓请求
                    if (!regName.trim()) { setMessage({ ok: false, text: '名字必填' }); return; }
                    if (!regPhone.trim()) { setMessage({ ok: false, text: '手机号必填' }); return; }
                    if (!regEmail.trim()) { setMessage({ ok: false, text: '邮箱必填' }); return; }
                    if (regPassword.length < 8) { setMessage({ ok: false, text: '密码至少 8 位' }); return; }
                    if (needSms && !regSmsCode.trim()) { setMessage({ ok: false, text: '请先获取并填写短信验证码' }); return; }
                    if (needEmail && !regEmailCode.trim()) { setMessage({ ok: false, text: '请先获取并填写邮箱验证码' }); return; }
                    // R16 来源必填（「其他」需填具体来源）
                    const finalSource = regSource === '其他' ? regSourceOther.trim() : regSource;
                    if (!finalSource) { setMessage({ ok: false, text: '请选择从哪里知道我们' }); return; }
                    if (finalSource.length > 32) { setMessage({ ok: false, text: '来源过长（≤32 字符）' }); return; }
                    void run(
                      () => register({
                        name: regName,
                        // B4465：与服务端同一归一化（`+86 138-0000-0000` 成就 `13800000000`）
                        phone: normalizePhoneInput(regPhone.trim()),
                        email: regEmail.trim(),
                        password: regPassword,
                        emailCode: regEmailCode.trim() || undefined,
                        smsCode: regSmsCode.trim() || undefined,
                        source: finalSource,
                      }),
                      '注册成功，已自动登录！',
                    );
                  }}
                  disabled={busy || registerBlockers.length > 0}
                  title={busy ? undefined : registerBlockers.join('；') || undefined}
                  className="w-full py-2 rounded-lg text-xs font-medium bg-amber-500/90 hover:bg-amber-500 text-slate-900 disabled:opacity-40 cursor-pointer"
                >
                  {busy ? <Loader2 className="w-4 h-4 animate-spin mx-auto" /> : '注册并登录'}
                </button>
                {/**
                 * B4464 —— **必须写出"还差什么"**（用户反馈：填完也点不动，且没有任何提示）。
                 * 只在有阻塞原因时显示，避免常显噪音（B4212 同口径）。
                 */}
                {!busy && registerBlockersHint && (
                  <div data-testid="register_blockers" className="text-[10px] text-amber-400/90 leading-relaxed">
                    {registerBlockersHint}
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {message && (
          <div className={`flex items-center gap-1.5 text-xs ${message.ok ? 'text-green-400' : 'text-red-400'}`}>
            {message.ok && <CheckCircle2 className="w-3.5 h-3.5" />}
            {message.text}
          </div>
        )}

        <div className="text-[10px] text-slate-600">设备标识：{deviceId}</div>
      </div>
    </div>
  );
};

export default AccountPanel;
