import { describe, it, expect } from 'vitest';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

/**
 * B3569 — 「界面上为什么没有某个入口」应当 30 秒能查清（配置 ≠ 代码缺陷）
 *
 * 由来（B3568 的真实浪费）：AI 对话界面探针点不到「AI对话」，30s 超时两次，怀疑代码 bug；
 * 真实原因是生产配置 `moduleFlags.aiChat.hidden = true`（2026-09-15 20:29 管理员"前台隐藏"，审计有记录）。
 * 本锁固定脚本 `scripts/inspect_module_visibility.mjs` 的**输出语义**：
 *  ① 打印每个模块 启用/前台 状态 + 最近一次 module-visibility 审计（含时间）；
 *  ② `--json` 结构化输出（可供其它脚本消费）；
 *  ③ 明确区分"隐藏(配置)"与"缺陷(代码)"的提示语。
 */
const run = (args: string[], env: Record<string, string>) => {
  const out = execFileSync(process.execPath, ['scripts/inspect_module_visibility.mjs', ...args], {
    encoding: 'utf8', env: { ...process.env, ...env },
  });
  return out;
};

describe('B3569 模块可见性排查脚本', () => {
  it('锁1：--json 输出模块状态与最近一次可见性审计', () => {
    const dir = mkdtempSync(join(tmpdir(), 'b3569-'));
    const file = join(dir, 'license_data.json');
    writeFileSync(file, JSON.stringify({
      moduleFlags: {
        aiChat: { enabled: true, hidden: true, updatedAt: 1_789_475_354_888 },
        bazi: { enabled: true, hidden: false, updatedAt: 1_789_433_899_000 },
      },
      auditLogs: {
        a1: { action: 'module-visibility', target: 'aiChat', detail: '前台隐藏', at: 1_788_000_000_000 },
        a2: { action: 'module-visibility', target: 'aiChat', detail: '前台显示', at: 1_787_000_000_000 },
      },
    }), 'utf8');
    try {
      const out = run(['--json'], { LICENSE_DATA_FILE: file });
      const d = JSON.parse(out.slice(out.indexOf('{')));
      const ai = d.modules.find((m: { module: string }) => m.module === 'aiChat');
      const bazi = d.modules.find((m: { module: string }) => m.module === 'bazi');
      expect(ai.hidden).toBe(true);
      expect(ai.enabled).toBe(true);
      // 取**最近**一条（at 更大的那条）
      expect(ai.lastVisibilityAction.detail).toBe('前台隐藏');
      expect(bazi.hidden).toBe(false);
      expect(bazi.lastVisibilityAction).toBeNull();
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  }, 60_000);

  it('锁2：文本模式明确提示「隐藏是配置而非代码缺陷」并列出隐藏模块', () => {
    const dir = mkdtempSync(join(tmpdir(), 'b3569b-'));
    const file = join(dir, 'license_data.json');
    writeFileSync(file, JSON.stringify({
      moduleFlags: { aiChat: { enabled: true, hidden: true }, qimen: { enabled: false, hidden: true } },
      auditLogs: {},
    }), 'utf8');
    try {
      const out = run([], { LICENSE_DATA_FILE: file });
      expect(out).toContain('隐藏中（前台无入口）：aiChat, qimen');
      expect(out).toContain('隐藏是**配置**而非代码缺陷');
      expect(out).toContain('✓');   // enabled
      expect(out).toContain('✗');   // qimen 未启用
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  }, 60_000);

  it('锁3：脚本必须支持 PROBE 之外的只读语义（不改文件）', () => {
    const dir = mkdtempSync(join(tmpdir(), 'b3569c-'));
    const file = join(dir, 'license_data.json');
    const before = JSON.stringify({ moduleFlags: { aiChat: { hidden: true } }, auditLogs: {} });
    writeFileSync(file, before, 'utf8');
    try {
      run(['--json'], { LICENSE_DATA_FILE: file });
      const after = execFileSync(process.execPath, ['-e', `process.stdout.write(require('fs').readFileSync(${JSON.stringify(file)},'utf8'))`], { encoding: 'utf8' });
      expect(after).toBe(before);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  }, 60_000);
});
