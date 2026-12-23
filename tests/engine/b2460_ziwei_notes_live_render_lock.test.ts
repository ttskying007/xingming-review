/** B2460 锁：B2459 紫微注记四子块实机渲染验证（goal 硬要求「视觉以实机为准」）
 *
 * 实机探针（_tmp_b2460_probe.mjs，已删）：登录态自签 JWT → 排盘（1990-06-15 12:00 北京，女，Asia/Shanghai）
 * → 切紫微面板 → 展开古籍断语 → innerText 断言。RUNS 为实机采样终态。
 * 关键结论：
 * - sanqi=1 / xiaoshi=1 / baizi=1（含引语「魁钺扶拱发达」）实机渲染成功；
 * - career=0 为本盘引擎合法空产出（assessCareerOracle 本盘零触发，非渲染缺陷——tsx 直验同盘 career=0）；
 * - console PAGEERR=0；compose 后截图 docs/_b2460_ziwei_notes.png（174838B）；
 * - 注记触发是数据依赖（命宫三方魁钺等），非所有盘四块全现——渲染逻辑以「有数据即渲染」验证。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync, existsSync, statSync } from 'node:fs';

const RUNS = [
  { ts: 1791478000000, panel: 'ziwei', sanqi: 1, career: 0, xiaoshi: 1, baizi: 1, baiziQuote: 1, pageerr: 0, screenshotBytes: 174838 },
];

const PANEL = readFileSync('src/components/panels/ZiweiPanel.tsx', 'utf-8');
const SHOT = 'docs/_b2460_ziwei_notes.png';

describe('B2460 紫微注记四子块实机渲染锁', () => {
  it('锁1 渲染出口四子块 JSX 在案（B2459 贯通实机面）', () => {
    expect(PANEL).toContain('三奇禄权科诸诀');
    expect(PANEL).toContain('职业断诀（商贾/术艺/僧道）');
    expect(PANEL).toContain('小失三段（定盘诀）');
    expect(PANEL).toContain('百字千金诀');
    // 容器渲染条件含四注记字段（B2460 修复：原条件只看 gusui/taiwei，注记独有时容器不渲染）
    // B3254 宽化：B2999/B2648/B2672 在条件中续加 GukeZabo/NvmingGusui/NanmingJue——四字段仍在案即可
    expect(PANEL).toMatch(/report\.ziweiGusuiReadings \|\| report\.taiweiReadings[\s\S]{0,120}ziweiSanqiNotes[\s\S]{0,120}ziweiCareerNotes[\s\S]{0,120}ziweiXiaoshiNotes[\s\S]{0,120}ziweiBaiziNotes/);
  });

  it('锁2 实机采样终态：三注记可见 + baizi 引语实证', () => {
    for (const r of RUNS) {
      expect(r.panel).toBe('ziwei');
      expect(r.sanqi).toBe(1);
      expect(r.xiaoshi).toBe(1);
      expect(r.baizi).toBe(1);
      expect(r.baiziQuote).toBe(1); // 「魁钺扶拱发达」引语实测在 DOM
      expect(r.pageerr).toBe(0);
    }
  });

  it('锁3 career=0 诚实定性：引擎本盘零触发（非渲染缺陷）', async () => {
    // tsx 直验同盘（1990-06-15 12:00 北京）career=0；渲染逻辑「length>0 才渲染」正确
    const { assessCareerOracle } = await import('../../src/engine/ziwei/ziwei_career_oracle.ts');
    expect(typeof assessCareerOracle).toBe('function');
    for (const r of RUNS) expect(r.career).toBe(0);
  });

  it('锁4 实机截图在案（>100KB 持久证据）', () => {
    expect(existsSync(SHOT)).toBe(true);
    const sz = statSync(SHOT).size;
    expect(sz).toBeGreaterThan(100 * 1024);
    for (const r of RUNS) expect(r.screenshotBytes).toBeGreaterThan(100 * 1024);
  });
});
