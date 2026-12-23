/**
 * B3861 — 三元龙一致性：**兜底值不许让"对比"变成通过**
 *
 * 事故形态（`luopan_engine.ts`）：
 * ```ts
 * const sittingDragon = SANYUAN_MAP[a] ?? '地元龙';
 * const facingDragon  = SANYUAN_MAP[b] ?? '地元龙';
 * const isConsistent  = sittingDragon === facingDragon;   // 两侧都缺失 ⇒ true
 * ```
 * ⇒ 山名解析不出来时，"缺数据"被读成「三元龙一致，气场纯正」（与 B3791「不适用必须是独立结果」同类，
 * 也与 B3860「兜底参与判定就不许静默」一脉）。
 * 本批：先判"是否解析成功"，任一侧缺失 ⇒ `isConsistent=false` + 文案「无法判定（缺值）」+ 记入统一痕迹。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { mountainFallbackTraces } from '../../src/engine/fengshui/yang/mountain_fallback_trace';

const SRC = fs.readFileSync('src/engine/fengshui/luopan_engine.ts', 'utf8');

// B3894：闸门在这里只是"确认现在全绿"的手段，**不许改写 tracking 里的主证据** ——
// 普查证据写到本测试自己的目录（`AUDIT_EVIDENCE_FILE`），否则每次跑测试工作区都脏。
const ISO_b3861 = 'tests/fixtures/_audit_b3861';
fs.mkdirSync(ISO_b3861, { recursive: true });
const ENV_b3861 = { ...process.env, AUDIT_EVIDENCE_FILE: `${ISO_b3861}/census.json` };

describe('B3861 三元龙一致性不许假成立', () => {
  it('锁1：判定写成"两侧都解析成功 且 相等"', () => {
    expect(SRC).toContain('const sanyuanResolved = !!sittingDragonRaw && !!facingDragonRaw;');
    expect(SRC).toContain('const isConsistent = sanyuanResolved && sittingDragon === facingDragon;');
    expect(SRC).toContain('三元龙无法判定（山名未解析，兜底值不代表结论）');
    // 旧的"两侧各自 ?? 后直接比较"必须消失
    expect(SRC).not.toContain("const isConsistent = sittingDragon === facingDragon;");
  });

  it('锁2：缺失会进统一痕迹（kind=sanyuan），且痕迹表已支持该 kind', () => {
    expect(SRC).toContain("traceMountainFallback('sanyuan'");
    const traceMod = fs.readFileSync('src/engine/fengshui/yang/mountain_fallback_trace.ts', 'utf8');
    expect(traceMod).toContain("kind: 'yinyang' | 'dir' | 'element' | 'sanyuan'");
    expect(Array.isArray(mountainFallbackTraces)).toBe(true);
  });

  it('锁3：闸门族名含三元龙表，且当前通过（exit 0）', async () => {
    const gate = fs.readFileSync('scripts/audit_fengshui_silent_fallbacks.mjs', 'utf8');
    expect(gate).toContain('SANYUAN');
    const { execFileSync } = await import('node:child_process');
    execFileSync(process.execPath, ['scripts/audit_fengshui_silent_fallbacks.mjs', '--gate'], { stdio: 'ignore', env: ENV_b3861 });
  });

  it('锁4（真值表）：合法的 24 山一律解析成功（不会走到"无法判定"分支）', () => {
    // 直接验表：24 山都必须有值 —— 否则"无法判定"会出现在正常输入上
    const m = SRC.match(/const SANYUAN_MAP: Record<string, SanyuanDragon> = \{([\s\S]*?)\n\};/);
    expect(m).toBeTruthy();
    const keys = [...m![1].matchAll(/'([^']+)':/g)].map((x) => x[1]);
    expect(keys.length).toBe(24);
    for (const k of ['子', '癸', '壬', '丑', '艮', '寅', '甲', '卯', '乙', '辰', '巽', '巳', '丙', '午', '丁', '未', '坤', '申', '庚', '酉', '辛', '戌', '乾', '亥']) {
      expect(keys).toContain(k);
    }
  });
});
