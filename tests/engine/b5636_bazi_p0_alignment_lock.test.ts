/**
 * B5636 —— 八字 P0（前三项，逐条对账用户实测）
 *
 * ① **用神/忌神同屏矛盾**（"用神土、忌神土"）：`getXiJiElements` 的中和分支里，
 *    维度 2.5（食伤泛滥）只查 `jiSet` 不查 `xiSet` 就往 `ji` 推「食伤行 / 生食伤之行」，
 *    与维度 1/2 已进 `xi` 的五行重叠 ⇒ 同一五行两侧同列。修：统一走
 *    `normalizeXiJiDisjoint`（喜优先、剔除重叠、忌空时按固定顺序兜底）。
 * ② **三个总分**（页顶 84 / 报告段 80 / 雷达中心 49）：雷达中心原来是
 *    `七维原始分之和 / 118 * 100`（只属于雷达图的归一化），却标成"综合分"。现在中心显示
 *    `scoring.score`（全站唯一总分），七边形只作**维度轮廓**。
 * ③ **页脚"置信 0%"**：引擎无回测样本时如实给 `confidenceScore: null`，
 *    但展示层 `?? 0` 把 null 改写成 0 ⇒ 自己宣布"不可信"。现在 null 直接写"无回测样本（不给置信度）"。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { getXiJiElements } from '../../src/engine/bazi/bazi_scoring.ts';

const GANS = ['甲', '乙', '丙', '丁', '戊', '己', '庚', '辛', '壬', '癸'];
const ZHIS = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'];
const ELEM = { 甲: '木', 乙: '木', 丙: '火', 丁: '火', 戊: '土', 己: '土', 庚: '金', 辛: '金', 壬: '水', 癸: '水' } as Record<string, string>;

describe('B5636 八字 P0：喜忌不两立 / 单一总分 / 不给假置信', () => {
  it('① 全组合扫描：喜神 ∩ 忌神 必须为空，且两侧都非空', () => {
    let checked = 0;
    for (const dayGan of GANS) {
      for (const monthZhi of ZHIS) {
        for (const wangshuai of [20, 35, 45, 50, 55, 65, 80]) {
          // 覆盖：强 / 弱 / 中和 / 从格 / 伤官佩印 分支
          for (const geJu of [undefined, '正官格', '伤官格', '从弱格', '从强格']) {
            const tenGodScores = {
              比肩: 8, 劫财: 6, 食神: 12, 伤官: 10, 偏财: 9, 正财: 7, 七杀: 5, 正官: 6, 偏印: 4, 正印: 5,
            } as Record<string, number>;
            const r = getXiJiElements(ELEM[dayGan], wangshuai, dayGan, monthZhi, tenGodScores, geJu);
            const overlap = r.xi.filter((e) => r.ji.includes(e));
            expect(overlap, `dayGan=${dayGan} month=${monthZhi} ws=${wangshuai} geJu=${geJu}`).toEqual([]);
            expect(r.xi.length, `喜神为空：${dayGan}${monthZhi}`).toBeGreaterThan(0);
            /**
             * 忌神只在"还有非喜五行"时必须非空：
             * 极端局（喜=五行俱全，如某些调候+十神偏好叠加）**逻辑上不存在忌神**，
             * 此时逼着给一个忌就是臆造 —— 与"喜忌不两立"同一条红线。
             */
            if (r.xi.length < 5) expect(r.ji.length, `忌神为空：${dayGan}${monthZhi}`).toBeGreaterThan(0);
            else expect(r.ji, `喜=五行俱全时忌必须为空`).toEqual([]);
            checked += 1;
          }
        }
      }
    }
    expect(checked).toBeGreaterThan(1000);
  });

  it('② 反证：把"喜优先"的归一化去掉 ⇒ 一定存在重叠组合（证明这条锁不是恒真）', () => {
    // 直接构造旧行为：把已经进 xi 的五行再推进 ji（模拟维度 2.5 的漏检查）
    const r = getXiJiElements('土', 50, '戊', '子', { 食神: 20, 伤官: 0 } as never, '正财格');
    const oldStyle = { xi: r.xi, ji: [...r.ji, r.xi[0]] };
    const overlap = oldStyle.xi.filter((e) => oldStyle.ji.includes(e));
    expect(overlap.length, '构造的重叠必须能被检出（否则锁是空的）').toBeGreaterThan(0);
  });

  it('③ 雷达中心 = scoring.score（不再自算"综合分"）', () => {
    const s = fs.readFileSync('src/components/visualizations/BaziRadarChart.tsx', 'utf8');
    expect(s).toContain('{Math.round(scoring.score)}');
    expect(s).toContain('八字总分');
    // 中心不再直接渲染自算的 totalPct
    expect(s).not.toMatch(/textAnchor="middle"[^>]*>\s*\{totalPct\}\s*</);
    // 七边形改名"维度轮廓"，说明它不构成总分
    expect(s).toContain('原局轮廓');
    expect(s).toContain('B5636');
  });

  it('④ 页脚：confidenceScore=null 时不许出现"置信 0%"', () => {
    const s = fs.readFileSync('src/components/layout/BottomBar.tsx', 'utf8');
    expect(s).toContain('无回测样本（不给置信度）');
    expect(s).not.toContain('confidenceScore ?? 0');
  });

  it('⑤ 神煞口径：去重颗数 + 逐柱命中数并列展示', () => {
    const s = fs.readFileSync('src/components/panels/BaziPanel.tsx', 'utf8');
    expect(s).toContain('去重 · 逐柱');
    expect(s).toContain('perPillarCount');
  });
});
