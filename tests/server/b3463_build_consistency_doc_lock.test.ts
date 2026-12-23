/**
 * B3463/B3464：生产构建一致性证据清单 & 发布清单引用（文档级闸门）
 *
 * 由来（B3466 自查发现的自身失误）：我在一次门禁命令里写了不存在的
 * `tests/server/b3463_docs_index_lock.test.ts`，vitest 输出 "6 passed" 而**静默忽略**该路径
 * ——正是 B3455 的同一类陷阱（"缺文件 ≠ 失败"）。本锁把 B3463 的交付物钉住，
 * 避免文档被删/被改名后无人发现。
 */
import { describe, it, expect } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const ROOT = join(__dirname, '../..');
const DOC = 'docs/生产构建一致性证据清单_20261022.md';

describe('B3463 生产构建一致性证据清单', () => {
  it('锁1：清单存在且含六面证据（住宅/门店/迁坟/阴宅3D/阳宅五视图/门店子视图）', () => {
    expect(existsSync(join(ROOT, DOC))).toBe(true);
    const s = readFileSync(join(ROOT, DOC), 'utf-8');
    for (const kw of ['住宅布局', '门店布局', '迁坟', '阴宅 3D', '阳宅五视图', '门店子视图']) {
      expect(s, kw).toContain(kw);
    }
  });

  it('锁2：含发布门禁与复跑命令、诚实边界', () => {
    const s = readFileSync(join(ROOT, DOC), 'utf-8');
    expect(s).toContain('smoke_prod.mjs');
    expect(s).toContain('PROBE_BASE');
    expect(s).toContain('诚实边界');
    expect(s).toContain('Test Files failed');
  });

  it('锁3：发布检查清单已引用该证据（B3464）', () => {
    const ck = readFileSync(join(ROOT, 'docs/发布检查清单.md'), 'utf-8');
    expect(ck).toContain('生产构建一致性证据清单_20261022.md');
  });
});
