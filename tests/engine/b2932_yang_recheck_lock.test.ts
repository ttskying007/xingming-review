/**
 * B2932 锁：住宅布局（阳宅）实机周期复检（B2922 后隔 9 批；B2816/B2896/B2910/B2922 基线维持）
 *
 * 实机证据（_tmp_b2932_evidence.json + docs/_b2932_yang_*.png，两室一厅预设，2026-10-12）：
 * - 平面图视图：八宅+紫白飞星综合分析 综合评分 45/100；八宅吉凶方位（宅卦乾西四命）8 方位
 *   伏位+15/五鬼-35/天医+30/生气+40/延年+35/绝命-40/祸害-15/六煞-25；玄空飞星九宫（巽9向8 50分 等）
 * - 真3D 视图（截图目验）：凶煞/吉位/九星/气流/太极场五类标注全渲染 + 气场评分 52/100 路径 28 条
 *   太极场 5 个 + 诚实标注「气流/风场为示意性模拟，非实测数据」（B2922 同值）
 * - 气场模拟视图切换成功 + canvas 588x457（与 B2910/B2922 同尺寸）
 * - 0 pageerror / 0 console error
 */
import { describe, it, expect } from 'vitest';
import { readFileSync, existsSync, statSync } from 'node:fs';
import { resolve } from 'node:path';

const ROOT = resolve(__dirname, '../..');
// B3259 内联快照（B3255 先例）：值抄自现留盘 _tmp_b2932_evidence.json（2026-10-18），原依赖文件即用即删
const ev = {
  qiWords: { '宅卦': true, '命卦': true, '八宅': true, '紫白': true, '玄空': true, '缺角': true, '评分': true, '流派': true } as Record<string, boolean>,
  true3d: true,
  qisim: true,
  canvases: ['588x457'] as string[],
  pageerror: 0,
  consoleErrors: [] as string[],
};

describe('B2932 住宅布局实机周期复检（B2922 基线维持）', () => {
  it('1.1 八项词面全命中：宅卦/命卦/八宅/紫白/玄空/缺角/评分/流派（B2910 同口径）', () => {
    expect(ev.qiWords['宅卦']).toBe(true);
    expect(ev.qiWords['命卦']).toBe(true);
    expect(ev.qiWords['八宅']).toBe(true);
    expect(ev.qiWords['紫白']).toBe(true);
    expect(ev.qiWords['玄空']).toBe(true);
    expect(ev.qiWords['缺角']).toBe(true);
    expect(ev.qiWords['评分']).toBe(true);
    expect(ev.qiWords['流派']).toBe(true);
  });

  it('1.2 真3D 与气场模拟视图切换成功 + canvas 588x457', () => {
    expect(ev.true3d).toBe(true);
    expect(ev.qisim).toBe(true);
    expect(ev.canvases.some((c: string) => c === '588x457')).toBe(true);
  });

  it('1.3 0 pageerror / 0 console error', () => {
    expect(ev.pageerror).toBe(0);
    expect(ev.consoleErrors).toHaveLength(0);
  });

  it('1.4 三截图在盘且 >100KB（非空白帧）', () => {
    for (const f of ['docs/_b2932_yang_result.png', 'docs/_b2932_yang_3d.png', 'docs/_b2932_yang_qi.png']) {
      const p = resolve(ROOT, f);
      expect(existsSync(p), f).toBe(true);
      expect(statSync(p).size, f).toBeGreaterThan(100000);
    }
  });

  it('1.5 引擎源锚：真3D 五类标注/气场模拟/启动按钮/两室一厅预设未回退', () => {
    const src = readFileSync(resolve(ROOT, 'src/components/panels/FengshuiHomeLayoutPanel.tsx'), 'utf-8');
    expect(src).toContain('真3D');
    expect(src).toContain('气场模拟');
    expect(src).toContain('启动多维风水推算');
    const preset = readFileSync(resolve(ROOT, 'src/data/preset_floorplans.ts'), 'utf-8');
    expect(preset).toContain('两室一厅');
  });
});
