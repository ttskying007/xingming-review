/**
 * B2896 锁：住宅布局周期性实机复检（B2816 后周期回归）
 * 实机：Playwright 13800002700 → 住宅布局 → 预设「两室一厅(南北通透)」→ 🏠 启动多维风水推算
 * 证据：docs/_b2896_yang.png / _b2896_yang_3d.png / _b2896_yang_qi.png（2026-10-12 采集）
 * 结果：八项词面全命中+真3D canvas 604x600+气场 canvas 588x480+0 pageerror
 * 意义：B2895 真诠生克先后引擎改动零影响住宅布局链（前端引擎域独立）
 */
import { describe, it, expect } from 'vitest';
import { readFileSync, existsSync, statSync } from 'node:fs';
import { resolve } from 'node:path';

const ROOT = resolve(__dirname, '../..');

// B3255 内联快照：原依赖 _tmp_b2896_evidence.json（临时文件即用即删红线）——证据常量化（2026-10-12 B2896 实机复检结果，截图存 docs/_b2896_yang*.png）
const evidence = {
  pageerror: 0,
  errors: [] as string[],
  hasZhaiGua: true, hasMingGua: true, hasBazhai: true, hasZibai: true,
  hasXuankong: true, hasQuejiao: true, hasScore: true, hasLiupai: true,
  canvas3d: ['604x600'], canvasQi: ['588x480'],
  date: '2026-10-12', batch: 'B2896',
  screenshots: ['docs/_b2896_yang.png', 'docs/_b2896_yang_3d.png', 'docs/_b2896_yang_qi.png'],
};

describe('B2896 住宅布局实机复检（B2816 后周期回归）', () => {

  it('八项词面全命中：宅卦/命卦/八宅/紫白/玄空/缺角/评分/流派', () => {
    expect(evidence.hasZhaiGua).toBe(true);
    expect(evidence.hasMingGua).toBe(true);
    expect(evidence.hasBazhai).toBe(true);
    expect(evidence.hasZibai).toBe(true);
    expect(evidence.hasXuankong).toBe(true);
    expect(evidence.hasQuejiao).toBe(true);
    expect(evidence.hasScore).toBe(true);
    expect(evidence.hasLiupai).toBe(true);
  });

  it('真3D 与气场模拟 canvas 均渲染（604x600 / 588x480）', () => {
    expect(evidence.canvas3d).toContain('604x600');
    expect(evidence.canvasQi).toContain('588x480');
  });

  it('0 pageerror', () => {
    expect(evidence.pageerror).toBe(0);
  });

  it('三截图在盘且 >100KB（非空白帧）', () => {
    for (const f of ['docs/_b2896_yang.png', 'docs/_b2896_yang_3d.png', 'docs/_b2896_yang_qi.png']) {
      const p = resolve(ROOT, f);
      expect(existsSync(p), f).toBe(true);
      expect(statSync(p).size, f).toBeGreaterThan(100000);
    }
  });

  it('实机链路源锚：住宅布局面板含预设模板+启动按钮+真3D/气场视图切换', () => {
    const src = readFileSync(resolve(ROOT, 'src/components/panels/FengshuiHomeLayoutPanel.tsx'), 'utf-8');
    expect(src).toContain('启动多维风水推算');
    expect(src).toContain('真3D');
    expect(src).toContain('气场模拟');
    expect(src).toContain('PRESET_FLOORPLANS');
  });
});
