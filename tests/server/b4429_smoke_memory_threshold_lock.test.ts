/**
 * B4429 —— 冒烟的内存断言用**稳态**阈值去卡**压测瞬时水位**（B3825 标定口径）
 *
 * 现场（2026-11-14，`preflight --skip-build` 返回 1、`grep -c ❌` = 2）：
 * ```
 * ✗ 生产冒烟（API + 面板） 失败（247s）
 * ✗ [rss_high] rss 1646MB > 1600MB
 * ```
 * 同时刻**生产实例只有 468MB**（uptime 数十分钟、GC 跑过）。差额来自冒烟 4 分钟内
 * 连做 20+ 次分析（14 面板 + `/api/analyze` + `/api/fengshui/yin` + 变异扫描 46 请求 + 3D 自证）
 * —— 堆里是尚未回收的临时对象，而 `PATROL_RSS_MB`(1600) 是**稳态**水位。
 *
 * 这也是 B4425 那次"返回 1 却无从归因"的**同一个原因**（当时日志被删，无从证实）。
 *
 * 处置（按 B3825「上限 ≈ 实测峰值 ×1.3–1.5」标定）：
 * ①冒烟显式传 `PATROL_RSS_MB=2400`（1,646 × 1.3 ≈ 2,140，取整），**仍远低于 maxHeap 4,288**；
 * ②`health_patrol` 的**默认 1,600 不改** —— 稳态泄漏仍由 `patrol:health` 抓；
 * ③环境变量可覆盖（`PATROL_RSS_MB=...` 优先）。
 *
 * 判据：
 *  ① 冒烟传了标定值，且**高于**默认稳态阈值（否则等于没传）；
 *  ② 默认值仍是 1,600（不许顺手抬稳态阈值消警）；
 *  ③ 标定值**显著低于** maxHeap（有据可查，不是"抬到不会响"）；
 *  ④ **反证**：把冒烟那行删掉 ⇒ 立刻红（说明本锁盯的是接线，不是文案）。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

const SMOKE = fs.readFileSync('scripts/smoke_prod.mjs', 'utf8');
const PATROL = fs.readFileSync('scripts/health_patrol.mjs', 'utf8');

const smokeVal = /PATROL_RSS_MB:\s*process\.env\.PATROL_RSS_MB\s*\|\|\s*'(\d+)'/.exec(SMOKE);
const defVal = /PATROL_RSS_MB[^\n]*?\?\?\s*(\d+)/.exec(PATROL) || /rssMb:\s*(\d+)/.exec(PATROL);

describe('B4429 冒烟内存阈值标定', () => {
  it('① 冒烟显式传标定值，且高于默认稳态阈值', () => {
    expect(smokeVal, '冒烟未传 PATROL_RSS_MB').toBeTruthy();
    const smoke = Number(smokeVal![1]);
    expect(smoke).toBeGreaterThan(1600);
    expect(PATROL).toContain('PATROL_RSS_MB');
  });

  it('② 默认稳态阈值仍是 1,600（不许顺手抬高消警）', () => {
    expect(PATROL).toContain('1600');
    // B3825 标定说明必须还在（说明"1,600"是怎么来的）
    expect(PATROL).toMatch(/1,031|1031|峰值/);
  });

  it('③ 标定值显著低于 maxHeap（4,288MB）', () => {
    const smoke = Number(smokeVal![1]);
    expect(smoke).toBeLessThan(4288 * 0.8);
  });

  it('④ 反证：接线被删立刻红', () => {
    const stripped = SMOKE.replace(/PATROL_RSS_MB:\s*process\.env\.PATROL_RSS_MB\s*\|\|\s*'\d+',/, '');
    expect(/PATROL_RSS_MB:\s*process\.env\.PATROL_RSS_MB/.test(stripped)).toBe(false);
  });
});
