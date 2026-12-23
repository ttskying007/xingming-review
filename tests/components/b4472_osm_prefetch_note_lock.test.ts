/**
 * B4472 —— 缓存数据要**自曝年龄**（B4463 的 OSM 预取缓存最多 24h）
 *
 * 由来：B4463 让浏览器把水系/道路/桥塔预取结果缓存 24h（同地块重复分析省 8–24s）。
 * 但缓存里的 OSM 数据可能是**昨天**的：新增道路会改变「路冲/反弓」结论，
 * 而界面上原本没有任何地方告诉用户"这份地图要素来自缓存"。
 * 与 B4086（降级要说清后果）/B4197（缺数据三态）/B4444（可信度自曝）同一条线：**来源与新鲜度必须可见**。
 *
 * 判据：
 *  ① 文案生成：idb 命中 ⇒ 含"本机缓存"+ 年龄；network ⇒ **null**（实时数据不打扰用户）；
 *  ② 年龄格式化：<1 分钟 / N 分钟 / N 小时（一位小数），非法输入不抛（返回空串）；
 *  ③ 接线：hook 在命中 idb 时写 `{source:'idb', ageMs}`、merged 出网时写 `{source:'network'}`；
 *     面板两处（精简卡 + 完整卡）都渲染 `data-testid="yin_osm_prefetch_note"`；
 *  ④ **反证**：实时取数（network / undefined）时**不渲染**提示节点（常显提示等于没有信息量，B4212）。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { describeAge, describeOsmPrefetchNote } from '../../src/components/panels/yin/osm_prefetch_note';

const HOOK = fs.readFileSync('src/components/panels/yin/useYinAnalysis.ts', 'utf8');
const PANEL = fs.readFileSync('src/components/panels/yin/YinResultsPanel.tsx', 'utf8');
const YIN = fs.readFileSync('src/components/panels/FengshuiYinPanel.tsx', 'utf8');

describe('B4472 OSM 预取缓存年龄自曝', () => {
  it('① idb 命中给说明；实时取数返回 null', () => {
    const note = describeOsmPrefetchNote({ source: 'idb', ageMs: 2.5 * 3600_000 })!;
    expect(note).toContain('本机缓存');
    expect(note).toContain('2.5 小时');
    expect(note).toContain('路冲/反弓');
    expect(note).toContain('24 小时');
    expect(describeOsmPrefetchNote({ source: 'network' })).toBeNull();
    expect(describeOsmPrefetchNote(null)).toBeNull();
    expect(describeOsmPrefetchNote(undefined)).toBeNull();
  });

  it('② 年龄格式化（含非法输入不抛）', () => {
    expect(describeAge(30_000)).toBe('不到 1 分钟');
    expect(describeAge(12 * 60_000)).toBe('12 分钟');
    expect(describeAge(3.5 * 3600_000)).toBe('3.5 小时');
    expect(describeAge(Number.NaN)).toBe('');
    expect(describeAge(-1)).toBe('');
    // 缺 ageMs 时文案不出现"约 前获取"这种断句
    const note = describeOsmPrefetchNote({ source: 'idb' })!;
    expect(note).not.toContain('约 前');
  });

  it('③ 接线：hook 写来源、面板两处渲染', () => {
    expect(HOOK).toContain("setOsmPrefetchInfo({ source: 'idb', ageMs: hit.ageMs })");
    expect(HOOK).toContain("setOsmPrefetchInfo({ source: 'network' })");
    expect(HOOK).toContain('osmPrefetchInfo,');
    expect(YIN).toContain('describeOsmPrefetchNote(osmPrefetchInfo)');
    expect(PANEL).toContain('osmPrefetchNote?: string | null;');
    expect((PANEL.match(/data-testid="yin_osm_prefetch_note"/g) ?? []).length).toBe(2);
  });

  it('④ 反证：提示必须是条件渲染（network/undefined 不显示）', () => {
    // 两处都必须是 `{osmPrefetchNote && (` 形式，不许无条件渲染
    expect((PANEL.match(/\{osmPrefetchNote && \(/g) ?? []).length).toBe(2);
    // 每处提示节点都必须在 `{osmPrefetchNote && (` 之后出现（顺序反证：不许出现"无条件渲染"的节点）
    const iCond = PANEL.indexOf('{osmPrefetchNote && (');
    const iNode = PANEL.indexOf('data-testid="yin_osm_prefetch_note"');
    expect(iCond).toBeGreaterThan(0);
    expect(iNode).toBeGreaterThan(iCond);
  });
});
