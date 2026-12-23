/**
 * B2970 eager 静态链断链锁（性能 goal 第二批）
 *
 * 背景：B2969 后源码级 eager 图仅 67 模块 2 条真实值边，但 dist entry 仍静态 import
 * 全部引擎大 chunk——根因是 chunk 级 SCC 环被 rollup 整体 hoist 进 entry：
 *   ① stores/*.ts、utils/logger 无 manualChunks 规则 → 按首个引用者被卷入
 *     engine-fengshui 大 chunk；而 entry 链（App/hooks）静态引 store/logger
 *     → entry 静态 import 整个 engine-fengshui（1710KB）及其级联
 *     （passages-data 3738KB / engine-bazi 2930KB / tieban-clauses 1435KB 等）。
 *   ② engine-fengshui → report-components（lucide-react 图标 lumped）→ engine-bazi
 *     （Asia/Shanghai 时区+地支常量前向边）等构成跨 chunk 环。
 *   ③ engine-fengshui ⇄ app-stores：业务边（stores 引 fengshui 模块）+ 基础设施边
 *     （vite preload-helper）合成 SCC。
 *
 * 修复（vite.config.ts manualChunks，带 B2970 注释）：
 *   - solar_terms/lunar_calendar → ephemeris-light（6KB）
 *   - fengshui/feature_registry → fengshui-contract（39KB）
 *   - lucide-react → lucide-icons（79KB，断 fengshui→report-components 边）
 *   - preload-helper → react-vendor（断 bazi→fengshui helper 边）
 *   - src/stores → app-stores（yinOverride/familyTomb 两值引 fengshui 引擎者归 engine-fengshui）
 *   - src/utils/logger → app-core（4KB）
 *
 * 实测（TRUE 静态链 = entry 起 BFS `import`/`from` 边，docs/evidence/_tmp_b2970_prod_after.json）：
 *   TRUE eager 13 chunk 12.15MB → 7 chunk 0.68MB（-94.4%）
 *   modulepreload 6 文件 0.35MB；Circular chunk 警告 4 → 0
 *   prod navVisible 2461/2010 → 3319/1393ms；面板首开 overview 227→58ms
 */
import { describe, it, expect } from 'vitest';
import { requireLatestChunk } from '../fixtures/dist_chunk.ts'; // B4014：同名多份取最新
import { readFileSync, readdirSync } from 'node:fs';
import { resolve } from 'node:path';

const dist = resolve(__dirname, '../../dist');

function allJsChunks(): string[] {
  return readdirSync(resolve(dist, 'assets')).filter(
    f => f.endsWith('.js') && !f.endsWith('.map.js'),
  );
}

function chunkSrc(file: string): string {
  return readFileSync(resolve(dist, 'assets', file), 'utf-8');
}

function findChunk(prefix: string): string {
  // B4014：`readdirSync().find()` 会取到保留策略留下的旧副本（锁结果 = 目录顺序）⇒ 按 mtime 取最新
  return requireLatestChunk(prefix);
}

/** entry 起 BFS 静态 import 边 → TRUE eager 集（全文件名，无 base 名碰撞） */
function trueEagerSet(): Set<string> {
  const files = allJsChunks();
  const graph = new Map<string, Set<string>>();
  for (const f of files) {
    const src = chunkSrc(f);
    const edges = new Set<string>();
    for (const m of src.matchAll(/from\s*"\.\/([^"]+\.js)"/g)) edges.add(m[1]);
    for (const m of src.matchAll(/(?<![\w(])import\s*"\.\/([^"]+\.js)"/g)) edges.add(m[1]);
    graph.set(f, new Set([...edges].filter(e => files.includes(e))));
  }
  const html = readFileSync(resolve(dist, 'index.html'), 'utf-8');
  const entry = html.match(/<script[^>]*src="\/assets\/([^"]+\.js)"/)?.[1];
  if (!entry) throw new Error('dist/index.html 无 entry script');
  const eager = new Set<string>();
  const stack = [entry];
  while (stack.length) {
    const cur = stack.pop()!;
    if (eager.has(cur)) continue;
    eager.add(cur);
    for (const e of graph.get(cur) ?? []) if (!eager.has(e)) stack.push(e);
  }
  return eager;
}

