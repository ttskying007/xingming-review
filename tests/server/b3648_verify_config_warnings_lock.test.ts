/**
 * B3648 锁：部署自证要把 health 的**可动作配置缺口**打出来（但不判失败）
 *
 * 由来：B3645 让 `/api/health` 报 `configWarnings`（缺高德 key → 地名不显示），
 * 但**没人会主动去看健康检查**；而 `restart:prod` 会自动跑一次自证，那是唯一
 * "有人一定会看输出"的时机。配置类问题最容易在这一步被漏掉，所以在这里打印。
 *
 * 口径（重要）：**不判失败**。它不是"部署做错了"，是"配置缺一项"；
 * 让它红会逼着每次发布都带一条假失败（B3614/B3622 已经吃过"验收口径过严"的亏）。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';

const SRC = fs.readFileSync(path.join(process.cwd(), 'scripts', 'verify_prod.mjs'), 'utf8');

describe('B3648 自证输出配置提示', () => {
  it('锁1：读取 health.configWarnings 并带标题打印', () => {
    expect(SRC).toContain('health?.configWarnings');
    expect(SRC).toContain('⚠ 配置提示');
  });

  it('锁2：提示**不许**影响通过/失败（不得走 record()）', () => {
    const idx = SRC.indexOf('⚠ 配置提示');
    expect(idx).toBeGreaterThan(-1);
    const block = SRC.slice(idx, idx + 400);
    expect(block).not.toContain('record(');
    // 反证：这块里不许出现 process.exit
    expect(block).not.toContain('process.exit');
  });

  it('锁3b（B3678）：降级运行（elevationSource.degraded）也要打印，且不判失败', () => {
    expect(SRC).toContain('health?.elevationSource');
    expect(SRC).toContain('⚠ 降级运行');
    const idx = SRC.indexOf('⚠ 降级运行');
    const block = SRC.slice(idx, idx + 500);
    expect(block).not.toContain('record(');        // 降级不是失败判据
    expect(block).not.toContain('process.exit');
    // 只在真降级时打印（写法是 `elev && elev.degraded === true`，这里按能力断言）
    expect(SRC.slice(Math.max(0, idx - 160), idx)).toContain('degraded === true');
  });

  it('锁3：为空时不吵闹（没有 configWarnings 就不打印标题）', () => {
    // 用条件判断包住：`if (cfgWarnings.length)` 之后才打印
    expect(SRC).toMatch(/if \(cfgWarnings\.length\)/);
  });
});
