/**
 * B5087 —— **「查不到 ⇒ 给一个具体结论」的第三个入口：守卫分支直接返回**
 *
 * 现场（2026-11-25，用新加的检测器扫出来）：
 * | 位置 | 旧写法 | 后果 |
 * |---|---|---|
 * | `yin/water_method.ts` `getStageForDirection` | `if (startIdx < 0 || dirIdx < 0) return '长生';` | **同一函数上面刚判过「无法判定」**，这里却给十二长生**第一项（吉位）** |
 * | `yang/shop_site_extended.ts` `inferWaterMouth` | `if (facingIdx === -1) return '未';` | 朝向不认识 ⇒ 水口落成具体地支「未」，还会进 `waterMouthRange.includes(...)` 参与龙门八局评分 |
 * | `yang/liunian_feixing.ts` `starJiXiong` | `if (!starInfo) return '凶';` | “保守默认”也是结论 —— 用户会当成“今年这颗星是凶星”（B3900 同族） |
 *
 * 三处都不是 `||` / `??` 形态（B3909 的判据扫不到），而是 **guard + 直接返回具体值**。
 * 本批同时给检测器加了这一形态（`audit_fengshui_silent_fallbacks` 的 `GUARD_RE`）。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { stripComments } from '../../scripts/lib/comment_strip.mjs';
import { getStageForDirection } from '../../src/engine/fengshui/yin/water_method.ts';

describe('B5087 守卫分支不许返回具体结论', () => {
  it('锁1（行为）：`getStageForDirection` 两个 guard 同口径 —— 都返回「无法判定」', () => {
    // 合法：子山子向 ⇒ 帝旺（十二长生之一，证明判据没被关掉）
    expect(getStageForDirection('子', '子')).toBe('帝旺');
    // 坐山不认识（第一个 guard）
    expect(getStageForDirection('子', 'X')).toBe('无法判定');
    // 来去水方向不认识（第二个 guard —— 本批修的）
    expect(getStageForDirection('X', '子')).toBe('无法判定');
    // 空串也不许落到「长生」
    expect(getStageForDirection('', '子')).toBe('无法判定');
  });

  it('锁2（源码）：三处 guard 的值都改成“未判定/空串”（剥注释后）', () => {
    const water = stripComments(fs.readFileSync('src/engine/fengshui/yin/water_method.ts', 'utf8'));
    expect(water).not.toContain("return '长生';");
    expect(water).toContain("return '无法判定';");

    const shop = stripComments(fs.readFileSync('src/engine/fengshui/yang/shop_site_extended.ts', 'utf8'));
    expect(shop).not.toMatch(/facingIdx === -1\)\s*return '未'/);
    expect(shop).toMatch(/facingIdx === -1\)\s*return ''/);

    const liunian = stripComments(fs.readFileSync('src/engine/fengshui/yang/liunian_feixing.ts', 'utf8'));
    expect(liunian).not.toMatch(/!starInfo\)\s*return '凶'/);
    expect(liunian).toMatch(/!starInfo\)\s*return '未判定'/);
  });

  it('锁3（检测器）：`audit_fengshui_silent_fallbacks` 必须能扫到 `guard-return` 形态', () => {
    // B3897：该脚本是**证据写手**（写 docs/evidence/），测试里跑它必须把落点指到 fixtures
    const ev = path.join('tests', 'fixtures', '_audit_b5087', 'census.json');
    const out = execFileSync(process.execPath, ['scripts/audit_fengshui_silent_fallbacks.mjs', '--json'], {
      encoding: 'utf8',
      maxBuffer: 32 * 1024 * 1024,
      timeout: 180_000,
      env: { ...process.env, AUDIT_EVIDENCE_FILE: ev },
    });
    const j = JSON.parse(out.slice(out.indexOf('{')));
    const guards = (j.riskySites ?? []).filter((x: { guard?: boolean }) => x.guard);
    // 检测器有效：至少能扫到若干守卫返回（否则“0 处”没有意义）
    expect(guards.length).toBeGreaterThan(0);
    // 本批修的三处必须已从“具体值”清单里消失
    const bad = guards.filter((g: { file: string; fallback: string }) =>
      (g.file.endsWith('water_method.ts') && g.fallback === "'长生'") ||
      (g.file.endsWith('shop_site_extended.ts') && g.fallback === "'未'") ||
      (g.file.endsWith('liunian_feixing.ts') && g.fallback === "'凶'"),
    );
    expect(bad, `仍返回具体结论：${JSON.stringify(bad)}`).toEqual([]);
  });
});

describe('B5087e 前提钉住：`degreeToMountainAngle` 的 `return 180` 当前不可达', () => {
  it('锁4：所有调用点都只传 `luopan.facing` / `luopan.sitting`（前提一变先红）', () => {
    const src = stripComments(fs.readFileSync('src/engine/fengshui/yin/index.ts', 'utf8'));
    // 排除函数定义本身（`function degreeToMountainAngle(mountainName: string): number`）
    const calls = (src.match(/degreeToMountainAngle\([^)]*\)/g) ?? []).filter((c) => !c.includes('mountainName'));
    // 至少有几处调用（不是恒空）
    expect(calls.length).toBeGreaterThan(3);
    // 除定义外，实参必须是 luopan.facing / luopan.sitting
    const bad = calls.filter((c) => !/^degreeToMountainAngle\((p\.|pt\.|topPoint\.|bestPoints\[0\]\.)?luopan\.(facing|sitting)\)$/.test(c));
    expect(bad, `出现了非 luopan 实参：${bad.join(' , ')}`).toEqual([]);
  });
});

describe('B5087f 全域闸门：guard-return 单独计数（不混进 numeric 棘轮，也不许被隐藏）', () => {
  it('锁5：`audit_domain_fallbacks` 输出 `guardReturns > 0` 且 numeric 棘轮未被污染', () => {
    const ev = path.join('tests', 'fixtures', '_audit_b5087', 'domains.json');
    const sumEv = path.join('tests', 'fixtures', '_audit_b5087', 'domains_summary.json');
    execFileSync(process.execPath, ['scripts/audit_domain_fallbacks.mjs', '--gate-verdict'], {
      encoding: 'utf8',
      maxBuffer: 32 * 1024 * 1024,
      timeout: 600_000,
      env: { ...process.env, AUDIT_EVIDENCE_FILE: ev, AUDIT_SUMMARY_FILE: sumEv },
    });
    const j = JSON.parse(fs.readFileSync(sumEv, 'utf8'));
    // ① 不被隐藏：新形态必须有自己的计数
    expect(j.guardReturns).toBeGreaterThan(0);
    // ② 不污染棘轮：`表[键] ?? 数字` 这一档仍 ≤3
    expect(j.numeric).toBeLessThanOrEqual(3);
    // ③ 最高风险档仍为 0
    expect(j.verdict).toBe(0);
  });
});
