/**
 * B3967 — 七政：驿马/桃花/文昌/劫煞/禄位缺表兜「寅/酉/巳/巳」
 *
 * ```ts
 * export function getYimaBranch(natalYearZhi) { return groups[natalYearZhi] || "寅"; }
 * export function getTaohuaBranch(natalYearZhi) { return groups[natalYearZhi] || "酉"; }
 * export function getWenchangBranch(dayGan) { return table[dayGan] || "巳"; }
 * export function getJieshaBranch(natalYearZhi) { return groups[natalYearZhi] || "巳"; }
 * const luPos = LU_POSITION[yearGan] ?? "寅";   // 唐符/国印整套禄前八/九位
 * ```
 * 年支或日干一缺，神煞就落到一个具体地支上，并与流年支做「临/冲」比较 ⇒ 会真的产出「驿马临命」这类断语。
 * 禄位兜寅更严重：唐符与国印的宫位全部按寅推。
 *
 * 处置：五个函数缺表 ⇒ 空串；神煞候选循环里空支**直接跳过**（不以空支参与比较）；
 * 禄位未解析 ⇒ 唐符/国印不落，改为一条「未判定」留痕项。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import {
  getYimaBranch, getTaohuaBranch, getWenchangBranch, getJieshaBranch,
} from '../../src/engine/qizheng/qizheng_liunian_helpers';
import { getQizhengYaoZhai, LU_POSITION } from '../../src/engine/qizheng/qizheng_yaozhai';

const HELP = fs.readFileSync('src/engine/qizheng/qizheng_liunian_helpers.ts', 'utf8');
const ENG = fs.readFileSync('src/engine/qizheng/qizheng_liunian_engine.ts', 'utf8');
const YA = fs.readFileSync('src/engine/qizheng/qizheng_yaozhai.ts', 'utf8');
const code = (s: string) =>
  s.split(String.fromCharCode(10)).filter((l) => !l.trim().startsWith('//') && !l.trim().startsWith('*')).join(String.fromCharCode(10));

describe('B3967 七政神煞缺表兜底', () => {
  it('锁1：源码不再有寅/酉/巳兜底', () => {
    const c = code(HELP);
    expect(c.includes('groups[natalYearZhi] || "寅"')).toBe(false);
    expect(c.includes('groups[natalYearZhi] || "酉"')).toBe(false);
    expect(c.includes('groups[natalYearZhi] || "巳"')).toBe(false);
    expect(c.includes('table[dayGan] || "巳"')).toBe(false);
    expect(code(YA).includes('LU_POSITION[yearGan] ?? "寅"')).toBe(false);
    expect(code(ENG)).toContain('if (!c.branch) continue;');
  });

  it('锁2（行为）：未知年支/日干 ⇒ 空串（不再给具体地支）', () => {
    expect(getYimaBranch('X')).toBe('');
    expect(getTaohuaBranch('')).toBe('');
    expect(getJieshaBranch('X')).toBe('');
    expect(getWenchangBranch('X')).toBe('');
    // 反证：合法输入的表值不变
    expect(getYimaBranch('子')).toBe('寅');
    expect(getTaohuaBranch('子')).toBe('酉');
    expect(getJieshaBranch('子')).toBe('巳');
    expect(getWenchangBranch('甲')).toBe('巳');
  });

  it('锁3：禄位未解析 ⇒ 唐符/国印不落，改留痕「未判定」（不再按寅推）', () => {
    const ok = getQizhengYaoZhai('甲', '子');
    const okLabels = ok.items.map((i) => i.label);
    expect(okLabels).toContain('唐符');
    expect(okLabels).toContain('国印');

    const bad = getQizhengYaoZhai('X', '子');
    const badText = JSON.stringify(bad.items);
    expect(badText).toContain('未判定');
    expect(badText).toContain('唐符/国印');
    // 没有把唐符/国印按寅（寅位=2）落出来
    expect(bad.items.some((i) => i.label === '唐符' || i.label === '国印')).toBe(false);
  });

  it('锁4（表完整性自证）：十干禄位表覆盖全部十干', () => {
    const GANS = ['甲', '乙', '丙', '丁', '戊', '己', '庚', '辛', '壬', '癸'];
    for (const g of GANS) expect(LU_POSITION[g], `${g} 缺禄位`).toBeTruthy();
  });
});
