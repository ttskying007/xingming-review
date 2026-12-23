/**
 * B3842 — 磁盘占用普查（分类报告，不删任何东西）
 *
 * 为什么：`verify:prod`/`patrol:health` 只看 **freeMb < 500**（那时已经基本满了），
 * 而现场实测 **90% 已用 / 37GB 剩余**时它们是全绿的。更关键的是——剩余空间到底被什么占着，
 * 从来没有一份"能自己更新"的清单：`补充资料/` **16GB**（gitignored 古籍 PDF，用户资料，绝不可删）、
 * `dist` 曾 815MB（B3841 已降到 182MB）、`docs/evidence` 30MB（锁引用，不可删）。
 *
 * 用法：
 *   node scripts/audit_disk_usage.mjs                # 报告（人类表格 + JSON 证据）
 *   node scripts/audit_disk_usage.mjs --check        # 余量/占比越界则 exit 1（巡检用）
 *   DISK_MIN_FREE_MB=5000 DISK_MAX_USED_PCT=92
 *
 * 分类口径（**只做三个桶，避免"看起来能删"的误判**）：
 *   · `tracked`   —— git 跟踪（删了就是改仓库，**报告里只提示、不判定可删**）
 *   · `ignored`   —— gitignored（可能是用户资料，也可能是可重建缓存；**一律不自动删**）
 *   · `regenerable` —— 由命令重建（dist / node_modules / 各类缓存），删了可再生成
 */
import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, statSync, writeFileSync, mkdirSync } from 'node:fs';
import path from 'node:path';
import { statfsSync } from 'node:fs';
import { evidenceDir } from './lib/out_path.mjs';   // B5576：证据目录可覆盖（测试不写仓库）

const CHECK = process.argv.includes('--check');
const MIN_FREE_MB = Number(process.env.DISK_MIN_FREE_MB || 5000);
const MAX_USED_PCT = Number(process.env.DISK_MAX_USED_PCT || 92);

/** 可重建目录（白名单：只有这些允许被判成 regenerable） */
const REGENERABLE = new Set(['node_modules', 'dist', 'dist_next', 'dist_prev', '.asset-retain', 'temp_dading_zip']);

function du(abs) {
  let total = 0;
  let files = 0;
  const stack = [abs];
  while (stack.length > 0) {
    const cur = stack.pop();
    let ents;
    try {
      ents = readdirSync(cur, { withFileTypes: true });
    } catch {
      continue;
    }
    for (const ent of ents) {
      const p = path.join(cur, ent.name);
      try {
        if (ent.isDirectory()) stack.push(p);
        else if (ent.isFile()) {
          total += statSync(p).size;
          files += 1;
        }
      } catch {
        /* 抢不到的项跳过 */
      }
    }
  }
  return { bytes: total, files };
}

function gitIgnored(rel) {
  try {
    execFileSync('git', ['check-ignore', '-q', rel], { stdio: 'ignore' });
    return true;
  } catch {
    return false;
  }
}

function gitTracked(rel) {
  try {
    const out = execFileSync('git', ['ls-files', '--error-unmatch', rel], { stdio: ['ignore', 'pipe', 'ignore'], encoding: 'utf8' });
    return out.trim().length > 0;
  } catch {
    return false;
  }
}

/**
 * B5623 —— **目录里被 git 跟踪的字节数**（不是"有没有跟踪文件"）。
 *
 * 现场：报告写 `tracked 1944.9MB`，而 `git ls-files | xargs du -ck` 实测 **24.9MB**（差 80×）。
 * 根因：`gitTrackedFileCount('server')` 只回答"目录里有跟踪文件吗"（104 个 .ts），
 * 却把**整个目录的 du**（含 707MB 被 ignore 的 `history_full`）全算成 tracked。
 * ⇒ 量纲混用：**文件级的判据去解释目录级的体积**。
 * 现在同时算"跟踪字节"，分桶用**比例**而不是"有没有"。
 */
function gitTrackedBytes(rel) {
  try {
    const out = execFileSync('git', ['ls-files', '-z', '--', rel], { stdio: ['ignore', 'pipe', 'ignore'], encoding: 'utf8' });
    let total = 0;
    for (const f of out.split(String.fromCharCode(0))) {
      if (!f) continue;
      try { total += statSync(f).size; } catch { /* 已删除/权限：跳过 */ }
    }
    return total;
  } catch {
    return 0;
  }
}

