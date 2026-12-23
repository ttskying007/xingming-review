/**
 * B4085 — 名墓基准必须**可追溯**：历史留档 + 漂移提示 + 降级标记
 *
 * B4084 的"基准漂移"是人工比对两次输出看出来的。靠记性不可靠 ⇒ 落成脚本行为：
 *  ① 每次追加 `docs/evidence/famous_tomb_baseline_history.jsonl`；
 *  ② 与同半径上一次对比，`|Δmedian| ≥ 3` 或 `<60` 例数变化 ⇒ 打印「⚠ 基准漂移」；
 *  ③ summary 必须带 `degradedCount`（OSM 不全/合成 DEM 的墓数）——
 *     实测 47 墓连跑有 **28 个降级**（撞服务端 OSM 通道冷却 120s），分数却稳定 ⇒ 降级只影响附注。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

const SRC = fs.readFileSync('scripts/audit_famous_tomb_scores.mjs', 'utf8');

describe('B4085 名墓基准可追溯', () => {
  it('锁1：历史文件路径与字段契约在位', () => {
    expect(SRC).toContain('famous_tomb_baseline_history.jsonl');
    for (const k of ['radiusKm', 'median', 'band', 'lowCount', 'vetoCount', 'degradedCount', 'cacheVersion', 'gitHead']) {
      expect(SRC).toContain(k + ':');
    }
  });

  it('锁2：漂移判据（Δmedian ≥3 / min / 否决数 / <60 例数变化，且按"同一把尺子"分类）', () => {
    /**
     * B4221 迁移（**锁能力不锁字面量**）：判据从脚本里的 `Math.abs(dMedian) >= 3` 搬进
     * `scripts/lib/tomb_baseline_rules.mjs` 的 `classifyBaselineDrift()` —— 而且补上了
     * "降级数差 ≥3 时归因为取数条件、不当判据漂移"这一层（原来的单选判据两头都会错）。
     */
    expect(SRC).toContain('classifyBaselineDrift(prev, cur)');
    expect(SRC).toContain('判据变化嫌疑');
    const RULES = fs.readFileSync('scripts/lib/tomb_baseline_rules.mjs', 'utf8');
    expect(RULES).toContain('Math.abs(dMedian) >= 3');
    expect(RULES).toContain("'judgement-suspect'");
    expect(RULES).toContain("'data-condition'");
  });

  it('锁3：降级必须显式警示（不可与完整取数直接比较）', () => {
    expect(SRC).toContain('取数降级');
    expect(SRC).toContain('不可与"取数完整"的运行直接比较');
  });

  it('锁4：只与**同半径**的上一次比（不同半径不可比）', () => {
    expect(SRC).toContain('rec.radiusKm === RADIUS_KM');
  });

  it('锁5：不许用裸 require（ESM 下会崩，B4025 闸门）', () => {
    expect(SRC).not.toContain('require(');
    expect(SRC).toContain("import { execSync } from 'node:child_process';");
  });

  it('锁6（B4086 / B4108 迁移）：自适应节流在位（间隔可配 + 等冷却 + 等待次数入档）', () => {
    expect(SRC).toContain("args.indexOf('--interval')");
    /**
     * B4108 把"等冷却"抽到共享工具（`scripts/lib/osm_cooldown.mjs`）——
     * 本脚本改 import + 用 `createCooldownTracker`，因此不再直接出现 `waitOsmCooldown`/`osmChannel`。
     * 锁**能力**：仍在等冷却、仍把等待次数入档；实现位置变了就跟到新位置。
     */
    expect(SRC).toContain("from './lib/osm_cooldown.mjs'");
    expect(SRC).toContain('createCooldownTracker');
    expect(SRC).toContain('cooldownWaits');
    const lib = fs.readFileSync('scripts/lib/osm_cooldown.mjs', 'utf8');
    expect(lib).toContain('osmChannel');
    expect(lib).toContain('waitOsmCooldown');
  });

  it('锁7：实际 history 文件结构正确（每行一个 JSON，含 at/radiusKm）', () => {
    const f = 'docs/evidence/famous_tomb_baseline_history.jsonl';
    if (!fs.existsSync(f)) return; // 尚未跑过（不判红）
    const lines = fs.readFileSync(f, 'utf8').trim().split(String.fromCharCode(10)).filter(Boolean);
    for (const ln of lines) {
      const rec = JSON.parse(ln);
      expect(typeof rec.at).toBe('string');
      expect(typeof rec.radiusKm).toBe('number');
      expect(typeof rec.median).toBe('number');
    }
  });
});
