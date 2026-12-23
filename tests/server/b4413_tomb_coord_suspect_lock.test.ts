/**
 * B4413 —— **否证"名墓低分是因为坐标取错"**（探针自带坐标校验）
 *
 * 假设（B4412 结尾提出）：6 座帝陵墓位分只有 21–50，可能是坐标取在**陵门/神道**而非宝顶。
 * 验证方法：宝顶 = 封土堆 = 局部最高点 ⇒ 在坐标周围 ±200m 做 3×3 高程采样，
 * 比较"坐标高程"与"局部最高"。若坐标明显偏低（≥10m）则标记 `coordSuspect`，
 * 并**用局部最高点再评一次**作对照（**不擅自替换坐标**）。
 *
 * 实测（6 座）：
 * ```
 * 秦始皇陵  +0m@0m     ✓ 坐标即最高
 * 明长陵    +24m@200m  ⚠ 最高点处 26 分（原 24）
 * 明孝陵    +25m@200m  ⚠ 最高点处 44 分（原 21）
 * 清东陵裕陵 +40m@200m  ⚠ 最高点处 **6 分**（原 35）
 * 曲阜孔林  +6m@283m   （未达 10m 阈值）
 * 杭州岳飞墓 +0m@0m     ✓
 * ```
 * ⇒ **假设被否证**：换到局部最高点后分数**没有变好**（裕陵甚至从 35 掉到 6）。
 * 低分不来自坐标，而来自评价链本身（山顶点=陡、无水、四面受风）。
 *
 * 判据：
 *  ① 探针输出 `localHigh{centerElev,maxElev,deltaM,offsetM}` 与 `coordSuspect`；
 *  ② 可疑时**额外**给出 `centerScoreAtHigh`（对照），且**原坐标结果保留**（不许替换）；
 *  ③ 汇总含 `coordSuspects` 与 `medianCenterAtHigh`（否证要能被别人复核）；
 *  ④ 证据里三个可疑点与实测一致（长陵 −24 / 明孝陵 −25 / 裕陵 −40）——若坐标或采样口径变了，锁会提醒。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

const PROBE = fs.readFileSync('scripts/probe_b4409_tomb_center_vs_best.mjs', 'utf8');

describe('B4413 名墓坐标校验（否证坐标假设）', () => {
  it('① 探针做 3×3 采样并给出 localHigh / coordSuspect', () => {
    expect(PROBE).toContain("'/api/dem/elevation'");
    expect(PROBE).toContain('localHigh = {');
    expect(PROBE).toContain('coordSuspect');
    expect(PROBE).toContain('deltaM <= -10');
  });

  it('② 可疑时用局部最高点复评，但**保留原坐标结果**（不许替换）', () => {
    expect(PROBE).toContain('centerScoreAtHigh');
    expect(PROBE).toContain('row.centerScore = ex.totalScore');
    // 复评写的是另一个字段，不是覆盖 centerScore
    expect(PROBE).toContain('row.centerScoreAtHigh = ex2?.totalScore');
  });

  it('③ 汇总含 coordSuspects 与 medianCenterAtHigh（否证可复核）', () => {
    expect(PROBE).toContain('coordSuspects:');
    expect(PROBE).toContain('medianCenterAtHigh:');
  });

  it('④ 证据（若已存档）：可疑点与实测一致，且"最高点处"并未更好', () => {
    const f = 'docs/evidence/_tmp_b4409_tomb_center_vs_best.json';
    if (!fs.existsSync(f)) return;
    const j = JSON.parse(fs.readFileSync(f, 'utf8'));
    const suspects = j.summary?.coordSuspects ?? [];
    const names = suspects.map((s: { name: string }) => s.name);
    expect(names).toContain('明长陵');
    for (const s of suspects) expect(s.deltaM).toBeLessThanOrEqual(-10);
    /**
     * 否证判据（**按整体，不按单点**）：三个可疑点里
     *   长陵 24→26（+2）、明孝陵 21→44（+23）、裕陵 35→**6**（−29）
     * ⇒ 差值中位 ≈ +2、且**至少一个明显变差** ⇒ "坐标取错导致低分"不成立（不是系统性改善）。
     * 单点放宽（明孝陵确实变好）但整体否证；若哪天三个点**全部**大幅变好，本锁会提醒翻案。
     */
    const deltas = (j.rows ?? [])
      .filter((r: { coordSuspect?: boolean; centerScoreAtHigh?: number | null }) => r.coordSuspect && r.centerScoreAtHigh != null)
      .map((r: { centerScore?: number | null; centerScoreAtHigh: number }) => r.centerScoreAtHigh - (r.centerScore ?? 0));
    expect(deltas.length).toBeGreaterThanOrEqual(3);
    const sorted = [...deltas].sort((a, b) => a - b);
    const median = sorted[Math.floor(sorted.length / 2)];
    expect(median).toBeLessThanOrEqual(10);          // 没有系统性改善
    expect(Math.min(...deltas)).toBeLessThan(0);     // 至少一个明显更差（裕陵 −29）
  });
});