/** 目录里被 git 跟踪的文件数（顶层目录才有意义；`dist` 这类"大部分可重建、但 index.html 是跟踪文件"的要看这个） */
function gitTrackedFileCount(rel) {
  try {
    const out = execFileSync('git', ['ls-files', '--', rel], { stdio: ['ignore', 'pipe', 'ignore'], encoding: 'utf8' });
    return out.trim() ? out.trim().split(String.fromCharCode(10)).length : 0;
  } catch {
    return 0;
  }
}

/** 文件系统余量（与 server/health_extra.ts 同口径：statfs） */
export function diskStats(target = '.') {
  try {
    const s = statfsSync(target);
    const totalMb = Math.round((s.blocks * s.bsize) / 1048576);
    const freeMb = Math.round((s.bavail * s.bsize) / 1048576);
    return { freeMb, totalMb, usedPct: totalMb > 0 ? Math.round(((totalMb - freeMb) / totalMb) * 1000) / 10 : null };
  } catch {
    return null;
  }
}

const stats = diskStats('.');
const entries = [];

// ① 仓库内顶层条目（不含 .git，单独列）
for (const name of readdirSync('.')) {
  if (name === '.git') continue;
  let st;
  try {
    st = statSync(name);
  } catch {
    continue;
  }
  if (!st.isDirectory()) {
    entries.push({ name, kind: 'file', mb: +(st.size / 1048576).toFixed(1), files: 1 });
    continue;
  }
  // node_modules 里面太大：只算总量，不细分
  const { bytes, files } = du(name);
  const mb = +(bytes / 1048576).toFixed(1);
  if (mb < 1) continue;
  const ignored = gitIgnored(name);
  const trackedFiles = gitTrackedFileCount(name);
  const tracked = !ignored && trackedFiles > 0;
  const trackedMb = +(gitTrackedBytes(name) / 1048576).toFixed(1);
  /** 目录里"被跟踪"的那部分体积；其余即 ignored/untracked 部分 */
  const bucket = compilerBucket(name, tracked, ignored, trackedFiles, trackedMb, mb);
  entries.push({ name, kind: 'dir', mb, files, ignored, tracked, trackedFiles, trackedMb, untrackedMb: +(mb - trackedMb).toFixed(1), bucket });
}

/**
 * 分桶口径（B3842 自我纠错）：**"可重建"不能只看名字**。
 * 第一版把 `temp_dading_zip`（**29 个 git 跟踪文件**）判成 `regenerable` —— 那是"看起来能删"的误判。
 * 现在：跟踪文件数 > 0 的目录一律带 `tracked`，`dist` 这类"主体可重建 + 指针文件被跟踪"标成 `regenerable+tracked`。
 */
function compilerBucket(name, tracked, ignored, trackedFiles, trackedMb = 0, totalMb = 0) {
  if (trackedFiles > 0) {
    if (REGENERABLE.has(name)) return 'regenerable+tracked';
    // B5623：**有跟踪文件 ≠ 整目录都被跟踪**。只有"跟踪体积 ≥ 99% 总量"才算 tracked；
    // 否则是"跟踪代码 + 被 ignore 的数据/日志"混在一个目录里（server/docs 就是这种）。
    const mostlyTracked = totalMb > 0 && trackedMb >= totalMb * 0.99;
    return mostlyTracked ? 'tracked' : 'tracked+ignored';
  }
  if (REGENERABLE.has(name)) return 'regenerable'; // node_modules 也被 gitignore，但它是可重建缓存
  if (ignored) return 'ignored';
  return 'untracked';
}

/**
 * B5624 —— **分类自洽**：所有条目之和 + `.git` 必须 ≈ `du('.')`。
 * 现场：`top` 只列前 15，读者会把"前 15 之和 16,604MB"当成全仓（实际 18,997MB，差 12.6%）。
 * 分类统计如果不写"未归类多少"，就永远发现不了"某一类根本没进桶"。
 */
const repoDu = du('.');
const gitDir = existsSync('.git') ? du('.git') : { bytes: 0, files: 0 };
const entriesMb = +entries.reduce((a, e) => a + e.mb, 0).toFixed(1);
const classifiedMb = +(entriesMb + +(gitDir.bytes / 1048576).toFixed(1)).toFixed(1);
/**
 * B5623 —— **自洽判据**：分桶里的"跟踪部分"之和必须等于 `git ls-files` 实测总量。
 * 现场（改前）：报告写 `tracked 1944.9MB`，而 `git ls-files` 实测 995.1MB ——
 * 差 949MB 全是"把 ignored 的 707MB history_full 算进 tracked"。
 * 只有把两个数**并排打出来**，读者才能发现判据自己在漂移。
 */
