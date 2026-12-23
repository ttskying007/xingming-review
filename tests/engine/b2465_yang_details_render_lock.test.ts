/** B2465 锁：阳宅学派 details 全量泛渲染（B 方向⑥数据完整性）
 *
 * 缺口（实机+引擎探针实证）：YangResultCards SchoolVisualCard 原用 detailFields 白名单
 * 中文键（'四大局'/'砂水分布' 等）匹配 details——而 analyzeYangHouse 各学派 details 实际
 * 键为英文结构化数据（jinsuo.palaces[8]/sandWater24[24]、fangua.starDistribution、
 * jiangxuankong.guaQiStatus/yiGuaChunQing、dayuanyuan.xiantian 等），键名对不上 →
 * SchoolVisualCard details 渲染永久空转，学派计算数据用户不可见。
 * 修复：SchoolVisualCard 增 details 全量泛渲染（标量直显/数组前 6 条/对象一层展平限 4 键/
 * 截断/error·notes 排除）；ResultCard 增 sourceVerification 徽标（诚实化）。
 * 实机验证：22 学派全分析 → 翻卦派卡「详细数据」startGua: 坎 / starDistribution 渲染
 * （截图 docs/_b2465_yang_details.png）。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { analyzeYangHouse } from '../../src/engine/fengshui/yang';

const CARDS = resolve(__dirname, '../../src/components/panels/yang/YangResultCards.tsx');

describe('B2465 阳宅学派 details 泛渲染锁', () => {
  it('锁1 引擎真相：analyzeYangHouse details 含结构化数据（非白名单中文键）', () => {
    const rep = analyzeYangHouse({
      latitude: 39.9, longitude: 116.4, degree: 185,
      sitting: '坐南向北', facing: '丙',
      schools: ['jinsuo', 'fangua', 'jiangxuankong', 'dayuanyuan'],
      moveInYear: 2015, birthYear: 1990, gender: 'female',
    } as never);
    const bySchool = new Map(rep.results.map((r) => [r.school, r]));
    const js = bySchool.get('jinsuo')?.details as Record<string, unknown>;
    expect(Array.isArray(js?.palaces)).toBe(true);
    expect((js?.sandWater24 as unknown[]).length).toBe(24);
    const fg = bySchool.get('fangua')?.details as Record<string, unknown>;
    expect(typeof fg?.startGua).toBe('string');
    expect(typeof fg?.starDistribution).toBe('object');
    const xk = bySchool.get('jiangxuankong')?.details as Record<string, unknown>;
    expect(typeof xk?.guaQiStatus).toBe('string');
    expect(typeof xk?.yiGuaChunQing).toBe('object');
  });

  it('锁2 SchoolVisualCard 泛渲染段在案（防白名单键空转回归）', () => {
    const src = readFileSync(CARDS, 'utf-8');
    expect(src).toContain('B2465');
    expect(src).toContain('详细数据');
    expect(src).toContain('skipKeys');
    expect(src).toContain("'error', 'notes'");
    expect(src).toContain('slice(0, 6)');
    expect(src).toContain('slice(0, 4)');
  });

  it('锁3 ResultCard sourceVerification 徽标（诚实化标注上屏）', () => {
    const src = readFileSync(CARDS, 'utf-8');
    expect(src).toContain('result.sourceVerification');
    expect(src).toContain('古籍原文核验');
    expect(src).toContain('推演标注');
  });
});
