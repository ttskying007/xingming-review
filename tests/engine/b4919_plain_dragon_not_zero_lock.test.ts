import { describe, expect, it } from 'vitest';
import fs from 'node:fs';

/**
 * B4919 —— 台账 L66392「开封平原**龙脉 0 条**」**已过期**（B3385/B3392 的兜底已生效）
 *
 * 台账原文（2026-10 登记）：「开封平原手动分析得 `龙脉 0 条`……这与用户『平原也要能寻龙』的预期有差距，
 * 列为下一批候选（平原零脉兜底 + 平洋龙法联动）」。
 *
 * **实测（2026-11-23，2km / DEM 133×133@25m / 落差 22.6m）**：
 * ```
 * veins 6（main ×1 + branch ×5）｜ terrainType flat ｜ water 7 ｜ bestPoints 5
 * plainDragon null / plainFallback null   ← 没走兜底：本来就有 6 条脉
 * ```
 * ⇒ **"平原零脉"已经不成立**（微地形高点辅助脉生效）⇒ **真缺陷已闭环，台账条目需要更正**。
 *
 * 本锁只用**基线文件**（不连网、不跑引擎），防止"结论悄悄过期"（B4426 口径）。
 */

const BASELINE = 'tests/fixtures/b4919_plain_dragon_baseline.json';

describe('B4919 平原龙脉不再是 0', () => {
  it('① 基线文件存在且结构自洽', () => {
    const j = JSON.parse(fs.readFileSync(BASELINE, 'utf8'));
    expect(j.input.latitude).toBeCloseTo(34.797, 3);
    expect(j.dem.width).toBe(133);
    expect(j.observed.veins).toBeGreaterThan(0);
    expect(j.observed.main).toBeGreaterThanOrEqual(1);
    expect(j.observed.main + j.observed.branch).toBe(j.observed.veins);
  });

  it('② **核心判据**：`veins > 0`（台账的"0 条"已过期）', () => {
    const j = JSON.parse(fs.readFileSync(BASELINE, 'utf8'));
    expect(j.observed.veins, '平原仍 0 条 ⇒ 兜底失效，台账结论复活').toBeGreaterThan(0);
  });

  it('③ 地形判定是 `flat`（证明"走的是平原路径"，不是碰巧有山）', () => {
    const j = JSON.parse(fs.readFileSync(BASELINE, 'utf8'));
    expect(j.observed.terrainType).toBe('flat');
    // 落差 22.6m / 2km ⇒ 确实是平原（山地会是数百米）
    expect(j.dem.reliefM).toBeLessThan(50);
  });

  it('④ 台账 L66392 的「0 条」条目已带更正标注（B4917 口径）', () => {
    const s = fs.readFileSync('docs/问题发现台账.md', 'utf8');
    /**
     * B5089b —— 判据从「文件里**第一次**出现这句话」改成「**B3384 那个条目**里必须有更正」。
     * 原因：这句话会被别的条目**引用**（B5070 贴了工具原始输出、B5088 又引用了那一段），
     * 而 `indexOf` 只取第一次 ⇒ 量到的是别人的段落，结论随机。
     * 这正是 B3838「锁位置 vs 锁能力」的老坑：**先定位条目，再在条目内断言**。
     */
    /**
     * B5098b —— 必须**行首锚定**：`## 七百七十三 · B3384` 这个字符串也被别的条目**引用**过
     * （B5089b 的说明里就写着"先定位 `## 七百七十三 · B3384` 条目"），
     * 裸 `indexOf` 会命中那段引用 ⇒ 量到的是别人的段落（本坑第三次：B5089b / B5088 / 本条）。
     */
    const heading = /^## 七百七十三 · B3384/m.exec(s);
    expect(heading, 'B3384 条目标题不见了').toBeTruthy();
    const head = (heading as RegExpExecArray).index;
    expect(head, 'B3384 条目不见了').toBeGreaterThan(0);
    // B5089b：换行符别写字面量（heredoc 会吃掉转义）⇒ 用 String.fromCharCode(10)
    const nextHead = s.indexOf(String.fromCharCode(10) + '## ', head + 3);
    expect(head).toBeGreaterThan(0);
    const entry = s.slice(head, nextHead > 0 ? nextHead : s.length);
    expect(entry).toContain('开封平原手动分析得');
    expect(entry).toContain('B4919');
  });

  /**
   * ⑤ B5070 —— **幽灵待办**：台账原句写着「**登记未修**，需单独批次」，
   * 而 `audit_ledger_todos` 只认「登记未修」这个字面（`scripts/lib/ledger_todo_rules.mjs`）
   * ⇒ 它每次巡检都把**已闭环的 B4919** 报成 `actionable 1`（B4920「关键词不等于结论」同族）。
   * 处置：台账改成「原记『需单独批次』→ B4919 已实测闭环」⇒ 分诊回到 **actionable 0**。
   * 本锁同时保证：**更正说明不能被删掉**（删了分诊就会重新把它当待办）。
   */
  it('⑤ 该条目不再被分诊成 `actionable`（「登记未修」已降级）', () => {
    const s = fs.readFileSync('docs/问题发现台账.md', 'utf8');
    // 用**唯一子串**定位（`开封平原手动分析得` 在台账里出现多次：引用/汇总/本条目）
    const i = s.indexOf('原记「需单独批次」');
    expect(i).toBeGreaterThan(0);
    const lineStart = s.lastIndexOf(String.fromCharCode(10), i) + 1;
    const lineEnd = s.indexOf(String.fromCharCode(10), i);
    const line = s.slice(lineStart, lineEnd < 0 ? s.length : lineEnd);
    expect(line).not.toContain('登记未修');
    expect(line).toContain('B4919 已实测闭环');
  });
});
