/** B2466 锁：未实装学派诚实占位（sanyuansanhe 三元三合派）
 *
 * 缺口（B2465 实机复核发现）：sanyuansanhe 在 FengshuiSchool 类型/types L27、
 * SCHOOL_NAMES 常量 L215、FengshuiYangPanel 默认 selectedSchools 中存在，
 * 但 ALL_PLUGINS（22 plugin）从未注册 sanyuansanhePlugin——analyzeYangHouse 对
 * PLUGIN_MAP 未命中的学派静默跳过，用户侧「流派总览 22」与默认全选 23 计数不符，
 * 且选择三元三合派无任何反馈（违反诚实化「未计算项明示」）。
 * 修复：
 * ①analyzeYangHouse 未命中 plugin 时 push 诚实占位结果（score 0、details.notImplemented
 *   +note、recommendations 明示「尚未实装计算引擎，结果不可用」）；
 * ②FengshuiYangPanel 默认 selectedSchools 移除 sanyuansanhe（类型保留供未来实装），
 *   占位守卫防其它路径静默。
 * 无据不臆造红线：不擅自实现三元三合派算法（无权威文本依据），诚实降级。
 */
import { describe, it, expect } from 'vitest';
import { analyzeYangHouse, ALL_PLUGINS } from '../../src/engine/fengshui/yang';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const PANEL = resolve(__dirname, '../../src/components/panels/FengshuiYangPanel.tsx');
const INPUT = {
  latitude: 39.9, longitude: 116.4, degree: 185,
  sitting: '坐南向北', facing: '丙',
  schools: ['fangua', 'sanyuansanhe'],
  moveInYear: 2015, birthYear: 1990, gender: 'female',
} as never;

describe('B2466 未实装学派诚实占位锁', () => {
  it('锁1 引擎：**占位分支本身**仍诚实（B4144 后 sanyuansanhe 已实装 ⇒ 改用未注册 school 验证）', () => {
    /**
     * B4145 — 该锁原本断言"`sanyuansanhe` 未注册 + 返回占位"。
     * **B4144 实装了这个流派**（并列 + 一致性 + 均值，不引入新判据）⇒ 原断言按其设计失效。
     *
     * 锁要保护的是"**未命中 plugin 时不许静默**"这条能力，而不是某个具体流派的状态。
     * 故改为：用一个**确实不存在**的 school 走同一条路径（`PLUGIN_MAP` 未命中）。
     */
    expect(ALL_PLUGINS.some((p) => p.school === 'sanyuansanhe')).toBe(true); // B4144 已实装
    const GHOST = { ...INPUT, schools: ['fangua', 'ghost_school' as never] } as never;
    const rep = analyzeYangHouse(GHOST);
    expect(rep.results).toHaveLength(2);
    const ss = rep.results.find((r) => String(r.school) === 'ghost_school');
    expect(ss, '未注册流派必须留下占位结果（不许静默跳过）').toBeTruthy();
    expect(ss!.score).toBe(0);
    const det = ss!.details as Record<string, unknown>;
    expect(det.notImplemented).toBe(true);
    expect(String(det.note)).toContain('未实装');
    expect(ss!.recommendations.join()).toContain('尚未实装');
    // 已实装学派不受影响
    const fg = rep.results.find((r) => r.school === 'fangua');
    expect(fg!.score).toBeGreaterThan(0);
  });

  /**
   * 锁2（**B4177 按能力迁移**）：
   *
   * B2466 当时的原意是「**未实装的学派不许默认选中**」——因为选中了也只会拿到"诚实占位"结果。
   * B4144 实装了 `sanyuansanhePlugin`、B4146 恢复了默认选中 ⇒ **原前提消失**，
   * 但这句 `expect(...).not.toContain("'sanyuansanhe'")` 会永远变红（B4177 跑 engine 片时抓到）。
   *
   * 迁移后的**能力**不变：默认选中的学派**必须全部已实装**（否则用户会拿到占位空结果）。
   * 这比"某个字符串不许出现"强——它对新加的学派同样有效。
   */
  it('锁2 面板默认 selectedSchools 里的学派**全部已实装**（B2466 原意的能力迁移）', async () => {
    const src = readFileSync(PANEL, 'utf-8');
    const m = src.match(/const \[selectedSchools, setSelectedSchools\] = useState<FengshuiSchool[^>]*>\(\[([\s\S]*?)\]\);/);
    expect(m).toBeTruthy();
    // 注释行不算默认值；只取字符串字面量
    const body = m![1].split(String.fromCharCode(10)).filter((l) => !l.trim().startsWith('//')).join(String.fromCharCode(10));
    const picked = [...body.matchAll(/'([a-z0-9_]+)'/g)].map((x) => x[1]);
    expect(picked.length).toBeGreaterThan(0);
    const { ALL_PLUGINS } = await import('../../src/engine/fengshui/yang');
    // B4177：插件的学派键是 `school`（不是 `id`）—— 首版写错导致 23 个全判"未实装"
    const implemented = new Set(ALL_PLUGINS.map((p: any) => p.school));
    const missing = picked.filter((id) => !implemented.has(id));
    expect(missing, `默认选中但未实装：${missing.join(',')}`).toEqual([]);
  });
});
