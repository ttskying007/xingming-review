/**
 * B3873 — `--suggest`：让机器先说"这张表等于哪个域"，人工只确认语义
 *
 * B3872 只验"**已声明** domain 的表"。本批反过来：对所有出现在普查结果里的表，
 * 自动匹配"键集**完全等于**某已知域字母表"，输出**可入表候选**；人工只需确认
 * "这张表的语义是否确实服从该域"（同名不同义的表要拒绝）。
 *
 * 实测候选 7 张 → 逐张确认语义后入表 5 张（另 2 张原本就在）：
 *   `MOUNTAIN_TO_GUA`(24 山→卦) / `MOUNTAIN_TO_PALACE`(24 山→九宫) / `MOUNTAIN_TO_STAR`(24 山→星)
 *   `FENJIN_DIZHI_TO_STAR`（名字带 DIZHI 容易误判成 12 支，实测 **24 键=24 山**）/ `GUA_DIR`(8 卦→方位)
 *   / `DIRECTION_MAP`(24 山→序号) / `STAR_NAMES`(1..9 星名)
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';

const CHECK = 'scripts/check_fallback_whitelist_domains.mjs';
// B3894：本文件的断言只读**自己的**输出 —— 不许改写 tracking 里的主证据
// （旧版每次跑测试都会重写 docs/evidence/_tmp_b38*.json，`at` 变化 ⇒ 工作区永远脏，且与并行 drill 互相覆盖）。
const ISO = 'tests/fixtures/_audit_b3873';
fs.mkdirSync(ISO, { recursive: true });
const ENV = {
  ...process.env,
  AUDIT_EVIDENCE_FILE: `${ISO}/census.json`,
  AUDIT_DOMAINS_FILE: `${ISO}/domains.json`,
  AUDIT_CLASSIFY_FILE: `${ISO}/classify.json`,
};
const DOMAINS_OUT = `${ISO}/domains.json`;
const CLASSIFY_OUT = `${ISO}/classify.json`;


describe('B3873 白名单域候选机器匹配', () => {
  it('锁1：`--suggest` 的候选只列"未声明"的表（入表后自动移出候选）', () => {
    const out = execFileSync(process.execPath, [CHECK, '--suggest'], { encoding: 'utf8', env: ENV });
    expect(out).toContain('可入表候选');
    expect(out).toContain('未匹配到已知域');
    // 已入表的 7 张不应再出现在候选里（否则说明 declared 判定失效）
    for (const t of ['MOUNTAIN_TO_GUA', 'STAR_NAMES', 'FENJIN_DIZHI_TO_STAR', 'GUA_DIR', 'DIRECTION_MAP']) {
      expect(out).not.toContain(`· ${t} → `);
    }
  });

  it('锁2：已入表的 14 张域型表全部通过（键数 + 键集双核对）', () => {
    execFileSync(process.execPath, ['scripts/audit_fengshui_silent_fallbacks.mjs'], { stdio: 'ignore', env: ENV });
    execFileSync(process.execPath, [CHECK], { stdio: 'ignore', env: ENV });
    const d = JSON.parse(fs.readFileSync(DOMAINS_OUT, 'utf8'));
    expect(d.checked).toBeGreaterThanOrEqual(14);
    expect(d.failed).toBe(0);
  });

  it('锁3：FENJIN_DIZHI_TO_STAR 的理由写明"名字带 DIZHI 容易误判"（语义确认留痕）', () => {
    const wl = fs.readFileSync('scripts/lib/silent_fallback_whitelist.mjs', 'utf8');
    expect(wl).toContain("FENJIN_DIZHI_TO_STAR: { domain: 'MOUNTAIN_24'");
    expect(wl).toContain('名字里带 DIZHI 容易误判');
  });

  it('锁4：闸门族名已扩到新增 4 张，且族内表全部有理由（gate exit 0）', () => {
    const gate = fs.readFileSync('scripts/audit_fengshui_silent_fallbacks.mjs', 'utf8');
    for (const t of ['STAR_NAMES', 'GUA_DIR', 'DIRECTION_MAP', 'FENJIN_DIZHI_TO_STAR']) {
      expect(gate).toContain(t);
    }
    execFileSync(process.execPath, ['scripts/audit_fengshui_silent_fallbacks.mjs', '--gate'], { stdio: 'ignore', env: ENV });
  });
});
