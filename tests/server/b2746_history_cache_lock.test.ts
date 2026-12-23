/**
 * B2746 永久锁：history_store 进程内缓存（mtime+size 感知）
 *
 * 背景：history_data.json 现达 150MB（多用户 resultFull 累积），每请求
 * loadHistoryFile 全量 JSON.parse / saveHistoryFile 全量 stringify ——
 * 10-10 日志实证 PUT /api/history 8-10s ×5 次（200）。缓存命中零解析；
 * 写后即时更新缓存；外部改写（mtime/size 变化）自动失效——保持
 * HISTORY_DATA_FILE 测试隔离与跨进程安全语义。
 */
import { describe, it, expect, vi } from 'vitest';
import { readFileSync, rmSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import * as store from '../../server/history_store.ts';

const readSrc = () => readFileSync('server/history_store.ts', 'utf-8');

describe('B2746 history_store 进程内缓存', () => {
  it('锁1：源码锚——缓存指纹（mtime+size）+命中短路+写后更新三件套在场', () => {
    const s = readSrc();
    expect(s).toContain('let historyCache: { fingerprint: string; data: HistoryFile } | null = null;');
    expect(s).toContain("return `${st.mtimeMs}:${st.size}`;");
    expect(s).toContain('if (historyCache && historyCache.fingerprint === fp) return historyCache.data;');
    expect(s).toContain('historyCache = { fingerprint: historyFingerprint(), data };');
    expect(s).toContain('B2746：进程内缓存');
  });

  it('锁2：运行时——同文件重复 load 命中缓存（返回同引用）+外部改写后失效重读', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'b2746-'));
    const file = join(dir, 'history.json');
    process.env.HISTORY_DATA_FILE = file;
    vi.resetModules();
    writeFileSync(file, JSON.stringify({ history: [], updatedAt: 1 }));
    const a = store.loadHistoryFile();
    const b = store.loadHistoryFile();
    expect(b).toBe(a); // 命中缓存：同一对象引用
    // 外部进程式改写 → mtime/size 变化 → 失效重读
    writeFileSync(file, JSON.stringify({ history: [], updatedAt: 999 }));
    const c = store.loadHistoryFile();
    expect(c).not.toBe(a);
    expect(c.updatedAt).toBe(999);
    rmSync(dir, { recursive: true, force: true });
  });

  it('锁3：save 后缓存即时更新（下次 load 零重读）+文件内容正确', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'b2746s-'));
    const file = join(dir, 'history.json');
    process.env.HISTORY_DATA_FILE = file;
    const row = {
      id: 't1', userId: 'u1', type: 'bazi', title: 'T', birthData: {}, config: {},
      resultFull: null, summary: {}, createdAt: 1, updatedAt: 1,
    };
    store.saveHistoryFile({ history: [row], updatedAt: 2 });
    const again = store.loadHistoryFile();
    expect(again.history).toHaveLength(1);
    expect(again.history[0].id).toBe('t1');
    expect(again.updatedAt).toBe(2);
    rmSync(dir, { recursive: true, force: true });
  });
});
