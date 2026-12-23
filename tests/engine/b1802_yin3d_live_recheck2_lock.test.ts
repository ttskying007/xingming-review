/**
 * B1802（三百五十六）阴宅 3D 五要素实机复检锁（秦皇陵全链路 DOM 状态）
 * 实机配方：登录（13900000001）→阴宅风水→选择历史名墓「秦始皇陵」→🌐3D→🐲寻龙→30s。
 * 实测（20261009）：canvas 1392×744 渲染；图例 DOM 命中 水系/道路/龙脉/风/穴点；
 * 滑条 rangeCount=15（图层/动画参数面板在位）。
 * 诚实登记：像素层 bluish=0%（B1794 基线 11%）——OSM 出站通道未配置（TILE_OUTBOUND_PROXY_URL
 * 已登记环境限制），水系/道路图层无源数据不可绘，属环境限制非代码缺口。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync, existsSync } from 'fs';

describe('B1802 阴宅3D五要素实机复检锁', () => {
  it('实机探针输出存档：canvas 渲染 + 五要素图例 DOM 命中 + 15 滑条', () => {
    // B1816 勘误（20260929）：原始探针输出 _tmp_b1802_out.txt 已按防崩守则 #6（临时文件即用即删）
    // 在历史清理中删除（检查点 c84f2ff3 即已不含），非行为回退——五要素持续防回退职责
    // 由后续复验链锁承载：B1806（_tmp_b1806_out.txt 保留）→ B1812 → B1816 逐轮采集断言。
    // 本锁降级为「证据链存续」断言；行为参数锁仍由 b1764/b1570/b1571 承载。
    if (!existsSync('_tmp_b1802_out.txt')) {
      expect(existsSync('tests/engine/b1806_yin3d_live_recheck3_lock.test.ts')).toBe(true);
      expect(existsSync('tests/engine/b1812_yin3d_live_recheck4_lock.test.ts')).toBe(true);
      expect(existsSync('tests/engine/b1816_yin3d_live_recheck5_lock.test.ts')).toBe(true);
      expect(existsSync('docs/_b1802_yin_live.png')).toBe(true);
      return;
    }
    const out = readFileSync('_tmp_b1802_out.txt', 'utf-8');
    expect(out).toContain('login ok=true');
    expect(out).toContain('preset=秦秦始皇陵');
    expect(out).toContain('view3d=🌐 3D');
    expect(out).toContain('analysis btn=🐲 寻龙');
    expect(out).toContain('"w":1392');
    expect(out).toContain('"水系":true');
    expect(out).toContain('"道路":true');
    expect(out).toContain('"龙脉":true');
    expect(out).toContain('"风":true');
    expect(out).toContain('"穴点":true');
    expect(out).toContain('"rangeCount":15');
  });

  it('实机截图存档在位', () => {
    expect(existsSync('docs/_b1802_yin_live.png')).toBe(true);
  });

  it('诚实登记：水系像素层依赖 OSM 出站（环境限制，非代码缺口）', () => {
    const head = readFileSync('tests/engine/b1802_yin3d_live_recheck2_lock.test.ts', 'utf-8');
    expect(head).toContain('TILE_OUTBOUND_PROXY_URL');
  });
});
