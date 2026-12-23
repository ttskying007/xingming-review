#!/usr/bin/env node
/**
 * **B5274 —— 服务端有、前端不调的端点：要分类，不许"存在着但没人用"。**
 *
 * 由来：B5273 修好 `/api/rectify-time` 之后查了一层 —— **前端零引用**。
 * 类似的还有 14 个。它们不一定是缺陷（有些是运维/探针/程序化入口），
 * 但"哪个是哪种"必须写清楚，否则下一个接手的人会以为"这功能在 UI 上"。
 *
 * 判据：`server.ts` + `server/routes/*.ts` 里声明的端点，若在 `src/**` 里**零字符串引用**，
 * 必须在 `CLASSIFIED` 里给出归类，否则 exit 1。
 *
 * 用法：`node scripts/audit_api_client_orphans.mjs [--gate] [--json]`
 */
import fs from 'node:fs';
import path from 'node:path';

const GATE = process.argv.includes('--gate');
const AS_JSON = process.argv.includes('--json');

/**
 * 前端零引用端点的归类（每一条都要能解释"为什么可以不接前端"）。
 * 新增一个前端不调的端点 ⇒ 必须在这里登记，否则红。
 */
const CLASSIFIED = {
  '/api/debug-chart': '调试用：手工 curl 排盘中间态（`docs/计算报告字段速查` 用），不进 UI',
  '/api/couple-analysis': '程序化/探针用：前端合婚走引擎本地计算（`HefanChartSVG`），此端点供脚本与后续接 AI 用',
  '/api/rectify-time': '**缺口（已登记）**：时辰反推的确定性部分（`rectifyBirthTime` 12 候选）在引擎侧可本地跑，前端未提供入口；端点已修好（B5273）等产品决定是否上 UI',
  '/api/analyze/bazi': '旧版单体系端点（前端统一走 /api/calculate 聚合；保留兼容脚本与第三方调用）',
  '/api/analyze/ziwei': '同上（旧版单体系）',
  '/api/analyze/tieban': '同上（旧版单体系）',
  '/api/analyze/shaozi': '同上（旧版单体系）',
  '/api/analyze/huangji': '同上（旧版单体系）',
  '/api/analyze/qizheng': '同上（旧版单体系）',
  '/api/analyze/fengshui': '同上（旧版单体系）',
  '/api/analyze/qimen': '同上（旧版单体系）',
  '/api/engines': '运维/巡检用：引擎注册表清单（`health_patrol`、`verify:prod` 之类消费）',
  '/api/engines/:name/health': '运维/巡检用：单引擎健康（同上）',
  '/api/fengshui/floorplan/ai-status': '运维用：户型 AI 识别模型是否就绪（前端在识别失败时按 503 兜底，不主动查）',
  '/api/fengshui/luopan': '程序化用：罗盘度数换算（前端有本地实现 `luopan_engine.ts`，此端点供脚本/第三方）',
};

function collectFiles() {
  const out = ['server.ts'];
  const dirs = ['server/routes'];
  for (const d of dirs) {
    if (!fs.existsSync(d)) continue;
    for (const f of fs.readdirSync(d)) if (f.endsWith('.ts')) out.push(path.join(d, f));
  }
  return out.filter((f) => fs.existsSync(f));
}

function walkSrc(dir, out = []) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) { if (!/node_modules|dist/.test(p)) walkSrc(p, out); }
    else if (/\.(ts|tsx)$/.test(e.name)) out.push(p);
  }
  return out;
}

const serverText = collectFiles().map((f) => fs.readFileSync(f, 'utf8')).join(String.fromCharCode(10));
const srcText = walkSrc('src').map((f) => fs.readFileSync(f, 'utf8')).join(String.fromCharCode(10));

const endpoints = [...new Set(
  [...serverText.matchAll(/app\.(?:post|put|get)\(\s*["']([^"']+)["']/g)].map((m) => m[1]),
)];

const orphans = endpoints.filter((e) => !srcText.includes(e));
const unclassified = orphans.filter((e) => !(e in CLASSIFIED));
const stale = Object.keys(CLASSIFIED).filter((e) => !orphans.includes(e));

if (AS_JSON) {
  console.log(JSON.stringify({ endpoints: endpoints.length, orphans: orphans.length, unclassified, stale, rows: orphans.map((e) => ({ endpoint: e, why: CLASSIFIED[e] ?? null })) }, null, 1));
} else {
  console.log(`端点 ${endpoints.length} ｜ 前端零引用 ${orphans.length}（均已分类 ${orphans.length - unclassified.length}）`);
  if (unclassified.length) {
    console.log('  ✗ 未分类（新增端点请写清"为什么前端不调"）：');
    for (const e of unclassified) console.log(`    · ${e}`);
  }
  if (stale.length) console.log(`  · 登记了但前端现在会调（可从表里删）：${stale.join(', ')}`);
}
process.exit(unclassified.length > 0 && GATE ? 1 : 0);
