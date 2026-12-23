/**
 * B3854 — **回环请求必须显式绕过本机代理**（否则测到的是代理的 502，不是服务的行为）
 *
 * 现场：本轮想确认"DEM/瓦片端点是否可用"，用 `curl http://127.0.0.1:3000/api/dem/copernicus` 得到
 * **502 Bad Gateway / 0.24s / 0 字节**，一度判断"出站全挂 / 电路熔断打开"。
 * 实际是：本机 `HTTP_PROXY=http://127.0.0.1:7897`（Clash），curl 把**回环请求也发给代理**，
 * 代理直接回 502（响应头里带 `Proxy-Connection: keep-alive`，这就是线索）。
 * 加 `--noproxy '*'` 后同一端点：**200 / 0.32s / 28KB**；terrarium 瓦片 **200 / 1.53s / 56KB**。
 *
 * 规则：脚本里对 `127.0.0.1|localhost|$BASE` 发 HTTP 时——
 *   · Node `fetch`：undici **不读** `HTTP(S)_PROXY`（除 `verify:prod` 显式装 EnvHttpProxyAgent）⇒ 安全；
 *   · `curl`：**必须**带 `--noproxy '*'`（或 `--noproxy 127.0.0.1,localhost`）。
 *
 * 用法：node scripts/check_local_http_no_proxy.mjs [--quiet]   （违规 exit 1）
 */
import fs from 'node:fs';
import path from 'node:path';
import { stripCommentLines } from './lib/comment_strip.mjs';   // B4880

const QUIET = process.argv.includes('--quiet');
const ROOT = process.cwd();
const DIRS = ['scripts', 'tests'];
const LOCAL_HINT = /127\.0\.0\.1|localhost|\$\{?BASE\}?|\$\{?base\}?/;

function walk(dir, out = []) {
  let names = [];
  try { names = fs.readdirSync(dir); } catch { return out; }
  for (const n of names) {
    const p = path.join(dir, n);
    const st = fs.statSync(p);
    if (st.isDirectory()) walk(p, out);
    else if (/\.(mjs|js|ts)$/.test(n)) out.push(p);
  }
  return out;
}

const violations = [];
for (const dir of DIRS) {
  for (const file of walk(path.join(ROOT, dir))) {
    const rel = path.relative(ROOT, file);
    // 自身与它的锁里含"违规样例"（锁2 用违规文件做反证），不算违规
    const SKIP = [
      path.join('scripts', 'check_local_http_no_proxy.mjs'),
      path.join('tests', 'server', 'b3854_local_http_proxy_lock.test.ts'),
    ];
    if (SKIP.includes(rel)) continue;
    let text = '';
    try { text = fs.readFileSync(file, 'utf8'); } catch { continue; }
    // B4880：预剥注释（行号不变）
    stripCommentLines(text).split(String.fromCharCode(10)).forEach((line, i) => {
      const t = line.trim();
      if (!/\bcurl\b/.test(t)) return;                            // 只看 curl 调用行
      if (!LOCAL_HINT.test(t)) return;                            // 只看回环目标
      if (t.includes('--noproxy')) return;                        // 已显式绕过
      violations.push(`${rel}:${i + 1}  ${t.slice(0, 120)}`);
    });
  }
}

if (violations.length > 0) {
  console.error(`✗ 回环 curl 未带 --noproxy（会测到本机代理的 502，B3854 踩过）：`);
  for (const v of violations.slice(0, 20)) console.error('  · ' + v);
  process.exit(1);
}
if (!QUIET) console.log('✓ 回环 curl 均显式 --noproxy（或走 Node fetch）');
