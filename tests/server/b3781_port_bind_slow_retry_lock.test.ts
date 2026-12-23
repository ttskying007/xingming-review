/**
 * B3781 — 端口重试耗尽就 exit(1) = 保证下线，直到有人发现
 *
 * 实测（2026-10-27 `server_errors`）：`[星命易学平台] 端口 3000 监听失败（attempt 7）`——
 * 6 次快重试（3s 一轮，共 18s）用完后进程直接退出。而占用者是**本机代理的瞬时出站连接**
 * （B3764 实测：`verge-mihomo.exe` 的 `192.168.1.27:3000 → 104.21.90.92:443`），
 * 可能持续几十秒到几分钟 ⇒ exit 把"可自愈的占用"变成"必须人工介入的宕机"。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';

const SRC = fs.readFileSync(path.join(process.cwd(), 'server.ts'), 'utf8');

describe('B3781 端口占用慢重试', () => {
  it('锁1：快重试之后转慢重试（默认 40×15s），不是直接退出', () => {
    expect(SRC).toContain('const PORT_BIND_SLOW_RETRIES = (() => {');
    expect(SRC).toContain('process.env.PORT_BIND_SLOW_RETRIES ?? 40');
    expect(SRC).toContain('process.env.PORT_BIND_SLOW_MS ?? 15_000');
    expect(SRC).toContain('const slowTotal = PORT_BIND_RETRIES + PORT_BIND_SLOW_RETRIES;');
    expect(SRC).toContain('if (err?.code === \'EADDRINUSE\' && attempt <= slowTotal) {');
  });

  it('锁2：慢重试阶段仍要留痕（不然表现为"启动莫名很慢"）', () => {
    expect(SRC).toContain("${fast ? '' : '，慢重试'}");
    expect(SRC).toContain('—${waitMs}ms 后重试');
  });

  it('锁3：只有慢重试用尽或非 EADDRINUSE 才退出，且日志说明已用尽', () => {
    expect(SRC).toContain('已用尽快+慢重试');
    expect(SRC).toContain('process.exit(1);');
    // 反证：不许再出现"attempt > PORT_BIND_RETRIES 就退出"的旧判据
    expect(SRC).not.toContain("if (err?.code === 'EADDRINUSE' && attempt <= PORT_BIND_RETRIES) {");
  });
});
