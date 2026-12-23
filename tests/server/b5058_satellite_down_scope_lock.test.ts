import { describe, expect, it } from 'vitest';
import fs from 'node:fs';

/**
 * B5058 —— **`downSinceMs` 只算本进程**，提示必须写清（否则"已持续 4 秒"会被读成"刚坏"）
 *
 * 证据链：
 * - `satellite_index.ts` 的 `satFirstFailureAt` 是**模块级变量** ⇒ 重启归零；
 * - 现场：重启后 4 秒巡检打「已持续 4 秒」，而 NDWI 源其实已坏数周。
 *
 * **不加"长期不可用就降级"的阈值**：本部署今天重启 20+ 次 ⇒ 24h 阈值几乎永不触发（会变成第二个"不会响的判据"）。
 * 正确做法是把口径写进提示，并指向跨进程的真实来源（`audit:failing-endpoints`）。
 */

const PATROL = 'scripts/health_patrol.mjs';
const SAT = 'src/engine/fengshui/yin/satellite_index.ts';

describe('B5058 卫星源"已死多久"的适用范围', () => {
  it('① 下限是模块级变量（重启归零）—— 这是判定"只算本进程"的依据', () => {
    const s = fs.readFileSync(SAT, 'utf8');
    expect(s).toContain('let satFirstFailureAt = 0;');
    expect(s).toContain('satFirstFailureAt = 0;        // B4779：恢复即重置');
  });

  it('② 巡检文案点明"本进程内"', () => {
    const s = fs.readFileSync(PATROL, 'utf8');
    expect(s).toContain('**本进程内**已持续');
  });

  it('③ 给出跨进程真实时长的入口，且**必须带 --include-probe**（B5059）', () => {
    /**
     * B5059 —— 实测：默认跑 `audit:failing-endpoints` 打「✓ 没有失败且很慢的端点」，
     * 因为 `/api/dem/ndwi` 全是**服务端自调用**（被排除）；加 `--include-probe` 才看到
     * `GET /api/dem/ndwi n=1433 p50=1883ms 状态 400/502`。
     * ⇒ 指向工具时不给参数，等于把读者引到一份**看不到它**的报告上。
     */
    const s = fs.readFileSync(PATROL, 'utf8');
    expect(s).toContain('audit:failing-endpoints -- --include-probe');
    expect(s).toContain('服务端自调用会被默认排除');
  });

  it('④ 反证：不许为此加"长期不可用就降级"的阈值（会永不触发）', () => {
    const s = fs.readFileSync(PATROL, 'utf8');
    const i = s.indexOf("'satellite_index_down'");
    const block = s.slice(Math.max(0, i - 800), i + 400);
    expect(block).not.toMatch(/downSinceMs\s*>\s*\d{5,}/);
  });
});
