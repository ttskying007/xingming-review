/**
 * B1246 阴宅 3D 三轮锁定：OSM 失败语义修复 + 夸张同步重建链补全
 *
 * 用户实机反馈（B1246 清单）：
 * ① 「真实水系/道路矢量（OSM）未获取到：可能为 Overpass 请求失败或范围内无数据」——
 *    根因（P0）：dem_client.fetchOSMWaterBodies/fetchOSMRoads 失败时返回 [] 而非 null，
 *    导致 yin/index.ts 的 W15 语义（null=请求失败 / []=合法空结果）永不触发，
 *    osmFetchFailed 恒为 false，失败被静默吞为「无数据」，降级标注 coverage.degraded 失效。
 *    修复：dem_client 失败 → null（含同半径重试 1 次 + 扩半径 ×1.6 第三次尝试）；
 *    yin/index.ts 任一部件失败即标记降级并记录部件明细（osmFailDetail）；
 *    details 透出 osmDegraded/osmDegradedDetail；3D 场景警示区分「请求失败」vs「范围内无数据」。
 * ② 「粒子效果没有跟随夸张程度贴合，当夸张变化时，粒子悬空或穿地」——
 *    根因（P1）：buildRidgeValley（脊谷骨架线，Y 随夸张系数烘焙）只在引擎初始化时构建，
 *    updateTerrain 增量重建链缺失 → 夸张滑杆变化后脊谷线保持旧 Y（悬空/穿地）。
 *    修复：updateTerrain 重建链补入 buildRidgeValley。
 */
import { describe, it, expect, vi, afterEach, beforeEach } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const ROOT = resolve(__dirname, '../..');
// B3766 起 dem_client 有**通道级失败冷却**（模块级状态）——用例之间必须清，否则
// 前一个用例的失败会让后一个用例零出站（实测 b1246/b1414 因此红）
beforeEach(async () => {
  const mod = await import('../../src/engine/fengshui/dem_client');
  mod.resetOsmFailureCooldownForTest?.();
  mod.clearOsmInflightForTest?.();
});
const DEM_CLIENT = resolve(ROOT, 'src/engine/fengshui/dem_client.ts');
const YIN_INDEX = resolve(ROOT, 'src/engine/fengshui/yin/index.ts');
const ENGINE = resolve(ROOT, 'src/engine/fengshui/yin/yin_terrain_3d_engine.ts');
const SCENE = resolve(ROOT, 'src/components/visualizations/YinTerrain3DScene.tsx');
const MAPVIEW = resolve(ROOT, 'src/components/panels/yin/YinMapView.tsx');

// ── P0-①：dem_client 失败语义（null vs []）+ 重试 + 扩半径 ──

function overpassJson(elements: unknown[]): unknown {
  return { elements };
}

describe('B1246 P0: dem_client OSM 失败语义（W15 修复）', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('通道持续失败（502）→ fetchOSMWaterBodies 返回 null（区别于合法空结果）', async () => {
    const { fetchOSMWaterBodies } = await import('../../src/engine/fengshui/dem_client.js');
    const fetchMock = vi.fn(async () =>
      new Response(JSON.stringify({ error: '所有 Overpass 镜像均失败' }), { status: 502 }),
    );
    vi.stubGlobal('fetch', fetchMock);

    // 唯一坐标防 OSM_CACHE 命中
    const result = await fetchOSMWaterBodies(31.1001, 104.2001, 2000);
    expect(result).toBeNull();
    // 3 次半径尝试（原半径×2 + 扩半径×1）× postOverpassQuery 内重试 2 次 = 6 次出站
    expect(fetchMock.mock.calls.length).toBe(6);
  });

  it('Overpass 返回空 elements → 合法空结果 []（非 null，不触发降级告警）', async () => {
    const { fetchOSMRoads } = await import('../../src/engine/fengshui/dem_client.js');
    const fetchMock = vi.fn(async () =>
      new Response(JSON.stringify(overpassJson([])), { status: 200 }),
    );
    vi.stubGlobal('fetch', fetchMock);

    const result = await fetchOSMRoads(31.1002, 104.2002, 1000);
    expect(result).toEqual([]);
    expect(fetchMock.mock.calls.length).toBe(1); // 空结果不重试
  });

  it('首次失败重试成功 → 返回解析几何（重试兜底生效）', async () => {
    const { fetchOSMWaterBodies } = await import('../../src/engine/fengshui/dem_client.js');
    let call = 0;
    const fetchMock = vi.fn(async () => {
      call++;
      if (call === 1) {
        return new Response(JSON.stringify({ error: '瞬时超时' }), { status: 502 });
      }
      return new Response(JSON.stringify(overpassJson([
        {
          type: 'way',
          id: 42,
          tags: { name: '浣花溪', waterway: 'stream' },
          geometry: [
            { lat: 31.1103, lon: 104.2103 },
            { lat: 31.1113, lon: 104.2113 },
          ],
        },
      ])), { status: 200 });
    });
    vi.stubGlobal('fetch', fetchMock);

    const result = await fetchOSMWaterBodies(31.1103, 104.2103, 2000);
    expect(Array.isArray(result)).toBe(true);
    expect(result![0].name).toBe('浣花溪');
    expect(result![0].type).toBe('stream');
    expect(fetchMock.mock.calls.length).toBe(2); // 失败 1 次 + 重试 1 次成功
  });

  it('第三级尝试扩大半径（×1.6）——查询 bbox 覆盖更大范围', async () => {
    const { fetchOSMWaterBodies } = await import('../../src/engine/fengshui/dem_client.js');
    const bodies: string[] = [];
    const fetchMock = vi.fn(async (_url: string, init?: RequestInit) => {
      const body = String((init?.body as string) ?? '');
      bodies.push(body);
      return new Response(JSON.stringify({ error: '全部失败' }), { status: 502 });
    });
    vi.stubGlobal('fetch', fetchMock);

    await fetchOSMWaterBodies(31.1204, 104.2204, 2000);
    expect(bodies.length).toBe(6);
    // 提取每次尝试的 ql（JSON body），验证第三级 bbox 大于第一级
    const ql0 = JSON.parse(bodies[0]).ql as string;
    const ql4 = JSON.parse(bodies[4]).ql as string; // 第三级首次出站（尝试 3 × 内部重试第 1 次）
    const bboxOf = (ql: string): number[] => {
      const m = ql.match(/\(([-\d.]+),([-\d.]+),([-\d.]+),([-\d.]+)\)/);
      return m ? m.slice(1).map(Number) : [];
    };
    const b0 = bboxOf(ql0);
    const b4 = bboxOf(ql4);
    expect(b4[0]).toBeLessThan(b0[0]); // south 更南
    expect(b4[3]).toBeGreaterThan(b0[3]); // east 更东
  });
});

