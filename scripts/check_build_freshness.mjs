/**
 * B3416：构建产物新鲜度闸门（发布前只读检查，不起服务）
 *
 * 背景（真实事故）：B3415 修了阴宅引擎真实回归（B3388 全灭兜底绕过 strict 圆约束）
 *   改了 `src/engine/fengshui/yin/{index,point_selection}.ts`，但**没有重新构建**——
 *   `dist/server.cjs`（17:26）早于源文件（20:2x），`index.html` build-id 与
 *   `public/sw.js` CACHE_NAME 仍停在 B3414 的 `911933d5`。
 *   后果有两层：
 *     ① 生产发布出去的是**旧引擎**（修复不生效，且 build/tsc/vitest 全绿也发现不了）；
 *     ② SW 缓存版本没变 → 老客户端继续命中旧缓存。
 *
 * 检查项：
 *  1. `index.html` build-id 与 `public/sw.js` CACHE_NAME 同步且格式合法
 *  2. 工作区无**已跟踪文件**改动时，build-id 的 git hash 必须等于 HEAD 短 hash
 *     （脏工作区允许 `hash-d-<stamp>` 指纹形态；未跟踪产物不算脏）
 *  3. `dist/server.cjs` / `dist/index.html` 存在，且不早于构建输入
 *     （src/ · server/（排除 server/data 缓存与日志）· server.ts · vite.config.ts · index.html）
 *     的最新 mtime
 *
 * 用法：node scripts/check_build_freshness.mjs
 * 退出码：0 = 新鲜；1 = 陈旧/缺失（逐条打印差异）
 */
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
// B4335：构建输入的内容指纹（同步函数里不能用 await import）
import * as BUILD_MANIFEST_LIB from './lib/build_manifest.mjs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import process from 'node:process';

export const PARSE_ERROR = 'parse-error';

/** 构建输入根（相对 cwd）；dist 必须不早于这些路径下任意文件 */
// B3624：与 CODE_COMMIT_PATHS 同源 —— 会进产物的脚本（SW 注入器、CSS 色板兜底）也算构建输入
const BUILD_SCRIPT_INPUTS = ['scripts/inject_sw_version.ts', 'scripts/css_color_mix_fix.mjs'];
export const INPUT_ROOTS = ['src', 'server', 'server.ts', 'vite.config.ts', 'index.html', 'package.json', 'package-lock.json', ...BUILD_SCRIPT_INPUTS];
/** 影响产物的「代码提交」判定路径（B3421：依赖/构建配置变更同样要求重建） */
// B3622：与部署自证（verify:prod）共用同一份"源码"口径，避免两处漂移
export { CODE_COMMIT_PATHS } from './lib/prod_check_rules.mjs';
import { CODE_COMMIT_PATHS as CODE_PATHS } from './lib/prod_check_rules.mjs';
const CODE_COMMIT_PATHS = CODE_PATHS;
/** server/ 下非构建输入（运行时缓存/日志/数据），避免误报 */
export const INPUT_EXCLUDE_PREFIXES = ['server/data'];

/**
 * 从 build-id / CACHE_NAME 提取 git hash 段（纯函数，供测试断言）。
 * 合法形态：`88a118e6` | `88a118e6-d-mvi8h37x` | `ts-mvi8h37x`（git 不可用回退）
 * @param {unknown} version
 * @returns {string|null|typeof PARSE_ERROR} git hash；`ts-` 回退返回 null；无法解析返回 PARSE_ERROR
 */
export function extractGitHash(version) {
  if (typeof version !== 'string') return PARSE_ERROR;
  const v = version.trim();
  if (!v) return PARSE_ERROR;
  if (/^ts-[0-9a-z]+$/.test(v)) return null;
  const m = /^([0-9a-f]{7,40})(?:-d-[0-9a-z]+)?$/.exec(v);
  return m ? m[1] : PARSE_ERROR;
}

/**
 * 递归取目录/文件下最新 mtime（纯 IO，跳过排除前缀）。
 * @returns {{ t: number, file: string|null }}
 */
