/**
 * B3953 — 「专有名词兜底」棘轮（≤70）接进 preflight（复用既有步骤，不新增步数）
 *
 * `proper` 档 = 兜底值是**类型内的合法成员**（卦名/五行/干支/生肖）：与 verdict 是两个层面的同一种错误 ——
 * verdict 是"缺数据落成吉凶结论"，proper 是"缺表落成**另一卦/另一行**"（B3915/B3950/B3952 同族）。
 *
 * 实测基线：B3953 建时 **563 处（proper 70）**；B3954 清斗首 3 处→67；B3955 清择日三法 4 处→63；B3956 清建除/黄道/董公 5 处→58；B3957 清纳音/洪范 4 处→54；B3958 清七政星曜五行 7 处→47；B3959 清合婚纳音 4 处→43；B3960 清紫微年干兜甲 5 处→38；B3962 清皇极六亲五行兜土/伪造乾卦 6 处→32；B3963 清皇极卦/干支五行兜土与方位兜中 7 处→25；B3964 清奇门驿马兜寅/宫与月令五行兜土 4 处→21；B3965 清六爻坤卦/爻五行兜土/六亲兜兄弟 + 八字干支五行兜木 7 处→14；B3966 清邵子月越界兜乾/先天卦兜坤 5 处→9；B3967 清七政驿马/桃花/文昌/劫煞/禄位兜寅酉巳 5 处→4；B3968 清皇极变卦还原/卦名兜乾坤 + 大定卦宫/纳甲兜乾 5 处→**0（已清零，任何新增立刻红）**。
 * 基线取当日实测，每清一批同步下调（B3931 口径）。
 */
import { describe, it, expect } from 'vitest';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';

const SCRIPT = 'scripts/audit_domain_fallbacks.mjs';
const PRE = fs.readFileSync('scripts/preflight.mjs', 'utf8');
const SRC = fs.readFileSync(SCRIPT, 'utf8');

function code(env: Record<string, string> = {}, args: string[] = ['--gate-verdict', '--gate-proper']): number {
  try {
    execFileSync(process.execPath, [SCRIPT, ...args], {
      stdio: 'ignore',
      env: { ...process.env, AUDIT_CLASSIFY_FILE: 'tests/fixtures/_audit_b3953/classify.json', ...env },
    });
    return 0;
  } catch (e) {
    return (e as { status?: number }).status ?? 1;
  }
}

describe('B3953 proper 棘轮', () => {
  it('锁1：当前基线通过（verdict 0 + proper = 0）', () => {
    fs.mkdirSync('tests/fixtures/_audit_b3953', { recursive: true });
    expect(code()).toBe(0);
  });

  it('锁2（反证）：把基线压到实测值以下 ⇒ exit 1（棘轮真会红）', () => {
    // B3968：proper 已清零（实测 0）⇒ 反证基线取 -1（0 > -1 才成立）；
    // 若仍用 3，则 0 ≤ 3 不会红，“闸门会红”这件事反而失去证据。
    expect(code({ PROPER_FALLBACK_BASELINE: '-1' })).toBe(1);
  });

  it('锁3：preflight 复用既有"域外"步骤（不新增 run( 行），且参数含 --gate-proper', () => {
    expect(PRE).toContain("'--gate-verdict', '--gate-proper'");
    const runs = PRE.split(String.fromCharCode(10)).filter((l) => l.startsWith('run(')).length;
    // 不写死总步数（第 6 次同族教训 B4022c）：步数会随别处新增门禁而增长，
    // 写死会在“别人干得对”的时候红。这里只断言**本闸门不新增步**这一性质：
    // `--gate-proper` 只出现在一个 run 行里，且该行是既有的「兜底闸门·域外」步骤。
    expect(runs).toBeGreaterThanOrEqual(10);
    const properRuns = PRE.split(String.fromCharCode(10)).filter((l) => l.startsWith('run(') && l.includes('--gate-proper')).length;
    expect(properRuns).toBe(1);
    expect(SRC).toContain("process.argv.includes('--gate-proper')");
    expect(SRC).toContain('PROPER_FALLBACK_BASELINE');
  });
});
