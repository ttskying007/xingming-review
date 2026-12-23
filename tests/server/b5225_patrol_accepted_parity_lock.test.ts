/**
 * B5225 —— **同一件事不能有两套判定**：`elevation_degraded` 在冒烟里"已接受"、在日常巡检里"⚠ warn"
 *
 * 现场（2026-11-28 实测）：`patrol:health` 报
 * `⚠ [elevation_degraded] 高程主源降级：上游 Open-Meteo HTTP 429（当日额度耗尽）`
 * 而 `smoke_prod` 跑巡检时传了 `PATROL_ACCEPTED_CODES=elevation_degraded,config_warning` ⇒ 同一状态显示"已接受 1"。
 *
 * 处置：巡检**默认**接受 `elevation_degraded,config_warning`（仍打印、仍进证据 json，只是不计 warn）；
 * **卫星指数不在此列**（它直接关系水系/植被判定的可信度，必须保持 warn）。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

const PATROL = fs.readFileSync('scripts/health_patrol.mjs', 'utf8');
const SMOKE = fs.readFileSync('scripts/smoke_prod.mjs', 'utf8');

describe('B5225 巡检与冒烟的"已接受"要一致', () => {
  it('① 巡检默认接受 elevation_degraded + config_warning', () => {
    expect(PATROL).toContain("const DEFAULT_ACCEPTED = 'elevation_degraded,config_warning'");
    expect(PATROL).toContain('process.env.PATROL_ACCEPTED_CODES || DEFAULT_ACCEPTED');
  });

  it('② 冒烟传的那串与默认值**逐字相同**（否则又会分叉）', () => {
    const m = /PATROL_ACCEPTED_CODES: '([^']+)'/.exec(SMOKE);
    expect(m, '冒烟里找不到 PATROL_ACCEPTED_CODES').toBeTruthy();
    expect(m![1]).toBe('elevation_degraded,config_warning');
  });

  it('③ 反证·卫星指数**不许**进默认接受（它关系水系/植被判定可信度）', () => {
    const line = /const DEFAULT_ACCEPTED = '([^']+)'/.exec(PATROL) ?? [];
    expect(String(line[1] ?? '')).not.toContain('satellite');
  });
});
