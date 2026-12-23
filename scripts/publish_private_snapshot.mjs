#!/usr/bin/env node
/**
 * B5641 —— **把项目以"私有仓库 + 授权查看"的方式发布到 GitHub**。
 *
 * 背景：本仓库工作区 ~990MB、历史 pack **2.0GB**，且含 199MB 的模型文件与客户资料（PII）；
 * 直接 `git push` 到 GitHub 会因**单文件 >100MB / 仓库过大**被拒，且 PII 不该进任何远端。
 *
 * 因此本脚本发布的是**快照分支** `publish/private-snapshot`（孤儿提交，单 commit）：
 *   ✓ 源码 src / tests / server / scripts / tools / forge3d
 *   ✓ 文档 docs/**.md（审计/交接/台账）
 *   ✗ models/（332MB）、dist/、docs/evidence/（截图与 PDF）、server/data/（**含客户 PII**）、批命/（独立工程）
 *
 * 用法：
 *   GITHUB_TOKEN=ghp_xxx node scripts/publish_private_snapshot.mjs --repo xingming-review
 *   GITHUB_TOKEN=ghp_xxx node scripts/publish_private_snapshot.mjs --repo xingming-review --collaborator alice
 *   node scripts/publish_private_snapshot.mjs --archive            # 不联网：打 zip 直接发人
 *
 * Token 需要 `repo` 权限（classic）或 `Contents: read/write` + `Administration: write`（fine-grained）。
 * 安全：token 只用于当次 push 命令（不写入 .git/config），输出一律脱敏。
 */
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync } from 'node:fs';
import path from 'node:path';

const argv = process.argv.slice(2);
const opt = (name, fallback) => {
  const i = argv.indexOf(name);
  return i >= 0 && argv[i + 1] && !argv[i + 1].startsWith('--') ? argv[i + 1] : fallback;
};
const BRANCH = 'publish/private-snapshot';
const ARCHIVE = argv.includes('--archive');
const repoName = opt('--repo', 'xingming-review');
const collaborator = opt('--collaborator', '');
const visibilityPrivate = !argv.includes('--public');   // 默认私有（"隐藏"）

function run(cmd, args, opts = {}) {
  return execFileSync(cmd, args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], ...opts }).trim();
}

function die(msg) {
  console.error(`❌ ${msg}`);
  process.exit(1);
}

// ── 0. 前置：快照分支必须存在 ─────────────────────────────
try {
  run('git', ['rev-parse', '--verify', BRANCH]);
} catch {
  die(`缺少快照分支 ${BRANCH}。先运行：\n  node scripts/make_publish_snapshot.mjs`);
}
const treeStat = run('git', ['ls-tree', '-r', '-l', BRANCH])
  .split('\n')
  .reduce((acc, line) => {
    const m = /\s(\d+)\t/.exec(line);
    if (m) { acc.n += 1; acc.bytes += Number(m[1]); }
    return acc;
  }, { n: 0, bytes: 0 });
console.log(`📦 快照：${treeStat.n} 文件 / ${(treeStat.bytes / 1048576).toFixed(1)} MB（models/dist/证据库/客户资料已排除）`);

// ── 1. 离线打包（不需要 token / 网络）────────────────────
if (ARCHIVE) {
  const outDir = path.resolve('scripts/out');
  if (!existsSync(outDir)) mkdirSync(outDir, { recursive: true });
  const stamp = new Date().toISOString().slice(0, 10);
  const zip = path.join(outDir, `xingming-review-${stamp}.zip`);
  run('git', ['archive', '--format=zip', `--output=${zip}`, BRANCH]);
  console.log(`✅ 已打包：${zip}`);
  console.log('   直接发给对方即可（无需 GitHub 账号）；解压后是完整源码树。');
  process.exit(0);
}

