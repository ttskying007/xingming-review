/**
 * B1197 永久锁：寻龙 3D 视图工具栏一列化（用户反馈「按钮排列已经乱了，需要优化成一列」）
 *
 * 改动：YinTerrain3DScene.tsx 顶部工具栏外层容器 flex gap-2 flex-wrap（横排散乱）
 *   → flex flex-col items-start gap-1.5 max-w-[320px] max-h-[calc(100%-90px)] overflow-y-auto pr-1
 *   （纵向一列堆叠，分组内横排保留；限宽防遮挡画布，限高+滚动防小屏溢出）
 * 源码锁范式（B1026 族）。
 */
import { describe, it, expect } from 'vitest';

const SCENE = require('fs').readFileSync(
  'src/components/visualizations/YinTerrain3DScene.tsx', 'utf-8',
);

describe('B1197 工具栏一列化布局锁', () => {
  it('① 外层容器为纵向一列（flex-col + items-start），不再是横排 wrap', () => {
    expect(SCENE).toContain('flex flex-col items-start gap-1.5 max-w-[320px]');
    // 旧横排容器已消失
    expect(SCENE).not.toContain('absolute top-3 left-3 flex gap-2 flex-wrap');
  });

  it('② 限高+滚动（防小屏一列溢出屏幕）', () => {
    expect(SCENE).toContain('max-h-[calc(100%-90px)]');
    expect(SCENE).toContain('overflow-y-auto');
  });

  it('③ 功能分组全保留（视角/卫星/正射/雨情/风情/水法/图层/罗盘/线宽/夸张）', () => {
    for (const anchor of [
      "id: 'dragonTrace'",           // 视角预设（寻龙）
      'toggleSatellite',              // 卫星贴图
      'handleOrthoFile',              // 正射导入
      'rainScenarioId',               // 降雨情景
      'windScenarioId',               // 风场情景
      'waterMethodSummary.hasData',   // 水法四步卡
      'LAYER_CONFIG.map',             // 图层开关
      "compassStyle === 'professional'", // 罗盘样式
      'dragonLineScale',              // 线宽滑块
      'exagDisplay ?? 1',             // 夸张滑块
    ]) {
      expect(SCENE).toContain(anchor);
    }
  });
});
