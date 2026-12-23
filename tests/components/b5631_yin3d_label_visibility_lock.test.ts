/**
 * B5631 —— 用户反馈「阴宅寻龙视图里很多元素不显示 / 不可见」
 *
 * 实测（秦始皇陵，默认设置，1920×1080）：
 *  - 23 个 3D 图层里 **10 个默认关**（罗盘×2/龙气/过峡/气场/穴场热力/风场/径流热力/气场箭头/形家），
 *    而底部图例把这些颜色**照旧彩色列出** ⇒ "图例上有、画面没有"；
 *  - 18 个 Sprite 标签里 **9 个被近距聚合隐藏**（0.09 NDC），而 2D 早已有「标签去重」开关
 *    （B4754：关掉可看全部标签）—— **3D 读了 `layers` 却从不使用这个键**；
 *  - 图层入口是 23 个 emoji + `title`（必须逐个悬停），且"默认关"没有任何标注。
 *
 * 本锁：①引擎认 `labelDedupe`（false ⇒ 全显）并把隐藏数进自证面；
 * ②场景与 2D「标注去重」同源（构造 + 运行时同步 + 面板回写）；③图例逐条绑定图层并压暗关闭层；
 * ④具名图层面板存在（全开/默认/默认关标注、每个 LAYER_CONFIG 都有开关）。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

const ENGINE = 'src/engine/fengshui/yin/yin_terrain_3d_engine.ts';
const SCENE = 'src/components/visualizations/YinTerrain3DScene.tsx';
const MAPVIEW = 'src/components/panels/yin/YinMapView.tsx';

describe('B5631 3D 元素可见性', () => {
  it('① 引擎：labelDedupe=false ⇒ 全部标签常显；隐藏数进自证面', () => {
    const e = fs.readFileSync(ENGINE, 'utf8');
    expect(e).toContain('labelDedupe?: boolean');
    expect(e).toContain("if (this.config.labelDedupe === false)");
    // 全显分支必须把 visible 打开（不是"少隐藏一点"）
    expect(e).toMatch(/labelDedupe === false\) \{\s*\/\/[\s\S]{0,200}?item\.sprite\.visible = true/);
    for (const k of ['labelsTotal', 'labelsHiddenFar', 'labelsHiddenCollision', 'labelsVisible']) {
      expect(e, `缺计数 ${k}`).toContain(k);
    }
    // 缺省=去重（既有观感不变）
    expect(e).toContain('labelDedupe: config.labelDedupe ?? true');
    // 运行时切换要立刻重算（否则要等满 15 帧）
    expect(e).toContain('setLabelDedupe(');
    expect(e).toMatch(/this\.labelLodTick = 14/);
  });

  it('② 场景：与 2D「标注去重」同源（构造 / 同步 / 回写）', () => {
    const s = fs.readFileSync(SCENE, 'utf8');
    expect(s).toContain("labelDedupe: layers?.['标注去重'] !== false");
    expect(s).toContain("engineRef.current.setLabelDedupe(layers['标注去重'] !== false)");
    expect(s).toContain('onToggleLabelDedupe');
    const m = fs.readFileSync(MAPVIEW, 'utf8');
    expect(m).toContain("onToggleLabelDedupe={(v) => toggleLayer('标注去重', v)}");
  });

  it('③ 图例：每条都绑定一个真实图层，且关闭时压暗（图例不等于"已显示"）', () => {
    const s = fs.readFileSync(SCENE, 'utf8');
    const block = s.slice(s.indexOf('const LEGEND_ITEMS'), s.indexOf('type ViewPreset', s.indexOf('const LEGEND_ITEMS')));
    const labels = [...block.matchAll(/label: '([^']+)'/g)].map((m) => m[1]);
    const layers = [...block.matchAll(/layer: '([^']+)'/g)].map((m) => m[1]);
    expect(labels.length).toBeGreaterThanOrEqual(20);       // 旧图例 22 条不许缩水
    expect(layers.length).toBe(labels.length);              // 逐条绑定
    // B4674/B4745/B4737 的关键条目仍在
    for (const l of ['主龙', '水系', '桥梁(截气/渡水)', '山脊骨架', '山谷骨架', '洼地积水', '形家圆环(球檐/蝉翼砂等)', '流动尾迹(水/风)', '龙格未定', '朝案未检出']) {
      expect(labels).toContain(l);
    }
    // 绑定值必须真的存在于 LAYER_CONFIG（防"图例绑到不存在的层"⇒ 永远压暗或永远亮）
    const cfgBlock = s.slice(s.indexOf('const LAYER_CONFIG'), s.indexOf('type ViewPreset', s.indexOf('const LAYER_CONFIG')));
    const cfgIds = new Set([...cfgBlock.matchAll(/id: '([A-Za-z]+)'/g)].map((m) => m[1]));
    for (const l of new Set(layers)) expect(cfgIds, `图例绑到不存在的图层 ${l}`).toContain(l);
    expect(s).toContain('opacity-35');
    expect(s).toContain('灰=该层已关');
  });

  it('③b 本场景浮层必须避开面板插槽（否则图层开关被面板整块盖住，点不到）', () => {
    /**
     * 实测：阴宅面板「数据输入」是 `OverlaySlot slot="top-left"`（宽 280 / 收起 36，zIndex 1000），
     * 3D 工具栏原来是 `absolute top-3 left-3`（无 z-index）⇒ **整块被盖**：
     * Playwright 点 ☰ 被 `<button role="combobox">` 拦截（pointer-events），真实用户点不到。
     */
    const s = fs.readFileSync(SCENE, 'utf8');
    // 插槽是模板拼接查询：`[data-overlay-slot="${slotName}"]`
    expect(s).toContain('data-overlay-slot="${slotName}"');
    expect(s).toContain("'top-left'");
    expect(s).toContain("'top-right'");
    expect(s).toContain('uiInset');
    expect(s).toContain('data-testid="yin3d-toolbar"');
    // 反证：工具栏/图例不许再写死 left-3（写死就等于"必定被盖"）
    expect(s).not.toMatch(/className="absolute top-3 left-3 flex flex-col items-start/);
    expect(s).not.toMatch(/className="absolute bottom-3 left-3 bg-gray-900\/75/);
    // 让位量必须夹紧（否则宽屏/收起态会把浮层推到屏幕外）
    expect(s).toContain('Math.min(380');
    expect(s).toContain('Math.min(420');
  });

  it('③c 探针证据里有"有对象但看不见"的可查面（标签计数 + 每层 visibility）', () => {
    /**
     * `probe_yin3d_layer_stats.mjs` 原来只记 `emptyIntended`（对象数=0），
     * **看不见但有对象**的层永远不在证据里。现在补 `visibility`（每层 shown/total）与
     * `counters.labelsHidden{Collision,Far}` —— 用户说"标签怎么少了"时能直接对照。
     */
    /**
     * B5680：发布快照排除 `docs/evidence/` ⇒ 干净 clone 里该文件不存在（复审实测 ENOENT）。
     * 本机优先读探针新证据；副本没有时读**已跟踪的冻结夹具**（同一探针输出、结构断言不变）。
     */
    const evPath = fs.existsSync('docs/evidence/_tmp_b3802_layer_stats.json')
      ? 'docs/evidence/_tmp_b3802_layer_stats.json'
      : 'tests/fixtures/b5631_layer_stats.json';
    const ev = JSON.parse(fs.readFileSync(evPath, 'utf8')) as {
      visibility?: Record<string, { total: number; shown: number }>;
      stats?: { counters?: Record<string, number> };
    };
    expect(ev.visibility, '证据缺 visibility（探针没更新？）').toBeTruthy();
    expect(Object.keys(ev.visibility ?? {}).length).toBeGreaterThanOrEqual(10);
    const c = ev.stats?.counters ?? {};
    expect(c.labelsTotal).toBeGreaterThan(0);
    expect(typeof c.labelsHiddenCollision).toBe('number');
    expect(typeof c.labelsVisible).toBe('number');
  });

  it('④ 具名图层面板：全开/默认/默认关标注 + 每个图层都有开关', () => {
    const s = fs.readFileSync(SCENE, 'utf8');
    expect(s).toContain('yin3d-layer-panel');
    expect(s).toContain('yin3d-layer-all-on');
    expect(s).toContain('yin3d-layer-default');
    expect(s).toContain('默认关');
    // 默认表与 LAYER_CONFIG 必须一致（多一个/少一个都会被这条抓到）
    const dStart = s.indexOf('const DEFAULT_LAYER_VISIBILITY');
    const defaults = s.slice(dStart, s.indexOf('\n};', dStart));
    const keys = new Set([...defaults.matchAll(/^\s{2}([A-Za-z]+): (true|false),/gm)].map((m) => m[1]));
    const cfgBlock = s.slice(s.indexOf('const LAYER_CONFIG'), s.indexOf('type ViewPreset', s.indexOf('const LAYER_CONFIG')));
    for (const id of [...cfgBlock.matchAll(/id: '([A-Za-z]+)'/g)].map((m) => m[1])) {
      expect(keys, `图层 ${id} 没有默认值`).toContain(id);
    }
    // "默认关"不是一个两个：实测 10 个（这条防止有人把默认全改开而不说明——那时应当同步改本锁）
    const offCount = [...defaults.matchAll(/^\s{2}[A-Za-z]+: false,/gm)].length;
    expect(offCount).toBeGreaterThanOrEqual(8);
  });
});
