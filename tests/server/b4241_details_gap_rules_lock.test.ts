/**
 * B4241 — 阴宅 details 缺口分类：**生产者清单太窄 + 简写属性不认**（该工具第 4 次校准）
 *
 * ## 现场（`npm run audit:details-gaps`，2026-11-11）
 * 报「❌ 真缺 7」：`avgDist / startDist / midDist / endDist / isConvexToXue / dragonVeinTree / yaoStars`。
 * 但前 5 个**就在 `water_method.ts` 里产出**，写法是对象字面量**简写**：
 * `details: { startDist, midDist, endDist, avgDist, isConvexToXue }`。
 * 而脚本的 `PRODUCER_PATHS` **只列了 2 个文件**（`yin/index.ts` + `xingjia_sketch.ts`）⇒ 结构性地看不见一半生产者。
 *
 * ## 处置
 * 1. 生产者改为**扫整个 `src/engine/fengshui/yin/`**；
 * 2. 判据抽到 `scripts/lib/details_gap_rules.mjs`（`makeProduced` / `classifyGaps`），可单测；
 * 3. **已登记缺口**单列（`dragonVeinTree` 面板侧纯构造 / `yaoStars` 无数据源），不混进"真缺"。
 * 修后：真缺 **0**、已登记 2、条件产出 9（那 5 个水形明细字段归位）。
 */
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { classifyGaps, makeProduced } from '../../scripts/lib/details_gap_rules.mjs';

const SCRIPT = readFileSync(new URL('../../scripts/audit_details_read_gaps.mjs', import.meta.url), 'utf8');

describe('B4241 锁1：生产者识别（显式赋值 vs 简写 vs 无关出现）', () => {
  it('`k:` 与 `k: ` 都算产出（赋值/类型声明）', () => {
    const p = makeProduced('const o = { avgDist: 12 };');
    expect(p('avgDist')).toBe(true);
  });

  it('**对象字面量简写**也算产出（这就是被误报的那 5 个）', () => {
    const src = 'return { details: { startDist, midDist, endDist, avgDist, isConvexToXue } };';
    const p = makeProduced(src);
    for (const k of ['startDist', 'midDist', 'endDist', 'avgDist', 'isConvexToXue']) {
      expect(p(k), k).toBe(true);
    }
  });

  it('反证：`const x = …` / 参数名 / 注释里的出现**不算**产出', () => {
    const src = '// avgDist 只是注释\nconst startDist = Math.sqrt(a);\nfunction f(midDist) { return midDist; }';
    const p = makeProduced(src);
    expect(p('startDist')).toBe(false);   // 赋值但不是对象成员
    expect(p('midDist')).toBe(false);     // 参数名
  });

  it('多行对象字面量也认（前 `{`/`,` + 换行 + 空格）', () => {
    const src = 'details: {\n      startDist,\n      avgDist,\n    },';
    const p = makeProduced(src);
    expect(p('startDist')).toBe(true);
    expect(p('avgDist')).toBe(true);
  });
});

describe('B4241 锁2：三档分类', () => {
  const base = { presentKeys: new Set(['terrainType']), producerSrc: 'const o = { avgDist: 1 };' };

  it('在报告里 ⇒ 不报；有条件产出 ⇒ conditional；已登记 ⇒ registered；其余 ⇒ really', () => {
    const r = classifyGaps({
      readKeys: ['terrainType', 'avgDist', 'yaoStars', 'someNewField'],
      ...base,
      knownGaps: { yaoStars: '无数据来源，已登记' },
    });
    expect(r.really).toEqual(['someNewField']);
    expect(r.conditional).toEqual(['avgDist']);
    expect(r.registered).toEqual([{ key: 'yaoStars', reason: '无数据来源，已登记' }]);
  });

  it('已登记清单里的键**不许**出现在 really（否则又会淹没真缺口）', () => {
    const r = classifyGaps({ readKeys: ['dragonVeinTree', 'yaoStars'], ...base });
    expect(r.really).toEqual([]);
    expect(r.registered.map((x) => x.key)).toEqual(['dragonVeinTree', 'yaoStars']);
    for (const x of r.registered) expect(x.reason.length).toBeGreaterThan(8); // 必须写清理由
  });
});

describe('B4241 锁3：脚本接线（扫整个 yin 引擎目录 + 用共享判据）', () => {
  it('生产者按目录扫描，不再只列两个文件', () => {
    expect(SCRIPT).toContain("const PRODUCER_DIRS = ['src/engine/fengshui/yin'];");
    expect(SCRIPT).toContain('walkDir');
    expect(SCRIPT).not.toContain("const PRODUCER_PATHS = [\n  'src/engine/fengshui/yin/index.ts',");
  });

  it('本地判据已抽走（避免"脚本里再长出一份"）', () => {
    expect(SCRIPT).toContain("await import('./lib/details_gap_rules.mjs')");
    expect(SCRIPT).toContain('classifyGaps({');
    expect(SCRIPT).not.toContain('const shorthandRe = (k) =>');
  });
});
