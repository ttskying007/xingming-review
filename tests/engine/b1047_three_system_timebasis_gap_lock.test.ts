/**
 * B1047/B1048 永久测试：三系**时辰基准**（真太阳时）对齐锁
 *
 * 演进：
 *   · **B1047**（审计）：发现三系「时」基准不一致 —— 八字/七政用真太阳时，紫微用钟表时；
 *     临时辰边界时支可差一支，影响命宫/身宫。当时按 B952 先例**仅登记 + 锁定现状**（P2）。
 *   · **B1048**（决议 + 修复）：核查 `calculateBazi` 默认 `useTrueSolarTime = true`
 *     ⇒ **应用既定口径即真太阳时**；紫微未校正属「与应用自身口径不一致」而非学派分歧。
 *     ⇒ 在**同一开关**下对齐：`runZiwei(..., trueSolarHourIndex?)` 优先使用真太阳时时辰；
 *       开关关闭（`useTrueSolarTime === false`）时保留钟表时（原行为，用户可选）。
 *
 * 本测试锁定**对齐后**的事实（旧「未校正」断言已随决议作废，历史记录见台账 B1047/B1048）。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

const read = (p: string) => readFileSync(new URL('../../' + p, import.meta.url), 'utf-8');

describe('B1047/B1048 三系时辰基准对齐', () => {
  it('紫微 runner：新增 trueSolarHourIndex 可选参数，**优先**于钟表时推导', () => {
    const runner = read('src/engine/runners/ziwei_runner.ts');
    expect(runner).toContain('trueSolarHourIndex?: number,');
    expect(runner).toContain("typeof trueSolarHourIndex === 'number' && Number.isFinite(trueSolarHourIndex)");
    // 回退链保留（缺省时仍用钟表时，向后兼容）
    expect(runner).toContain('Math.floor(((birthDate.getHours() + 1) % 24) / 2)');
    // 夹取到合法时辰范围
    expect(runner).toContain('Math.max(0, Math.min(11, Math.round(trueSolarHourIndex)))');
  });

  it('processor：真太阳时时辰由 calculateTrueSolarTime 推导，且**受同一开关**控制', () => {
    const proc = read('src/engine/processor.ts');
    expect(proc).toContain('import { calculateTrueSolarTime, getUtcFromLocal } from "./astro_ephemeris.ts";');
    expect(proc).toContain("if (config?.useTrueSolarTime !== false) {");
    expect(proc).toContain('calculateTrueSolarTime(getUtcFromLocal(dateTimeStr, timeZone), longitude)');
    // 传入 runner（第 6 参；B1049 起钟面基准为 DST 校正后日期）
    expect(proc).toContain('runZiwei(dstAdjustedBirthDate, baziChart, config, mappedGender, _lunarDate, ziweiTrueSolarHour)');
    // 异常时降级为 undefined（不抛错、不影响排盘）
    expect(proc).toContain('} catch { ziweiTrueSolarHour = undefined; }');
  });

  it('开关语义与八字一致：默认（undefined）即启用真太阳时', () => {
    const bazi = read('src/engine/bazi/bazi_engine.ts');
    expect(bazi).toContain('useTrueSolarTime: boolean = true');
    // 八字默认启用 ⇔ 紫微在 config 未显式关闭时启用
    const proc = read('src/engine/processor.ts');
    expect(proc).toContain('useTrueSolarTime !== false');
  });

  it('八字：接收经纬度；七政：星盘接收真太阳时本地时刻（三系同源）', () => {
    const proc = read('src/engine/processor.ts');
    expect(proc).toContain('runBazi(baziChart, birthDate, mappedGender, longitude, latitude)');
    const natal = read('src/engine/processor_natal.ts');
    expect(natal).toContain('solarTime: trueSolarLocalIsoNoZone');
  });

  it('差值一致性：钟表时索引公式与真太阳时索引公式**同构**（仅时间来源不同）', () => {
    // 两者均为 floor(((h + 1) mod 24) / 2)，保证同一时刻换算规则一致
    const runner = read('src/engine/runners/ziwei_runner.ts');
    const proc = read('src/engine/processor.ts');
    expect(runner).toContain('((birthDate.getHours() + 1) % 24) / 2');
    expect(proc).toContain('(trueSolarClockDecimal % 24) + 24) % 24 + 1) % 24 / 2');
  });

  it('台账登记：B1047（发现/登记）+ B1048（决议/对齐）并在 P2 表标注处置', () => {
    const ledger = read('docs/问题发现台账.md');
    expect(ledger).toContain('B1047');
    expect(ledger).toContain('B1048');
    expect(ledger).toContain('真太阳时');
    expect(ledger).toContain('钟表时');
  });
});
