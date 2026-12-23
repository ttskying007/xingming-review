/**
 * B3569 — 30 秒定位「界面上为什么没有某个入口」
 *
 * 由来（B3568 的真实浪费）：我做 AI 对话界面探针时，侧栏里点不到「AI对话」，
 * `getByRole` / DOM 文本定位都 30s 超时，怀疑是代码 bug。真实原因是**生产配置**：
 * `license_data.json.moduleFlags.aiChat.hidden = true`（2026-09-15 20:29 由管理员"前台隐藏"，
 * 审计日志 `action=module-visibility` 有记录）。**这类"界面缺入口"的排查，先看配置能省一小时。**
 *
 * 只读脚本：打印每个模块的 enabled/hidden 与最近一次 module-visibility 审计记录。
 * 用法：node scripts/inspect_module_visibility.mjs [--json]
 */
import { readFileSync, existsSync } from 'node:fs';
import { resolve } from 'node:path';

const file = process.env.LICENSE_DATA_FILE ?? resolve(process.cwd(), 'server', 'data', 'license_data.json');
if (!existsSync(file)) {
  console.error(`找不到 ${file}（可用 LICENSE_DATA_FILE 指定）`);
  process.exit(2);
}
const store = JSON.parse(readFileSync(file, 'utf8'));
const flags = store.moduleFlags ?? {};
const audit = Object.values(store.auditLogs ?? {});

const lastVis = new Map();
for (const a of audit.sort((x, y) => (x?.at ?? 0) - (y?.at ?? 0))) {
  if (a?.action === 'module-visibility' && a.target) lastVis.set(a.target, a);
}

const rows = Object.entries(flags).map(([mod, f]) => {
  const v = lastVis.get(mod);
  return {
    module: mod,
    enabled: f?.enabled !== false,
    hidden: f?.hidden === true,
    updatedAt: f?.updatedAt ? new Date(f.updatedAt).toISOString() : null,
    lastVisibilityAction: v ? { detail: v.detail, at: v.at ? new Date(v.at).toISOString() : null } : null,
  };
}).sort((a, b) => a.module.localeCompare(b.module));

if (process.argv.includes('--json')) {
  console.log(JSON.stringify({ file, modules: rows }, null, 2));
} else {
  console.log(`配置：${file}`);
  console.log('模块'.padEnd(16) + '启用  前台  最近可见性操作');
  for (const r of rows) {
    const act = r.lastVisibilityAction ? `${r.lastVisibilityAction.detail} @ ${r.lastVisibilityAction.at}` : '—';
    console.log(
      r.module.padEnd(16)
      + (r.enabled ? ' ✓   ' : ' ✗   ')
      + (r.hidden ? '隐藏 ' : '显示 ')
      + act,
    );
  }
  const hidden = rows.filter((r) => r.hidden).map((r) => r.module);
  console.log(hidden.length ? `\n隐藏中（前台无入口）：${hidden.join(', ')}` : '\n没有隐藏模块');
  console.log('提示：隐藏是**配置**而非代码缺陷；在后台「模块」页切换「前台显示/隐藏」即可恢复。');
}
