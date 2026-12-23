/**
 * B1581 外煞二十四山标注·OSM 数据依赖实机复验轮（源码锚锁）
 *
 * 实机结论（playwright chromium-1208 headless，2026-10-09）：
 *  - 秦始皇陵 2 跑 + 明孝陵 1 跑：OSM 上游均不可用（1 次网络异常 + 1 次范围内空数据 + 1 次网络异常）
 *    → 外煞（塔/路冲/反弓）无载体 → 面板「⚠ 外煞与格局」区块整块隐藏（shaList/pitfalls/vetoReasons 全空 return null）
 *    → B1578 二十四山标注（·X°(X山)）无显示载体——**数据可用性阻塞，非渲染缺陷**（组件锁 b1578 已覆盖渲染链）。
 *  - 诚实化降级链实机可见：引擎 recommendations 输出「⚠ 道路/水体数据获取失败…路冲/反弓等外煞未参与评分，
 *    降级为纯 DEM 分析」+「水系数据：OSM 实测 0 · 地形推算 N（…宜实地核验）」。
 *  - 本锁固化诚实降级链源码锚，防止后续改动静默移除 OS M 失败时的外煞缺失明示。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const read = (p: string) => readFileSync(resolve(__dirname, '../..', p), 'utf-8');

describe('B1581 外煞 OSM 依赖诚实降级链锚', () => {
  it('锁1 引擎：OSM 失败时 recommendations 明示外煞未参与评分（降级诚实化）', () => {
    const src = read('src/engine/fengshui/yin/index.ts');
    expect(src).toContain('道路/水体数据获取失败');
    expect(src).toContain('外煞未参与评分');
    expect(src).toContain('降级为纯 DEM 分析');
  });

  it('锁2 面板：外煞区块在 shaList/pitfalls/vetoReasons 全空时整块隐藏（null 返回）', () => {
    const src = read('src/components/panels/yin/YinResultsPanel.tsx');
    expect(src).toContain('shaList.length === 0 && pitfalls.length === 0 && vetoReasons.length === 0');
    expect(src).toContain('⚠ 外煞与格局');
    // B1578 二十四山标注仍挂在外煞行（direction 山名 helper）
    expect(src).toContain('degToTwentyFourMountain');
  });

  it('锁3 B1578 helper 存续：二十四山反查 + 与 constants 一致性自校验未被动', () => {
    const src = read('src/engine/fengshui/yin/sha_direction_mountain.ts');
    expect(src).toContain('export function degToTwentyFourMountain');
    expect(src).toContain('TWENTY_FOUR_MOUNTAINS');
  });
});
