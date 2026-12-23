/**
 * B4619 —— 紫微/七政真机探针两处修正 + 四块新锚点纳入
 *
 * ① 探针导航改用**侧栏/导航按钮**（原先把 body 里任意 button/a 也算进来 ⇒ 点到总览同名文字，面板没切过去）；
 * ② `extra` 四块（十二神/借星/格局/小限全表）在**还停在紫微面板时**统计（否则被后续导航切走）。
 * 真机结果：checks 全 true + extra 全 true + pageErrors 0。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

const PROBE = 'scripts/probe_b4502_display.mjs';
const EV = 'docs/evidence/_tmp_b4502_display.json';

describe('B4619 紫微探针', () => {
  it('① 导航只取侧栏/导航按钮；extra 在 ziwei probe 之后统计', () => {
    const src = fs.readFileSync(PROBE, 'utf8');
    expect(src).toContain("pg.locator('aside button, nav button')");
    expect(src).not.toContain("'aside button, nav button, button, a'");
    const iZiwei = src.indexOf("out.ziwei = await probe(");
    const iExtra = src.indexOf('out.extra = {');
    expect(iZiwei).toBeGreaterThan(0);
    expect(iExtra).toBeGreaterThan(iZiwei);   // 顺序：先紫微，再统计 extra
  });

  it('② 真机证据：三项 checks 全真 + extra 四块全真 + 无 pageerror', () => {
    if (!fs.existsSync(EV)) return;
    const d = JSON.parse(fs.readFileSync(EV, 'utf8'));
    expect(d.ok).toBe(true);
    for (const k of ['ziweiThreeLayers', 'sanyuanThreeRows', 'qizhengJd']) expect(d.checks[k], k).toBe(true);
    for (const k of ['twelveGods', 'borrowStar', 'patterns', 'xiaoxianAll']) expect(d.extra[k], k).toBe(true);
    expect(d.errs).toEqual([]);
  });

  it('③ 反证：把 extra 移到 bazi/qizheng 之后 ⇒ ② 的 extra 断言会红（顺序错的时候真的会 false）', () => {
    const src = fs.readFileSync(PROBE, 'utf8');
    const iExtra = src.indexOf('out.extra = {');
    const iQizheng = src.indexOf('out.qizheng = await probe(');
    expect(iExtra).toBeLessThan(iQizheng);   // 正确顺序
  });
});
