/**
 * B3646 锁：`preflight` 门禁必须包含**历史库自洽（只读）**
 *
 * 由来：`verify:prod` 早就有这条（B3614 的六条判据之一），但 `preflight` 没有——
 * 而 preflight 才是"发布前一条命令"的入口。历史库是"小索引 + 外置 blob"（B3586）结构，
 * 索引与 `history_full/` 对不上时，**保存和找回都会看起来成功**（B3587 已吃过一次）。
 * 所以门禁里必须有这条只读自检。
 *
 * 另外锁两条口径：①只读（不许在门禁里改数据）；②失败必须让门禁失败（不许吞）。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const PRE = fs.readFileSync(path.join(ROOT, 'scripts', 'preflight.mjs'), 'utf8');

describe('B3646 preflight 含历史库自检', () => {
  it('锁1：门禁里有 audit_history_store.mjs 这一步', () => {
    expect(PRE).toContain('audit_history_store.mjs');
    expect(PRE).toContain('历史库自洽');
  });

  it('锁2：只读——audit 脚本不得写库（不许 save*/rm*/rename*）', () => {
    const audit = fs.readFileSync(path.join(ROOT, 'scripts', 'audit_history_store.mjs'), 'utf8');
    for (const bad of ['writeFileSync', 'renameSync', 'rmSync', 'unlinkSync', 'saveHistoryFile']) {
      expect(audit.includes(bad), `audit 脚本出现写操作 ${bad}`).toBe(false);
    }
  });

  it('锁3：有问题必须 exit 1（门禁不许被"看起来正常"骗过）', () => {
    const audit = fs.readFileSync(path.join(ROOT, 'scripts', 'audit_history_store.mjs'), 'utf8');
    expect(audit).toContain('process.exit(report.ok ? 0 : 1)');
    expect(audit).toContain('problems');
  });

  it('锁4：preflight 真的把它当门禁步骤跑（不是注释/文档里提一句）', () => {
    const idx = PRE.indexOf('audit_history_store.mjs');
    const line = PRE.slice(Math.max(0, idx - 200), idx + 160);
    expect(line).toContain('run(');
    // 反证：不许写成"提示用户自己跑"
    expect(line).not.toContain('提示：');
  });
});
