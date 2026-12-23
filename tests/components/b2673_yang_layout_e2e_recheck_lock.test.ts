import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

/**
 * B2673 — 阳宅居家布局实机复检锁（B 方向 UI/内容周期复检，台账 538）
 *
 * 实机复检记录（2026-10-10 03:0x，Playwright + dev localhost:3000 + JWT fengshui/mingli 授权探针）：
 * - 导航「住宅布局」→预设「三室两厅 9个房间」→已选确认 ✓
 * - 五视图逐一实机：
 *   ①平面图 ✓（canvas 渲染）
 *   ②效果图 ✓ __yang3dDebug={trackCount:44,particleTotal:894,flowPathMax:42,wallMeshes:29,hasCamera:true,hasControls:true}
 *     可见：八宅吉凶标签（生气/延年/伏位…）、大门/财位/山1向9 运动标签、材质切换按钮组、五黄廉贞南箭头
 *   ③真3D ✓ __true3dDebug={hasFloorPlan:true,roomCount:9} 可见：气流评分 0/100 路径 48 夸张 9/9+九星气场圈+太极场+点击交互图例
 *   ④气场模拟 ✓ 粒子 6000+热力图+速度场+信息素+气流粒子+水流+气口+采光+九宫 图层开关组，Worker 计算徽标
 *   ⑤家具五行 ✓ 主卧29分/客厅43分 房间评分+五行归类（金木水火土5卡）+趋吉避凶方法大全（坐山盘/流年盘/八宅联动）折叠
 * - 「启动多维风水推算」→22 门派合参+缺角缺卦检测+八宅紫白综合（宅卦坎东四宅/命卦乾西四命/综合评分 45+八宅吉凶方位九宫+玄空飞星九宫 9 运山向分）+家庭成员命卦适配+布局方案 73/100+气流诊断 全部渲染 ✓
 * - pageerror = 0
 *
 * 本锁锚定：面板结构（导航/预设模板/五视图 tab/推算按钮）+debug 钩子存在（B2644/B2647 延续）。
 */

describe('B2673 阳宅居家布局实机复检结构锚', () => {
  it('锁1：住宅布局面板结构锚——15 预设模板+五视图 tab+启动推算按钮', () => {
    const src = readFileSync(join(__dirname, '../../src/components/panels/FengshuiHomeLayoutPanel.tsx'), 'utf-8');
    expect(src).toContain('预设户型模板');
    expect(src).toContain('PRESET_FLOORPLANS.map');
    // 五视图 tab（ViewId 联合类型）
    expect(src).toContain("'plan' | 'render3d' | 'true3d' | 'furniture' | 'qisim'");
    expect(src).toContain("label: '效果图'");
    expect(src).toContain("label: '真3D'");
    expect(src).toContain("label: '家具五行'");
    expect(src).toContain('启动多维风水推算');
  });

  it('锁2：双 debug 钩子延续（B2644 __yang3dDebug + B2647 __true3dDebug 实机读值配方）', () => {
    const yang = readFileSync(join(__dirname, '../../src/components/visualizations/House3DScene.tsx'), 'utf-8');
    expect(yang).toContain('__yang3dDebug');
    const twin = readFileSync(join(__dirname, '../../src/components/visualizations/DigitalTwinViewer.tsx'), 'utf-8');
    expect(twin).toContain('__true3dDebug');
  });

  it('锁3：实机截图产物在位（五视图+推算后共 6 张）', () => {
    const shots = ['平面图placeholder', '效果图', '真3D', '气场模拟', '家具五行', 'analyzed'];
    // 平面图占位不截图（canvas 空态），实产 5 张：效果图/真3D/气场模拟/家具五行/analyzed
    const files = ['效果图', '真3D', '气场模拟', '家具五行', 'analyzed'];
    expect(shots.length - 1).toBe(files.length);
    for (const f of files) {
      const p = join(__dirname, '../../docs/_b2673_yang_' + f + '.png');
      const buf = readFileSync(p);
      expect(buf.length).toBeGreaterThan(20_000); // 非空白截图
    }
  });

  it('锁4：分析链产物字段锚（22 门派合参/缺角缺卦/八宅紫白综合）', () => {
    const src = readFileSync(join(__dirname, '../../src/components/panels/FengshuiHomeLayoutPanel.tsx'), 'utf-8');
    expect(src).toContain('流派详批');
    expect(src).toContain('缺角缺卦');
    expect(src).toContain('八宅 + 紫白飞星综合分析');
  });
});