export function newestMtime(absPath, excludePrefixes = INPUT_EXCLUDE_PREFIXES, root = process.cwd(), acc = { t: 0, file: null }) {
  if (!existsSync(absPath)) return acc;
  const st = statSync(absPath);
  if (st.isFile()) {
    if (st.mtimeMs > acc.t) {
      acc.t = st.mtimeMs;
      acc.file = absPath;
    }
    return acc;
  }
  for (const name of readdirSync(absPath)) {
    const child = join(absPath, name);
    const rel = child.slice(root.length + 1).replace(/\\/g, '/');
    if (excludePrefixes.some((p) => rel === p || rel.startsWith(p + '/'))) continue;
    newestMtime(child, excludePrefixes, root, acc);
  }
  return acc;
}

/**
 * 执行全部检查（纯读取，不退出进程）。
 * @returns {{ problems: string[], notes: string[], buildId: string|null, headHash: string|null, trackedDirty: boolean }}
 */
export function checkBuildFreshness(root = process.cwd()) {
  const problems = [];
  const notes = [];

  // ---- 1. 版本号读取 + 双文件同步 ----
  const htmlPath = join(root, 'index.html');
  const swPath = join(root, 'public/sw.js');
  let buildId = null;
  let cacheName = null;

  if (!existsSync(htmlPath)) problems.push('缺少 index.html');
  else {
    const m = /<meta name="build-id" content="([^"]*)"/.exec(readFileSync(htmlPath, 'utf8'));
    if (!m) problems.push('index.html 缺 build-id meta（请运行 npm run build）');
    else buildId = m[1];
  }
  if (!existsSync(swPath)) problems.push('缺少 public/sw.js（请运行 npm run build）');
  else {
    const m = /CACHE_NAME\s*=\s*['"]([^'"]+)['"]/.exec(readFileSync(swPath, 'utf8'));
    if (!m) problems.push('public/sw.js 缺 CACHE_NAME');
    else cacheName = m[1];
  }

  if (buildId && cacheName) {
    const swVersion = cacheName.replace(/^xmsy-/, '');
    if (swVersion !== buildId) {
      problems.push(`index.html build-id (${buildId}) 与 sw.js CACHE_NAME (${cacheName}) 不同步`);
    }
    if (extractGitHash(buildId) === PARSE_ERROR) problems.push(`build-id 形态无法解析：${buildId}`);
  }

  // ---- 2. git hash 与 HEAD 对齐（仅无已跟踪改动时强校验）----
  let headHash = null;
  let trackedDirty = false;
  try {
    headHash = execFileSync('git', ['rev-parse', '--short', 'HEAD'], {
      encoding: 'utf8',
      cwd: root,
      stdio: ['ignore', 'pipe', 'ignore'],
    }).trim();
    trackedDirty =
      execFileSync('git', ['status', '--porcelain', '--untracked-files=no'], {
        encoding: 'utf8',
        cwd: root,
        stdio: ['ignore', 'pipe', 'ignore'],
      }).trim().length > 0;
  } catch {
    notes.push('git 不可用，跳过 HEAD 对齐检查');
  }

  // 语义：build-id 的 hash 只要**不早于**最后一次代码提交即可。
  // 直接与 HEAD 比对会产生「提交 SW 收敛 → HEAD 前移 → 又判不新鲜」的死循环
  // （历史上每批都以 `Bxxxx SW 收敛` 单独提交 index.html/sw.js/dist，HEAD 必然领先）；
  // 而真正要防的是「代码改了、dist/SW 还是旧的」——等价于 build-id hash 不是最后代码提交的后代。
  if (buildId && headHash) {
    const hash = extractGitHash(buildId);
    if (hash && hash !== PARSE_ERROR) {
      let lastCodeHash = null;
      try {
        lastCodeHash = execFileSync('git', ['log', '-1', '--format=%h', '--', ...CODE_COMMIT_PATHS], {
          encoding: 'utf8',
          cwd: root,
          stdio: ['ignore', 'pipe', 'ignore'],
        }).trim();
      } catch {
        /* 忽略：退化为 HEAD 比对 */
      }
      const ancestor = lastCodeHash || headHash;
      let buildIsNewer = false;
      try {
        const fullBuild = execFileSync('git', ['rev-parse', '--verify', `${hash}^{commit}`], {
          encoding: 'utf8',
          cwd: root,
          stdio: ['ignore', 'pipe', 'ignore'],
        }).trim();
        const fullAncestor = execFileSync('git', ['rev-parse', '--verify', `${ancestor}^{commit}`], {
          encoding: 'utf8',
          cwd: root,
          stdio: ['ignore', 'pipe', 'ignore'],
        }).trim();
        if (fullBuild === fullAncestor) buildIsNewer = true;
        else {
          execFileSync('git', ['merge-base', '--is-ancestor', fullAncestor, fullBuild], {
            cwd: root,
            stdio: ['ignore', 'ignore', 'ignore'],
          });
          buildIsNewer = true; // 退出码 0 = 祖先关系成立
        }
      } catch {
        buildIsNewer = false; // 退出码 1：build 早于最后一次代码提交（或被 git 拒绝）
      }
      if (!buildIsNewer) {
        problems.push(
          trackedDirty
            ? `build-id hash (${hash}) 早于最后一次代码提交 (${ancestor})，且工作区有未提交改动 —— 请重新 build`
            : `build-id hash (${hash}) 早于最后一次代码提交 (${ancestor}) —— 代码已改但未重新构建（陈旧 SW 版本）`,
        );
        // B3598：**先 build 后提交**的常见顺序会误报"陈旧"——dist 里是上一个提交 + 脏标记，
        // 而那次提交的内容其实就是刚构建的代码。文件内容无法反证，所以仍然判失败（安全），
        // 但必须给出这条解释，否则会让人以为"线上跑的是旧代码"（我今天就差点这么判）。
        if (!trackedDirty) {
          problems.push('提示：若你是"先 build、后 commit"，重新 `npm run build` 一次即可消除本条（内容未变）；'
            + '否则说明确实有代码改动未进构建。判据：响应头 `X-Build-Id` 与 `/api/health.buildId` 是否等于 HEAD。');
        }
      }
    }
  }

  // ---- 3. dist 新鲜度 ----
  const distServer = join(root, 'dist/server.cjs');
  const distIndex = join(root, 'dist/index.html');
  /**
   * B4335 —— **优先按内容指纹判新鲜**（清单由 `build_all.mjs` 写进产物）。
   * mtime 会因 `git checkout` / 提交 / CRLF 重写而骗人；有了清单就**完全忽略 mtime**。
   * 清单缺失（旧产物）⇒ 退回原 mtime 逻辑并留 note（不静默改变口径）。
   */
  let manifestUsed = false;
  {
    const { readBuildManifest, computeInputHashes, diffInputHashes } = BUILD_MANIFEST_LIB;
    const manifest = readBuildManifest(join(root, 'dist'));
    if (manifest) {
      const now = computeInputHashes(root, INPUT_ROOTS, INPUT_EXCLUDE_PREFIXES);
      const d = diffInputHashes(manifest.hashes, now);
      if (d.ok) {
        manifestUsed = true;
        notes.push(`内容指纹一致（${Object.keys(now).length} 个输入）→ 新鲜（忽略 mtime）`);
      } else {
        const sample = [...d.changed, ...d.added, ...d.removed].slice(0, 3).join(', ');
        problems.push(
          `dist 的输入指纹与当前源码不一致（变化 ${d.changed.length} / 新增 ${d.added.length} / 删除 ${d.removed.length}；例：${sample}）—— 请重新 npm run build`,
        );
        manifestUsed = true;
      }
    }
  }
  if (!manifestUsed && (!existsSync(distServer) || !existsSync(distIndex))) {
    problems.push('缺少 dist/server.cjs 或 dist/index.html —— 请先 npm run build');
  } else {
    let newest = { t: 0, file: null };
    if (!manifestUsed) for (const inputRoot of INPUT_ROOTS) newest = newestMtime(join(root, inputRoot), INPUT_EXCLUDE_PREFIXES, root, newest);
    const distMtime = Math.min(statSync(distServer).mtimeMs, statSync(distIndex).mtimeMs);
    // B3728：**mtime 会骗人**。`git checkout` / CRLF 归一化 / `git add` 都会重写文件、
    // 把 mtime 刷新到"比 dist 新"，而内容其实一字未改 —— 实测我提交一批文档后
    // `restart:prod` 被判"dist 早于 server/health_extra.ts（源文件较新 430s）"，只能无谓重建一次。
    // 判据补一条**内容级证据**：工作区没有脏的构建输入，且 dist 的 buildId 就是 HEAD（或其后代）→ 视为新鲜。
    const mtimeSaysStale = newest.t > distMtime;
    // 注意：`trackedDirty` 含**构建产物本身**（dist/index.html、index.html、public/sw.js 每次构建都会改），
    // 用它判断会把兜底永久禁用 → 这里只看**构建输入**有没有脏。
    const contentSaysFresh = !isCodeDirty(root) && !!buildId && !!headHash && isBuildIdCurrent(buildId, root);
    if (mtimeSaysStale && contentSaysFresh) {
      notes.push(
        `mtime 较新但内容一致（工作区干净 + buildId=${buildId} 对应 HEAD）→ 视为新鲜，无需重建`,
      );
    } else if (mtimeSaysStale) {
      const relFile = newest.file ? newest.file.slice(root.length + 1).replace(/\\/g, '/') : '?';
      problems.push(
        `dist 早于构建输入：${relFile}（源文件较新 ${Math.round((newest.t - distMtime) / 1000)}s）—— 请重新 npm run build`,
      );
    }
  }

  return { problems, notes, buildId, headHash, trackedDirty };
}


