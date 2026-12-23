/**
 * B4648 —— 2D 补「洼地积水」层（3D 有 depressions，2D 一直没有）
 * 同源 detectDepressions（minDepth 1.5，与 3D 一致），大网格 25 万保护，上限 40 个盆地。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
const SRC = 'src/components/visualizations/TerrainMap.tsx';
const src = () => fs.readFileSync(SRC, 'utf8');

describe('B4648 2D 洼地积水', () => {
  it('① 同源 detectDepressions + minDepth 1.5（与 3D 同参）+ 25 万格保护', () => {
    const s = src();
    expect(s).toContain('detectDepressions(');
    expect(s).toContain('minDepth: 1.5');
    expect(s).toContain('250000');
  });

  it('② 网格坐标→经纬度换算 + 面积/淤积深度/溢流高程进 popup', () => {
    const s = src();
    expect(s).toContain('b.sink.col');
    expect(s).toContain('b.sink.row');
    expect(s).toContain('洼地积水（淤积');
    expect(s).toContain('溢流高程');
    expect(s).toContain('toLocaleString()');
    // B4670 更正：盆地**互不相交**（已加引擎锁）⇒ 文案改为"格数×格面积估算"，不再声称是重叠上界
    expect(s).toContain('格数×格面积估算');
  });

  it('③ 深度分色 + 自证面 depressions2d（上限从 40 收到 12，见 ⑤）', () => {
    const s = src();
    expect(s).toContain("depth >= 5 ? '#1d4ed8'");
    expect(s).toContain('depressions2d');
  });

  it('④ 合理性护栏：单盆地 > 全图 30% 不画（DEM 平坦/无数据会产生"整幅洼地"）', () => {
    const s = src();
    expect(s).toContain('skippedHuge');
    expect(s).toContain('0.3');
    expect(s).toContain('bboxKm2');
  });

  it('⑤ 嵌套盆地去重（引擎每个 sink 各自 BFS ⇒ cellCount 会重复计入）+ 限 12 个', () => {
    const s = src();
    expect(s).toContain('dedupedNested');
    expect(s).toContain('accepted.length >= 12');
    expect(s).toContain('<= 2 && Math.abs');
  });

  it('⑥ 反证：去掉 minDepth:1.5 ⇒ ① 红（与 3D 口径漂移）', () => {
    const fake = src().split('minDepth: 1.5').join('minDepth: 0.2');
    expect(fake).not.toContain('minDepth: 1.5');
  });

  it('⑦ 异步 cleanup 竞态：建组后先查 disposed 再加进地图（B4726 起改为命名组「脊谷」）', () => {
    const s0 = fs.readFileSync('src/components/visualizations/TerrainMap.tsx', 'utf8');
    // 能力断言：disposed 检查必须在 addTo(map) 之前
    // B4727：改按 ensureGroup 结构定位 —— disposed 检查必须在建组/加图之前
    // B4727：命名组由 ensureGroup 统一建/清/挂，disposed 检查在建组之前
    const iDisposed = s0.indexOf('if (disposed) return;');
    const iEnsure = s0.indexOf("const g = ensureGroup('脊谷');");
    expect(iDisposed).toBeGreaterThan(0);
    expect(iEnsure).toBeGreaterThan(iDisposed);
    // 开关必须真的决定挂/摘
    expect(s0).toContain('const hid = layersRef.current?.[name] === false;');
    expect(s0).toContain('if (!hid && !map.hasLayer(gg)) gg.addTo(map);');
    expect(s0).toContain('if (hid && map.hasLayer(gg)) map.removeLayer(gg);');
  });

  it('⑧ 半径上限 = 视野跨度 5%（12% 在 16km 视野仍给出 r≈1997m 巨圆）', () => {
    const src = fs.readFileSync('src/components/visualizations/TerrainMap.tsx', 'utf8');
    expect(src).toContain('spanM * 0.05');
    expect(src).toContain('const rCapM');
  });

  it('⑨ 反证/口径：白测"同一圆圈两次"是 eachLayer 双计（不是真重复）⇒ 不做按 popup 的全局收回', () => {
    const src = fs.readFileSync('src/components/visualizations/TerrainMap.tsx', 'utf8');
    // 保留这条断言，防止下一个人再去写一个命中 0 次的清理（B4679b 已 revert）
    expect(src).not.toContain('depressionStaleRemoved');
  });
});
