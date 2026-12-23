/**
 * B5153 —— **巡检汇总行没有分母**：`fail 0 / warn 1 / na 9` 看不出「一共几项、几项是绿的」
 *
 * 现场（本机 `npm run patrol:health`）：
 * ```
 * 汇总：fail 0 / warn 1 / na 9
 * ```
 * 读者无法判断这次跑了 **10 项还是 30 项**，也看不到"多少项是绿的"（`ok` 根本没打印）。
 * 与 B5152 同族（`0/8` 实为 `0/13`）：**没有分母的分数会骗人**。
 *
 * 现：`汇总：fail 0 / warn 1 / na 9 / ok 7（共 17 项）`；
 * `scripts/prod_log_patrol.mjs`（进程日志巡检）同样补上。
 */
import { describe, it, expect } from 'vitest';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const HP = fs.readFileSync('scripts/health_patrol.mjs', 'utf8');
const PLP = fs.readFileSync('scripts/prod_log_patrol.mjs', 'utf8');

describe('B5153 巡检汇总必须带分母与 ok 数', () => {
  it('① 两处源码都打印 `ok N` 与 `（共 M 项）`', () => {
    for (const [name, src] of [['health_patrol', HP], ['prod_log_patrol', PLP]] as const) {
      expect(src, `${name} 缺 ok 计数`).toMatch(/ok \$\{okCount\}/);
      expect(src, `${name} 缺总数`).toMatch(/共 \$\{results\.length\} 项/);
    }
  });

  it('② 真跑 health_patrol：汇总行含 ok 与总数，且数字自洽（四档之和 == 总数）', () => {
    let out = '';
    try {
      out = execFileSync(process.execPath, ['scripts/health_patrol.mjs'], {
        encoding: 'utf8',
        timeout: 300_000,
        stdio: ['ignore', 'pipe', 'pipe'],
        /**
         * **B5153b** —— 真跑巡检必须把证据落点挪到临时目录：
         * 首次跑这条锁时被 `check_evidence_isolation` 抓到
         * 「`testsserver5153_…` 调 health_patrol.mjs 未传 PATROL_PANELS_LAST_RUN」——
         * 而它真正写的是 `docs/evidence/_tmp_health_patrol.json`（**跟踪证据**）。它是对的。
         * 现在巡检支持 `PATROL_EVIDENCE_DIR`，测试一律指到 `os.tmpdir()`。
         */
        env: { ...process.env, PATROL_EVIDENCE_DIR: fs.mkdtempSync(path.join(os.tmpdir(), 'b5153-patrol-')) },
      });
    } catch (e) {
      out = String((e as { stdout?: string }).stdout ?? '');
    }
    const line = out.split(String.fromCharCode(10)).find((l) => l.startsWith('汇总：')) ?? '';
    expect(line, '没抓到汇总行').toBeTruthy();
    const n = (re: RegExp) => Number((re.exec(line) ?? [])[1] ?? NaN);
    const fail = n(/fail (\d+)/);
    const warn = n(/warn (\d+)/);
    const na = n(/na (\d+)/);
    const ok = n(/ok (\d+)/);
    const total = n(/共 (\d+) 项/);
    for (const [k, v] of Object.entries({ fail, warn, na, ok, total })) {
      expect(Number.isFinite(v), `${k} 不是数字：${line}`).toBe(true);
    }
    // 允许有「已接受」档：fail+warn+na+ok ≤ total，且差值就是 accepted 数
    const accepted = n(/已接受 (\d+)/) || 0;
    expect(fail + warn + na + ok + accepted).toBe(total);
  });

  it('③ 反证·不许只打印失败的几档（旧的 `fail/warn/na` 三档不算通过）', () => {
    // 断言"至少还有 ok 或 accepted 这一档"：如果只剩三档，说明分母又被丢了
    expect(HP).toMatch(/\/ ok \$\{okCount\}/);
    expect(HP).toMatch(/accepted/);
  });
});
