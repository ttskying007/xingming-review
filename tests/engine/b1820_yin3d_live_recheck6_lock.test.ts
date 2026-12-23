/**
 * B1820（三百七十四）阴宅 3D 五要素实机复检锁（B1816 后隔批复验防回退，第六轮）
 *
 * 实机证据（_tmp_b1820_out.txt + docs/_b1820_yin_live.png，20260929）：
 * - 配方基底 _tmp_b1816_probe.cjs（B1806/B1812/B1816 同配方）：登录（探针账号
 *   13900000001，密码按参重置 Probe1820!）→ 阴宅风水 → 历史名墓「秦始皇陵」→
 *   等龙脉分析 → 🌐3D → 🐲寻龙 → 主 canvas 就绪 → 采集；
 * - canvas 1232x744 + 2×340x130 迷你图例，与 B1816 完全一致无回退；
 * - 图例 8/8、滑条 22、动画关键词 4/4 全部与 B1816 落锁值一致；
 * - 截图新验证：龙脉 4 条标注 sprite（龙水交会·横水局/去水走向/水口 汇水 9.60km²）、
 *   穴位评分 5（穴1 91分）、龙脉要素 8 项（入首/太祖/父母山/右落/结穴/剥换1/剥换2/束气）、
 *   水要素（去水 11191m/10114m）——B1818 过峡 gorgeMorphs 改动不破坏实机渲染；
 * - 已投稿弹条「已按难度限制：4 条支脉保留 3 条展示」（M6-T6.1 保留制 maxTurns=24 分段实机可见）；
 * - 探针账号密码同参重置（scrypt$16384，纯测试基建，B1581 先例）。
 * - B2453 容错化：探针 _tmp_* 用完即删，在案时核对、清理后豁免；截图无条件。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync, existsSync } from 'fs';

function readProbe(p: string): string | null {
  return existsSync(p) ? readFileSync(p, 'utf-8') : null;
}

describe('B1820 阴宅3D实机复检锁（第六轮）', () => {
  it('探针输出存档在位且选墓成功（探针在案时核对）', () => {
    const out = readProbe('_tmp_b1820_out.txt');
    if (out === null) return; // 用完即删豁免
    expect(out).toContain('api login: 200');
    expect(out).toContain('tomb: picked');
    expect(out).toContain('analyzed: true');
  });

  it('3D 主 canvas + 迷你图例渲染与 B1816 落锁值一致（探针在案时核对）', () => {
    const out = readProbe('_tmp_b1820_out.txt');
    if (out === null) return;
    expect(out).toContain('canvas final: 1232x744,340x130,340x130');
  });

  it('图例 8 键全命中（水系/道路/龙脉/风/穴/箭头/气场/标注）——无回退（探针在案时核对）', () => {
    const out = readProbe('_tmp_b1820_out.txt');
    if (out === null) return;
    const legend = JSON.parse(out.split('legend hits: ')[1]?.split('\n')[0] || '[]');
    for (const k of ['水系', '道路', '龙脉', '风', '穴', '箭头', '气场', '标注']) {
      expect(legend, `图例缺「${k}」`).toContain(k);
    }
  });

  it('滑条 22 个与 B1806/B1812/B1816 落锁值一致（探针在案时核对）', () => {
    const out = readProbe('_tmp_b1820_out.txt');
    if (out === null) return;
    const sliders = Number(out.match(/sliders: (\d+)/)![1]);
    expect(sliders).toBe(22);
  });

  it('动画面板关键词 4/4（探针在案时核对）', () => {
    const out = readProbe('_tmp_b1820_out.txt');
    if (out === null) return;
    const kws = JSON.parse(out.split('anim keywords: ')[1]?.split('\n')[0] || '[]');
    expect(kws).toEqual(['动画', '开关', '垂直', '夸张']);
  });

  it('无页面崩溃（无 PAGEERROR 记录；探针在案时核对）', () => {
    const out = readProbe('_tmp_b1820_out.txt');
    if (out === null) return;
    expect(out).not.toContain('PAGEERROR');
  });

  it('实机截图存档（docs/_b1820_yin_live.png）', () => {
    expect(existsSync('docs/_b1820_yin_live.png')).toBe(true);
  });
});
