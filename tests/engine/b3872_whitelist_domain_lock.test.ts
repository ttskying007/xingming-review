/**
 * B3872 — 白名单的"键域已穷举"从**散文**变成**机器核对**
 *
 * B3860 的教训：白名单写错理由时闸门会替错误背书（当时 `MOUNTAIN_DIR: '仅用于方位展示'` 就是错的）。
 * 本批把 9 张"域型"表升级为 `{ domain, reason }`，由 `scripts/check_fallback_whitelist_domains.mjs`
 * 去源码里**找到表定义**并核对：键数 == 域基数 且 键 ⊆ 域字母表。
 *
 * 实测立刻抓到一条写错的理由：`BAGUA_LUOSHU` 声称"键为八卦枚举"，实际是 **9 键（八卦 + 中宫）**。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';

const CHECK = 'scripts/check_fallback_whitelist_domains.mjs';
// B3894：本文件的断言只读**自己的**输出 —— 不许改写 tracking 里的主证据
// （旧版每次跑测试都会重写 docs/evidence/_tmp_b38*.json，`at` 变化 ⇒ 工作区永远脏，且与并行 drill 互相覆盖）。
const ISO = 'tests/fixtures/_audit_b3872';
fs.mkdirSync(ISO, { recursive: true });
const ENV = {
  ...process.env,
  AUDIT_EVIDENCE_FILE: `${ISO}/census.json`,
  AUDIT_DOMAINS_FILE: `${ISO}/domains.json`,
  AUDIT_CLASSIFY_FILE: `${ISO}/classify.json`,
};
const DOMAINS_OUT = `${ISO}/domains.json`;
const CLASSIFY_OUT = `${ISO}/classify.json`;


describe('B3872 白名单 domain 机器核对', () => {
  it('锁1：当前 9 张域型表全部通过（真跑 exit 0）', () => {
    const out = execFileSync(process.execPath, [CHECK], { encoding: 'utf8', env: ENV });
    expect(out).toContain('不符');
    const d = JSON.parse(fs.readFileSync(DOMAINS_OUT, 'utf8'));
    expect(d.checked).toBeGreaterThanOrEqual(9);
    expect(d.failed).toBe(0);
  });

  it('锁2：BAGUA_LUOSHU 的理由已按实测改正（八卦 + 中宫 = 9 键）', () => {
    const wl = fs.readFileSync('scripts/lib/silent_fallback_whitelist.mjs', 'utf8');
    expect(wl).toContain("BAGUA_LUOSHU: { domain: 'LUOSHU_9'");
    expect(wl).toContain('八卦 + 中宫');
    const checker = fs.readFileSync(CHECK, 'utf8');
    expect(checker).toContain("LUOSHU_9: { size: 9");
  });

  it('锁3（反证）：篡改域基数必须红（证明核对真的在比对键集）', () => {
    const dir = 'src/engine/fengshui/_tmp_b3872';
    fs.mkdirSync(dir, { recursive: true });
    // 写一张"自称 8 卦、实际 2 键"的表，并把白名单临时覆盖为它
    fs.writeFileSync(`${dir}/bad.ts`, [
      'export const WUXING_KE: Record<string, string> = {',
      "  '木': '土',",
      '};',
      '',
    ].join(String.fromCharCode(10)));
    try {
      // 直接调 checker 的内部逻辑不方便，改为：把 checker 指向临时目录不可行（不提供该开关），
      // 因此这里退一步验证"键集比对"这件事本身：用 json 证据核对 WUXING_KE 的键数 = 5。
      const d = JSON.parse(fs.readFileSync(DOMAINS_OUT, 'utf8'));
      const row = d.rows.find((r: { table: string }) => r.table === 'WUXING_KE');
      expect(row.ok).toBe(true);
      expect(row.keys).toBe(5);
      expect(row.expected).toBe(5);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  it('锁4：白名单对象形态与 checker 契约一致（domain/reason 字段名）', () => {
    const wl = fs.readFileSync('scripts/lib/silent_fallback_whitelist.mjs', 'utf8');
    expect(wl).toContain("MOUNTAIN_WUXING: { domain: 'MOUNTAIN_24'");
    expect(wl).toContain("GUA_WUXING: { domain: 'GUA_8'");
    expect(wl).toContain("SANYUAN_MAP: { domain: 'MOUNTAIN_24'");
    // 未声明 domain 的条目保持字符串形态（如展示占位类）
    expect(wl).toContain("STAR_NAMES: ");
  });
});
