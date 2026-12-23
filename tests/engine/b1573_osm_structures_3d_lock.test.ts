/**
 * B1573 锁：OSM 桥/塔/铁路 3D 落图（数据完整性⑥——寻龙点穴优化 3.1 抓取后此前仅透传
 * details.osmBridges/osmTowers/osmRailways 而 3D 与前端零消费的前端显示遗漏）。
 * - 塔（尖射/逼压/电磁/风煞源）= 红色警示柱 + 标注「🗼」；
 * - 桥（截气跨断）= 青色（#00bfff）跨线 + 标注「🌉」；
 * - 铁路（重罚路）= 深灰虚线；全挂 roads 图层（随道路开关隐藏）、renderOrder=1（B1571 spec②）。
 * 附带登记：osmStructures 全链（引擎 config → buildOsmStructures → YinTerrain3DScene props
 * → YinMapView 数据面接线）。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const ROOT = join(__dirname, '../..');
// B2498：readFileSync 后统一 CRLF→LF 归一（工作副本行尾随 git touch 漂移，正则锚点 \n 需稳定）
const norm = (p: string) => readFileSync(join(ROOT, p), 'utf-8').replace(/\r\n/g, '\n');

const engineSrc = norm('src/engine/fengshui/yin/yin_terrain_3d_engine.ts');
const sceneSrc = norm('src/components/visualizations/YinTerrain3DScene.tsx');
const viewSrc = norm('src/components/panels/yin/YinMapView.tsx');

const ENGINE_STRUCTURES_RE = /private buildOsmStructures\(\): void \{[\s\S]*?\n  \}\n\n  \/\*\* R4：R2a 手动外环境特征同步入 3D（山体轮廓线/;

describe('B1573 桥/塔/铁路 3D 落图锁', () => {
  it('锁1 引擎：config 增 osmStructures（bridges/towers/railways 三要素）', () => {
    expect(engineSrc).toContain('osmStructures?:');
    expect(engineSrc).toContain('buildOsmStructures');
    expect((engineSrc.match(/towers\??:/g) ?? []).length).toBeGreaterThanOrEqual(1);
    expect((engineSrc.match(/railways\??:/g) ?? []).length).toBeGreaterThanOrEqual(1);
  });

  it('锁2 引擎：塔=红色警示柱（0xef4444+emissive）+🗼标注；桥=0x00bfff 跨线+🌉标注；铁路=虚线（computeLineDistances）', () => {
    const m = engineSrc.match(ENGINE_STRUCTURES_RE);
    expect(m).toBeTruthy();
    const body = m![0];
    expect(body).toContain('0xef4444');           // 塔警示红
    expect(body).toContain('CylinderGeometry');   // 警示柱
    expect(body).toContain('🗼');                  // 塔标注
    expect(body).toContain('0x00bfff');           // 桥青色（与水系主蓝同族）
    expect(body).toContain('🌉');                  // 桥标注
    expect(body).toContain('LineDashedMaterial'); // 铁路虚线
    expect(body).toContain('computeLineDistances');
    /**
     * B4503 起上限不再是字面量 20/30：桥/铁路合并为一根 `LineSegments` 后放宽到 500，塔 300，
     * **并且必须把截断数记进 counters**（"静默截断"正是用户反馈的"线不完整"）。
     * 锁**能力**：有上限常量 + 有截断计数 + 标注数量护栏仍在（不锁具体数字）。
     */
    expect(body).toContain('TOWER_CAP');
    expect(body).toContain('LINE_CAP');
    expect(body).toContain('osmTowersTruncated');
    expect(body).toContain('osmBridgesTruncated');
    expect(body).toContain('osmRailwaysTruncated');
    expect(body).toMatch(/towerN < \d+/);
    expect(body).toMatch(/bridgeN\.length <= \d+|bridgePer\.length <= \d+/);
  });

  it('锁3 引擎：挂 roads 图层（随道路开关隐藏）且 renderOrder=1（B1571 spec②）；重建链同步', () => {
    const m = engineSrc.match(ENGINE_STRUCTURES_RE);
    const body = m![0];
    expect(body).toContain("this.layers.get('roads')");
    expect((body.match(/renderOrder = 1;/g) ?? []).length).toBeGreaterThanOrEqual(3);
    // constructor safeBuild + updateConfig 重建链双接入
    expect(engineSrc).toContain("this.safeBuild('structures', () => this.buildOsmStructures())");
    // B3846: 逐层计时在两者之间插了一行 mark(...)，允许可选的 mark 行后再断言相邻
    // B3846: 逐层计时在两者之间插了 mark(...) / tb = performance.now()，不再按"相邻两行"断言；
    // 改判"顺序 + 都在重建链里"，这才是这条锁真正要保护的能力。
    const iRoads = engineSrc.indexOf("this.buildRoads();");
    const iStructures = engineSrc.indexOf("this.buildOsmStructures();", iRoads);
    expect(iRoads).toBeGreaterThan(0);
    expect(iStructures).toBeGreaterThan(iRoads);
  });

  it('锁4 前端接线：Scene props 透传 config + YinMapView 从 details 组装数据面', () => {
    expect((sceneSrc.match(/osmStructures/g) ?? []).length).toBeGreaterThanOrEqual(4); // props 声明+destructure+两处 config
    expect(viewSrc).toContain('osmBridges');
    expect(viewSrc).toContain('osmTowers');
    expect(viewSrc).toContain('osmRailways');
    expect(viewSrc).toContain('osmStructures=');
  });
});
