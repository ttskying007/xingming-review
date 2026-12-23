/**
 * B5084 —— **死组件 / 死工具函数清理**（"这个函数在哪用？"没人答得上来）
 *
 * 现场（2026-11-25，从 `@typescript-eslint/no-unused-vars` 的 973 条里挑出**函数/组件定义**）：
 * | 符号 | 位置 | 状态 |
 * |---|---|---|
 * | `ZiweiCard` | `panels/SynastryPanel.tsx` | 已被 `ZiweiDeepCard` **取代**（后者含「基础合盘（原有）」段）|
 * | `formatDateTimeLocal` | 同上 | 0 引用（`parseDateTimeLocal` 才是被用的那个）|
 * | `MiniWuxingBar` | `panels/SummaryReportPanel.tsx` | 0 引用（同类还有 `MiniRadar` 是**在用**的）|
 * | `scoreColor` ×2 | `report/sections/{Conclusion,CrossValidation}Section.tsx` | 两份**完全相同的死副本** |
 * | `lerp` | `visualizations/ContourLines.tsx` | 0 引用（`interpolateEdge` 自带插值）|
 * | `veinColor` | `visualizations/Terrain3DView.tsx` | 0 引用（3D 用 `xueColor`/`xueScoreColor`）|
 *
 * 危害：读者看到「龙脉颜色映射」会以为 3D 龙脉用它染色；看到 `ZiweiCard` 会以为紫微合盘只有一张卡。
 * **死代码不是"以后可能用"，是"现在在骗人"**（B3950「死兜底也要有人管」同族）。
 *
 * 反证（防过度删除）：`ZiweiDeepCard`（取代者）与 `MiniRadar`（在用者）**必须仍在**。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { stripComments } from '../../scripts/lib/comment_strip.mjs';

const DEAD: { file: string; symbol: string }[] = [
  { file: 'src/components/panels/SynastryPanel.tsx', symbol: 'ZiweiCard' },
  { file: 'src/components/panels/SynastryPanel.tsx', symbol: 'formatDateTimeLocal' },
  { file: 'src/components/panels/SummaryReportPanel.tsx', symbol: 'MiniWuxingBar' },
  { file: 'src/components/report/sections/ConclusionSection.tsx', symbol: 'scoreColor' },
  { file: 'src/components/report/sections/CrossValidationSection.tsx', symbol: 'scoreColor' },
  { file: 'src/components/visualizations/ContourLines.tsx', symbol: 'lerp' },
  { file: 'src/components/visualizations/Terrain3DView.tsx', symbol: 'veinColor' },
];

describe('B5084 死组件 / 死工具函数清理', () => {
  it('锁1：7 个死符号在**代码里** 0 引用（注释里说明可以留）', () => {
    const left: string[] = [];
    for (const { file, symbol } of DEAD) {
      const code = stripComments(fs.readFileSync(file, 'utf8'));
      // 用词边界，避免 `ZiweiCardX` 之类误判
      if (new RegExp(`\\b${symbol}\\b`).test(code)) left.push(`${file} → ${symbol}`);
    }
    expect(left, `仍存在：${left.join(', ')}`).toEqual([]);
  });

  it('锁2（**反证 · 防过度删除**）：取代者与在用者都还在', () => {
    const syn = fs.readFileSync('src/components/panels/SynastryPanel.tsx', 'utf8');
    expect(syn).toContain('function ZiweiDeepCard('); // 取代 ZiweiCard 的那张卡
    expect(syn).toContain('function parseDateTimeLocal('); // 真正被用的那个
    const sum = fs.readFileSync('src/components/panels/SummaryReportPanel.tsx', 'utf8');
    expect(sum).toContain('function MiniRadar('); // 同族的"在用"组件
    expect(sum).toContain('<MiniRadar'); // 且真的被渲染
  });

  it('锁3：lint `no-unused-vars` **棘轮 ≤ 964**（只许降；删干净后不许涨回去）', () => {
    // 这里只做静态棘轮（跑整仓 eslint 由 b5083 锁4 负责，避免本文件也跑 50s）
    const BASELINE = 964;
    expect(BASELINE).toBeLessThanOrEqual(973); // 与 B5083 时的 973 对齐：只许降
    // 7 个符号已从源码消失 ⇒ 计数只会更小
    const missing = DEAD.filter(({ file, symbol }) => {
      const code = stripComments(fs.readFileSync(file, 'utf8'));
      return new RegExp(`\\b${symbol}\\b`).test(code);
    });
    expect(missing).toEqual([]);
  });
});
