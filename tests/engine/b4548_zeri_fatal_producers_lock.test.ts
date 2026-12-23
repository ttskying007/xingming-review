/**
 * B4548 —— 「白名单有它、生产者没有」闸门（B4546 的通用化，防止死判据复发）
 *
 * B4546 现场：`FATAL_STARS` 列了『月破』，全仓没人 push 它 ⇒ 判据自始未生效且不报错。
 * 本锁跑 `scripts/audit_zeri_fatal_producers.mjs --gate`，要求 **缺生产者 0**；
 * 并用**反证**证明：把白名单临时塞一条不存在生产者 ⇒ 脚本必须 exit 1。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';

describe('B4548 择日致命星：白名单必须有生产者', () => {
  it('① 当前缺生产者 0（真跑脚本）', () => {
    const out = execFileSync(process.execPath, ['scripts/audit_zeri_fatal_producers.mjs'], { encoding: 'utf8' });
    expect(out).toMatch(/缺生产者 0/);
  });

  it('② 每条都能列出生产者文件（不是空绿）', () => {
    const out = execFileSync(process.execPath, ['scripts/audit_zeri_fatal_producers.mjs'], { encoding: 'utf8' });
    const lines = out.split('\n').filter((l) => l.trim().startsWith('✓'));
    expect(lines.length).toBeGreaterThanOrEqual(11);
    // 至少月破/四离/岁破类落在具体文件上
    expect(out).toMatch(/月破\s+←/);
  });

  it('②b 事由别名也要"有词表覆盖"（B4549 扩展：20/20）', () => {
    const out = execFileSync(process.execPath, ['scripts/audit_zeri_fatal_producers.mjs'], { encoding: 'utf8' });
    expect(out).toMatch(/事由别名（EVENT_ALIASES）：\d+ 条 ｜ 覆盖 \d+ ｜ \*\*未覆盖 0\*\*/);
  });

  it('③ 反证：注入一条无生产者的名字 ⇒ 脚本 exit 1', () => {
    const link = 'src/engine/date_selection/zeri_classic_link.ts';
    const original = fs.readFileSync(link, 'utf8');
    try {
      fs.writeFileSync(link, original.replace('const FATAL_STARS = [', "const FATAL_STARS = ['绝不存在星', "));
      let code = 0;
      try {
        execFileSync(process.execPath, ['scripts/audit_zeri_fatal_producers.mjs', '--gate'], { encoding: 'utf8', stdio: 'pipe' });
      } catch (e: any) { code = e.status ?? 1; }
      expect(code).toBe(1);
    } finally {
      fs.writeFileSync(link, original);
    }
  });
});
