/**
 * B3441：探针输出卫生锁（防再次污染已提交证据）
 *
 * 事故：B3434 复跑 `probe_home_layout_recheck` / `probe_store_layout_recheck` 时，
 * 探针把截图/JSON 直接写到**已提交**的归档证据 `docs/_b3343_*`、`docs/_b3345_*`、`docs/_b3347_*`
 * → git 里 5 个证据文件被覆盖（B3352 只修了 b3347 单个探针，其它探针仍直写）。
 *
 * 规则：探针产物一律写 `docs/evidence/_tmp_*`（.gitignore 已豁免），不得直写 `docs/_b*`。
 */
import { describe, it, expect } from 'vitest';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const ROOT = join(__dirname, '../..');
const SCRIPTS = join(ROOT, 'scripts');

describe('B3441 探针输出卫生', () => {
  it('锁1：任何 probe_*.mjs 不得把产物写入 docs/_b*', () => {
    const files = readdirSync(SCRIPTS).filter((f) => f.startsWith('probe_') && f.endsWith('.mjs'));
    expect(files.length).toBeGreaterThan(5);
    const offenders = [];
    for (const f of files) {
      const src = readFileSync(join(SCRIPTS, f), 'utf-8');
      // 允许注释里提到历史路径，只查真正被写入的字面量：'docs/_b...'
      const m = src.match(/['"`]docs\/_(b\d[^'"`\s]*)['"`]/g);
      if (m) offenders.push({ file: f, hits: m.slice(0, 3) });
    }
    expect(offenders).toEqual([]);
  });

  it('锁2：复检探针统一落 docs/evidence/_tmp_*', () => {
    for (const f of ['probe_home_layout_recheck.mjs', 'probe_store_layout_recheck.mjs', 'probe_store_subviews_recheck.mjs']) {
      const src = readFileSync(join(SCRIPTS, f), 'utf-8');
      expect(src, f).toContain('docs/evidence/_tmp_');
    }
  });
});
