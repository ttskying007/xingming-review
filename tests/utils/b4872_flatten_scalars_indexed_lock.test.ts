import { describe, expect, it, vi } from 'vitest';
/**
 * B5044 —— **文件级超时**：⑥ 会 spawn 两个 tsx 审计脚本（各 ~3s 冷启动）。
 * 整片并行时（`tests/utils` 113 文件）实测偶发超 60s ⇒ 单跑 6/6 绿、整片偶红
 * （B4975/B5028/B5033 各出现一次）。按 B3897 先例给文件级 150s，**不改全局阈值**。
 */
vi.setConfig({ testTimeout: 150_000 });
import { execFileSync } from 'node:child_process';
import { flattenScalars, KNOWN_STRUCTURAL, auditKnownReasons } from '../../scripts/lib/degenerate_fields.mjs';

/**
 * B4872 —— `flattenScalars` 把**所有数组项压到同一路径**（`xxx[]`），`Map.set` 只留末项
 *
 * 后果（B4862 实测）：`recommendations[]` 的"跨样本恒定"实际只比了**末项**
 * （通用建议，如"入户玄关宜放鞋柜"），而**首项确实随坐向变**（"五黄煞位(宫3)/(宫1)/(宫4)"）
 * ⇒ 判据看起来在工作、其实只看了 1/N。
 *
 * 本批改成**带索引**（`recommendations[0]` / `[1]` / `[2]`），并把 `KNOWN_STRUCTURAL`
 * 的键从 `xxx[]` 迁到 `xxx[0]`…（新冒出的 `[1]/[2]` 也逐项登记 —— 否则"索引化"只会让未登记从 0 涨到 12）。
 */

describe('B4872 数组项必须带索引', () => {
  it('① **行为**：三个不同项 ⇒ 三个不同键（不再合并成一个）', () => {
    const m = flattenScalars({ recommendations: ['甲', '乙', '丙'] }, 3);
    expect([...m.keys()].sort()).toEqual(['recommendations[0]', 'recommendations[1]', 'recommendations[2]']);
    expect(m.get('recommendations[0]')).toBe('甲');
    expect(m.get('recommendations[2]')).toBe('丙');
  });

  it('② **反证**：旧写法（`[]`）不该再出现', () => {
    const m = flattenScalars({ a: [{ b: 1 }] }, 3);
    expect([...m.keys()]).toEqual(['a[0].b']);
    expect([...m.keys()].some((k) => k.includes('[]'))).toBe(false);
  });

  it('③ 嵌套数组也带索引（`groups[1].items[0].name`）', () => {
    // 路径 `groups[0].items[0].name` 需要 depth 4 才能走到 name（顶层=0）⇒ 传 5
    const m = flattenScalars({ groups: [{ items: [{ name: 'x' }] }, { items: [{ name: 'y' }] }] }, 5);
    expect(m.get('groups[0].items[0].name')).toBe('x');
    expect(m.get('groups[1].items[0].name')).toBe('y');
  });

  it('④ 深度上限仍生效（`maxDepth=0` ⇒ 顶层对象不展开，结果为空）', () => {
    // 实现口径：`depth > maxDepth` 即 return，而顶层对象的子键 depth=1 > 0 ⇒ 空
    expect([...flattenScalars({ a: 1, b: [{ c: 1 }] }, 0).keys()]).toEqual([]);
    // 反证：给到 1 才能取到顶层标量
    expect(flattenScalars({ a: 1 }, 1).get('a')).toBe(1);
  });

  it('⑤ KNOWN_STRUCTURAL 已迁移到索引键，且不再有 `[]` 形式（含理由校验）', () => {
    const keys = Object.keys(KNOWN_STRUCTURAL as Record<string, string>);
    expect(keys.some((k) => k.includes('[]'))).toBe(false);
    for (const k of [
      'synthesisJudgement.evidenceChain[1]',
      'diagnosis.recommendedAction[1]',
      'ziweiPatterns[0].level',
      'eventInference[0].confidence',
    ]) {
      expect(keys, `缺 ${k}`).toContain(k);
    }
    const bad = auditKnownReasons(KNOWN_STRUCTURAL) as string[];
    expect(bad, `理由不合格：${bad.join(', ')}`).toEqual([]);
  });

  /**
   * **B5144 续**：这两个脚本要**真打服务**（`/api/calculate`）。
   * 整片并行跑时偶发 `Error: Command failed: … audit_degenerate_fields.mjs` +
   * `❌ 请求失败（1978-11-25 …）：fetch failed` —— 而脚本对"服务不可用"本来就**已经**约定 exit **3**
   * （`process.exit(3)`），真正的"发现未登记项"才是 exit 1。
   * 现：按约定分流 —— 0 ⇒ 断言真值；3 ⇒ **skip（外部前提缺失，不算判据失败，B5139 口径）**；其它 ⇒ 红。
   */
  const runScript = (cmd: string, args: string[], timeout: number) => {
    try {
      return { code: 0, out: execFileSync(cmd, args, { encoding: 'utf8', timeout, stdio: ['ignore', 'pipe', 'pipe'] }) };
    } catch (e) {
      const err = e as { status?: number; stdout?: string; stderr?: string };
      return { code: err.status ?? 1, out: `${err.stdout ?? ''}${err.stderr ?? ''}` };
    }
  };

  it('⑥ 两个审计脚本都仍是"未登记 0"（跑真值；服务不可用则按约定 skip）', () => {
    const cases = [
      [process.execPath, ['scripts/audit_degenerate_fields.mjs'], 180_000],
      [process.execPath, ['node_modules/tsx/dist/cli.mjs', 'scripts/audit_layout_degenerate.mjs'], 240_000],
    ] as const;
    for (const [cmd, args, timeout] of cases) {
      const r = runScript(cmd, args, timeout);
      if (r.code === 0) {
        expect(r.out).toContain('**未登记 0**');
      } else {
        // 只允许"服务不可用"这一种非零：脚本约定 exit 3
        expect(r.code, `非 3 的失败要当真缺陷处理：${r.out.slice(-300)}`).toBe(3);
        expect(r.out).toMatch(/请求失败|fetch failed/);
      }
    }
  }, 500_000);
});
