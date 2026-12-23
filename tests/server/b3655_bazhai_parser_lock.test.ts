/**
 * B3655 锁：八宅八方位解析——**探针恒 null 的真因是转义，不是产品**
 *
 * 现象：`probe_home_layout_recheck` 的稳定锚点（气场 52 / 路径 28 / 太极场 5 / 67 分）逐项命中，
 * 但 `eightDirs` 八个方位恒为 `null`，脚本静默通过（假绿）。
 * 真因：探针里写的是 `new RegExp(n + '\s*([+\-−]?\d+)')`，而 **`'\s'` 在普通字符串里就是字母 s**
 * → 正则变成 `生气s*([+-]?\d+)`，永远匹配不到"生气 +40"。
 *
 * 处置：解析抽成纯函数 `scripts/lib/bazhai_parse.mjs`（正则用字面量，从根上避开转义），探针注入页面调用。
 * 实测（2026-10-25，宅卦坎盘）：
 *   生气 +40 / 天医 +30 / 延年 +35 / 伏位 +15 / 六煞 -25 / 五鬼 -35 / 祸害 -15 / 绝命 -40
 * 与引擎常量集合一致（+15/+30/+35/+40/-15/-25/-35/-40，随宅卦换位不换值）。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import {
  parseBazhaiDirs,
  countParsedDirs,
  BAZHAI_DIRECTIONS,
} from '../../scripts/lib/bazhai_parse.mjs';

/** 真实 DOM 文本（宅卦坎盘，取自实机 innerText） */
const SAMPLE = `综合评分: 45/100 八宅吉凶方位（宅卦坎盘） 北 伏位 +15 东北 五鬼 -35 东 天医 +30 东南 生气 +40 ` +
  `南 延年 +35 西南 绝命 -40 西 祸害 -15 西北 六煞 -25 命卦乾（西四命）吉凶方位对照· 宅命不配，宜优先取命卦吉方`;

describe('B3655 八宅八方位解析', () => {
  it('锁1：真实文本 → 八个方位逐个解析出来（值集合与引擎常量一致）', () => {
    const d = parseBazhaiDirs(SAMPLE);
    expect(countParsedDirs(d)).toBe(8);
    expect(d).toEqual({
      生气: '+40', 天医: '+30', 延年: '+35', 伏位: '+15',
      六煞: '-25', 五鬼: '-35', 祸害: '-15', 绝命: '-40',
    });
    // 值集合不变性（随宅卦换位不换值）
    const vals = Object.values(d).filter(Boolean).sort();
    expect(vals).toEqual(['+15', '+30', '+35', '+40', '-15', '-25', '-35', '-40'].sort());
  });

  it('锁2（反证）：模拟"转义丢失"的写法必须匹配不到——证明这条锁有分辨力', () => {
    // 复刻旧写法：普通字符串里的 \s 就是字母 s
    const bad = (text: string, name: string) => text.match(new RegExp(name + '\s*([+\-−]?\d+)'));
    expect(bad(SAMPLE, '生气')).toBeNull();
    // 而正确解析能拿到
    expect(parseBazhaiDirs(SAMPLE)['生气']).toBe('+40');
  });

  it('锁3：缺项为 null、不抛（部分渲染/折叠态不至于炸）', () => {
    const d = parseBazhaiDirs('八宅吉凶方位 北 伏位 +15');
    expect(d['伏位']).toBe('+15');
    expect(d['生气']).toBeNull();
    expect(countParsedDirs(d)).toBe(1);
    expect(() => parseBazhaiDirs(null as unknown as string)).not.toThrow();
    expect(countParsedDirs(parseBazhaiDirs(''))).toBe(0);
  });

  it('锁4：方位名清单与引擎/UI 一致（8 个，缺一个就少一项校验）', () => {
    expect(BAZHAI_DIRECTIONS).toHaveLength(8);
    for (const n of ['生气', '天医', '延年', '伏位', '六煞', '五鬼', '祸害', '绝命']) {
      expect(BAZHAI_DIRECTIONS).toContain(n);
    }
  });

  it('锁5：探针真的用这个共享解析器（不许再在页面里拼正则）', () => {
    const probe = fs.readFileSync(path.join(process.cwd(), 'scripts', 'probe_home_layout_recheck.mjs'), 'utf8');
    expect(probe).toContain('./lib/bazhai_parse.mjs');
    expect(probe).toContain('__probeParseBazhai');
    expect(probe).not.toContain("new RegExp(n+'\s*(");
  });
});
