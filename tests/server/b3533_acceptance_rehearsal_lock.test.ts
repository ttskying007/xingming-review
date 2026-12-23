import { describe, it, expect } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';

/**
 * B3533 — 上线清单的验收步骤「实跑排练」证据锁
 *
 * 动机：清单（`docs/今晚上线清单_20261023.md`）里写了「重启后看三处」——但**文档自己也必须被验证**，
 * 否则用户按步骤做了却看到相反结果，比没有文档更糟。
 *
 * 实跑（端口 3142，完整四步）：
 *   ① 无 pid 文件 → `restart:prod` 打印指引并退出（不误杀）
 *   ② `start:prod` → `staleBuild=false`、无 `X-Stale-Build`、`X-Build-Id=5ff44846`
 *   ③ 只 `build` 不重启 → `staleBuild=true`、`X-Stale-Build: 1`
 *   ④ `restart:prod` → 旧进程 SIGTERM 退出、新 pid、`staleBuild=false`、无 stale 头
 */
const root = resolve(__dirname, '../..');
const EVIDENCE = resolve(root, 'docs/evidence/_tmp_b3533_acceptance_rehearsal.json');

describe('B3533 上线验收排练', () => {
  it('锁1：证据四步齐全且符号预期', () => {
    expect(existsSync(EVIDENCE)).toBe(true);
    const j = JSON.parse(readFileSync(EVIDENCE, 'utf8'));
    expect(j.ok).toBe(true);
    expect(j.step2_start.staleBuild).toBe(false);
    expect(j.step2_start.xStaleHeader).toBeNull();
    expect(j.step2_start.xBuildId).toBeTruthy();
    expect(j.step3_build_no_restart.staleBuild).toBe(true);
    expect(j.step3_build_no_restart.xStaleHeader).toBe('1');
    expect(j.step4_restart.staleBuild).toBe(false);
    expect(j.step4_restart.xStaleHeader).toBeNull();
  });

  it('锁2：清单文档不得再声称「产物已是最新」（会误导用户跳过 build）', () => {
    const doc = readFileSync(resolve(root, 'docs/今晚上线清单_20261023.md'), 'utf8');
    expect(doc).not.toContain('已由我在仓库里跑过');
    expect(doc).toContain('必跑');
    expect(doc).toContain('X-Stale-Build: 1');
  });
});
