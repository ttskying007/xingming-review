/**
 * B5094 —— 合盘「当前命盘」取值错源：**输入框现值** 而不是 **报告实际入参**
 *
 * 现场（`src/hooks/useCoupleAnalysis.ts`）：
 * ```ts
 * if (id === 'current' || !id) {
 *   if (!activeReport) return null;
 *   return { birthDateTime: `${params.birthDate}T${params.birthTime}:00`,   // ← 输入框现值
 *            longitude: Number(params.customLng), latitude: Number(params.customLat), … };
 * }
 * useEffect(…, [maleChartId, femaleChartId, params.report, …]);   // ← 这些现值都不在 deps
 * ```
 * 两头都错：**取值不同源**（用户改了生日还没重新排盘 ⇒ 合盘按"新日期 + 旧报告"算）
 * 且 **不同步**（现值不在 deps ⇒ 改了也不重算）。
 * 而"直接加进 deps"更糟：出生日期逐字输入，每敲一个字符要重跑两次 `compileFullReport`。
 *
 * 正解：取 `report.inputData`（与用户正在看的那张盘同源）⇒ deps 里已有的 `params.report` 即充分条件。
 * `timeZone`/`gender` 报告里没有，仍是活值，但它们是**下拉**（非逐字输入），进 deps 代价可忽略。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { buildCurrentRawInput } from '../../src/hooks/couple_current_raw.ts';
import { stripComments } from '../../scripts/lib/comment_strip.mjs';
import { findMisplacedSuppressions } from '../../scripts/lib/eslint_suppressions.mjs';

const report = (dt: string, lng: number, lat: number) => ({ inputData: { birthDateTime: dt, longitude: lng, latitude: lat } });

describe('B5094 合盘当前命盘取报告入参', () => {
  it('锁1：取值来自 `report.inputData`，不是输入框现值', () => {
    const r = buildCurrentRawInput(report('1990-05-12T10:30:00', 116.4, 39.9), { tzHours: 8, gender: '男' });
    expect(r).toEqual({ birthDateTime: '1990-05-12T10:30:00', longitude: 116.4, latitude: 39.9, tz: 8, gender: '男' });
  });

  it('锁2（反证·同源）：换一份报告 ⇒ 值跟着换（同一份份报告反复取 ⇒ 恒等）', () => {
    const a = buildCurrentRawInput(report('1990-05-12T10:30:00', 116.4, 39.9), { tzHours: 8, gender: '男' });
    const b = buildCurrentRawInput(report('1985-01-01T00:00:00', 121.5, 31.2), { tzHours: 8, gender: '男' });
    expect(a).not.toEqual(b);
    expect(buildCurrentRawInput(report('1990-05-12T10:30:00', 116.4, 39.9), { tzHours: 8, gender: '男' })).toEqual(a);
  });

  it('锁3：`inputData` 缺失/非法 ⇒ null（**不退回输入框现值**，那是本批要消除的不同源）', () => {
    expect(buildCurrentRawInput(null, { tzHours: 8, gender: '男' })).toBeNull();
    expect(buildCurrentRawInput({}, { tzHours: 8, gender: '男' })).toBeNull();
    expect(buildCurrentRawInput({ inputData: null }, { tzHours: 8, gender: '男' })).toBeNull();
    expect(buildCurrentRawInput({ inputData: { birthDateTime: '' } }, { tzHours: 8, gender: '男' })).toBeNull();
    expect(buildCurrentRawInput(report('1990-05-12T10:30:00', NaN, 39.9), { tzHours: 8, gender: '男' })).toBeNull();
  });

  it('锁4：时区/性别缺失时有确定的兜底（`+8` / `男`），不是 undefined', () => {
    const r = buildCurrentRawInput(report('1990-05-12T10:30:00', 116.4, 39.9), { tzHours: Number.NaN, gender: '' });
    expect(r?.tz).toBe(8);
    expect(r?.gender).toBe('男');
  });

  it('锁5（接线）：hook 里不再读输入框现值，且 deps 含 `timeZone`/`gender`', () => {
    const src = stripComments(fs.readFileSync('src/hooks/useCoupleAnalysis.ts', 'utf8'));
    expect(src).toContain('buildCurrentRawInput(activeReport');
    // 旧的四个"输入框现值"读取必须消失
    for (const bad of ['params.birthDate', 'params.birthTime', 'params.customLng', 'params.customLat']) {
      expect(src, `仍在读 ${bad}`).not.toContain(bad);
    }
    expect(src).toContain('    params.timeZone,');
    expect(src).toContain('    params.gender,');
  });

  it('锁6（豁免位置）：`isCalculatingCouple` 的豁免紧贴 ESLint 的报点（依赖数组行），不是"未被使用的豁免"', () => {
    const src = fs.readFileSync('src/hooks/useCoupleAnalysis.ts', 'utf8');
    const lines = src.split(String.fromCharCode(10));
    const i = lines.findIndex((l) => l.trim() === '// eslint-disable-next-line react-hooks/exhaustive-deps');
    expect(i).toBeGreaterThan(0);
    // 下一行必须是依赖数组起始 `}, [`
    expect(lines[i + 1].trim().startsWith('}, [')).toBe(true);
    // 且本文件里没有"写在代码后面"的豁免
    expect(findMisplacedSuppressions(['src/hooks/useCoupleAnalysis.ts'])).toEqual([]);
  });
});
