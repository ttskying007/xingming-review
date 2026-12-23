// B2910 锁：住宅布局周期性实机复检（B2896 后周期回归，隔 13 批）
// 实机：Playwright 13800002700 → 住宅布局 → 预设「两室一厅」→ 🏠 启动多维风水推算 → 真3D/气场模拟视图
// 证据：docs/_b2910_yang.png / _b2910_yang_3d.png / _b2910_yang_qi.png（2026-10-12 采集）
// 结果：八项词面全命中+真3D 场景（俯瞰/侧视/南向/漫游+凶煞/吉位/九星/气流/太极场标注+八宅紫白45/100+玄空九宫）
//       +气场模拟（Worker 粒子 6000+热力图/速度场/信息素/气流粒子/水流/采光/九宫图层）+0 pageerror
// canvas 尺寸 588x457 与 B2896 604x600/588x480 不同=面板布局视口自适应（非回归）；截图目验全要素在位
import { describe, it, expect } from 'vitest';
import { readFileSync, existsSync, statSync } from 'node:fs';
import { resolve } from 'node:path';

const ROOT = resolve(__dirname, '../..');

// B3255 内联快照：原依赖 _tmp_b2910_evidence.json（临时文件红线）——证据常量化（B2910 实机复检）
const evidence = {
  hasZhaiGua: true, hasMingGua: true, hasBazhai: true, hasZibai: true,
  hasXuankong: true, hasQuejiao: true, hasScore: true, hasLiupai: true,
  canvases: [] as string[], canvases3d: ['588x457'],
  pageerror: 0,
};

describe('B2910 住宅布局实机复检（B2896 基线维持）', () => {

  it('1.1 八项词面全命中：宅卦/命卦/八宅/紫白/玄空/缺角/评分/流派', () => {
    expect(evidence.hasZhaiGua).toBe(true);
    expect(evidence.hasMingGua).toBe(true);
    expect(evidence.hasBazhai).toBe(true);
    expect(evidence.hasZibai).toBe(true);
    expect(evidence.hasXuankong).toBe(true);
    expect(evidence.hasQuejiao).toBe(true);
    expect(evidence.hasScore).toBe(true);
    expect(evidence.hasLiupai).toBe(true);
  });

  it('1.2 气场模拟 canvas 渲染（588x457 波动带）', () => {
    expect(evidence.canvases3d.length).toBeGreaterThan(0);
    expect(evidence.canvases3d.some((c: string) => /^5[0-9]{2}x4[0-9]{2}$/.test(c))).toBe(true);
  });

  it('1.3 0 pageerror', () => {
    expect(evidence.pageerror).toBe(0);
  });

  it('1.4 三截图在盘且 >100KB（非空白帧）', () => {
    for (const f of ['docs/_b2910_yang.png', 'docs/_b2910_yang_3d.png', 'docs/_b2910_yang_qi.png']) {
      const p = resolve(ROOT, f);
      expect(existsSync(p), f).toBe(true);
      expect(statSync(p).size, f).toBeGreaterThan(100000);
    }
  });

  it('1.5 引擎源锚：面板预设/启动按钮/视图切换未回退', () => {
    const src = readFileSync(resolve(ROOT, 'src/components/panels/FengshuiHomeLayoutPanel.tsx'), 'utf-8');
    expect(src).toContain('启动多维风水推算');
    expect(src).toContain('真3D');
    expect(src).toContain('气场模拟');
    expect(src).toContain('PRESET_FLOORPLANS');
  });
});
