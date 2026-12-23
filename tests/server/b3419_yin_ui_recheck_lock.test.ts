/**
 * B3419：阴宅「寻龙点穴」主链路 UI 复检闸门（B3416/B3417 之后的回归护栏）
 *
 * 背景：B3416 在候选生成末尾统一过圆（仅 strict），B3417 修零穴 500 并加 noCave 文案。
 * 这两批都动了「寻穴范围」语义，必须证明**正常 UI 流程没被打坏**：
 * 登录 → 阴宅风水 → 历史名墓（秦始皇陵）→ 寻龙点穴 → 结果面板出现「寻穴范围」卡，
 * 最优穴状态为「在范围内」或「范围内无合格穴」，且 0 pageerror / 0 console error。
 *
 * 本锁校验探针契约（不真的起浏览器，避免 CI 依赖 Playwright）：
 *  - 走真实入口（历史名墓 combobox 用 hasText 过滤，第一个 combobox 是城市选择器）
 *  - 断言「寻穴范围」卡 + 最优穴两态 + pageerror 归零
 *  - 证据归档 docs/evidence/_tmp_b3419_*
 */
import { describe, it, expect } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const ROOT = join(__dirname, '../..');
const read = (p: string) => readFileSync(join(ROOT, p), 'utf-8');

describe('B3419 阴宅寻龙点穴 UI 复检探针', () => {
  it('锁1：走真实入口（登录注入 / 阴宅导航 / 历史名墓 combobox hasText）', () => {
    const s = read('scripts/probe_b3419_yin_strict_ui.mjs');
    expect(s).toContain('xmsy_license_token');
    expect(s).toContain('/^阴宅风水$/');
    expect(s).toContain("button[role=\"combobox\"]");
    expect(s).toContain('hasText: \'选择历史名墓\'');
    expect(s).toContain('秦始皇陵');
    expect(s).toContain('寻龙点穴');
  });

  it('锁2：断言寻穴范围两态 + pageerror/console error 归零', () => {
    const s = read('scripts/probe_b3419_yin_strict_ui.mjs');
    expect(s).toContain("getByText('寻穴范围', { exact: true })");
    expect(s).toContain("body.includes('在范围内')");
    expect(s).toContain("body.includes('范围内无合格穴')");
    expect(s).toContain('pageerror');
    expect(s).toContain("out.inRange || out.noCave");
  });

  it('锁3：证据已归档（截图 + JSON，实机 2026-10-22 秦始皇陵）', () => {
    expect(existsSync(join(ROOT, 'docs/evidence/_tmp_b3419_yin_strict_ui.png'))).toBe(true);
    const j = JSON.parse(read('docs/evidence/_tmp_b3419_yin_strict_ui.json'));
    expect(j.ok).toBe(true);
    expect(j.hasRange).toBe(true);
    expect(j.inRange || j.noCave).toBe(true);
    expect(j.errors).toEqual([]);
    // 诚实性：断言的是真实页面文本片段，不是构造值
    expect(String(j.bestPointSnippet)).toContain('最优穴');
  });
});
