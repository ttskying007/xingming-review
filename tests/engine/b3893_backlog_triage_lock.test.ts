/**
 * B3893 — backlog 分诊：**"保守/中性默认值"可以入表，但要写清方向**
 *
 * 剩余 `other` 档里有两类"其实安全"的兜底：
 * ①`flowClass[idx] ?? 0`（数组越界按 0=无流量）—— 保守方向，只影响提示语强弱，不抬高水位/吉凶；
 * ②`VERIFICATION_MULTIPLIER[src] ?? 0.5`（条文来源未标注）—— 中性权重（表内 1.0/0.8/0.6/0.4），
 *   不会把"来源不明"的条文抬高成分量最高的那一档。
 * 判据：**默认值方向是"更低/更保守"** ⇒ 可以入表（b 类理由），但必须写清"它不会抬高什么"。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';

describe('B3893 backlog 分诊（保守默认值入表）', () => {
  it('锁1：两条都入表且理由写明"不抬高"的方向', () => {
    const wl = fs.readFileSync('scripts/lib/silent_fallback_whitelist.mjs', 'utf8');
    expect(wl).toContain('flowClass: ');
    expect(wl).toContain('VERIFICATION_MULTIPLIER: ');
    expect(wl).toContain('不抬高');
  });

  it('锁2：语义档仍为 0（入表没有放松判据）', () => {
    // B3894：不再读**共享**证据文件（并行跑锁时会被 drill 覆盖 ⇒ 假红）。
    // 改为自己跑一次分诊，输出写到本测试专属路径。
    const dir = 'tests/fixtures/_audit_b3893';
    fs.mkdirSync(dir, { recursive: true });
    const out = `${dir}/classify.json`;
    const env = {
      ...process.env,
      AUDIT_CLASSIFY_FILE: out,
      AUDIT_DOMAINS_FILE: `${dir}/domains.json`,
      AUDIT_EVIDENCE_FILE: `${dir}/census.json`,
    };
    try {
      execFileSync(process.execPath, ['scripts/audit_fengshui_silent_fallbacks.mjs'], { stdio: 'ignore', env });
      let code = 0;
      try {
        execFileSync(process.execPath, ['scripts/check_fallback_whitelist_domains.mjs', '--classify', '--gate'], {
          stdio: 'pipe',
          env,
        });
      } catch (e) {
        code = (e as { status?: number }).status ?? 1;
      }
      expect(code).toBe(0);
      const d = JSON.parse(fs.readFileSync(out, 'utf8'));
      expect(d.out.semantic).toEqual([]);
      expect(d.out.other.length).toBeLessThan(32);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  it('锁3：权重表本身未被改动（1.0/0.8/0.6/0.4）', () => {
    const src = fs.readFileSync('src/engine/fengshui/passage_rule_engine.ts', 'utf8');
    expect(src).toContain('verified_original: 1.0,');
    expect(src).toContain('modern_composition: 0.4,');
  });
});
