/**
 * B4759 —— DEM 等待文案的真机证据（确定性拖慢场景）：慢档出现、秒数与细节共存、页无错。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

const EV = 'docs/evidence/_tmp_b4759_dem_wait.json';

describe('B4759 DEM 等待文案真机证据', () => {
  const has = fs.existsSync(EV);
  const ev = has ? JSON.parse(fs.readFileSync(EV, 'utf8')) : null;

  it.skipIf(!has)('① 场景是"确定性拖慢"，且通过', () => {
    expect(ev.scenario).toBe('slow-simulated');
    expect(ev.ok).toBe(true);
  });

  it.skipIf(!has)('② 慢档 + 秒数 + 细节三者共存（细节没把"已等 Ns"覆盖掉）', () => {
    expect(ev.flags.slowTierSeen).toBe(true);
    expect(ev.flags.detailKeptWithSeconds).toBe(true);
    expect(ev.flags.seconds.length).toBeGreaterThan(0);
  });

  it.skipIf(!has)('③ 秒数单调（同一遍内不回退；换遍归零已豁免）', () => {
    expect(ev.flags.secondsMonotonic).toBe(true);
    expect(ev.errors.filter((e: string) => /TypeError|ReferenceError/.test(e)).length).toBe(0);
  });
});
