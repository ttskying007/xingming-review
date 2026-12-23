/**
 * B3993 — other 档收尾：七政合盘“五行”泛化词、紫微亮度分兜「平 40」、神煞领域兜「应期」
 *
 * ```ts
 * `…有${STAR_WUXING[name] ?? '五行'}气之影响`        // 缺表 ⇒ “有五行气”（字面成立但无信息）
 * const brightness = table[idx] || "平";              // 缺位 ⇒ 平(40 分) ⇒ 当“中性偏好”计分
 * map(s => SHENSHA_DOMAIN[s] || "应期")               // 缺表 ⇒ 泛化“应期”，看不出是未归类
 * ```
 * 第二处是分数（B3971 同族）：亮度未知被当成“平”，直接进大限评分。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { getStarBrightnessScore } from '../../src/engine/ziwei/ziwei_dayun_report';

const HP = fs.readFileSync('src/engine/qizheng/qizheng_hepan.ts', 'utf8');
const DR = fs.readFileSync('src/engine/ziwei/ziwei_dayun_report.ts', 'utf8');
const YC = fs.readFileSync('src/engine/bazi/bazi_year_composite.ts', 'utf8');
const code = (s: string) =>
  s.split(String.fromCharCode(10)).filter((l) => !l.trim().startsWith('//') && !l.trim().startsWith('*')).join(String.fromCharCode(10));

describe('B3993 other 档分数/措辞兜底', () => {
  it('锁1：七政合盘不再输出笼统「五行」', () => {
    expect(code(HP).includes("STAR_WUXING[sa.name] ?? '五行'")).toBe(false);
    expect(HP).toContain('该星五行未收录');
  });

  it('锁2：紫微亮度分 —— 缺位返回 0（不计），不再兜「平」(40)', () => {
    expect(code(DR).includes('table[palaceIdx] || "平"')).toBe(false);
    expect(getStarBrightnessScore('不存在的星', 0)).toBe(0);
    // 反证：真实星曜仍按亮度表给分（庙 = 100）
    expect(getStarBrightnessScore('紫微', 4)).toBeGreaterThan(0);
  });

  it('锁3：神煞领域缺表 ⇒ 标「未归类」而不是泛化「应期」', () => {
    expect(code(YC).includes('SHENSHA_DOMAIN[s] || "应期"')).toBe(false);
    expect(YC).toContain('应期（未归类神煞）');
  });
});
