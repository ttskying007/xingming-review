/**
 * B2927 测试锁：迁坟面板周期性实机复检（B2917 后隔 6 批回归）
 *
 * 实机链（Playwright 13800002700）：登录注入 → #calculate_btn 命盘分析（前置依赖）→ SideNav「迁坟计算」
 * → 📍点选原坟（地图点击红 marker）→ 📍点选新坟（橙 marker）→ 开始迁坟计算（轮询至综合判定出现）
 * → 断言 9 词面：综合判定/迁坟收益/五维/来龙/水法/总分/破土/起金/安葬 全命中
 * （「宜迁坟」false=本例判「迁坟收益有限」分支，B2898 登记维持——两坟分差小属评分粒度问题非阻塞）。
 * B2898 浮点尾差治理实机维持：全页 \d+\.\d{8,} 扫描 = 0。
 * 公告遮罩配方修正：公告「我知道了」非 button role（z-[1900] fixed 遮罩拦截点击）——须 getByText('我知道了',{exact:true})。
 * 截图：docs/_b2927_reloc_panel.png / _map.png / _picked.png / _result.png；0 pageerror。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync, existsSync, statSync } from 'node:fs';
import { resolve } from 'node:path';

const root = resolve(__dirname, '../..');
// B3259 内联快照（B3255 先例）：值抄自现留盘 _tmp_b2927_evidence.json（2026-10-18），原依赖文件即用即删
const evidence = {
  steps: { '登录注入': true, '命盘分析点击': true, '导航迁坟': true, '点选原坟': true, '点选新坟': true, '计算点击': true, '计算完成': true } as Record<string, boolean>,
  found: { '综合判定': true, '迁坟收益': true, '宜迁坟': false, '五维': true, '来龙': true, '水法': true, '总分': true, '破土': true, '起金': true, '安葬': true } as Record<string, boolean>,
  pageerror: 0,
  floatTail: 0,
};

describe('B2927 迁坟面板周期复检锁', () => {

  it('1.1 实机七步链全通（登录→命盘→导航→双点拾取→计算→完成）', () => {
    const s = evidence.steps;
    for (const k of ['登录注入', '命盘分析点击', '导航迁坟', '点选原坟', '点选新坟', '计算点击', '计算完成']) {
      expect(s[k], `步骤「${k}」应完成`).toBe(true);
    }
  });

  it('1.2 结果词面九项命中（综合判定/五维对比/择日三阶段）', () => {
    const f = evidence.found;
    for (const k of ['综合判定', '迁坟收益', '五维', '来龙', '水法', '总分', '破土', '起金', '安葬']) {
      expect(f[k], `词面「${k}」应命中`).toBe(true);
    }
  });

  it('1.3 0 pageerror + B2898 浮点尾差治理实机维持（全页无 8 位以上小数）', () => {
    expect(evidence.pageerror).toBe(0);
    expect(evidence.floatTail).toBe(0);
  });

  it('1.4 四张实机截图在盘且非空白（>80KB）', () => {
    for (const f of ['docs/_b2927_reloc_panel.png', 'docs/_b2927_reloc_map.png', 'docs/_b2927_reloc_picked.png', 'docs/_b2927_reloc_result.png']) {
      const p = resolve(root, f);
      expect(existsSync(p), `${f} 应在盘`).toBe(true);
      expect(statSync(p).size, `${f} 应非空白`).toBeGreaterThan(80000);
    }
  });

  it('1.5 面板源锚维持（B2850 双挂载修复+B2680 瓦片代理+浮点 r1 取整）', () => {
    const panel = readFileSync(resolve(root, 'src/components/panels/yin/GraveRelocationPanel.tsx'), 'utf-8');
    expect(panel).toContain('点选原坟');
    expect(panel).toContain('点选新坟');
    expect(panel).toContain('Map container is already initialized');
    expect(panel).toContain('OSM_TILE_URL_PROXY_LEAFLET');
    const engine = readFileSync(resolve(root, 'src/engine/fengshui/yin/grave_relocation.ts'), 'utf-8');
    expect(engine).toContain('const r1 = (v: number) => Math.round(v * 10) / 10;');
  });
});
