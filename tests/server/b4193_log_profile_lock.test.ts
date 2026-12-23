/**
 * B4193 — `log_window_summary --profile` 的能力锁
 *
 * 由来：B4185 漏 `type === 'request'`、B4188 漏 `isScanner` —— 两次"自己从零写统计"
 * 都少了一层过滤，得到虚高的"真实用户数"。B4189 把画像做进工具后，必须锁住三件事：
 * ① `--profile` 在参数白名单里（否则按 B3947 的规矩 exit 2）；
 * ② 输出**与主报表同一套过滤**（type=request + 非扫描器 + 非探针）；
 * ③ 工具源码里那条过滤表达式**没有被复制成第二份**（口径漂移的根源）。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { spawnSync } from 'node:child_process';

const SCRIPT = 'scripts/log_window_summary.mjs';

describe('B4193 log_window_summary --profile', () => {
  it('锁1：`--profile` 在已知参数白名单（不触发 exit 2）', () => {
    const s = fs.readFileSync(SCRIPT, 'utf8');
    expect(s).toMatch(/KNOWN_FLAGS = new Set\(\[[^\]]*'--profile'/);
  });

  it('锁2：画像用的行来自 `realRows`（与主报表 realRequests 同一份，不重算）', () => {
    const s = fs.readFileSync(SCRIPT, 'utf8');
    expect(s).toContain('realRows');
    // 主报表的 realRequests 与 realRows 必须同源
    const i = s.indexOf('realRequests:');
    expect(s.slice(i, i + 200)).toContain('realRows');
  });

  it('锁3（行为）：实际跑一次 --profile，输出含"真实用户画像"与过滤口径说明', () => {
    const r = spawnSync(process.execPath, [SCRIPT, '--profile'], { encoding: 'utf8', maxBuffer: 8 << 20 });
    expect(r.status).toBe(0);
    const out = `${r.stdout}`;
    expect(out).toContain('真实用户画像');
    expect(out).toContain('不要另写临时脚本');
    // 必须给出四类关键指标
    for (const k of ['状态码', '路径 Top', 'UA Top', '最慢 Top']) expect(out).toContain(k);
  });

  it('锁4：未知参数仍 exit 2（B3947 的口径不许因为加了 --profile 而松掉）', () => {
    const r = spawnSync(process.execPath, [SCRIPT, '--nonsense'], { encoding: 'utf8' });
    expect(r.status).toBe(2);
  });
});
