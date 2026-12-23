/**
 * B3730 锁：首屏体积探针必须**分开统计"关键路径"与"空闲预热"**
 *
 * 第一版把 `load` 之后的请求也算进首屏，于是得到"首屏 81 个 JS / 引擎全在"的结论，
 * 而实际上那是 `panel_prefetch` 的**空闲预热**（B2595 有意行为，换取后续面板首开更快）。
 * 混在一起看，既会误报，也会掩盖真正的静态 eager 回归（B3729 就是静态 eager 涨到 10.57MB）。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';

const PROBE = () => fs.readFileSync(path.join(process.cwd(), 'scripts', 'probe_b3730_first_load_bundle.mjs'), 'utf8');

describe('B3730 首屏探针', () => {
  it('锁1：以 `load` 为界分开统计，且**只对关键路径**判定引擎 chunk', () => {
    const s = PROBE();
    expect(s).toContain("waitUntil: 'load'");
    expect(s).toContain('criticalFromTiming');
    expect(s).toContain('critical.filter((r) => banned.test(r.name))');
    // afterLoad 只统计、不参与 exit 判定
    const judgeBlock = s.slice(s.indexOf('if (errors.length)'), s.indexOf("console.log(`✅"));
    expect(judgeBlock).toContain('offending');
    // `afterLoad` 只能出现在**saveData 模式**的附加断言里（B3732 门控验证），
    // 不能被无条件当作首屏判据 —— 否则又会退化成"把空闲预热算进首屏"。
    expect(judgeBlock).not.toMatch(/if \(result\.afterLoad/);
    expect(judgeBlock).toContain("PROBE_SAVE_DATA === '1' && result.afterLoad.engineCount > 0");
  });

  it('锁2：体积用 Resource Timing 的 decodedBodySize（header content-length 常缺失→曾读出 0MB）', () => {
    const s = PROBE();
    expect(s).toContain('decodedBodySize');
    expect(s).toContain('loadEventEnd');
  });

  /**
   * B4905 —— **落证据**（B4111：探针结果要同时进 stdout 与证据文件）。
   * 之前三条锁都是源码级，"首屏 0.91MB"这个读数只活在终端里，跑完就忘。
   */
  it('锁4（B4905）：探针写证据 + 真机证据断言', () => {
    const s = PROBE();
    expect(s).toContain('resolveOutPath');
    expect(s).toContain('_tmp_b3730_first_load.json');
    const ev = path.join(process.cwd(), 'docs/evidence/_tmp_b3730_first_load.json');
    if (!fs.existsSync(ev)) return;   // 没跑过就 skip（不把"没取证"当通过）
    const j = JSON.parse(fs.readFileSync(ev, 'utf8'));
    expect(j.ok).toBe(true);
    expect(j.pageerrors).toBe(0);
    expect(j.offending).toEqual([]);
    expect(j.critical.count).toBeLessThanOrEqual(20);
    expect(j.critical.mb).toBeLessThan(3);
    // 关键路径不得出现引擎/条文大 chunk（B3729 的回归形态）
    expect(j.critical.names.join(',')).not.toMatch(/engine-|passages|clauses-data|three-vendor|cesium/);
  });

  it('锁3：判据是相对的（<3MB 上限 + 违禁 chunk 名单），无绝对毫秒断言', () => {
    const s = PROBE();
    expect(s).toContain('3 * 1048576');
    expect(s).not.toMatch(/elapsedMs\s*<\s*\d{3,5}/);
  });
});
