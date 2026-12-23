/**
 * B3859 — 卦数→卦 兜底也留痕（B3858 普查的族内第二批）
 *
 * `NUM_GUA[mingGua] || '坎'` / `NUMBER_TO_GUA[guaNumber] || '坎'` / `numToGua[remainder] || '坎'`：
 * 这些值直接决定 **宅卦/命卦/东西四宅**（B3856 的「宅盘速览」现在把它们显示给用户），
 * 静默落「坎」等于给用户一个错答案且无痕迹。
 * 本批：三处改为"能解析就用，不能解析则记录到导出数组"（行为不变、痕迹可查），
 * 并把 `--gate` 的族名扩展到 `NUM_GUA|NUMBER_TO_GUA|numToGua`。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
import { calculateMingGua, bazhaiGuaFallbacks, bazhaiPlugin } from '../../src/engine/fengshui/yang/bazhai';
import type { YangHouseInput } from '../../src/engine/fengshui/yang/types';

const BAZHAI = fs.readFileSync('src/engine/fengshui/yang/bazhai.ts', 'utf8');
const RESID = fs.readFileSync('src/engine/fengshui/yang/bazhai_residential.ts', 'utf8');
const BROAD = fs.readFileSync('src/engine/fengshui/yang/broad_analysis.ts', 'utf8');

// B3894：闸门在这里只是"确认现在全绿"的手段，**不许改写 tracking 里的主证据** ——
// 普查证据写到本测试自己的目录（`AUDIT_EVIDENCE_FILE`），否则每次跑测试工作区都脏。
const ISO_b3859 = 'tests/fixtures/_audit_b3859';
fs.mkdirSync(ISO_b3859, { recursive: true });
const ENV_b3859 = { ...process.env, AUDIT_EVIDENCE_FILE: `${ISO_b3859}/census.json` };

describe('B3859 卦数→卦 留痕', () => {
  it('锁1：三处兜底都记录（不再静默）', () => {
    expect(BAZHAI).toContain("const gua = NUM_GUA[mingGua] ?? tracedGua('mingGuaNum', mingGua, '坎');");
    expect(BAZHAI).toContain("tracedGua('mingGuaDisplay', mingGua, '未知')");
    expect(BAZHAI).toContain("const gua = MOUNTAIN_TO_GUA[sitting] ?? tracedGua('sitting', sitting, '坎');");
    expect(RESID).toContain('mingGuaNumberFallbacks.push(guaNumber);');
    // B5574：broad 已委托给 bazhai 公式，留痕变量改为 num
    expect(BROAD).toContain('numToGuaFallbacks.push(num);');
  });

  it('锁2：闸门族名已含卦数→卦，且当前通过', () => {
    const gate = fs.readFileSync('scripts/audit_fengshui_silent_fallbacks.mjs', 'utf8');
    expect(gate).toContain('NUM_GUA|NUMBER_TO_GUA|numToGua');
    execFileSync(process.execPath, ['scripts/audit_fengshui_silent_fallbacks.mjs', '--gate'], { stdio: 'ignore', env: ENV_b3859 });
  });

  it('锁3：命卦数公式与「五寄坤/艮」仍正确（留痕没改变算法）', () => {
    expect(calculateMingGua(1990, 'male')).toBe(1);   // 坎
    expect(calculateMingGua(1990, 'female')).toBe(8); // 艮
    // 1985 男：(100-85)%9 = 15%9 = 6 → 乾
    expect(calculateMingGua(1985, 'male')).toBe(6);
  });

  it('锁4（事故回归）：合法坐向不产生任何兜底记录；非法坐向必留痕', () => {
    bazhaiGuaFallbacks.length = 0;
    const ok = bazhaiPlugin.analyze({ sitting: '子', facing: '午', moveInYear: 2024, birthYear: 1990, gender: '男' } as unknown as YangHouseInput);
    expect(ok.score).toBeGreaterThanOrEqual(0);
    expect(bazhaiGuaFallbacks).toEqual([]);
    bazhaiPlugin.analyze({ sitting: '北', facing: '南', moveInYear: 2024, birthYear: 1990, gender: '男' } as unknown as YangHouseInput);
    expect(bazhaiGuaFallbacks.some((x) => x.startsWith('sitting:北'))).toBe(true);
  });
});