/**
 * B3728：buildId 是否"当前代码"——与 `verify:prod` 同口径：
 * buildId 里的 hash 等于 HEAD，或 HEAD 是它的祖先（构建晚于最后一次代码提交）。
 */
export function isBuildIdCurrent(buildId, root) {
  try {
    const hash = /^([0-9a-f]{7,40})/i.exec(String(buildId || '').trim())?.[1];
    if (!hash) return false;
    const run = (args) => execFileSync('git', args, { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
    // **与 verify:prod 同口径：比"最后一次代码提交"，不是普通 HEAD**。
    // 否则构建之后的每一个 docs/test 提交都会让它变红——那正是本轮要修的那种假红。
    let ref = run(['log', '-1', '--format=%h', '--', ...CODE_COMMIT_PATHS]);
    if (!ref) ref = run(['rev-parse', '--short', 'HEAD']);
    if (!ref) return false;
    try {
      run(['merge-base', '--is-ancestor', ref, hash]);
      return true;           // 退出码 0：最后一次代码提交是 buildId 的祖先（构建不早于它）
    } catch {
      return false;
    }
  } catch {
    return false;
  }
}


/** 只看**构建输入**是否脏（产物/文档不在其中） */
function isCodeDirty(root) {
  try {
    const out = execFileSync('git', ['status', '--porcelain', '--untracked-files=no', '--', ...CODE_COMMIT_PATHS], {
      cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'],
    }).trim();
    return out.length > 0;
  } catch {
    return true;   // git 不可用 → 从严（当作脏，走原来的 mtime 判定）
  }
}

function main() {
  const { problems, notes, buildId, headHash, trackedDirty } = checkBuildFreshness(process.cwd());
  if (problems.length === 0) {
    console.log(
      `✅ 构建产物新鲜：build-id=${buildId}${headHash ? `，HEAD=${headHash}${trackedDirty ? '（脏工作区）' : ''}` : ''}`,
    );
    for (const n of notes) console.log(`   · ${n}`);
    process.exit(0);
  }
  console.error('❌ 构建产物不新鲜：');
  for (const p of problems) console.error(`   · ${p}`);
  for (const n of notes) console.error(`   · ${n}`);
  process.exit(1);
}

// 直接执行时运行 main；被 vitest import 时不执行
if (process.argv[1] && resolve(process.argv[1]) === resolve(fileURLToPath(import.meta.url))) {
  main();
}
