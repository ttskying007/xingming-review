/**
 * B3702 锁：公网可达检查**要容忍重启后的隧道恢复期**（不许把正常重启判成站点不可达）
 *
 * 实测（今天两次 `restart:prod`）：自动自证判 5/6「公网可达」，10 秒后手工 curl 立刻 200，
 * 连测 3 次 1.6–2.4s 都正常 —— 说明是**重启后隧道重连窗口**，不是故障。
 * 单次探测 + 立即判失败，会让每次发布都带一条假红；假红多了人就会开始无视这条判据。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';

const SRC = fs.readFileSync(path.join(process.cwd(), 'scripts', 'verify_prod.mjs'), 'utf8');

describe('B3702 公网可达的容错', () => {
  it('锁1：有重试（默认 4 次）与固定间隔，且可环境变量覆盖', () => {
    expect(SRC).toContain('VERIFY_PUBLIC_ATTEMPTS');
    expect(SRC).toContain('VERIFY_PUBLIC_GAP_MS');
    expect(SRC).toMatch(/VERIFY_PUBLIC_ATTEMPTS \?\? 4/);
  });

  it('锁2：结论里写清"第几次成功"（区分"一次就通"和"重试后通"）', () => {
    expect(SRC).toContain('第 ${used}/${Math.max(1, ATTEMPTS)} 次');
    expect(SRC).toContain('重启后隧道恢复中');
  });

  it('锁3：仍然"失败了会红"（重试用尽后 status!==200 必须判 false，不许放宽成"连不上也算通过"）', () => {
    expect(SRC).toContain("record('公网可达', ok,");
    expect(SRC).toMatch(/if \(r\.status === 200\) \{ ok = true; break; \}/);
  });
});
