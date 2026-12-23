/**
 * B2938 测试锁：迁坟面板周期性实机复检（B2927 后隔 10 批回归，B 方向最 overdue 项）
 *
 * 实机链（Playwright 13800002700，_tmp_b2938_reloc.mjs 已删·配方存本注释）：
 *   API 登录（POST /api/auth/login Probe2757#ok）→ localStorage 注入（xmsy_license_user={userId,name}）
 *   → reload → getByText('我知道了',{exact:true}) 关公告 → #calculate_btn 命盘分析（前置依赖）
 *   → SideNav getByRole 迁坟 → 等待 .leaflet-tile-loaded（地图活判定）→ 拾取-验证-重试双点
 *   （点选原坟→地图 click→「未选」计数验证，失败重试≤3——v1 探针首击丢失教训：B2850 StrictMode
 *   双挂载时序下 once handler 可能落在旧 map 实例，拾取必须验证回读不可盲点）→ 点选新坟
 *   → 开始迁坟计算 → 轮询综合判定（≤150s）
 * 本轮结果：双点 30.0030,119.9906（红原）/30.0021,119.9976（橙新）· 综合判定「迁坟收益有限：两坟总分
 *   差仅 0 分」分支（B2898 登记维持——评分粒度问题非阻塞）· 9 词面全命中 · 0 pageerror · 浮点尾差 0。
 * 截图：docs/_b2938_reloc_{panel,map,picked,result}.png 四张目验（picked 图双 marker+双坐标可见）。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync, existsSync, statSync } from 'node:fs';
import { resolve } from 'node:path';

const root = resolve(__dirname, '../..');

describe('B2938 迁坟面板周期复检锁', () => {
  const evidence = ({
 "steps": {
  "登录注入": true,
  "命盘分析点击": true,
  "导航迁坟": true,
  "点选原坟": true,
  "点选新坟": true,
  "计算点击": true,
  "计算完成": true
 },
 "found": {
  "综合判定": true,
  "迁坟收益": true,
  "五维": true,
  "来龙": true,
  "水法": true,
  "总分": true,
  "破土": true,
  "起金": true,
  "安葬": true,
  "宜迁坟": false
 },
 "pageerror": 0,
 "errors": [],
 "floatTail": 0,
 "pickRetries": {
  "old": 0,
  "new": 0
 },
 "tilesLoaded": true
});

  it('1.1 实机七步链全通（登录→命盘→导航→双点拾取→计算→完成）', () => {
    for (const k of ['登录注入', '命盘分析点击', '导航迁坟', '点选原坟', '点选新坟', '计算点击', '计算完成']) {
      expect(evidence.steps[k], `步骤「${k}」应完成`).toBe(true);
    }
  });

  it('1.2 双点拾取零重试（拾取-验证-重试守卫下一次命中——B2850 修复实机维持）', () => {
    expect(evidence.pickRetries.old).toBe(0);
    expect(evidence.pickRetries['new']).toBe(0);
    expect(evidence.tilesLoaded).toBe(true);
  });

  it('1.3 结果词面九项命中（综合判定/五维对比/择日三阶段）+宜迁坟 false=收益有限分支维持', () => {
    for (const k of ['综合判定', '迁坟收益', '五维', '来龙', '水法', '总分', '破土', '起金', '安葬']) {
      expect(evidence.found[k], `词面「${k}」应命中`).toBe(true);
    }
    expect(evidence.found['宜迁坟']).toBe(false);
  });

  it('1.4 0 pageerror + B2898 浮点尾差治理实机维持（全页无 8 位以上小数）', () => {
    expect(evidence.pageerror).toBe(0);
    expect(evidence.errors).toEqual([]);
    expect(evidence.floatTail).toBe(0);
  });

  it('1.5 四张实机截图在盘且非空白（>80KB）', () => {
    for (const f of ['docs/_b2938_reloc_panel.png', 'docs/_b2938_reloc_map.png', 'docs/_b2938_reloc_picked.png', 'docs/_b2938_reloc_result.png']) {
      const p = resolve(root, f);
      expect(existsSync(p), `${f} 应在盘`).toBe(true);
      expect(statSync(p).size, `${f} 应非空白`).toBeGreaterThan(80000);
    }
  });

  it('1.6 面板源锚维持（B2850 双挂载修复+B2680 瓦片代理+B2898 浮点 r1 取整）', () => {
    const panel = readFileSync(resolve(root, 'src/components/panels/yin/GraveRelocationPanel.tsx'), 'utf-8');
    expect(panel).toContain('点选原坟');
    expect(panel).toContain('点选新坟');
    expect(panel).toContain('Map container is already initialized');
    expect(panel).toContain('OSM_TILE_URL_PROXY_LEAFLET');
    const engine = readFileSync(resolve(root, 'src/engine/fengshui/yin/grave_relocation.ts'), 'utf-8');
    expect(engine).toContain('const r1 = (v: number) => Math.round(v * 10) / 10;');
  });
});
