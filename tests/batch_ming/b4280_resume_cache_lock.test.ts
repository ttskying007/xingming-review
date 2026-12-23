/**
 * B4280 —— 断点续跑缓存 `lifeKline_cache_*` **无上限、永不清理残留**
 *
 * 现状：`analyzeTechnicalTrendStream` 每完成一段 `setItem`，只在**成功收尾**时 `removeItem`；
 * 失败/关页的残留永久留下，key 里还带 `feedbackHistory`（用户可反复追加反馈）⇒ 条目与体积同时增长，
 * 最终吃满 localStorage —— 反过来让 B4279 的历史裁剪也救不回（历史写不进去）。
 *
 * 处置：`批命/utils/resume_cache.ts` 纯决策 + `App` 启动时执行：
 *   ① 条数 ≤ 3；② 总字节 ≤ 2MB（原始串长度×2）；③ **最新一条永不删**；④ 缺 `savedAt` 的旧格式按最旧先删。
 * 同时 service 写入时补 `savedAt: Date.now()`（否则旧条目永远是"最旧"，会被一次性清光）。
 */
import { describe, it, expect } from 'vitest';
import fs from 'fs';
import { RESUME_CACHE_PREFIX, pruneResumeCache, savedAtOf } from '../../批命/utils/resume_cache.ts';

const SERVICE = fs.readFileSync('批命/services/geminiService.ts', 'utf8');
const APP = fs.readFileSync('批命/App.tsx', 'utf8');

const mk = (key: string, savedAt: number, size = 100): { key: string; raw: string; savedAt: number } => ({
  key,
  raw: 'x'.repeat(size),
  savedAt,
});

describe('B4280 断点续跑缓存治理', () => {
  it('① 前缀常量与 service 一致（防止改名后治理扫不到）', () => {
    expect(RESUME_CACHE_PREFIX).toBe('lifeKline_cache_');
    expect(SERVICE).toContain('`lifeKline_cache_${pillarStr}');
  });

  it('② savedAt 解析：正常/缺失/坏 JSON', () => {
    expect(savedAtOf(JSON.stringify({ savedAt: 123 }))).toBe(123);
    expect(savedAtOf(JSON.stringify({ a: 1 }))).toBe(0);
    expect(savedAtOf('not-json')).toBe(0);
    expect(savedAtOf(JSON.stringify({ savedAt: 'x' }))).toBe(0);
  });

  it('③ 条数上限：保留最新的 maxEntries 条，其余按条数删除', () => {
    const entries = [mk('k1', 10), mk('k2', 50), mk('k3', 30), mk('k4', 40)];
    const d = pruneResumeCache(entries, { maxEntries: 2 });
    expect(d.keep).toEqual(['k2', 'k4']);
    expect(d.drop.sort()).toEqual(['k1', 'k3']);
    expect(d.droppedByCount).toBe(2);
  });

  it('④ 字节预算：超出后从旧往新丢，且不超过预算', () => {
    // 每条 300 字符 = 600 字节；预算 1300 ⇒ 只放得下两条
    const entries = [mk('a', 3, 300), mk('b', 2, 300), mk('c', 1, 300)];
    const d = pruneResumeCache(entries, { maxEntries: 10, maxBytes: 1300 });
    expect(d.keep).toEqual(['a', 'b']);
    expect(d.droppedByBytes).toBe(1);
    expect(d.keptBytes).toBeLessThanOrEqual(1300);
  });

  it('⑤ 最新一条永不删（哪怕自己就超预算）', () => {
    const d = pruneResumeCache([mk('newest', 9, 5_000_000), mk('old', 1, 10)], { maxBytes: 1000 });
    expect(d.keep).toEqual(['newest']);
    expect(d.drop).toEqual(['old']);
  });

  it('⑥ 旧格式（无 savedAt）按最旧先删', () => {
    const d = pruneResumeCache([mk('legacy1', 0), mk('new1', 100), mk('legacy2', 0)], { maxEntries: 5 });
    expect(d.keep).toEqual(['new1']);
    expect(d.droppedLegacy).toBe(2);
  });

  it('⑦ 接线：service 写入带 savedAt；App 启动时扫描并删除', () => {
    expect(SERVICE.match(/savedAt: Date\.now\(\)/g)?.length).toBe(2);
    expect(APP).toContain('localStorage.key(i)');
    expect(APP).toContain('pruneResumeCache(entries)');
    expect(APP).toContain('decision.drop.forEach((k) => localStorage.removeItem(k))');
    expect(APP).toContain("console.warn('[resume-cache] 已清理续跑残留'");
  });

  it('⑧ 反证：空输入/非数组不抛错且不删任何东西', () => {
    expect(pruneResumeCache([]).drop).toEqual([]);
    expect(pruneResumeCache(null as unknown as []).drop).toEqual([]);
  });
});
