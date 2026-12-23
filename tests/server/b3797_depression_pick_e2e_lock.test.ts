/**
 * B3797–B3801 — 把「洼地水面能不能点中」从"我以为"变成"有证据"
 *
 * 链条（一条比一条深）：
 *  B3796 合批后只有纯函数锁 + 源码锁，端到端证据缺失（盲点 4 个点，`pickLabels: []`）；
 *  B3797 暴露 `projectToScreen` + 盆地中心，让"点中"可执行；
 *  B3798 加 `getDepressionStats()` → 实测 `waterQuadsKept 0 / skipped 3493 / waterMeshes 0`：
 *        **这一层从来没画出来过**（不是合批造成的）；
 *  B3799 修"边缘收缩"口径（四邻全在内 → 至少 1 邻在内）：`kept 1976 / skipped 20 / meshes 3`；
 *  B3800/B3801 发现投影用的是**地表高程**而水面在**溢流水位**（差一整个盆地深度），
 *        改为按 `projectElevationAt(spillElev)` 投影 ⇒ 真实点中 → 面板「洼地积水详情」。
 *
 * 本锁固定三件事：能力接口在、探针用对了坐标系与点击通道、证据文件里确实点中了。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const ENGINE = fs.readFileSync(path.join(ROOT, 'src/engine/fengshui/yin/yin_terrain_3d_engine.ts'), 'utf8');
const PROBE = fs.readFileSync(path.join(ROOT, 'scripts/probe_b3797_depression_pick.mjs'), 'utf8');

describe('B3797–B3801 洼地拾取端到端', () => {
  it('锁1：引擎暴露自证接口（统计 / 水面屏幕点 / 盆地中心 / 通用投影）', () => {
    expect(ENGINE).toContain('getDepressionStats(): typeof this.depressionStats {');
    expect(ENGINE).toContain('getDepressionWaterScreenPoints(): Array<{ basinId: string | number; x: number; y: number; inside: boolean }> {');
    expect(ENGINE).toContain('getDepressionBasinCenters(): Array<{');
    expect(ENGINE).toContain('projectToScreen(lat: number, lng: number, liftM = 0)');
  });

  it('锁2：水面投影必须用**溢流水位**（用地表高程会差一整个盆地深度，射线打不中）', () => {
    const i = ENGINE.indexOf('getDepressionWaterScreenPoints()');
    const j = ENGINE.indexOf('getDepressionStats(): typeof this.depressionStats {');
    const body = ENGINE.slice(i, j);
    expect(body).toContain('this.projectElevationAt(p.spillElev)');
    // 探针数据里必须带 spillElev（字段声明在 private 段，这里锁"记录时写入了它"）
    expect(ENGINE).toContain('spillElev: number }> = [];');
    expect(ENGINE).toContain('spillElev: b.spillElev,');
  });

  it('锁3：边缘收缩口径＝"至少 1 个四邻在内"（旧的"四邻全在内"会把 D8 盆地 100% 丢掉）', () => {
    expect(ENGINE).toContain('const insideNeighbors = nbs.filter((n) => inBasin.has(n)).length;');
    expect(ENGINE).toContain('if (insideNeighbors === 0) { cellQuadsSkipped += 1; continue; }');
    expect(ENGINE).not.toContain('if (!nbs.every((n) => inBasin.has(n)))');
  });

  it('锁4：探针用 `renderer.domElement` 的矩形（页面上有别的 canvas），并说明为什么用 DOM 派发', () => {
    expect(PROBE).toContain('d.renderer.domElement.getBoundingClientRect()');
    expect(PROBE).not.toContain("page.locator('canvas').first().boundingBox()");
    expect(PROBE).toContain("el.dispatchEvent(new MouseEvent('click'");
    expect(PROBE).toContain('被左侧工具栏/图例浮层遮住');
  });

  it('锁5：证据文件里确实点中了（claims 与 evidence 对齐，B3748 同款）', () => {
    const p = path.join(ROOT, 'docs/evidence/_tmp_b3797_depression_pick.json');
    expect(fs.existsSync(p)).toBe(true);
    const ev = JSON.parse(fs.readFileSync(p, 'utf8')) as {
      pickedPanel: { basinId: number } | null;
      depressionStats: { waterQuadsKept: number; waterMeshes: number } | null;
      applicable: boolean;
    };
    expect(ev.applicable).toBe(true);
    expect(ev.pickedPanel).not.toBeNull();
    expect(typeof ev.pickedPanel!.basinId).toBe('number');
    // 水面确实画出来了（B3799 之后才有这个数；改回旧口径会让它变 0）
    expect(ev.depressionStats).not.toBeNull();
    expect(ev.depressionStats!.waterQuadsKept).toBeGreaterThan(0);
    expect(ev.depressionStats!.waterMeshes).toBeGreaterThan(0);
  });
});
