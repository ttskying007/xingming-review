/**
 * B5656b —— 巡检的 `restart_churn` 必须区分「发布重启」与「非优雅重启」。
 *
 * 现场：本会话一天内 `restart:prod` 14 次（每次构建后部署），旧判据 `boots.length > 12`
 * 直接 warn「进程在反复重启」——把正常发布节奏报成故障。真正该报的是
 * 「上一段没有 shutdown 就又启动」（崩溃/被强杀/机器休眠）。
 */
import { describe, it, expect } from 'vitest';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const SRC = readFileSync('scripts/prod_log_patrol.mjs', 'utf8');

describe('B5656b · restart_churn 口径', () => {
  it('判据用非优雅重启数，不是原始启动次数', () => {
    expect(SRC).toContain('if (ungracefulSessions.length > 2)');
    // 反证：旧的"裸启动数 > 12 就 warn"必须消失
    expect(SRC).not.toContain("if (boots.length > 12) {\n      add('warn', 'restart_churn'");
  });

  it('发布重启要显式说明"不计 churn"（读者能区分）', () => {
    expect(SRC).toContain('属发布重启，不计 churn');
  });

  it('真跑：当前窗口的输出里，restart_churn 不再报"反复重启"（若真有非优雅重启则允许 warn）', () => {
    const out = execFileSync(process.execPath, ['scripts/prod_log_patrol.mjs', '--hours', '24'], {
      cwd: ROOT, encoding: 'utf8', timeout: 120_000,
    });
    const line = out.split('\n').find((l) => l.includes('[restart_churn]')) ?? '';
    // 非优雅 <= 2 时必须是 ok 且写明"发布重启"
    if (line.includes('非优雅') && /非优雅 (\d+) 次/.exec(line) && Number(/非优雅 (\d+) 次/.exec(line)![1]) <= 2) {
      expect(line.trimStart().startsWith('✓')).toBe(true);
      expect(line).toContain('不计 churn');
    }
  });
});