describe('B2970 eager 静态链断链锁', () => {
  it('TRUE eager 集不含任何引擎/条文/可视化大 chunk', () => {
    const eager = trueEagerSet();
    const banned = [
      'engine-bazi', 'engine-ziwei', 'engine-fengshui', 'engine-huangji',
      'engine-shaozi', 'engine-tieban', 'engine-clause-events',
      'engine-verification', 'engine-cross-system', 'engine-liuyao',
      'fengshui-passages-data', 'fengshui-knowledge-data',
      'tieban-clauses-data', 'shaozi-clauses-data',
      'three-vendor', 'cesium-vendor', 'cesium-integration', 'report-components',
    ];
    const offending = [...eager].filter(f => banned.some(b => f.startsWith(b)));
    expect(offending).toEqual([]);
  });

  it('TRUE eager 静态链总体积 < 2MB（实测 0.68MB；超出=新 eager 边回归）', () => {
    const eager = trueEagerSet();
    let total = 0;
    for (const f of eager) total += readFileSync(resolve(dist, 'assets', f)).length;
    expect(total).toBeLessThan(2 * 1024 * 1024);
  });

  it('B2970 六个 tiny/app chunk 存在（manualChunks 规则在位）', () => {
    for (const prefix of ['app-stores', 'app-core', 'ephemeris-light', 'fengshui-contract', 'lucide-icons']) {
      const f = findChunk(prefix);
      // KB 级约束；ephemeris-light 例外：B3003 astro_ephemeris（746 行天文历算，真实依赖
      // ephemeris npm 包星历表 chiron/pluto/jupiter）并入后 ~244KB，仍是历算族合理体积
      const size = readFileSync(resolve(dist, 'assets', f)).length;
      if (prefix === 'ephemeris-light') {
        expect(size, `${prefix} 应 <300KB（B3003 astro_ephemeris 并入）`).toBeLessThan(300 * 1024);
      } else {
        expect(size, `${prefix} 应 <200KB`).toBeLessThan(200 * 1024);
      }
    }
  });

  it('app-core 不静态引任何引擎 chunk（lazy→eager 合法，反向禁止）', () => {
    const f = chunkSrc(findChunk('app-core'));
    expect(f).not.toMatch(/from\s*"\.\/engine-[^"]*"/);
    expect(f).not.toMatch(/from\s*"\.\/fengshui-passages-data[^"]*"/);
    expect(f).not.toMatch(/from\s*"\.\/three-vendor[^"]*"/);
  });

  it('vite.config.ts 源码含全部 B2970 归组规则（防配置回退）', () => {
    const cfg = readFileSync(resolve(__dirname, '../../vite.config.ts'), 'utf-8');
    expect(cfg).toMatch(/bazi\/solar_terms[\s\S]{0,80}ephemeris-light/);
    expect(cfg).toMatch(/lunar_calendar[\s\S]{0,80}ephemeris-light|ephemeris-light[\s\S]{0,80}lunar_calendar/);
    expect(cfg).toMatch(/feature_registry[\s\S]{0,80}fengshui-contract/);
    expect(cfg).toMatch(/lucide-react[\s\S]{0,80}lucide-icons/);
    expect(cfg).toMatch(/src\/stores\/[\s\S]{0,120}app-stores/);
    expect(cfg).toMatch(/src\/utils\/logger[\s\S]{0,80}app-core/);
    // yinOverride/familyTomb 值引 fengshui 引擎 → 必须归 engine-fengshui 防 SCC 环
    expect(cfg).toMatch(/familyTombStore\|yinOverrideStore/);
  });
});
