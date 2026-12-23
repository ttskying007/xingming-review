/**
 * B4473 —— 紫微**夹照/三方四正分析在默认盘里恒为空**（6/6），而《全书》说「合照不如夹」
 *
 * 现场（2026-11-16，6 个生辰逐一跑 `compileFullReport`）：
 * ```
 * ziweiJiazhao  0 / 0 / 0 / 0 / 0 / 0     ← 恒 0（其余注记级阵列都非 0：patterns 54、zihua 53、xiaoxian 600 …）
 * ```
 * 根因：`ziwei_runner` 用 `modeConfig.useJiazhao || useSanFangSiZheng` 门控，而**默认模式是飞星盘**，
 * 两个开关在飞星盘配置里都是 `false` ⇒ 永远不计算。于是「夹照分析」这条**古籍权重最高**的论证
 * （《全书》命垣总纲：「正照不如拱照，合照不如夹」）在默认路径上完全缺失；
 * 报告导出区 `ZiweiQizhengSection` 的「夹照分析」卡片因此**永远显示"暂无夹照数据"**。
 *
 * 处置（与 B2464 对格局的同口径）：**古籍论证输出无条件产出**，是否**计分**仍由 mode 的
 * `scoringWeights.jiazhao / sanfangsizheng` 决定（飞星盘两项为 0 ⇒ 只增论证、不改评分）。
 *
 * 判据：①`analyzeAllJiazhao` 对任一盘返回 12 项，前后宫索引相邻（mod 12），批断非空、分值有限；
 * ②runner 不再按 mode 门控（**反证**：源码里 jiazhao 调用前不含 `modeConfig.useJiazhao`）；
 * ③端到端：默认模式（feixing）跑一次真实报告，`ziweiJiazhao.length === 12`；
 * ④**反证（不许影响评分）**：飞星盘 `scoringWeights.jiazhao === 0`（权重表未动）；
 * ⑤导出侧读者存在（`ZiweiQizhengSection` 读 `ziweiJiazhao`）。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { analyzeAllJiazhao } from '../../src/engine/ziwei/ziwei_jiazhao';
import { calculateZiweiChart } from '../../src/engine/ziwei/ziwei_engine';
import { ZIWEI_MODE_CONFIGS } from '../../src/engine/ziwei/ziwei_mode_config';
import { compileFullReport } from '../../src/engine/processor';

const RUNNER = fs.readFileSync('src/engine/runners/ziwei_runner.ts', 'utf8');
const SECTION = fs.readFileSync('src/components/report/sections/ZiweiQizhengSection.tsx', 'utf8');

describe('B4473 紫微夹照分析不再恒空', () => {
  it('① 12 宫全算；前后宫相邻；批断非空、分值有限', () => {
    // 用一张真实盘（由引擎自身从农历排盘；字段口径见 ZiweiBirthData）
    const chart = calculateZiweiChart({
      lunarYear: 1990, lunarMonth: 4, lunarDay: 8, hour: 10, gender: 'male', isLeapMonth: false,
    } as never);
    const list = analyzeAllJiazhao(chart);
    expect(list.length).toBe(12);
    for (const it of list) {
      expect((it.frontPalace.index - it.palaceIndex + 12) % 12).toBe(1);   // 前 = +1
      expect((it.backPalace.index - it.palaceIndex + 12) % 12).toBe(11);   // 后 = -1
      expect(String(it.summary).length).toBeGreaterThan(10);
      expect(Number.isFinite(it.combinedScore)).toBe(true);
      expect(Number.isFinite(it.jiazhaoEffect.score)).toBe(true);
      expect(Number.isFinite(it.sanfangEffect.score)).toBe(true);
    }
  });

  it('② 反证：runner 不再按 mode 门控夹照', () => {
    const i = RUNNER.indexOf('result.ziweiJiazhao = analyzeAllJiazhao(');
    expect(i).toBeGreaterThan(0);
    const before = RUNNER.slice(Math.max(0, i - 500), i);
    expect(before).not.toContain('modeConfig.useJiazhao');
    expect(before).not.toContain('modeConfig.useSanFangSiZheng');
    // 说明必须写明"只增论证、不改评分"（否则下一个人会以为是漏了门控）
    expect(RUNNER).toContain('只增论证、不改评分');
  });

  it('③ 端到端：默认模式报告里 12 项夹照（此前恒 0）', () => {
    const rep = compileFullReport('1990-05-12T10:30:00', 116.4, 39.9, {}, '+08:00', 'male') as unknown as {
      ziweiChart?: { mode?: string };
      ziweiJiazhao?: unknown[];
    };
    expect(rep.ziweiChart?.mode).toBe('feixing');       // 默认盘就是飞星（这就是此前恒空的场景）
    expect(Array.isArray(rep.ziweiJiazhao)).toBe(true);
    expect(rep.ziweiJiazhao!.length).toBe(12);
  }, 120000);

  it('④ 反证（不许影响评分）：飞星盘 jiazhao 权重仍为 0', () => {
    expect(ZIWEI_MODE_CONFIGS.feixing.scoringWeights.jiazhao).toBe(0);
    expect(ZIWEI_MODE_CONFIGS.sanhe.scoringWeights.jiazhao).toBe(20);   // 三合盘照旧计分
  });

  it('⑤ 导出侧读者存在（此前一直显示"暂无夹照数据"）', () => {
    expect(SECTION).toContain('ziweiJiazhao');
    expect(SECTION).toContain('夹照分析');
  });
});
