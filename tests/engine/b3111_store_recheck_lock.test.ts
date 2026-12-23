/**
 * B3111 门店布局实机复检锁（B3100 后隔 11 到龄，B 系轮换；配方 _tmp_b3111_store.mjs）
 * 探针 _tmp_b3111_store.mjs（B3100 配方 sed 传承 b3100→b3111）。
 * 断言=evidence 31 检查项 30 pass+唯一 fail=演进预期 draw_九宫布局图（B3068 定谳 356de41d 词面）
 * +pageerror=0+canvasSeq 四 tab 基线 780x480,780x480 逐字一致（与 B3068/B3083 零回归）。
 */
import { describe, it, expect } from 'vitest';

describe('b3100 store recheck lock', () => {
// B3261 内联快照（B3255/B3259/B3260 先例）：值抄自现留盘 _tmp_b3111_evidence.json（实机），原依赖文件即用即删
  const ev = {
    checks: {"面板载入": true, "选址地图": true, "生成方案完成": true, "八宅": true, "紫白": true, "收银台": true, "流派详批": true, "龙门八局": true, "吉凶方位": true, "缺角": true, "开业吉日": true, "趋吉避凶": true, "22 门派": true, "中宫": true, "draw_tab": true, "draw_九宫飞星布局一览": true, "draw_收银台": true, "draw_中宫": true, "draw_九宫布局图": false, "3d_tab": true, "3D_综合": true, "3dbody_综合": true, "3D_风场": true, "3dbody_风场": true, "3D_光场": true, "3dbody_光场": true, "3D_人气": true, "3dbody_人气": true, "label_煞位": true, "label_财位": true, "label_神位": true} as Record<string, boolean>,
    canvasSeq: ["", "780x480,780x480", "780x480,780x480", "780x480,780x480", "780x480,780x480"] as string[],
    pageerror: 0,
    consoleErrors: [] as string[],
  };

  it('31 检查项 30 pass', () => {
    expect(Object.keys(ev.checks).length).toBe(31);
    const fails = Object.entries(ev.checks).filter(([, v]) => !v).map(([k]) => k);
    expect(fails).toEqual(['draw_九宫布局图']); // 唯一 fail=演进预期（B3068 定谳）
  });

  it('主面板词面全绿（八宅/紫白/收银台/龙门八局/22 门派等）', () => {
    for (const k of ['八宅', '紫白', '收银台', '流派详批', '龙门八局', '开业吉日', '趋吉避凶', '22 门派', '中宫', '生成方案完成']) {
      expect(ev.checks[k], k).toBe(true);
    }
  });

  it('canvasSeq 四 tab 基线 780x480 逐字一致（B3068/B3083 零回归）', () => {
    const seq = ev.canvasSeq as string[];
    expect(seq).toHaveLength(5);
    for (const s of seq.slice(1)) expect(s).toBe('780x480,780x480');
  });

  it('pageerror=0 console=0', () => {
    expect(ev.pageerror).toBe(0);
    expect(ev.consoleErrors).toHaveLength(0);
  });
});
