/** B2464 锁：紫微格局前端显示管线贯通（格局全集无条件执行 + 面板增补 DetectedPattern 渲染源）
 *
 * 缺口链（实机实证，庚午5-23午盘）：
 * 1. ziwei_runner 原以 modeConfig.usePatterns 门控 detectPatterns——默认飞星盘
 *    usePatterns=false → report.ziweiPatterns 恒空 → 引擎算了用户看不到。
 *    修复：格局全集无条件执行（b1875 注记先例，古籍语证输出不参与评分）。
 * 2. ZiweiPanel 格局识别列表原只读 report.activePatterns（规则库 ruleId 管线）——
 *    detectPatterns 全集（含 B2463《全书》第616篇新格局）无消费口。
 *    修复：增补 report.ziweiPatterns 映射渲染（名+等级中文/破格态/阐释），成格优先排序。
 * 实机验证：feixing 默认盘 1990-06-15 12:00 北京 女 → 列表含「三方吉化全美（上格）成格」+
 * 第616篇原文阐释（截图 docs/_b2464_ziwei_patterns.png，153KB）。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { calculateZiweiChart } from '../../src/engine/ziwei/ziwei_engine';
import { detectPatterns } from '../../src/engine/ziwei/ziwei_patterns';
import { getZiweiModeConfig } from '../../src/engine/ziwei/ziwei_mode_config';
import { compileFullReport } from '../../src/engine/processor';

const RUNNER = resolve(__dirname, '../../src/engine/runners/ziwei_runner.ts');
const PANEL = resolve(__dirname, '../../src/components/panels/ZiweiPanel.tsx');

describe('B2464 紫微格局前端显示管线锁', () => {
  it('锁1 runner 无条件执行格局检测（防 usePatterns 门控回归）', () => {
    const src = readFileSync(RUNNER, 'utf-8');
    // 格局检测调用不再嵌套于 if (modeConfig.usePatterns) 内（无条件 try 执行）
    const m = src.match(/\/\/ 3\. 紫微格局检测[\s\S]{0,400}?result\.ziweiPatterns = detectZiweiPatterns\(ziweiChart\);/);
    expect(m).toBeTruthy();
    const seg = m![0];
    expect(seg).not.toContain('if (modeConfig.usePatterns)');
    expect(seg).toContain('B2464');
  });

  it('锁2 面板增补 ziweiPatterns 渲染源（DetectedPattern 映射 + 成格排序）', () => {
    const src = readFileSync(PANEL, 'utf-8');
    expect(src).toContain('fromDetected');
    expect(src).toContain('report.ziweiPatterns');
    expect(src).toContain('ZIWEI_LEVEL_TAG');
    // 破格态与等级标签映射
    expect(src).toContain('isPure: !d.broken');
  });

  it('锁3 端到端：feixing 默认盘 ziweiPatterns 非空且含第616篇新格局', () => {
    const r = compileFullReport('1990-06-15T12:00:00', 116.4, 39.9,
      { sourceEdition: 'ys', siyuAlgorithm: 'zh', mansionSystem: 'sidou',
        dayNightPrecision: 'civil_twilight', limitMode: 'tonggen', ziweiMode: 'feixing' },
      'Asia/Shanghai', 'female', 'married');
    const zp = r.ziweiPatterns || [];
    expect(zp.length).toBeGreaterThan(0);
    expect(zp.some((p) => p.name === '三方吉化全美')).toBe(true);
  }, 60000);

  it('锁4 getZiweiModeConfig 语义保持（feixing.usePatterns=false 设计不变——格局改为注记级不依赖此开关）', () => {
    expect(getZiweiModeConfig('feixing').usePatterns).toBe(false);
    expect(getZiweiModeConfig('sanhe').usePatterns).toBe(true);
  });
});
