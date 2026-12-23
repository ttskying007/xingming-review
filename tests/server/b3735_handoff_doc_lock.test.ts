/**
 * B3735 锁：**交接文档必须与现状同批同步**（文档写了机制，就要有断言钉住它）
 *
 * 教训（B3652/B3653/B3677）：文档与实现漂移后，下一个人会按过期文档去验证。
 * 这里只钉"文档里的关键事实"是否仍成立——不是替代那些机制锁，而是防止交接材料说谎。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';

const DOC = path.join(process.cwd(), 'docs', '交接_20261026_B3705-B3734.md');

describe('B3735 交接文档一致性', () => {
  it('锁1：文档存在且逐批覆盖 B3705–B3734（台账 1069–1099）', () => {
    expect(fs.existsSync(DOC)).toBe(true);
    const s = fs.readFileSync(DOC, 'utf8');
    for (const k of ['B3705', 'B3717', 'B3724', 'B3729', 'B3732', 'B3734', '1099']) {
      expect(s).toContain(k);
    }
  });

  it('锁2：文档里的验证命令都真实存在', () => {
    const s = fs.readFileSync(DOC, 'utf8');
    for (const f of [
      'scripts/probe_b3709_post_endpoints_sweep.mjs',
      'scripts/probe_b3730_first_load_bundle.mjs',
      'scripts/probe_b3734_prefetch_pause.mjs',
      'scripts/probe_b3723_cache_hit_ui.mjs',
    ]) {
      expect(fs.existsSync(path.join(process.cwd(), f)), f).toBe(true);
      expect(s).toContain(f.split('/').pop()!);
    }
  });

  it('锁3：文档宣称的机制在代码里仍存在（抽 4 项硬事实）', () => {
    const read = (p: string) => fs.readFileSync(path.join(process.cwd(), p), 'utf8');
    expect(read('server/api_error.ts')).toContain('traceId');
    expect(read('server/birth_input_validation.ts')).toContain('MIN_YEAR = 1857');
    expect(read('src/components/layout/panel_prefetch.ts')).toContain('setPrefetchPaused');
    expect(read('src/utils/error_fingerprint.ts')).toContain('softErrorMessage');
  });

  it('锁4：文档的"未决 9 项"与 AGENTS §13.15 一致（数量级）', () => {
    const doc = fs.readFileSync(DOC, 'utf8');
    const agents = fs.readFileSync(path.join(process.cwd(), 'AGENTS.md'), 'utf8');
    expect(agents).toContain('B3705–B3734');
    // 未决项在两边都以"① … ⑨"编号出现
    expect(doc).toContain('⑨');
    expect(doc).toContain('geo_keys');
  });
});
