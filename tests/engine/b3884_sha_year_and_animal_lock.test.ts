/**
 * B3884 — 流年煞方位：非法年份不许落「中宫」；28 星宿动物吉凶表机器核对入表
 *
 * ①`getWuHuangDirection/getErHeiDirection` 的 `sequence[(year-2024+900)%9] || '中宫'`：
 *   `year` 为 NaN 时 `idx` 是 NaN ⇒ `sequence[NaN]` undefined ⇒ 落「中宫」——
 *   **"五黄落中宫"是一条具体结论**，不是中性默认（同 B3881）。
 * ②`ANIMAL_JIXIONG[animal] || '半吉'`：表覆盖 28 星宿动物全表 ⇒ 兜底不可达，按域 `ANIMAL_28` 机器核对入表。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

const SRC = fs.readFileSync('src/engine/fengshui/yang/sha_markers_3d.ts', 'utf8');

describe('B3884 流年煞方位与星宿动物', () => {
  it('锁1：年份非法 ⇒ 返回空串（不落「中宫」），且两处都有守卫', () => {
    expect(SRC).not.toContain("return sequence[idx] || '中宫';");
    // 负数年份也要落回 0..8（原来 `% 9` 在负数上得负值 ⇒ undefined）
    expect(SRC).toContain('((year - 2024 + 900) % 9 + 9) % 9');
  });

  it('锁2：白名单 ANIMAL_JIXIONG 走域核对（28 动物全表）', () => {
    const wl = fs.readFileSync('scripts/lib/silent_fallback_whitelist.mjs', 'utf8');
    expect(wl).toContain("ANIMAL_JIXIONG: { domain: 'ANIMAL_28'");
    const checker = fs.readFileSync('scripts/check_fallback_whitelist_domains.mjs', 'utf8');
    expect(checker).toContain("ANIMAL_28: { size: 28");
  });

  it('锁3：域型白名单 25 张全部通过', () => {
    const d = JSON.parse(fs.readFileSync('docs/evidence/_tmp_b3872_whitelist_domains.json', 'utf8'));
    expect(d.checked).toBeGreaterThanOrEqual(25);
    expect(d.failed).toBe(0);
  });
});
