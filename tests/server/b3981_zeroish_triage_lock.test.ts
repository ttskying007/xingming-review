/**
 * B3981 — zeroish 分诊器：`?? 0` 里混着「计数安全」与「索引危险」两件事
 *
 * `audit_domain_fallbacks.mjs` 把「兜底值是 0/空串/未知」统一归 zeroish（实测 391 处），但其中：
 * - **count-like（162）**：计数/累加/排序键 ⇒ 0 天然是“没有”，安全；
 * - **index-like（196）**：**索引/位置/序** ⇒ 0 就是「第一宫/第一星/子位」，与 B3902（游年星落中宫）、
 *   B3972（安星缺表摆子位）完全同族；
 * - **text-sentinel（33）**：`未知/其他/未定` —— 正是我们想要的诚实三态。
 *
 * 本批**只分诊 + 装棘轮**（先分诊再动手，B3874 口径），并把最大一块的批量点登记为专项：
 * `ziwei_dayun_enhanced.ts` 里 **108 处** `DIZHI_INDEX[流年支] ?? 0` 是同一形态（需“入口校验 + 批量迁移”）。
 */
import { describe, it, expect } from 'vitest';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';

const SCRIPT = 'scripts/audit_zeroish_fallbacks.mjs';
const SRC = fs.readFileSync(SCRIPT, 'utf8');
const MD = 'docs/zeroish兜底分诊_20261107.md';

function run(args: string[], env: Record<string, string> = {}): number {
  try {
    execFileSync(process.execPath, [SCRIPT, ...args], {
      stdio: 'ignore',
      env: { ...process.env, ZEROISH_EVIDENCE_FILE: 'tests/fixtures/_audit_b3981/zeroish.json', ...env },
    });
    return 0;
  } catch (e) {
    return (e as { status?: number }).status ?? 1;
  }
}

describe('B3981 zeroish 分诊', () => {
  it('锁1：当前基线通过（index-like = 0，B3987 清零后），报告与证据同时产出', () => {
    fs.mkdirSync('tests/fixtures/_audit_b3981', { recursive: true });
    expect(run(['--gate', '--md', MD])).toBe(0);
    const ev = JSON.parse(fs.readFileSync('tests/fixtures/_audit_b3981/zeroish.json', 'utf8'));
    expect(ev.total).toBeGreaterThan(200); // B3982 后 284（原 391）
    // 三档必须都存在（否则说明分类器退化成“全绿”）
    expect(ev.byBucket['index-like']).toBe(0); // B3987 后清零（任何新增会立刻红）
    expect(ev.byBucket['count-like']).toBeGreaterThan(50);
    expect(ev.byBucket['text-sentinel']).toBeGreaterThan(10);
  });

  it('锁2（反证）：基线压到实测值以下 ⇒ exit 1（棘轮真会红）', () => {
    // B3986 后实测 6 —— 沿用旧值 10 会因 6 ≤ 10 而不红（B3869/B3980 同族：基线降了，反证要跟着降）
    expect(run(['--gate'], { ZEROISH_INDEX_BASELINE: '-1' })).toBe(1);
  });

  it('锁3：报告里按域列出三档计数，且标出 index-like 清单（可复跑）', () => {
    const md = fs.readFileSync(MD, 'utf8');
    expect(md).toContain('index-like');
    expect(md).toContain('count-like');
    expect(md).toContain('text-sentinel');
    expect(md).toContain('B3902/B3972');
    // 最大宗域必须在表里
    expect(md).toMatch(/\| ziwei \| \d+ \|/);
    // B5311：tracked 报告不许写墙钟（否则每次跑测试都改脏工作区）；时间看证据 JSON
    expect(md).not.toMatch(/生成时间：\d{4}-\d{2}-\d{2}T/);
    expect(md).toContain('刻意不写墙钟');
  });

  it('锁4：未知参数直接失败（B3948 口径，不许静默退化）', () => {
    expect(run(['--gatee'])).toBe(2);
    expect(SRC).toContain('assertKnownFlags');
  });

  it('锁5：紫微流年支索引批已收敛（109 处 → 单一助手 + 显式报错）', () => {
    const ziwei = fs.readFileSync('src/engine/ziwei/ziwei_dayun_enhanced.ts', 'utf8');
    const left = (ziwei.match(/DIZHI_INDEX\[[^\]]+\] \?\? 0/g) ?? []).length;
    expect(left).toBe(0);
    const helperUses = (ziwei.match(/liunianZhiIndexOrThrow\(/g) ?? []).length;
    expect(helperUses).toBeGreaterThan(100);
    expect(ziwei).toContain('不在十二支表内（流年神煞无法安位）');
  });
});
