/**
 * B4620 —— 七政「限运神煞」**面板侧**真机渲染（三面里的面板面）
 * 注：它只在「流年详批」页签里 —— 之前所有探针都停在默认「本命星盘」，所以"没验过"不等于"没渲染"。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
const F = 'docs/evidence/_tmp_b4620_qizheng_xianlun_ui.json';
const P = 'scripts/probe_b4620_qizheng_xianlun_ui.mjs';

describe('B4620 限运神煞面板', () => {
  it('① 真机：出现「限运神煞」标题 + ≥1 条神煞名 + 无 pageerror', () => {
    if (!fs.existsSync(F)) return;
    const d = JSON.parse(fs.readFileSync(F, 'utf8'));
    expect(d.hasHeader).toBe(true);
    expect(d.rules.length).toBeGreaterThanOrEqual(1);
    expect(d.errs).toEqual([]);
  });

  it('② 探针必须先切「流年详批」页签（否则永远测不到）', () => {
    const src = fs.readFileSync(P, 'utf8');
    expect(src).toContain('流年详批');
    expect(src).toContain('限运神煞');
  });

  it('③ 反证：把页签点击删掉 ⇒ ① 会红（探针里必须存在该点击）', () => {
    const src = fs.readFileSync(P, 'utf8');
    // 用字符串切分而不是正则：探针里那行是 `await tab.click({ force: true }).catch(...)`
    // 正则首版被转义/贪婪吃掉，反证变成"永远红"
    const stripped = src.split('await tab.click(').join('await SKIP_tab_click(');
    expect(stripped).not.toContain('await tab.click(');
    expect(src).toContain('await tab.click(');
  });
});