// ── P1-②：夸张变化 → 重建链补全（buildRidgeValley） ──

describe('B1246 P1: updateTerrain 重建链补全 buildRidgeValley', () => {
  it('引擎 updateTerrain 增量重建链包含 buildRidgeValley（脊谷线 Y 随夸张重烘焙）', () => {
    const src = readFileSync(ENGINE, 'utf8');
    // B3845：不再用「固定 4000 字符窗口」截取——窗口会被新增注释挤爆（本批就撞到了）。
    // 改为按两个锚点切片：方法签名 → `private terrainKey()` 之前的注释块。
    const start = src.indexOf('updateTerrain(dem: DEMGrid');
    const end = src.indexOf('/** P2-C3：地形标识');
    expect(start).toBeGreaterThan(0);
    expect(end).toBeGreaterThan(start);
    const body = src.slice(start, end);
    expect(body).toContain('this.buildRidgeValley()');
    expect(body).toContain('this.buildQiArrowField()');
    expect(body).toContain('this.buildQiParticles()');
    expect(body).toContain('this.buildHydrologyFlow()');
    expect(body).toContain('this.buildWindField()');
    // B1246 注释锚
    expect(body).toContain('B1246');
  });

  it('buildRidgeValley 为自清空重建（可安全增量重入）', () => {
    const src = readFileSync(ENGINE, 'utf8');
    const m = src.match(/private buildRidgeValley\(\): void \{[\s\S]{0,600}/);
    expect(m![0]).toContain('while (group.children.length)');
  });

  it('箭头场 shader 流动：循环行程 4~6×箭长 + 逐实例速度异质（B1246 P2；B1343 提档同步更新）', () => {
    const src = readFileSync(ENGINE, 'utf8');
    expect(src).toContain('float qiLoop = 3.2;');
    expect(src).toContain('float qiSpd = 0.9 + 0.5 * fract(aPhase * 7.31);');
    // b1199 锁定的位移行不被破坏
    expect(src).toContain('transformed.x += qiPh - qiLoop * 0.5;');
  });
});

// ── P0-②：失败状态透出链（engine → details → 场景警示分级） ──

describe('B1246 P0: 失败状态透出链（engine → details → 3D 场景分级警示）', () => {
  it('yin/index.ts 记录失败部件明细（osmFailDetail）并写入 details.osmDegraded/osmDegradedDetail', () => {
    const src = readFileSync(YIN_INDEX, 'utf8');
    expect(src).toContain('osmFailDetail');
    expect(src).toContain('osmDegraded: osmFetchFailed');
    expect(src).toContain('osmDegradedDetail');
    // W15 语义：null=失败即标记（任一部件，非「全部失败才标记」）
    expect(src).toMatch(/failedParts\.length > 0/);
  });

  it('3D 场景按 osmDegraded 分级警示：失败（红）vs 无数据（琥珀）', () => {
    const src = readFileSync(SCENE, 'utf8');
    expect(src).toContain('osmDegraded');
    expect(src).toContain('osmDegradedDetail');
    // 两种警示文案均存在
    expect(src).toContain('请求失败');
    expect(src).toContain('范围内 OSM 无水系/道路数据');
  });

  it('YinMapView 将 details.osmDegraded/osmDegradedDetail 透传至 3D 场景', () => {
    const src = readFileSync(MAPVIEW, 'utf8');
    expect(src).toContain('osmDegraded={mainResult?.details?.osmDegraded');
    expect(src).toContain('osmDegradedDetail={mainResult?.details?.osmDegradedDetail');
  });

  it('dem_client 失败路径返回 null 的三处 OSM 拉取函数签名含 | null', () => {
    const src = readFileSync(DEM_CLIENT, 'utf8');
    expect(src).toContain('Promise<OSMWaterBody[] | null>');
    expect(src).toContain('Promise<OSMRoad[] | null>');
    expect(src).toContain('Promise<OSMBridgeTowerResult | null>');
    // 重试实现锚
    expect(src).toContain('postOverpassAttempt');
    expect(src).toContain('attemptRadii');
  });
});
