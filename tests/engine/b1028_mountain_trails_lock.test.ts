/**
 * B1028 永久测试：山路（OSM track/path/footway…）接入 + 分级渲染
 *
 * 由来（用户指令「精确到山路、水等」）：OSM 查询此前**仅**取
 * `motorway|trunk|primary|secondary|tertiary|residential|unclassified|service`
 * ⇒ **山区无山路可用**（寻龙时无法参考樵道/林道/步道的行度），与需求不符。
 *
 * 本批：① 查询并入 `track|path|footway|steps|bridleway|cycleway`；
 *      ② 解析侧打 `isTrail` 标记并**就近截断**（乡野步道密度极高，上限 240）；
 *      ③ 3D 渲染分级：山路＝**细虚线暖褐**（LineDashedMaterial + computeLineDistances），
 *         机动车/城镇道路＝贴地缎带；两者互斥渲染，避免重复。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

const read = (p: string) => readFileSync(new URL('../../' + p, import.meta.url), 'utf8');
const GEO = read('src/engine/fengshui/geospatial_fetch.ts');
const TYPES = read('src/engine/fengshui/osm_types.ts');
const ENGINE = read('src/engine/fengshui/yin/yin_terrain_3d_engine.ts');
const INDEX = read('src/engine/fengshui/yin/index.ts');

describe('B1028 山路接入与分级渲染', () => {
  it('OSM 查询：山路类型已并入 roads 类别', () => {
    expect(GEO).toContain('track|path|footway|steps|bridleway|cycleway');
    // 原有道路类型保留
    expect(GEO).toContain('motorway|trunk|primary|secondary|tertiary|residential|unclassified|service');
    // 注释说明动机（防未来被误删）
    expect(GEO).toContain('B1028');
  });

  it('解析侧：打 isTrail 标记 + 就近截断上限 240', () => {
    expect(GEO).toContain("const TRAIL_TYPES = ['track', 'path', 'footway', 'steps', 'bridleway', 'cycleway'];");
    expect(GEO).toContain('const isTrail = TRAIL_TYPES.includes(tags.highway);');
    expect(GEO).toContain('isTrail,');
    expect(GEO).toContain('trails.length > 240');
    expect(GEO).toContain('.sort((a, b) => a.distance - b.distance)');
    expect(GEO).toContain('.slice(0, 240)');
    // 普通道路不受截断影响（仅过滤山路）
    expect(GEO).toContain('summary.roads.filter((r) => !(r as { isTrail?: boolean }).isTrail || keep.has(r.id))');
  });

  it('类型契约：RoadFeature / GeoPolylineFeature 均可选携带 isTrail', () => {
    expect(TYPES).toContain('isTrail?: boolean;');
    expect(TYPES).toContain('B1028：是否为**山路/步道**');
    expect(ENGINE).toContain('isTrail?: boolean;');
    expect(ENGINE).toContain('highway?: string;');
  });

  it('3D 渲染：山路＝虚线（暖褐）+ 计算虚线距离；车辆道路＝缎带；两者互斥', () => {
    expect(ENGINE).toContain('const trailRoads = osmRoads.filter((r) => r.isTrail);');
    expect(ENGINE).toContain('const vehicleRoads = osmRoads.filter((r) => !r.isTrail);');
    expect(ENGINE).toContain('new THREE.LineDashedMaterial({');
    expect(ENGINE).toContain('color: 0xa16207'); // 暖褐（土路观感）
    // B3784：山路合批成 LineSegments，虚线距离改为**逐顶点 lineDistance 属性**
    // （每条线各自从 0 累计，观感与逐线 computeLineDistances 等价）
    expect(ENGINE).toContain("geo.setAttribute('lineDistance', new THREE.Float32BufferAttribute(trailDist, 1));");
    expect(ENGINE).toContain('trailDist.push(cum, cum + d);');
    // B3784：userData 标记随合批改为 *_batch（仍旧能区分山路与车行道，且带条数）
    expect(ENGINE).toContain("type: 'mountain_trail_batch'");
    // 车辆道路循环改用 vehicleRoads（否则山路重复渲染）
    // B4589 按能力迁移：上限 30 → 常量（现 1500）
    expect(ENGINE).toContain('for (const road of vehicleRoads.slice(0, ROAD_VEHICLE_MAX))');
    expect(ENGINE).not.toContain('for (const road of osmRoads.slice(0, 30))');
  });

  it('管线：OSM 道路对象**原样透传**（isTrail 不丢）', () => {
    // index.ts 直接以 roads: osmRoads 赋值，无字段重建
    expect(INDEX).toContain('roads: osmRoads,');
    // 3D 场景直接取 details.osmRoads（无映射重建）
    const mapView = read('src/components/panels/yin/YinMapView.tsx');
    expect(mapView).toContain('osmRoads={mainResult?.details?.osmRoads');
  });

  it('渲染分级逻辑自洽：山路不进入缎带分支（按标记互斥）', () => {
    // 用与实现一致的分流规则验证互斥性（纯逻辑）
    const roads = [
      { id: 'a', isTrail: true },
      { id: 'b', isTrail: false },
      { id: 'c' },
    ];
    const trails = roads.filter((r) => (r as { isTrail?: boolean }).isTrail);
    const vehicles = roads.filter((r) => !(r as { isTrail?: boolean }).isTrail);
    expect(trails.map((r) => r.id)).toEqual(['a']);
    expect(vehicles.map((r) => r.id)).toEqual(['b', 'c']);
    // 无交集、并集为全集
    expect(trails.length + vehicles.length).toBe(roads.length);
  });
});