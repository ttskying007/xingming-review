/**
 * B1594 永久锁：Qimen/Liuyao/Synastry 三面板显示缺口复扫（要素⑥，b934 后复审）
 *
 * 扫描法：动态提取引擎 Result 接口顶层键 → 断言对应面板源码消费。
 * 动态提取（非硬编码键表）→ 未来引擎新增字段自动纳入扫描面。
 * 本轮结论：三面板全键消费零缺口（QimenChart 25 键 / LiuyaoChart 16 键 /
 * SynastryResult 38 键，qizhengSynastry.stats 属 qizhengSynastry 块整块消费）。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const ROOT = resolve(__dirname, '../..');
const read = (p: string) => readFileSync(resolve(ROOT, p), 'utf-8');

/** 从接口源码段提取顶层属性键（花括号深度扫描限定段，粗提取排除注释行） */
function extractKeys(src: string, ifaceName: string): string[] {
  const start = src.indexOf(`export interface ${ifaceName}`);
  if (start < 0) return [];
  // 花括号深度扫描到配对结束，避免首个内层 } 截断段
  let depth = 0, end = start;
  for (let i = src.indexOf('{', start); i < src.length; i++) {
    if (src[i] === '{') depth++;
    else if (src[i] === '}') { depth--; if (depth === 0) { end = i; break; } }
  }
  const seg = src.slice(start, end);
  const keys: string[] = [];
  for (const line of seg.split('\n')) {
    const m = line.match(/^\s{2}(\w+)[?]?:/);
    if (m && !line.trimStart().startsWith('/**') && !line.trimStart().startsWith('*')) {
      keys.push(m[1]);
    }
  }
  return keys;
}

describe('B1594 Qimen/Liuyao/Synastry 面板显示缺口复扫锁', () => {
  it('锁1 QimenChart 顶层键在 QimenPanel 消费', () => {
    const keys = extractKeys(read('src/engine/qimen/qimen_engine.ts'), 'QimenChart');
    expect(keys.length).toBeGreaterThanOrEqual(18);
    const panel = read('src/components/panels/QimenPanel.tsx');
    const miss = keys.filter((k) => !panel.includes(k));
    expect(miss).toEqual([]);
  });

  it('锁2 LiuyaoChart 顶层键在 LiuyaoPanel 消费', () => {
    const keys = extractKeys(read('src/engine/liuyao/liuyao_engine.ts'), 'LiuyaoChart');
    expect(keys.length).toBeGreaterThanOrEqual(14);
    const panel = read('src/components/panels/LiuyaoPanel.tsx');
    const miss = keys.filter((k) => !panel.includes(k));
    expect(miss).toEqual([]);
  });

  it('锁3 SynastryResult 顶层键在 SynastryPanel 消费（嵌套块整块消费即可）', () => {
    const keys = extractKeys(read('src/engine/synastry_engine.ts'), 'SynastryResult');
    expect(keys.length).toBeGreaterThanOrEqual(9);
    const panel = read('src/components/panels/SynastryPanel.tsx');
    // 嵌套对象键（qizhengSynastry.stats 等）允许按所属块名整块豁免
    const BLOCK_KEYS = new Set(['stats', 'dimensions', 'basis']);
    const miss = keys.filter((k) => !BLOCK_KEYS.has(k) && !panel.includes(k));
    expect(miss).toEqual([]);
  });
});
