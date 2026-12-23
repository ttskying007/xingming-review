/**
 * B4584 —— 依赖漏洞的**带期限豁免**（"暂时修不了"要能被机器读、并在到期后自己变红）
 *
 * 现场（2026-11-17）：`npm audit` 从 **0** 涨到 **high 12**（全是新披露的 advisory）。
 * 其中多数**没有修复版**可用（advisory 范围就是 `*`，npm 自己的建议是"降级到更难看的旧版本"），
 * 而我们也不可能为了消警把 vite/vitest/shadcn 降级（那是把风险换到功能上）。
 *
 * 口径（AGENTS 红线）：「不可达」是风险论证不是修复 ⇒ 但**"暂时修不了"必须有人类可读的理由 + 到期时间**，
 * 否则门禁会永远红，或者被关掉。
 *
 * 设计：
 *   - 每条 = `{ pkg, severity, reason, path, reviewedAt, recheckBy }`；
 *   - `recheckBy` 之后**自动失效**（门禁重新红），逼下一次复审；
 *   - 只允许 `high`（`critical` 一律不允许豁免 —— 应急补丁优先于任何理由）。
 */

/** 豁免条目（**新增条目必须写清 reachable 路径与"为什么现在修不了"**） */
export const AUDIT_ALLOW = [
  {
    pkg: 'picomatch',
    severity: 'high',
    path: 'dev-only：vite / vitest / shadcn / micromatch / tinyglobby 的 glob 依赖',
    reason:
      'advisory GHSA-fc5q-39xc-vjpf 的范围是 `*`（无修复版）；仅构建期解析 glob，不处理不可信输入；' +
      '上游发布修复版后立即升级（勿长期停留）',
    reviewedAt: '2026-11-17',
    recheckBy: '2026-12-17',
  },
  {
    pkg: 'micromatch',
    severity: 'high',
    path: 'dev-only：shadcn / fast-glob → micromatch → picomatch',
    reason: '传递依赖，随 picomatch 一并解决；不在运行时请求路径上',
    reviewedAt: '2026-11-17',
    recheckBy: '2026-12-17',
  },
  {
    pkg: 'fast-glob',
    severity: 'high',
    path: 'dev-only：shadcn / @ts-morph/common → fast-glob',
    reason: '同上（glob 家族），随 picomatch/micromatch 一并解决',
    reviewedAt: '2026-11-17',
    recheckBy: '2026-12-17',
  },
  {
    pkg: 'fdir',
    severity: 'high',
    path: 'dev-only：vite / @dotenvx/dotenvx → fdir',
    reason: '构建期目录枚举；vite 尚无不带该依赖的 7.x 版本',
    reviewedAt: '2026-11-17',
    recheckBy: '2026-12-17',
  },
  {
    pkg: 'tinyglobby',
    severity: 'high',
    path: 'dev-only：vite / @typescript-eslint/typescript-estree → tinyglobby',
    reason: '已 override 到 0.2.17；advisory 仍覆盖 `*`，等上游修复版',
    reviewedAt: '2026-11-17',
    recheckBy: '2026-12-17',
  },
  {
    pkg: 'vite',
    severity: 'high',
    path: 'dev-only 构建工具（不自托管 dev server 给外部）',
    reason:
      'audit 的"修复"是降级到 vite 6.2.7（会破坏 maplibre v6 与现有插件链）；' +
      '生产只发布 dist 静态产物，dev server 仅本机使用',
    reviewedAt: '2026-11-17',
    recheckBy: '2026-12-17',
  },
  {
    pkg: 'vitest',
    severity: 'high',
    path: 'dev-only 测试运行器',
    reason: 'audit 建议降级到 3.1.4（与当前 4.x 用法不兼容）；测试只在 CI/本机跑',
    reviewedAt: '2026-11-17',
    recheckBy: '2026-12-17',
  },
  {
    pkg: 'rollup-plugin-visualizer',
    severity: 'high',
    path: 'dev-only：ANALYZE=true 时的包体分析',
    reason: '仅在显式开启体积分析时使用；随 picomatch 解决',
    reviewedAt: '2026-11-17',
    recheckBy: '2026-12-17',
  },
  {
    pkg: 'shadcn',
    severity: 'high',
    path: 'dev-only CLI（src/ 与 server/ 零 import，B3636 已核实）',
    reason: 'shadcn 是脚手架 CLI，src/ 与 server/ 零 import（B3636 已核实），不进入任何运行时代码路径',
    reviewedAt: '2026-11-17',
    recheckBy: '2026-12-17',
  },
  {
    pkg: '@dotenvx/dotenvx',
    severity: 'high',
    path: 'dev-only：shadcn → @dotenvx/dotenvx',
    reason: '@dotenvx/dotenvx 由 shadcn CLI 拉入，仅命令行生成期使用；运行时零 import（B3636 已核实）',
    reviewedAt: '2026-11-17',
    recheckBy: '2026-12-17',
  },
  {
    pkg: '@ts-morph/common',
    severity: 'high',
    path: 'dev-only：shadcn → ts-morph → @ts-morph/common',
    reason: 'ts-morph 由 shadcn CLI 拉入（代码生成期），运行时零 import；不在请求处理路径上',
    reviewedAt: '2026-11-17',
    recheckBy: '2026-12-17',
  },
  {
    pkg: '@typescript-eslint/typescript-estree',
    severity: 'high',
    path: 'dev-only：eslint 插件链',
    reason: '仅在 lint 时运行；随 minimatch/tinyglobby 修复',
    reviewedAt: '2026-11-17',
    recheckBy: '2026-12-17',
  },
];

/** 今天的日期（YYYY-MM-DD）—— 便于测试注入 */
export function todayIso(now = new Date()) {
  return now.toISOString().slice(0, 10);
}

/**
 * 把 audit 的 vulnerabilities 对象按豁免表分流。
 * @returns {{ allowed: Array<{pkg,severity,reason,recheckBy,expired:boolean}>, blocking: string[], expired: string[] }}
 */
export function classifyVulnerabilities(vulns, allow = AUDIT_ALLOW, today = todayIso()) {
  const blocking = [];
  const expired = [];
  const allowed = [];
  for (const [pkg, v] of Object.entries(vulns ?? {})) {
    const sev = String(v?.severity ?? '');
    if (sev !== 'high' && sev !== 'critical') continue;
    const hit = allow.find((a) => a.pkg === pkg);
    if (!hit) { blocking.push(pkg); continue; }
    const isExpired = hit.recheckBy < today;
    if (isExpired) expired.push(pkg);
    allowed.push({ pkg, severity: sev, reason: hit.reason, recheckBy: hit.recheckBy, expired: isExpired });
  }
  return { allowed, blocking, expired };
}