const trackedAllMb = +(gitTrackedBytes('.') / 1048576).toFixed(1);
const trackedInBucketsMb = +(entries.reduce((a, e) => a + (e.trackedMb ?? 0), 0)).toFixed(1);
const trackedDriftPct = trackedAllMb > 0 ? Math.round(Math.abs(trackedInBucketsMb - trackedAllMb) / trackedAllMb * 1000) / 10 : 0;
entries.sort((a, b) => b.mb - a.mb);
const byBucket = entries.reduce((m, e) => {
  const b = e.bucket ?? (e.tracked ? 'tracked' : e.ignored ? 'ignored' : 'untracked');
  // B5623：混合目录记账时把"跟踪/未跟踪"两部分分开（否则和旧口径一样骗人）
  m[b] = +( (m[b] ?? 0) + e.mb ).toFixed(1);
  return m;
}, {});

const unaccountedMb = +(repoDu.bytes / 1048576 - classifiedMb).toFixed(1);
const unaccountedPct = repoDu.bytes > 0 ? Math.round((unaccountedMb / (repoDu.bytes / 1048576)) * 1000) / 10 : 0;
const out = {
  at: new Date().toISOString(),
  disk: stats,
  thresholds: { minFreeMb: MIN_FREE_MB, maxUsedPct: MAX_USED_PCT },
  gitDirMb: +(gitDir.bytes / 1048576).toFixed(1),
  top: entries.slice(0, 15),
  byBucket,
  repoTotalMb: +(repoDu.bytes / 1048576).toFixed(1),
  entriesMb,
  classifiedMb,
  unaccountedMb,
  unaccountedPct,
  trackedAllMb,
  trackedInBucketsMb,
  trackedDriftPct,
  note: 'ignored/tracked 一律不自动删（可能是用户资料或锁引用）；regenerable 可由命令重建',
};

try {
  const evDir = evidenceDir('B3842_EVIDENCE_DIR');
  mkdirSync(evDir, { recursive: true });
  writeFileSync(path.join(evDir, '_tmp_b3842_disk_usage.json'), JSON.stringify(out, null, 1));
} catch {
  /* 写不了证据也不影响报告 */
}

console.log(`[disk] 磁盘：free ${stats?.freeMb ?? '?'}MB / total ${stats?.totalMb ?? '?'}MB（已用 ${stats?.usedPct ?? '?'}%）｜.git ${out.gitDirMb}MB`);
console.log('[disk] 分类：' + Object.entries(byBucket).map(([k, v]) => `${k} ${v}MB`).join(' ｜ '));
console.log(`[disk] 分类自洽：du 合计 ${out.repoTotalMb}MB ｜ 条目合计 ${entriesMb}MB + .git ${out.gitDirMb}MB = ${classifiedMb}MB`
  + ` ｜ 未归类 ${unaccountedMb}MB（${unaccountedPct}%${Math.abs(unaccountedPct) > 2 ? ' ⚠ 有目录没进桶' : ''}）`);
console.log(`[disk] 跟踪自洽：git ls-files 实测 ${trackedAllMb}MB ｜ 分桶跟踪部分合计 ${trackedInBucketsMb}MB`
  + `（偏差 ${trackedDriftPct}%${trackedDriftPct > 5 ? ' ⚠ 判据漂移' : ''}）`);
for (const e of entries.slice(0, 10)) {
  const tag = e.bucket ?? (e.tracked ? 'tracked' : e.ignored ? 'ignored' : 'untracked');
  // B5623：混合目录必须把"跟踪多少 / 未跟踪多少"写出来
  const split = tag === 'tracked+ignored' ? `（跟踪 ${e.trackedMb}MB / 忽略 ${e.untrackedMb}MB）` : '';
  console.log(`  · ${String(e.mb).padStart(8)}MB  [${tag}] ${e.name}${split}${e.files ? `（${e.files} 文件）` : ''}`);
}

if (CHECK) {
  const problems = [];
  if (typeof stats?.freeMb === 'number' && stats.freeMb < MIN_FREE_MB) problems.push(`剩余 ${stats.freeMb}MB < ${MIN_FREE_MB}MB`);
  if (typeof stats?.usedPct === 'number' && stats.usedPct > MAX_USED_PCT) problems.push(`已用 ${stats.usedPct}% > ${MAX_USED_PCT}%`);
  if (problems.length > 0) {
    console.error(`[disk] ✗ ${problems.join('；')}`);
    process.exit(1);
  }
  console.log('[disk] ✓ 余量与占比都在阈值内');
}
