/**
 * B1065 永久测试：/api/calculate 慢推算分段计时（B1061 P2 落地）
 * —— 服务端 _perf 注入 + 缓存 hit/miss 标注 + 底栏耗时显示。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

const read = (p: string) => readFileSync(new URL('../../' + p, import.meta.url), 'utf-8');

describe('B1065 calculate 分段计时', () => {
  it('服务端：compileMs 计时 + _perf 注入 + >10s 告警 + 缓存 hit/miss 标注', () => {
    const s = read('server.ts');
    expect(s).toContain('const t0 = Date.now();');
    expect(s).toContain('const compileMs = Date.now() - t0;');
    expect(s).toContain('慢推算 compileMs=${compileMs}');
    // B3592：`_perf` 增补了 `segments`（worker 分段耗时）→ 断言从"字面相等"改为"三要素仍在"，
    // 扩展字段由 `b3592_worker_segments_lock` 单独守（意图不变：compileMs + cache 标注不能丢）
    expect(s).toMatch(/_perf:\s*\{\s*compileMs,\s*cache:\s*'miss'/);
    // B3831：命中路径改走统一出口——`cache:'hit'` 由缓存模板里的占位符就地替换得到
    /**
     * B4227 迁移（**锁能力不锁字面量**）：命中体改为 `canonJson(entry.json)`（旧条目 `__HIT__`
     * 与误标 miss 都归到 hit）。判据不变：命中时**取缓存串**并标注为 hit。
     */
    expect(s).toContain('const hitJson = canonJson(entry.json);');
    expect(s).toContain('canonJson');
  });

  it('底栏：_perf 有值才显示（本地引擎模式诚实隐藏），>10s 琥珀色 + 缓存标注', () => {
    const s = read('src/components/layout/BottomBar.tsx');
    expect(s).toContain("report as { _perf?: { compileMs?: number; cache?: string } }");
    expect(s).toContain('{perf?.compileMs != null && (');
    expect(s).toContain("perf.compileMs > 10000 ? 'text-amber-400' : 'text-slate-300'");
    expect(s).toContain("'·缓存'");
  });
});
