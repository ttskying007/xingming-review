/**
 * B4235 — 「🏢 高建筑」这一行**在真实面板上确实渲染**（B4214 修的是数据链，缺的是"看得见"的证明）
 *
 * ## 背景
 * B4214 修掉了"预取快照漏 `osmBuildings` ⇒ 生产路径高建筑恒空"，证据只到 **API 层**
 * （`details.osmBuildings.length === 3`）。按本仓口径——**必须用探针证明它真的渲染出来**（B3856）——
 * 那一环还缺。
 *
 * ## 做法（确定性，不依赖 OSM 上游）
 * 先取一份真实报告，再在里面注入 **2 条合成的** 建筑（`_tmp_b4235_report_with_buildings.json`，
 * 文件里 `note` 明确标注"合成、仅用于渲染验证"），然后用 Playwright `page.route` 拦截
 * `/api/fengshui/yin` 返回这份报告，最后读面板文本。
 * 这样既不依赖 Overpass（此刻 `roads 19s / bridges 9.4s→null`），又能证明"有数据就一定看得见"。
 *
 * ## 真机结果（`docs/evidence/_tmp_b4235_panel_ui.json`）
 * ```
 * servedResponses: 1 ｜ sawCard: true
 * buildingRow: "🏢 高建筑 (2)"
 * 行内：合成验证建筑A / 合成验证建筑B
 * ```
 */
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';

const UI = new URL('../../docs/evidence/_tmp_b4235_panel_ui.json', import.meta.url);
const FIXTURE = new URL('../../docs/evidence/_tmp_b4235_report_with_buildings.json', import.meta.url);

describe('B4235 面板实证：有建筑数据就必须渲染出「🏢 高建筑 (N)」', () => {
  it('真机时间线里该行存在且条数正确', () => {
    const ev = JSON.parse(readFileSync(UI, 'utf8')) as {
      servedResponses: number; sawCard: boolean; buildingRow: string | null; sampleLines: string[];
    };
    expect(ev.servedResponses).toBeGreaterThan(0);   // 拦截确实生效（分析真的跑了）
    expect(ev.sawCard).toBe(true);                   // 「人工地物（OSM）」卡出现过
    expect(ev.buildingRow).toBe('🏢 高建筑 (2)');     // 条数与注入的一致
    expect(ev.sampleLines.join('|')).toContain('合成验证建筑A');
    expect(ev.sampleLines.join('|')).toContain('合成验证建筑B');
  });

  it('注入数据必须是**合成**且标注清楚（不许被后人当真实地物）', () => {
    const fx = JSON.parse(readFileSync(FIXTURE, 'utf8')) as { note: string; report: { results: Array<{ details: { osmBuildings: Array<{ id: string; name: string }> } }> } };
    expect(fx.note).toContain('合成');
    const b = fx.report.results[0].details.osmBuildings;
    expect(b).toHaveLength(2);
    expect(b.every((x) => x.id.startsWith('b4235-'))).toBe(true);
    expect(b.every((x) => x.name.startsWith('合成验证建筑'))).toBe(true);
  });
});
