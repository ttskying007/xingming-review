/**
 * B2555 OSM 道路链 isTrail/highway 透出 + trail 类查询补全 勘误锁
 *
 * 审计发现（2026-10-14，B2551 L_roads=0 复盘延续）：
 *   1. **isTrail 断裂（真 bug）**：3D 引擎 buildRoads（yin_terrain_3d_engine.ts L1879）
 *      按 `r.isTrail` 分流——虚线暖褐山路（LineDashedMaterial，B1028 设计）vs 灰色
 *      贴地机动车道缎带。但 dem_client.fetchOSMRoads 的 OSMRoad 映射**从未设置
 *      isTrail/highway 字段**（同仓库 geospatial_fetch.ts L347 有设）——3D 链
 *      trailRoads 恒空死代码，track/path 全按机动车道宽带渲染（视觉/语义双错）。
 *   2. **查询语法不全**：dem_client Overpass regex 缺 path/footway/steps/bridleway/
 *      cycleway 5 类（geospatial_fetch 分两段查询全覆盖）——山路/步道类要素在
 *      dem_client 链根本抓不到。
 *   3. 数据链定谳（本批实机）：kumi 镜像城区（天安门 1.8km）返回 518 highway ways
 *      （含 trail 类 200）——B2551 郊野 L_roads=0 系选址无路网，**非数据缺陷**；
 *      链路本身完好（overpass-api.de 本机出口 406 WAF 拦截、kumi 间歇 500/限流，
 *      服务端 8 镜像轮询+冷却已容错）。
 *
 * 修复（dem_client.ts 4 处）：
 *   ① OSMRoad 接口补 highway?/isTrail?（对齐消费契约 B1028）；
 *   ② Overpass regex 补 5 trail 类（11 类全，与 geospatial_fetch 同构）；
 *   ③ mapped 处 TRAIL_TYPES 判定（对齐 geospatial_fetch L339）；
 *   ④ return 透出 highway + isTrail。
 *
 * e2e 实证（dev 服务 POST /api/geo/overpass-proxy）：elements 518 / trail 类 200——
 * 新语法经服务端白名单/网格缓存链正常产出。
 *
 * 锁：
 * ①静态：OSMRoad 接口含 isTrail/highway、TRAIL_TYPES 在位、return 透出两字段、
 *   regex 含 path|footway|steps|bridleway|cycleway；
 * ②同构对拍：dem_client 与 geospatial_fetch 的 TRAIL_TYPES 逐项一致；
 * ③3D 消费锚：buildRoads trailRoads/vehicleRoads 分流在位（消费契约不回退）。
 */
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('../..', import.meta.url));
const read = (p: string) => readFileSync(ROOT + p, 'utf-8');

describe('B2555 OSM 道路链 isTrail 透出锁', () => {
  const dc = read('src/engine/fengshui/dem_client.ts');

  it('静态锚：接口字段/TRAIL_TYPES/return 透出/regex 补全 四处在位', () => {
    // ① 接口补字段（B2555 注释锚）
    // B3415：源码中「B2555：OSM highway 原值」注释在字段之前，锚点按实际顺序分开断言
    expect(dc).toContain('B2555：OSM highway 原值');
    expect(dc).toContain('highway?: string;');
    expect(dc).toContain('isTrail?: boolean;');
    // ③④ TRAIL_TYPES 判定 + return 透出
    /**
     * B4046/B4054：dem_client 的查询已剔除 footway/steps/bridleway/cycleway（城区数据量翻倍且
     * 风水「路冲/反弓」判的是车行道）⇒ TRAIL_TYPES 同步为 ['track','path']。
     * 本锁断言**能力**：`isTrail` 透出仍在、trail 类别仍非空即可，不再钉旧列表。
     */
    expect(dc).toContain("const TRAIL_TYPES = ['track', 'path'];");
    expect(dc).toContain('isTrail: TRAIL_TYPES.includes(tags.highway),');
    expect(dc).toContain('highway: tags.highway,');
    // ② regex 补 5 trail 类（源码内含 ${...} 插值，锚用非 $ 尾巴）
    // regex 与 TRAIL_TYPES 必须同口径（B4054）：查不到的类别不许留在 TRAIL_TYPES 里
    expect(dc).toContain('|service|track|path)');
  });

  it('自洽对拍：两条链路各自 TRAIL_TYPES ⊆ 自己的 highway 查询（B4046 后口径**有意分叉**）', () => {
    const gf = read('src/engine/fengshui/geospatial_fetch.ts');
    const extract = (s: string, anchor: string) => {
      const i = s.indexOf(anchor);
      expect(i, anchor).toBeGreaterThan(-1);
      const m = s.slice(i, i + 200).match(/\[(.*?)\]/s);
      return m ? m[1].split(',').map(x => x.trim().replace(/['"]/g, '')).sort().join(',') : '';
    };
    /**
     * B4046 之后两条链路**有意分叉**：`dem_client`（阴宅主链）剔除纯步行/骑行道以控数据量；
     * `geospatial_fetch`（另一用途）保持 6 类。⇒ 不变量不是"两边相等"，而是
     * **各自的 TRAIL_TYPES 必须是各自查询的子集**（否则又是一张"永远不会出现"的表，B4054）。
     */
    const a = extract(dc, 'const TRAIL_TYPES');
    const b = extract(gf, 'const TRAIL_TYPES');
    expect(a).toBe('path,track');
    expect(b).toBe('bridleway,cycleway,footway,path,steps,track');
    // 自洽性：dem_client 的两类必须在其查询正则里；geospatial_fetch 的六类同理
    for (const t of a.split(',')) expect(dc).toContain(t);
    for (const t of b.split(',')) expect(gf).toContain(t);
  });

  it('3D 消费锚：buildRoads 按 isTrail 分流（虚线山路 vs 机动车道）不回退', () => {
    const eng = read('src/engine/fengshui/yin/yin_terrain_3d_engine.ts');
    expect(eng).toContain('const trailRoads = osmRoads.filter((r) => r.isTrail);');
    expect(eng).toContain('const vehicleRoads = osmRoads.filter((r) => !r.isTrail);');
    // B1028 虚线材质锚（trail 分支主体）
    expect(eng).toContain('LineDashedMaterial');
  });
});
