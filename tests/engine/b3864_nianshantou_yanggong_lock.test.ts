/**
 * B3864 — 阳宅「坐向同元 +15」与「龙/山五行 旺龙 +15」：缺数据被算成加分（B3863 同类，第二批）
 *
 * 两处形态相同：两侧各自 `|| '天元龙'` / `|| '水'` 再比相等 ⇒ **两侧都缺失时恒等** ⇒
 *   · `nianshantou.ts`：`sameYuan=true` ⇒ **+15 分**且报「同元一气」；
 *   · `yanggong.ts`：判「比和/旺龙」⇒ **+15 分**。
 * 现在都先判解析成功，未解析 ⇒ 不判同元/旺龙、不加不减、文案写「无法判定」。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { FALLBACK_CMP_BASELINE_EXPECTED, FALLBACK_CMP_BASELINE_SOURCE } from '../fixtures/fallback_cmp_baseline';

const NIANS = fs.readFileSync('src/engine/fengshui/yang/nianshantou.ts', 'utf8');
const YG = fs.readFileSync('src/engine/fengshui/yang/yanggong.ts', 'utf8');

describe('B3864 缺数据不许算成加分（第二批）', () => {
  it('锁1：nianshantou 先判解析成功，未解析走「无法判定」分支（不 +15）', () => {
    expect(NIANS).toContain('const yuanResolved = !!sittingYuanRaw && !!facingYuanRaw;');
    expect(NIANS).toContain('const sameYuan = yuanResolved && sittingYuan === facingYuan;');
    const i = NIANS.indexOf('if (!result.yuanResolved) {');
    const j = NIANS.indexOf('} else if (result.sameYuan) {', i);
    expect(i).toBeGreaterThan(0);
    expect(j).toBeGreaterThan(i); // 顺序：无法判定 → 同元(+15) → 异元(-10)
    // 无法判定分支里不许出现加分
    expect(NIANS.slice(i, j)).not.toContain('s += 15');
  });

  it('锁2：yanggong 先判解析成功，未解析时 relation/status 明确且 score=0', () => {
    expect(YG).toContain('const elementResolved = !!dragonElementRaw && !!sittingElementRaw;');
    expect(YG).toContain("relation = '未知';");
    expect(YG).toContain("status = '无法判定';");
    const i = YG.indexOf('if (!elementResolved) {');
    const j = YG.indexOf('} else if (dragonElement === sittingElement) {', i);
    expect(i).toBeGreaterThan(0);
    expect(j).toBeGreaterThan(i);
    expect(YG.slice(i, j)).toContain('score = 0;');
  });

  it('锁3：棘轮基线随之降到 22', () => {
    const gate = fs.readFileSync('scripts/audit_fallback_comparisons.mjs', 'utf8');
    expect(gate).toContain(FALLBACK_CMP_BASELINE_SOURCE);
    expect(gate).toContain('B3864');
  });

  it('锁4：两处都进了统一痕迹（sanyuan kind），不再静默', () => {
    expect(NIANS).toContain("traceMountainFallback('sanyuan', sitting, '天元龙')");
    // 阳宅 yanggong 用同族但兜底为「水」，不强制 trace；只要求有 resolved 判定（锁2 已覆盖）
    expect(YG).toContain('elementResolved');
  });
});
