/**
 * B3543 — LLM 端点健康巡检（只读、可反复跑）
 *
 * 背景：B3519 查到 AI 失败的三层原因时，全靠手工 curl 试探（哪个端点/模型能用）。
 * 这个脚本把「配置里的每个端点 × 每个模型」逐条 ping 一次，输出可读表格，便于决定配置顺序。
 *
 * 用法：node scripts/check_llm_endpoints.mjs [--timeout 20000] [--models 2]
 * 说明：
 *  - 每次都现读 `server/data/config.json`（敏感项不回显，只显示 host 与 key 尾号）；
 *  - 只发 `max_tokens: 8` 的最小请求，成本可忽略；
 *  - 输出 `<endpoint label> | <model> | HTTP/错误 | 耗时`，并按「200 可用」筛选汇总。
 */
import { readFileSync } from 'node:fs';
import path from 'node:path';

const args = process.argv.slice(2);
const argOf = (name, dflt) => {
  const i = args.indexOf(name);
  return i >= 0 && args[i + 1] ? args[i + 1] : dflt;
};
const TIMEOUT = Number(argOf('--timeout', '20000'));
/**
 * **B5152**：默认探测**每个端点的全部模型**（原来默认只探 3 个）。
 *
 * 现场：`--models` 默认 3 时，输出「可用组合 0/8」—— 而配置里其实有 **13** 个端点模型，
 * 其中 `free/gpt-5.6-luna`（apinex）与 `mistralai/ministral-14b`（xkiro）已被上游下架（**404**）。
 * 只探 3 个 ⇒ 读者会以为"共 8 个组合、0 个可用"，实际是"13 个、0 个可用 **且 2 个模型名已失效**"。
 * 传 `--models N` 仍然可以限制（快速巡检用），但**汇总行必须写出分母**（探测 X / 配置 Y）。
 */
const MODELS_PER_EP = Number(argOf('--models', '0')) || 0;   // 0 = 全部

const cfgPath = process.env.CONFIG_FILE ?? path.resolve(process.cwd(), 'server', 'data', 'config.json');
const cfg = JSON.parse(readFileSync(cfgPath, 'utf8'));
const llm = cfg.llm ?? {};
const endpoints = [];
/** 配置里端点模型的**总**数（分母：用来暴露"只探了一部分"） */
let configuredModels = 0;
if (llm.baseUrl) endpoints.push({ label: '(primary)', baseUrl: llm.baseUrl, apiKey: llm.apiKey, models: [llm.model].filter(Boolean) });
for (const e of llm.endpoints ?? []) endpoints.push({ label: e.label ?? '(endpoint)', baseUrl: e.baseUrl, apiKey: e.apiKey, models: e.models ?? [] });

const mask = (k) => (!k ? '(none)' : `${String(k).slice(0, 5)}…${String(k).slice(-4)}`);
const host = (u) => { try { return new URL(u).host; } catch { return u; } };

async function ping(baseUrl, apiKey, model) {
  const url = `${String(baseUrl).replace(/\/+$/, '')}/chat/completions`;
  const started = Date.now();
  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...(apiKey ? { Authorization: `Bearer ${apiKey}` } : {}) },
      body: JSON.stringify({ model, messages: [{ role: 'user', content: 'ping' }], max_tokens: 8 }),
      signal: AbortSignal.timeout(TIMEOUT),
    });
    let note = '';
    if (res.status !== 200) {
      const t = await res.text().catch(() => '');
      try { note = JSON.parse(t)?.error?.message ?? t; } catch { note = t; }
      note = String(note).slice(0, 90);
    }
    return { status: res.status, ms: Date.now() - started, note };
  } catch (e) {
    return { status: 'ERR', ms: Date.now() - started, note: String(e?.message ?? e).slice(0, 90) };
  }
}

const rows = [];
for (const ep of endpoints) {
  const allModels = [...new Set(ep.models)];
  const models = MODELS_PER_EP > 0 ? allModels.slice(0, MODELS_PER_EP) : allModels;
  configuredModels += allModels.length;
  if (models.length === 0) { rows.push({ ep: ep.label, model: '(未登记模型)', status: '-', ms: 0, note: '' }); continue; }
  for (const m of models) {
    const r = await ping(ep.baseUrl, ep.apiKey, m);
    rows.push({ ep: ep.label, host: host(ep.baseUrl), model: m, ...r });
  }
}

console.log(`\nLLM 端点巡检（config: ${cfgPath}）`);
console.log('─'.repeat(96));
for (const r of rows) {
  const ok = r.status === 200 ? '✅' : (r.status === 'ERR' ? '❌' : '⚠️');
  console.log(`${ok} ${String(r.ep).padEnd(22)} ${String(r.model).padEnd(34)} ${String(r.status).padEnd(6)} ${String(r.ms + 'ms').padEnd(8)} ${r.note ?? ''}`);
}
console.log('─'.repeat(96));
const usable = rows.filter((r) => r.status === 200);
console.log(`可用组合 ${usable.length}/${rows.length}（配置里共 ${configuredModels} 个端点模型${configuredModels > rows.length ? `；本次只探了 ${rows.length} 个` : ''}）${usable.length ? '：' + usable.map((r) => `${r.ep}/${r.model}`).join('、') : ''}`);
console.log(`（key 尾号仅用于区分：${endpoints.map((e) => `${e.label}=${mask(e.apiKey)}`).join(' | ')}）`);
process.exit(usable.length > 0 ? 0 : 1);
