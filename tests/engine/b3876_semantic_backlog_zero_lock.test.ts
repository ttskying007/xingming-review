/**
 * B3876 — 兜底 backlog 的**最高风险档归零**：`semantic = 0`
 *
 * 分诊四档（B3874）：`semantic` = 兜底值是五行/卦/星/龙/吉凶这类**领域值** ⇒ 缺数据会落成具体结论。
 * 本批把最后 8 张清完（5 张机器核对入表、3 张按"展示/建议"入表），`semantic` 归零，
 * 并把 `--classify --gate` 变成**棘轮**：再出现 semantic 表立刻红。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';

const CHECK = 'scripts/check_fallback_whitelist_domains.mjs';

// B3894：本文件所有脚本调用都走**隔离证据**（不许改写 tracking 里的主证据）
const ISO = 'tests/fixtures/_audit_b3876';
fs.mkdirSync(ISO, { recursive: true });
const ENV = {
  ...process.env,
  AUDIT_EVIDENCE_FILE: `${ISO}/census.json`,
  AUDIT_DOMAINS_FILE: `${ISO}/domains.json`,
  AUDIT_CLASSIFY_FILE: `${ISO}/classify.json`,
};
const CENSUS = () =>
  execFileSync(process.execPath, ['scripts/audit_fengshui_silent_fallbacks.mjs'], { stdio: 'ignore', env: ENV });

describe('B3876 semantic backlog 归零', () => {
  it('锁1：semantic = 0，且 classify --gate 通过', () => {
    CENSUS();
    const out = execFileSync(process.execPath, [CHECK, '--classify', '--gate'], { encoding: 'utf8', env: ENV });
    expect(out).toContain('未入表分诊');
    const d = JSON.parse(fs.readFileSync('docs/evidence/_tmp_b3874_fallback_backlog.json', 'utf8'));
    expect(d.out.semantic).toEqual([]);
    // 其余三档仍有量（不是"检测器把一切都归零"）
    expect(d.out.semantic.length).toBe(0);
    expect((d.out.other.length + d.out.zeroish.length + d.out.sentinel.length)).toBeGreaterThan(50);
  });

  it('锁2：23 张域型表白名单全部通过（新增 TIANGAN/DIZHI/SANHE_JU/palaceWxMap/STAR_ELEMENT/FLOOR）', () => {
    CENSUS();
    execFileSync(process.execPath, [CHECK], { stdio: 'ignore', env: ENV });
    const d = JSON.parse(fs.readFileSync('docs/evidence/_tmp_b3872_whitelist_domains.json', 'utf8'));
    expect(d.checked).toBeGreaterThanOrEqual(23);
    expect(d.failed).toBe(0);
    const wl = fs.readFileSync('scripts/lib/silent_fallback_whitelist.mjs', 'utf8');
    for (const t of ['TIANGAN_WUXING', 'DIZHI_WUXING', 'SANHE_JU', 'palaceWxMap', 'STAR_ELEMENT', 'FLOOR_WUXING']) {
      expect(wl).toContain(`${t}: `);
    }
  });

  it('锁3：展示/建议类两张写清"不参与吉凶判定"（防止下次被当成语义表）', () => {
    const wl = fs.readFileSync('scripts/lib/silent_fallback_whitelist.mjs', 'utf8');
    expect(wl).toContain('行业→五行取色用');
    expect(wl).toContain('配色建议');
    expect(wl).toContain('不参与吉凶');
  });

  it('锁4（反证）：塞一个 semantic 兜底的表 ⇒ classify --gate 必须红', () => {
    // B3894：drill **不许碰主证据**（三条路径全部隔离到自己的目录）。
    // 旧版写的是共享证据文件：并行跑锁时会被别的测试重跑覆盖 ⇒ 既假红（exit 0）又污染别人的读取。
    const dir = 'tests/fixtures/_audit_b3876';
    fs.mkdirSync(dir, { recursive: true });
    const evidence = `${dir}/census.json`;
    const domains = `${dir}/domains.json`;
    const classify = `${dir}/classify.json`;
    const env = {
      ...process.env,
      AUDIT_EXTRA_DIR: dir,
      AUDIT_EVIDENCE_FILE: evidence,
      AUDIT_DOMAINS_FILE: domains,
      AUDIT_CLASSIFY_FILE: classify,
    };
    fs.writeFileSync(`${dir}/bad.ts`, [
      'const NEW_TABLE_WUXING: Record<string, string> = {',
      "  '甲': '木',",
      '};',
      'export const f = (k: string) => NEW_TABLE_WUXING[k] || ' + "'" + '土' + "'" + ';',
      '',
    ].join(String.fromCharCode(10)));
    try {
      execFileSync(process.execPath, ['scripts/audit_fengshui_silent_fallbacks.mjs'], { stdio: 'ignore', env });
      let code = 0;
      try {
        execFileSync(process.execPath, [CHECK, '--classify', '--gate'], { stdio: 'pipe', env });
      } catch (e) {
        code = (e as { status?: number }).status ?? 1;
      }
      expect(code).toBe(1);
      // 隔离生效的反证：主证据文件里**不允许**出现演练用的表名
      const main = fs.readFileSync('docs/evidence/_tmp_b3858_silent_fallbacks.json', 'utf8');
      expect(main.includes('NEW_TABLE_WUXING')).toBe(false);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
});
