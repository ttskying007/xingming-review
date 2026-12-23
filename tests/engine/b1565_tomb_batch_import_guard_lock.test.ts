import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import * as fs from 'fs';
import * as path from 'path';
import * as crypto from 'crypto';

/**
 * B1565 锁：duipai_tomb_batch.ts import 副作用防护。
 * 事故：B1565 探针 import 该脚本复用 readDemSnapshot 时，顶层 main() 无守卫直接执行，
 * 在线拉 DEM 并覆写 tests/fixtures/tomb_duipai_baseline.json（DEM 上游漂移导致
 * hanyanling err1 32.6→72.9 假变化），破坏 b1237 基线锁。
 * 修复：main() 仅在直接执行时运行（pathToFileURL 对比）。
 */

const BASELINE = path.resolve('tests/fixtures/tomb_duipai_baseline.json');
const sha = (p: string) => crypto.createHash('sha256').update(fs.readFileSync(p)).digest('hex');

describe('b1565 duipai_tomb_batch import 副作用防护', () => {
  it('锁1：脚本源码含 main() 调用守卫（pathToFileURL + import.meta.url）', async () => {
    const src = fs.readFileSync(path.resolve('scripts/duipai_tomb_batch.ts'), 'utf-8');
    expect(src).toContain("pathToFileURL(path.resolve(process.argv[1])).href === import.meta.url");
    expect(src).toContain('if (invokedDirectly) main();');
    // 裸 main() 调用必须被守卫包裹（不存在无守卫的顶层调用）
    expect(src).not.toMatch(/^\s*main\(\);\s*$/m);
  });

  it('锁2：import 本模块不触发基线覆写（文件哈希不变）', async () => {
    expect(fs.existsSync(BASELINE)).toBe(true);
    const before = sha(BASELINE);
    await import('../../scripts/duipai_tomb_batch');
    const after = sha(BASELINE);
    expect(after).toBe(before);
  });

  it('锁3：基线结构完整（summary+41 墓 rows，layer1/layer2 字段在位）', async () => {
    const d = JSON.parse(fs.readFileSync(BASELINE, 'utf-8'));
    expect(d.summary.cases).toBe(41);
    expect(d.rows.length).toBe(41);
    expect(d.summary.layer1.total).toBe(40);
    expect(d.summary.layer2.total).toBe(41);
  });

  it('锁4：demSourceReport 等导出在 import 后可安全使用（无 DEM 网络副作用）', async () => {
    const mod = await import('../../scripts/duipai_tomb_batch');
    expect(typeof mod.demSourceReport).toBe('function');
    expect(typeof mod.readDemSnapshot).toBe('function');
    expect(typeof mod.writeDemSnapshot).toBe('function');
    expect(typeof mod.demChecksum).toBe('function');
    const rep = mod.demSourceReport();
    // import 守卫生效：无墓被拉取/快照
    expect(Object.keys(rep).length).toBe(0);
  });
});
