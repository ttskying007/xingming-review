/**
 * B4039 — **探针等待策略**：内容级断言必须配「等内容出现」的等待
 *
 * 起因（B4038 实测）：迁坟复检探针原为「轮询到出现"五维|择日|迁移"字样、最多 30s，再等 3s」，
 * 却断言「五维**真的出数值**、择日**真的出三阶段**」—— 冷启动慢一点就停在中间态 ⇒ **假红**
 * （同一次会话第二次跑就全绿）。假红的代价是每次都要人工排查。
 *
 * 判据：含内容级断言（`PROBE_ASSERT` / `required: true` / `.metric(`）的探针，
 * 必须有条件等待（循环 + break / waitForFunction / waitForSelector），不许只靠固定 `waitForTimeout`。
 */
import { describe, it, expect } from 'vitest';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const DIR = path.join('tests', 'fixtures', '_audit_b4039');
const OUT = path.join(DIR, 'probe_wait.json');

function run(env?: Record<string, string>): { code: number; json?: any } {
  fs.mkdirSync(DIR, { recursive: true });
  const e = { ...process.env, PROBE_WAIT_OUT: OUT, ...(env ?? {}) };
  const r = spawnSync(process.execPath, ['scripts/audit_probe_wait_strategy.mjs', '--gate'], { env: e, encoding: 'utf8' });
  let json: any = null;
  try { json = JSON.parse(fs.readFileSync(OUT, 'utf8')); } catch { /* ignore */ }
  return { code: r.status ?? 1, json };
}

describe('B4039 探针等待策略', () => {
  it('锁1：当前无「固定等待 + 内容级断言」的探针', () => {
    const { code, json } = run();
    expect(code).toBe(0);
    expect(json?.summary?.risky).toBe(0);
    expect(json?.summary?.probes).toBeGreaterThan(20);
    expect(json?.summary?.withContentAssert).toBeGreaterThanOrEqual(6);
  });

  it('锁2（反证）：注入一个「只等固定时长 + 内容级断言」的探针 ⇒ exit 1 并点名', () => {
    // 反证样例运行时创建（B3869 惯例：不落被测树；文件名用拼接避免被自身判据命中）
    const name = 'risky' + '_probe.mjs';
    const abs = path.join(DIR, name);
    fs.mkdirSync(DIR, { recursive: true });
    fs.writeFileSync(abs, [
      "import { createProbeReport } from '../../scripts/lib/probe_assert.mjs';",
      'const rep = createProbeReport("risky");',
      'await page.waitForTimeout(8000);',
      'rep.metric("五维出数值", true, { required: true });',
      '',
    ].join(String.fromCharCode(10)), 'utf8');
    try {
      const { code, json } = run({ PROBE_WAIT_EXTRA: abs.split(path.sep).join('/') });
      expect(code).toBe(1);
      expect(json?.summary?.risky).toBeGreaterThanOrEqual(1);
      expect((json?.rows ?? []).some((r: { file: string }) => r.file.includes('risky'))).toBe(true);
    } finally {
      fs.rmSync(DIR, { recursive: true, force: true });
    }
  });

  it('锁3（不误伤）：有轮询 + 条件 break 的探针判 ok', () => {
    const name = 'polling' + '_probe.mjs';
    const abs = path.join(DIR, name);
    fs.mkdirSync(DIR, { recursive: true });
    fs.writeFileSync(abs, [
      "import { createProbeReport } from '../../scripts/lib/probe_assert.mjs';",
      'const rep = createProbeReport("ok");',
      'for (let i = 0; i < 40; i++) { await page.waitForTimeout(1500); const t = await page.evaluate(() => 1); if (t > 0) break; }',
      'rep.metric("五维出数值", true, { required: true });',
      '',
    ].join(String.fromCharCode(10)), 'utf8');
    try {
      const { code, json } = run({ PROBE_WAIT_EXTRA: abs.split(path.sep).join('/') });
      expect(code).toBe(0);
      expect(json?.summary?.risky).toBe(0);
    } finally {
      fs.rmSync(DIR, { recursive: true, force: true });
    }
  });

  it('锁4：B4038 修的迁坟探针确实是「等内容出现」形态', () => {
    const src = fs.readFileSync('scripts/probe_grave_relocation_recheck.mjs', 'utf8');
    expect(src).toContain('gotDims && gotZeri');
    expect(src).toContain('60000');
  });
});
