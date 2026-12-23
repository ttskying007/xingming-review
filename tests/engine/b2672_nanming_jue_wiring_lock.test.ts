import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { solarToLunarAccurate } from '../../src/engine/utils/lunar_calendar.ts';
import { calculateZiweiChart } from '../../src/engine/ziwei/ziwei_engine.ts';
import { analyzeNanmingTianfu } from '../../src/engine/ziwei/ziwei_nanming_jue.ts';

/**
 * B2672 — 男命天府诀 UI 贯通锁（B2666 差距闭环，台账 537）
 * 链路：ziwei_runner（male 挂载）→ processor 贯通 → types → ZiweiPanel 消费卡。
 * 四层源码锚 + 双性别门控（male 挂/female 不挂——女命已由 B2663 天府全段覆盖）。
 */

function buildChart(y: number, m: number, d: number, gan: string, zhi: string, hourIdx: number, gender: 'male' | 'female') {
  const ld = solarToLunarAccurate(new Date(y, m - 1, d));
  return calculateZiweiChart({
    lunarYear: ld.year, lunarMonth: ld.month, lunarDay: ld.day,
    hour: hourIdx, yearGan: gan, yearZhi: zhi, gender,
  });
}

describe('B2672 男命天府诀贯通', () => {
  it('锁1：runner 源码锚——male 挂载+import+result 类型', () => {
    const src = readFileSync(join(__dirname, '../../src/engine/runners/ziwei_runner.ts'), 'utf-8');
    expect(src).toContain('import { analyzeNanmingTianfu } from "../ziwei/ziwei_nanming_jue.ts"');
    expect(src).toContain("if (mappedGender === 'male') {");
    expect(src).toContain('result.ziweiNanmingJue = analyzeNanmingTianfu(ziweiChart)');
    expect(src).toContain('B2672 男命天府吉凶诀');
  });

  it('锁2：processor+types 贯通锚', () => {
    const proc = readFileSync(join(__dirname, '../../src/engine/processor.ts'), 'utf-8');
    expect(proc).toContain('ziweiNanmingJue } = ziweiR');
    expect(proc).toContain('ziweiNanmingJue, // B2459 贯通+B2648 女命骨髓赋+B2672 男命天府诀');
    const types = readFileSync(join(__dirname, '../../src/engine/types.ts'), 'utf-8');
    expect(types).toContain('ziweiNanmingJue?: import("./ziwei/ziwei_nanming_jue.ts").NanmingJueResult;');
  });

  it('锁3：ZiweiPanel 消费卡锚（条件渲染+吉凶徽标+逐字卡）', () => {
    const ui = readFileSync(join(__dirname, '../../src/components/panels/ZiweiPanel.tsx'), 'utf-8');
    expect(ui).toContain('report.ziweiNanmingJue && report.ziweiNanmingJue.hits?.length > 0');
    expect(ui).toContain('男命天府诀');
    // B5303：批次号已从 UI 正文清零（B5266）；锁章节名与"注记级"口径
    expect(ui).toContain('《全书》天府入男命吉凶诀（注记级，古籍原文语境仅作参考）');
    expect(ui).not.toContain('B2672 注记级');
  });

  it('锁4：引擎双性别门控——男盘天府命触发/女盘天府家族不误挂（B2663 女命天府属 nvming 链非本链）', () => {
    // 1972-04-08 巳时男盘命宫@亥天府（B2666 锁2 同锚）
    const male = buildChart(1972, 4, 8, '壬', '子', 4, 'male');
    expect(analyzeNanmingTianfu(male).hits.length).toBeGreaterThan(0);
    // 同盘女命：analyzeNanmingTianfu 不分性别（引擎层纯天府守命判定），但 runner 层 mappedGender 门控保证女命不挂 ziweiNanmingJue——锁 runner 源码门控已覆盖（锁1）
    const female = buildChart(1972, 4, 8, '壬', '子', 4, 'female');
    // 女盘命宫同天府（引擎纯星曜判定）——但 UI 卡由 runner 门控区分
    expect(male.palaces[male.mingGong].mainStars).toEqual(female.palaces[female.mingGong].mainStars);
  });
});
