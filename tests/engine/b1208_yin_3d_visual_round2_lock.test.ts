/**
 * B1208 永久锁：阴宅3D视觉对标二轮（用户二轮反馈五项差距）
 *  ① 水系图层默认开（「真实大河未被标识为水脉」的直接根因：water 缎带层此前默认关）
 *  ② DEM 水系二轮增强：汇水量分级宽度 + 双层光晕 + 透明度/发光提升
 *  ③ 道路二轮增亮 + 主干道名称标签
 *  ④ 水口发光圆环图标（圆形图标可点击）
 *  ⑤ 气场箭头场加密（除数 48→62；B1244 二轮再加密 62→54）+ 穴周汇聚半径扩大
 * 不破坏 B1199/B1200/B1201 既有锁定串。
 */
import { describe, it, expect } from 'vitest';

const ENGINE = require('fs').readFileSync(
  'src/engine/fengshui/yin/yin_terrain_3d_engine.ts', 'utf-8',
).replace(/\r\n/g, '\n');
const SCENE = require('fs').readFileSync(
  'src/components/visualizations/YinTerrain3DScene.tsx', 'utf-8',
).replace(/\r\n/g, '\n');

describe('B1208 源码锁（视觉对标二轮）', () => {
  it('① 水系图层默认开（根因修复）', () => {
    expect(SCENE).toContain('water: true, // B1208：默认开');
  });

  it('② DEM 水系：汇水量分级宽度 + 光晕带 + 发光/透明度提升', () => {
    /**
     * B4370（锁迁移）：原断言写死整行字面量，而 B4342 给水系缎带加了**沿路径渐变收窄**
     * （`taper = 0.55 + 0.45·sin(π(i+0.5)/(n-1))`）⇒ 字面量变了，但**判据的本意没变**：
     * 宽度必须**随汇水量/距离分级**。改为按能力断言（含 taper 仍在），不再锁整行文本。
     */
    expect(ENGINE).toMatch(/const widthM = \(0\.55 \+ 0\.85 \* Math\.min\(1, \(wf\.distance \|\| 0\) \/ maxDist\)\)/);
    expect(ENGINE).toContain('const taper = 0.55 + 0.45 * Math.sin');
    expect(ENGINE).toContain("widthM * 2.4");
    expect(ENGINE).toContain("type: 'water_halo_batch'");
    // B3785：材质表达式随「按类合并」改为 key === 'inferred'
    expect(ENGINE).toContain("emissiveIntensity: key === 'inferred' ? 0.22 : 0.35");
    expect(ENGINE).toContain('opacity: isInferred ? 0.5 : 0.72');
  });

  it('③ 道路：emissiveIntensity 0.55 + 主干道名称标签', () => {
    expect(ENGINE).toContain('emissiveIntensity: 0.55, // B1208：0.35→0.55 二轮增亮');
    expect(ENGINE).toContain("type: 'road_label'");
    expect(ENGINE).toContain('roadLabeled < 8');
  });

  it('④ 水口发光圆环图标（Torus 垫底，同 userData 可点击）', () => {
    expect(ENGINE).toContain('TorusGeometry(0.55, 0.07, 8, 32)');
    expect(ENGINE).toContain('B1208：水口发光圆环垫底');
  });

  it('⑤ 箭头场加密：主气场除数 100（B1633：42→100 修正 count 公式与 DEM 分辨率无关缺陷） + 穴周半径 0.12', () => {
    // 演进链：54（B1244 二轮）→42（B1343 密度三轮）→100（B1633 数值探针修正）；穴周半径 0.09→0.12（B2456 spec①「穴点附近 ×1.8-3.0」加密面扩容）
    expect(ENGINE).toContain('Math.sqrt(width * height) / 100'); // B1633 主气场加密
    expect(ENGINE).toContain('Math.min(width, height) * 0.12'); // B2456：穴周加密半径 9%→12%
    expect(ENGINE).toContain('Math.sqrt(width * height) / 44'); // 风向场独立网格密度（B1246 P3）
  });

  it('⑥ 不破坏既有锁定串（B1199/B1200/B1201 关键锚点仍在）', () => {
    expect(ENGINE).toContain('uQiTime');
    // B1229 演进：大河宽度 1.1→1.6（对标参考图「蓝色宽带河流必须比龙脉醒目」，登记见台账 B1229）
    expect(ENGINE).toContain("t === 'river' ? 1.7"); // B2454：B1846 实机回调大河 1.6→1.7
    // B3415：B3304 水系尺度治理后光晕倍率 3.4→2.2；锁意=光晕宽度由 widthOf('river') 派生
    expect(ENGINE).toMatch(/widthOf\('river'\) \* [0-9.]+/);
    expect(ENGINE).toContain('emissive: 0x3a4150');
    expect(ENGINE).toContain("opacity: level === 'main' ? 0.68 : level === 'branch' ? 0.4 : 0.22,");
    expect(ENGINE).toContain('let mx = dx0 * 0.55 + tx * 0.45;');
  });
});
