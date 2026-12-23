/**
 * B1578 阴宅外煞方位二十四山标注锁。
 *
 * 背景（目标⑥数据完整性/前端显示可读性）：引擎 modern_sha 塔煞/桥煞/路冲等 shaDetected
 * 已含 direction（0-360° 裸度数）+distance+语证 basis，面板「⚠ 外煞与格局」区块也已显示
 * （b_viz 修复），但方位显示为裸度数（如 ·217°），用户无法直觉对应罗盘方位。
 * 本批：
 *  1. 引擎新 helper degToTwentyFourMountain（sha_direction_mountain.ts）——唯一反查源，
 *     与 constants.MOUNTAIN_DEGREES 一致性自校验（漂移返回 null 诚实降级）；
 *  2. YinResultsPanel 外煞行 ·217° → ·217°(未山) 二十四山标注。
 * 注意：TWENTY_FOUR_MOUNTAINS 数组起点为壬（345°）非子（0°），反查索引 +1 偏移——锁 2 固化。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { degToTwentyFourMountain } from '../../src/engine/fengshui/yin/sha_direction_mountain';
import { MOUNTAIN_DEGREES, TWENTY_FOUR_MOUNTAINS } from '../../src/engine/fengshui/constants';

const PANEL = readFileSync(resolve(__dirname, '../../src/components/panels/yin/YinResultsPanel.tsx'), 'utf-8');

describe('B1578 外煞方位二十四山标注锁', () => {
  it('锁1 helper：山之中线正中反查（0=子/15=癸/180=午/90=卯/270=酉/345=壬）', () => {
    expect(degToTwentyFourMountain(0)).toBe('子');
    expect(degToTwentyFourMountain(15)).toBe('癸');
    expect(degToTwentyFourMountain(180)).toBe('午');
    expect(degToTwentyFourMountain(90)).toBe('卯');
    expect(degToTwentyFourMountain(270)).toBe('酉');
    expect(degToTwentyFourMountain(345)).toBe('壬');
  });

  it('锁2 helper：边界与诚实降级（±7.5° 山界/NaN→null/越界归一）', () => {
    expect(degToTwentyFourMountain(352.4)).toBe('壬'); // 子山区间 [352.5,7.5) 之外归壬
    expect(degToTwentyFourMountain(7.4)).toBe('子');
    expect(degToTwentyFourMountain(217)).toBe('未'); // 未区间 [202.5,217.5)
    expect(degToTwentyFourMountain(NaN)).toBeNull();
    expect(degToTwentyFourMountain(-15)).toBe('壬'); // 负角归一：-15° ≡ 345°=壬
  });

  it('锁3 helper 与 constants 两表全量一致性：24 山逐一度数反查等于山名', () => {
    for (const [name, deg] of Object.entries(MOUNTAIN_DEGREES)) {
      expect(degToTwentyFourMountain(deg)).toBe(name);
      expect(TWENTY_FOUR_MOUNTAINS).toContain(name as (typeof TWENTY_FOUR_MOUNTAINS)[number]);
    }
  });

  it('锁4 面板 wiring：外煞行调用 degToTwentyFourMountain，裸度数标注升级为 二十四山', () => {
    expect(PANEL).toContain("import { degToTwentyFourMountain } from '../../../engine/fengshui/yin/sha_direction_mountain'");
    // B5475：`s.direction !== undefined` 放行 null/NaN ⇒ 先 Number.isFinite(Number(...))
    expect(PANEL).toMatch(/degToTwentyFourMountain\(Number\(s\.direction\)\) \? `\(\$\{degToTwentyFourMountain\(Number\(s\.direction\)\)\}山\)/);
    expect(PANEL).toContain('Number.isFinite(Number(s.direction))');
    expect(PANEL).toContain('}山)');
    const renderLine = PANEL.split(String.fromCharCode(10)).find(l => l.includes('degToTwentyFourMountain(Number(s.direction))'));
    expect(renderLine).toBeDefined();
    // 同一行内两次调用：条件判断 + 山名输出，且带「山)」后缀
    expect((renderLine!.match(/degToTwentyFourMountain\(Number\(s\.direction\)\)/g) ?? []).length).toBe(2);
    expect(renderLine).toContain('山)');
  });
});
