/**
 * B3673 锁：`/api/health` 要显示**高程源降级状态**（"健康但在走兜底"必须可见）
 *
 * 实测（2026-10-25）：open-meteo 免费额度按天耗尽后，系统自动走 terrarium ——
 * 功能正常（0.5–3.7s、数据完整）、`/api/health` 200、`verify:prod` 6/6、页面也正常。
 * 但**没人知道"现在走的是兜底"**：这种状态只能靠翻日志才发现。
 *
 * 处置：`elevationSourceStatus()`（纯读，不联网、不含凭据）→ `/api/health.elevationSource`；
 * **不判失败**（它是"降级运行"而不是"故障"，和 configWarnings 同款处理）。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { elevationSourceStatus } from '../../server/routes/tile_proxy.ts';
import { elevationSourceHealth } from '../../server/health_extra.ts';

const ROOT = process.cwd();
const SERVER = fs.readFileSync(path.join(ROOT, 'server.ts'), 'utf8');
const VERIFY = fs.readFileSync(path.join(ROOT, 'scripts', 'verify_prod.mjs'), 'utf8');

describe('B3673 健康检查显示高程源状态', () => {
  it('锁1：状态结构完整（primary/degraded/degradedReason/resumeInSec/fallback）', () => {
    const st = elevationSourceStatus();
    expect(st.primary).toBe('open-meteo');
    expect(st.fallback).toBe('terrarium');
    expect(typeof st.degraded).toBe('boolean');
    expect(typeof st.resumeInSec).toBe('number');
    expect(st.resumeInSec).toBeGreaterThanOrEqual(0);
    // 不降级时原因是 null（不许编一个"看起来像故障"的理由）
    if (!st.degraded) expect(st.degradedReason).toBeNull();
    else expect(typeof st.degradedReason).toBe('string');
  });

  it('锁2：health 真的挂在 /api/health 上，且不含凭据字段', () => {
    expect(SERVER).toContain('elevationSource: elevationSourceHealth()');
    const json = JSON.stringify(elevationSourceHealth() ?? {});
    expect(json).not.toMatch(/key|token|secret/i);
  });

  it('锁3：它**不判失败**——verify:prod 可以打印降级，但不许把它当判据（B3678 起会打印）', () => {
    // 口径升级：B3678 起 verify:prod 会**打印**降级信息（"降级运行，仅供知情"），
    // 但**仍然不能**进 record()/exit —— 判据只认故障。锁能力，不锁"出现与否"。
    const idx = VERIFY.indexOf('elevationSource');
    if (idx >= 0) {
      const block = VERIFY.slice(Math.max(0, idx - 300), idx + 600);
      expect(block).not.toContain('record(');
      expect(block).not.toContain('process.exit');
      expect(block).toContain('⚠ 降级运行');
    }
    // 反证：不许把降级写进任何 record(...) 的布尔判据里
    expect(VERIFY).not.toMatch(/record\([^)]*elevationSource/);
  });
});
