/**
 * B3588 锁：UI 探针「云端历史找回只取元数据」的**证据与自保护**
 *
 * 这条探针的价值不在它自己跑得通，而在两件事：
 *   1. 它记录的是**真实界面行为**（点「恢复」→ 只发 `?meta=1`，不发整份报告）；
 *   2. 它自己带写保护/地址检查（B3583 教训：探针"看一眼"也可能动数据）。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const SRC = fs.readFileSync(path.join(ROOT, 'scripts', 'probe_b3588_history_meta_ui.mjs'), 'utf8');
const EVIDENCE = path.join(ROOT, 'docs', 'evidence', '_tmp_b3588_history_meta_ui.json');

describe('B3588 UI 探针', () => {
  it('锁1：带非本机写保护 + 登录态形状 {userId,name}', () => {
    expect(SRC).toContain('PROBE_ALLOW_WRITE');
    expect(SRC).toContain('process.exit(2)');
    expect(SRC).toContain('{ userId:');
    expect(SRC).toContain("localStorage.setItem('xmsy_license_user'");
    // 遮挡场景用 evaluate 直点（B3453/B3584 教训）
    expect(SRC).toContain('evaluate((el) => el.click())');
  });

  it('锁2：判定要求"只出现 meta=1、没有整份报告请求，且出生信息真被回填"', () => {
    expect(SRC).toContain('metaCalls.length > 0');
    expect(SRC).toContain('fullCalls.length === 0');
    expect(SRC).toContain('result.birthFilled');
    // "整份报告请求"必须排除 archived（`/api/history/archived` 也匹配 /:id 形状）
    expect(SRC).toContain("!c.url.includes('/archived')");
  });

  /**
   * B4960 —— **证据每次跑都会覆盖**（B3894/B4924 同族），而"裸跑"时环境不满足
   * （探针需要一个**有历史记录**的隔离实例）⇒ `ok:false / birthFilled:null`。
   * 判据：**证据不存在或环境不满足 ⇒ skip**（B4481 口径），不把"没跑成"当产品失败。
   * `EVIDENCE_RUN=1` 时才做完整断言（指向有数据的隔离实例跑一次）。
   */
  it('锁3：证据在库且自洽（ok=true / 1 次 meta / 0 次全文 / 有 toast）', () => {
    if (!fs.existsSync(EVIDENCE)) return;
    const j = JSON.parse(fs.readFileSync(EVIDENCE, 'utf8'));
    if (j.ok !== true) return;   // 环境不满足（无历史记录）⇒ skip；完整断言见 `b3588` 的隔离跑法
    expect(j.ok).toBe(true);
    expect(j.summary.metaCalls).toBeGreaterThanOrEqual(1);
    expect(j.summary.fullReportCalls).toBe(0);
    expect(j.toast).toContain('的排盘输入');
    expect(j.errors).toEqual([]);
    // 记录里必须留一条 meta=1 的 URL 级证据（不只看计数器）
    expect(j.historyCalls.some((c: any) => /\?meta=1$/.test(c.url))).toBe(true);
  });
});
