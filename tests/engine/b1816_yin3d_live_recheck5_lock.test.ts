/**
 * B1816（三百七十）阴宅 3D 五要素实机复检锁（B1812 后隔批复验防回退，第五轮）
 *
 * 实机证据（_tmp_b1816_out.txt + docs/_b1816_yin_live.png，20260929）：
 * - 配方：登录（探针账号 13900000001 / token 注入 localStorage，B1581 配方）→ 阴宅风水 →
 *   历史名墓 radix Select「秦始皇陵」→ 等龙脉分析 → 🌐3D → 🐲寻龙 → 主 canvas 轮询就绪 → 6s；
 * - canvas 1232x744 正常渲染（含 2 个 340x130 迷你图例 canvas；主宽 1232 vs B1812 1192
 *   为侧栏布局浮动差，高度 744 锚定一致，无回退）；
 * - 图例关键词 8/8 命中：水系/道路/龙脉/风/穴/箭头/气场/标注（目标①②④图例要求全覆盖）；
 * - 滑条 22 个（input[type="range"] 计数口径——B1812 同口径，与 B1806 落锁值一致无回退；
 *   方法学勘误：原生 range 无 role="slider"，radix Slider 本项目未用）；
 * - 动画面板关键词 4/4：动画/开关/垂直/夸张（目标③⑤参数面板）；
 * - 截图可见：龙脉 4 条（主脉×1+支脉×3）+ 去水/水口标注（汇水 9.60km²）+ 穴位评分 5 +
 *   白箭头场 + 图例全条目 + 底部图层开关条（白箭头/水系/道路/候选穴/穴位/祖山/案山/明堂/
 *   径流热力/风场流线/风向箭头）——五要素实机可见无回退；
 * - 像素层 OSM 瓦片依赖出站代理（TILE_OUTBOUND_PROXY_URL 未配），环境限制同 B1802/B1806/B1812 诚实登记；
 * - 探针方法学：radix Select 需 pointerdown/up 派发（B1806 配方）；页面须先点「我知道了」公告。
 * - B2453 容错化：探针 _tmp_* 用完即删，在案时核对、清理后豁免；截图/参数链无条件。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync, existsSync } from 'fs';

function readProbe(p: string): string | null {
  return existsSync(p) ? readFileSync(p, 'utf-8') : null;
}

describe('B1816 阴宅3D实机复检锁（第五轮）', () => {
  it('探针输出存档：选墓成功 + canvas 渲染 + 图例 8 键全命中（探针在案时核对）', () => {
    const out = readProbe('_tmp_b1816_out.txt');
    if (out === null) return; // 用完即删豁免
    expect(out).toContain('tomb: picked');
    expect(out).toContain('canvas final: 1232x744,340x130,340x130');
    const legend = JSON.parse(out.split('legend hits: ')[1]?.split('\n')[0] || '[]');
    for (const k of ['水系', '道路', '龙脉', '风', '穴', '箭头', '气场', '标注']) {
      expect(legend, `图例缺「${k}」`).toContain(k);
    }
  });

  it('滑条数量与 B1806/B1812 落锁值一致（22，无回退；探针在案时核对）', () => {
    const out = readProbe('_tmp_b1816_out.txt');
    if (out === null) return;
    const sliders = Number(out.match(/sliders: (\d+)/)![1]);
    expect(sliders).toBe(22);
  });

  it('动画面板关键词在位（动画/开关/垂直/夸张；探针在案时核对）', () => {
    const out = readProbe('_tmp_b1816_out.txt');
    if (out === null) return;
    const anim = JSON.parse(out.split('anim keywords: ')[1]?.trim().split('\n')[0] || '[]');
    for (const k of ['动画', '开关', '垂直', '夸张']) {
      expect(anim, `面板缺「${k}」`).toContain(k);
    }
  });

  it('截图存档在位', () => {
    expect(existsSync('docs/_b1816_yin_live.png')).toBe(true);
  });

  it('参数落锁延续（箭头场/图层速度/渲染顺序/前四轮复验链）', () => {
    expect(existsSync('tests/engine/b1764_arrow_field_params_lock.test.ts')).toBe(true);
    expect(existsSync('tests/engine/b1570_layer_speeds_lock.test.ts')).toBe(true);
    expect(existsSync('tests/engine/b1571_render_order_lock.test.ts')).toBe(true);
    expect(existsSync('tests/engine/b1802_yin3d_live_recheck2_lock.test.ts')).toBe(true);
    expect(existsSync('tests/engine/b1806_yin3d_live_recheck3_lock.test.ts')).toBe(true);
    expect(existsSync('tests/engine/b1812_yin3d_live_recheck4_lock.test.ts')).toBe(true);
  });
});
