/**
 * B1450 测试锁：全量测试分段跑基建
 *
 * 背景：批次锁累计后单进程全量 vitest run > 30 分钟超时截断（B1449 台账 #5 工程债），
 * 分段跑（scripts/test_segmented.mjs + npm run test:seg*）使全量验证重新可行。
 * 本锁防止脚本/段配置被无意移除或 shard 覆盖缺漏。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync, existsSync } from 'node:fs';
import path from 'node:path';
import { TEST_SEGMENT_KEYS } from '../../scripts/lib/test_segments.mjs';   // B5137：片数以真源为准

const root = path.resolve(__dirname, '../..');

describe('B1450 分段测试基建', () => {
  it('npm scripts 提供分段入口且不破坏原 test 命令', () => {
    const pkg = JSON.parse(readFileSync(path.join(root, 'package.json'), 'utf8'));
    expect(pkg.scripts.test).toBe('vitest run');
    for (const s of ['test:seg', 'test:seg:components', 'test:seg:server-utils', 'test:seg:engine1', 'test:seg:engine2', 'test:seg:engine3']) {
      expect(pkg.scripts[s], `缺少 script: ${s}`).toBeTruthy();
      expect(pkg.scripts[s]).toContain('test_segmented.mjs');
    }
  });

  it('分段脚本存在且段配置完整（目录覆盖 + shard 无缺漏）', () => {
    const scriptPath = path.join(root, 'scripts/test_segmented.mjs');
    expect(existsSync(scriptPath)).toBe(true);
    const src = readFileSync(scriptPath, 'utf8');
    // 目录覆盖：四个测试目录全部入段
    for (const dir of ['tests/components', 'tests/server', 'tests/utils', 'tests/engine', 'src']) {
      expect(src.includes(`'${dir}'`), `段配置未覆盖 ${dir}`).toBe(true);
    }
    // engine shard 1/3..3/3 无缺漏
    for (const shard of ['--shard=1/3', '--shard=2/3', '--shard=3/3']) {
      expect(src.includes(`'${shard}'`), `缺少 shard ${shard}`).toBe(true);
    }
    // 汇总落盘 + 失败退出码语义
    expect(src.includes('summary.json')).toBe(true);
    expect(src.includes('process.exit(allOk ? 0 : 1)')).toBe(true);
  });

  it('--list 的段清单与 key 真源一致（B5137：写死片数会让加片变成假红）', () => {
    const { execSync } = require('node:child_process') as typeof import('node:child_process');
    const out = execSync('node scripts/test_segmented.mjs --list', {
      cwd: root, encoding: 'utf8', shell: process.platform === 'win32',
    });
    const keys = out.trim().split('\n').map((s) => s.trim());
    expect(keys).toContain('components');
    expect(keys).toContain('engine-1');
    expect(keys).toContain('engine-3');
    /**
     * B5136 补了 `batch_ming`（6 → 7 段）⇒ 这里原来写死的 `toBe(6)` 变假红。
     * 现：片数**从 key 真源读**（`scripts/lib/test_segments.mjs`），加片时无需再改这条锁。
     */
    expect(keys.length).toBe(TEST_SEGMENT_KEYS.length);
    for (const k of TEST_SEGMENT_KEYS) expect(keys).toContain(k);
  });
});
