/**
 * B3941 — 巡检的「瓦片上游未命中」必须能行动：写明**哪一层、哪个上游**，并把明细存进证据
 *
 * 由来：B3940 之后冒烟里只剩一条真 WARN `tiles_upstream_miss 94/284（33%）`，
 * 但这条消息**无法行动** —— 不知道是 satellite 404（真实数据缺口）还是某镜像 502（通道抖动）。
 * 本批：①warn 文本带"最多层 + 上游计数"②证据里保存 `tiles` 明细（层×结果×上游），事后可复盘。
 *
 * 实测（本批 preflight）：`total 260 / upstreamMiss 0`（osm 131、topo 107、terrarium 10、satellite 12 全 ok）
 * ⇒ 当晚那 33% 是**瞬时通道抖动**，不是数据缺口；而现在这类判断有证据可查。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

const PATROL = fs.readFileSync('scripts/health_patrol.mjs', 'utf8');

describe('B3941 瓦片未命中归因', () => {
  it('锁1：warn 文本包含"最多层"与"上游计数"', () => {
    expect(PATROL).toContain('最多：${worst.name}');
    expect(PATROL).toContain('上游 ${up.map');
    // B4352：告警码改为 `tiles_upstream_fail`（旧码把"缓存miss出站成功"当失败报）
    expect(PATROL).toContain("add('warn', 'tiles_upstream_fail',");
  });

  it('锁2：证据快照保存 tiles 明细（层×结果×上游）', () => {
    expect(PATROL).toContain('...(h && h.tiles ? { tiles: h.tiles } : {})');
  });

  it('锁3：冒烟巡检证据里确实有 tiles.byLayer（不是空跑）', () => {
    const ev = 'docs/evidence/_tmp_health_patrol_smoke.json';
    if (!fs.existsSync(ev)) return; // 首次未跑冒烟时跳过（CI 里 preflight 会生成）
    const d = JSON.parse(fs.readFileSync(ev, 'utf8')) as { tiles?: { total?: number; byLayer?: Record<string, unknown> } };
    expect(d.tiles?.total).toBeGreaterThan(0);
    expect(Object.keys(d.tiles?.byLayer ?? {}).length).toBeGreaterThan(0);
  });
});