// ── 2. 创建私有仓库并推送 ───────────────────────────────
const token = process.env.GITHUB_TOKEN || process.env.GH_TOKEN || process.env.GITHUB_PAT || '';
if (!token) {
  die('缺少 GITHUB_TOKEN（classic PAT，勾 repo；或 fine-grained：Contents RW + Administration RW）。\n'
    + '   生成：https://github.com/settings/tokens\n'
    + '   或先离线打包：node scripts/publish_private_snapshot.mjs --archive');
}
const api = 'https://api.github.com';
const headers = {
  Authorization: `Bearer ${token}`,
  Accept: 'application/vnd.github+json',
  'X-GitHub-Api-Version': '2022-11-28',
  'User-Agent': 'xmsy-publish',
};
const call = async (method, url, body, opts = {}) => {
  const res = await fetch(`${api}${url}`, { method, headers, body: body ? JSON.stringify(body) : undefined });
  const text = await res.text();
  let json = null;
  try { json = text ? JSON.parse(text) : null; } catch { /* 非 JSON */ }
  if (!res.ok) {
    // `allow404` 用于"仓库还不存在"的正常分支（首版在这里 die() ⇒ 永远走不到创建）
    if (opts.allow404 && res.status === 404) return null;
    const msg = json?.message ?? text.slice(0, 200);
    die(`${method} ${url} → ${res.status} ${msg}`);
  }
  return json;
};

const me = await call('GET', '/user');
console.log(`👤 已认证：${me.login}`);

let repo = await call('GET', `/repos/${me.login}/${repoName}`, undefined, { allow404: true });
if (repo) {
  console.log(`ℹ️  仓库已存在：${repo.html_url}（private=${repo.private}）`);
  // B5646：**已有仓库也要按本次参数对齐可见性** —— 否则"改成公开"只能靠手敲 API，
  // 下一次 `npm run publish:private` 又会把旧状态打印出来，结论对不上（实测踩过）。
  if (repo.private !== visibilityPrivate) {
    repo = await call('PATCH', `/repos/${me.login}/${repoName}`, { private: visibilityPrivate });
    console.log(`🔁 可见性已调整：private=${repo.private}（${visibilityPrivate ? '私有' : '公开'}）`);
  }
} else {
  repo = await call('POST', '/user/repos', {
    name: repoName,
    description: '星命溯源命盘分析系统 — 私有评审快照（源码/测试/文档）',
    private: visibilityPrivate,
    has_issues: true,
    has_wiki: false,
    auto_init: false,
  });
  console.log(`✅ 已创建${repo.private ? '私有' : '公开'}仓库：${repo.html_url}`);
}

// 推送（token 只出现在命令行，不落 .git/config）
const pushUrl = `https://x-access-token:${token}@github.com/${me.login}/${repoName}.git`;
console.log('🚀 推送快照分支 → main …');
try {
  run('git', ['push', '--force', pushUrl, `${BRANCH}:refs/heads/main`], { stdio: ['ignore', 'pipe', 'pipe'] });
} catch (e) {
  const stderr = String(e?.stderr ?? e?.message ?? '').replace(token, '***');
  die(`push 失败：${stderr.slice(0, 400)}`);
}
console.log(`✅ 已推送：${repo.html_url}/tree/main`);

// ── 3. 授权查看 ─────────────────────────────────────────
/**
 * 私有仓库**没有"凭链接匿名查看"**（这正是"隐藏"的代价）。可选的授权方式：
 *  ① 加协作者（推荐）：对方用 GitHub 账号访问，只读；
 *  ② 组织 + Team（多人时更好管）；
 *  ③ 直接发 zip（--archive）或短期的 read-only token（不推荐，撤销麻烦）。
 */
if (collaborator) {
  await call('PUT', `/repos/${me.login}/${repoName}/collaborators/${encodeURIComponent(collaborator)}`, { permission: 'pull' });
  console.log(`✅ 已邀请 ${collaborator}（只读 pull）。对方需在 GitHub 通知里接受邀请。`);
}
console.log(`
🔗 授权查看（私有仓库必须邀请，链接本身不授权）：
   1) 打开 ${repo.html_url}/settings/access
   2) 「Add people」→ 填对方 GitHub 用户名或邮箱 → 权限选 **Read**
   3) 对方接受邀请后即可访问 ${repo.html_url}
   批量/组织版：${repo.html_url}/settings/access → Add teams
   或现在就授权：GITHUB_TOKEN=… node scripts/publish_private_snapshot.mjs --repo ${repoName} --collaborator <对方用户名>

📎 若对方没有 GitHub 账号：node scripts/publish_private_snapshot.mjs --archive → 发 zip
`);
