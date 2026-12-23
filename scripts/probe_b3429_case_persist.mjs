/**
 * B3429 实机验证：命例库保存链路（RichTextEditor 输出的 HTML 能否往返）
 *
 * B3428 只验证编辑器能产出 <strong>/<em>/<h2>，没验证「保存后还能拿回来」。
 * 本探针走真实 API（登录 → POST /api/cases → GET → PUT → DELETE），断言编辑器 HTML
 * 在服务端存储中**原样往返**，并在 finally 里删除测试命例（不污染用户命例库）。
 *
 * 用法：
 *   PORT=3140 NODE_ENV=production node dist/server.cjs
 *   PROBE_BASE=http://127.0.0.1:3140 node scripts/probe_b3429_case_persist.mjs
 */
import { writeFileSync } from 'node:fs';
import process from 'node:process';
import { installOfflineProbeAuth } from './lib/probe_auth.mjs';
installOfflineProbeAuth();

const BASE = process.env.PROBE_BASE || 'http://127.0.0.1:3000';
const OUT = 'docs/evidence/_tmp_b3429_case_persist.json';
const NOTES = '<h2>保存链路验证</h2><p><strong>星命溯源</strong> <em>编辑器</em> HTML 往返测试</p>';

const api = async (path, init = {}) => {
  const r = await fetch(`${BASE}${path}`, {
    ...init,
    headers: { 'Content-Type': 'application/json', ...(init.headers || {}) },
  });
  let body = null;
  try { body = await r.json(); } catch { body = null; }
  return { status: r.status, body };
};

const run = async () => {
  const login = await api('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify({ identifier: '13800002700', password: 'Probe2757#ok', deviceId: 'probe-b3429' }),
  });
  const token = login.body?.token;
  if (!token) throw new Error('login failed: ' + JSON.stringify(login).slice(0, 200));
  const auth = { Authorization: `Bearer ${token}` };

  const out = { base: BASE, steps: {}, notes: NOTES };
  const id = `b3429_${Date.now().toString(36)}`;
  let created = false;
  try {
    // 1) 创建（模拟编辑器保存）
    const post = await api('/api/cases', {
      method: 'POST',
      headers: auth,
      body: JSON.stringify({
        id, name: 'B3429 保存链路测试（探针自动创建，随后删除）',
        birthYear: 1990, birthMonth: 5, birthDay: 12, birthHour: 8,
        gender: 'male', notes: NOTES, source: 'user',
      }),
    });
    out.steps.post = post.status;
    created = post.status === 200 || post.status === 201;

    // 2) 列表读回
    const list = await api('/api/cases', { headers: auth });
    const rows = Array.isArray(list.body?.cases) ? list.body.cases : (Array.isArray(list.body) ? list.body : []);
    const row = rows.find((c) => c.id === id);
    out.steps.listStatus = list.status;
    out.steps.found = !!row;
    out.steps.notesRoundTrip = row?.notes === NOTES;
    out.steps.notesHead = (row?.notes || '').slice(0, 60);

    // 3) 更新（编辑器二次保存）
    const notes2 = NOTES.replace('往返测试', '往返测试·已更新');
    // PUT 是「全量替换」语义（sanitizeCaseInput 要求必填字段），与前端一致：整行回传
    const put = await api(`/api/cases/${id}`, {
      method: 'PUT',
      headers: auth,
      body: JSON.stringify({
        name: 'B3429 保存链路测试（探针自动创建，随后删除）',
        birthYear: 1990, birthMonth: 5, birthDay: 12, birthHour: 8,
        gender: 'male', notes: notes2, source: 'user',
      }),
    });
    out.steps.put = put.status;
    const list2 = await api('/api/cases', { headers: auth });
    const rows2 = Array.isArray(list2.body?.cases) ? list2.body.cases : (Array.isArray(list2.body) ? list2.body : []);
    out.steps.updateRoundTrip = rows2.find((c) => c.id === id)?.notes === notes2;
  } finally {
    // 4) 清理（无论成败）
    if (created) {
      const del = await api(`/api/cases/${id}`, { method: 'DELETE', headers: auth });
      out.steps.delete = del.status;
      const list3 = await api('/api/cases', { headers: auth });
      const rows3 = Array.isArray(list3.body?.cases) ? list3.body.cases : (Array.isArray(list3.body) ? list3.body : []);
      out.steps.deletedClean = !rows3.some((c) => c.id === id);
    }
  }

  out.ok = out.steps.post === 200 || out.steps.post === 201
    ? out.steps.found && out.steps.notesRoundTrip && out.steps.updateRoundTrip && out.steps.deletedClean !== false
    : false;
  writeFileSync(OUT, JSON.stringify(out, null, 1), 'utf8');
  console.log(JSON.stringify(out));
  process.exit(out.ok ? 0 : 1);
};

run().catch((e) => { console.error('PROBE_ERR', String(e).slice(0, 300)); process.exit(1); });
