/**
 * B3618 — 跨平台 spawn 规则（纯函数，供门禁脚本与单测共用）
 *
 * 由来（实测）：`execFileSync('npm.cmd', ['run','build'], { stdio: [...pipe] })` 在 Windows 上
 * **直接失败且 status=null、stdout/stderr 全空** —— Node 18.20+/20.12+ 的安全修复
 * （CVE-2024-27980）要求 `.cmd`/`.bat` 必须经 shell 执行。
 * 后果：`scripts/preflight.mjs` 的构建步骤 0.0s 失败、日志只有空行，谁也看不出原因（我刚刚踩到）。
 */

/** `.cmd` / `.bat` 在 Windows 上必须 shell:true */
export function needsShell(cmd, platform = process.platform) {
  return platform === 'win32' && /\.(cmd|bat)$/i.test(String(cmd));
}

/** 组装 execFileSync 选项：`.cmd` 自动加 shell，并保留调用方传入的其它选项 */
export function spawnOptionsFor(cmd, base = {}, platform = process.platform) {
  return { ...base, shell: needsShell(cmd, platform) };
}

/**
 * spawn 失败时给出**可读**原因（status=null + 空输出 = 最常见、也最难查的一种）
 * @param {{ status?: number|null, signal?: string|null, stdout?: string, stderr?: string, message?: string }} e
 */
export function describeSpawnFailure(e, cmd) {
  const out = String(e?.stdout ?? '');
  const err = String(e?.stderr ?? '');
  if ((e?.status === null || e?.status === undefined) && !out.trim() && !err.trim()) {
    return `无法执行 \`${cmd}\`：进程根本没起来（status=null，且没有任何输出）。
· Windows 上 \`.cmd\`/\`.bat\` 必须经 shell 执行（Node 18.20+ 安全限制）—— 请检查是否漏了 shell:true
· 也可能是命令不存在（ENOENT）或参数含空格未加引号`;
  }
  return [`退出码 ${e?.status ?? '?'}${e?.signal ? `（信号 ${e.signal}）` : ''}`, out.slice(-2000), err.slice(-2000)].filter(Boolean).join('\n');
}
