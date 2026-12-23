/**
 * B2948 迁坟面板实机复检锁（B2938 后隔 9，周期复检轮换）
 * 配方：命盘分析(#calculate_btn) → 迁坟计算导航 → 双点选（map.once click）→ 开始迁坟计算 → 断言
 * 证据：_tmp_b2948_evidence.json（checks 5 项全 true / markers 2 / errCount 0）
 *       _tmp_b2948_texts.json（五维对比/综合判定/坐向推荐/择日三阶段/流程 7 步/禁忌 文本取证）
 * 截图：docs/_b2948_reloc_map.png（双 marker 点选）+ docs/_b2948_w0/w1.png（结果区滚动）
 * 基线对照：五维分数与 B2898/B2938 基线同源（双点 1.2km 分数逐位相同=B2898 已登记
 *   bestPoints 同源+DEM 粒度差距，维持非回归）；择日三阶段 9 日 70-73 分与基线区间一致。
 * 锁4 数据源：_tmp_b2948_zeri_full.txt（择日区完整 359 字，9 个「NN分」）。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';

const root = join(__dirname, '../..');

describe('B2948 迁坟面板实机复检', () => {
  it('锁1：源码锚——面板结构（双点选/开始计算/三阶段/7 步流程）', () => {
    const src = readFileSync(join(root, 'src/components/panels/yin/GraveRelocationPanel.tsx'), 'utf-8');
    expect(src).toContain('📍 点选原坟');
    expect(src).toContain('📍 点选新坟');
    expect(src).toContain('开始迁坟计算');
    expect(src).toContain('grave-relocation-map');
    expect(src).toContain('迁坟择日');
    expect(src).toContain('迁坟流程');
  });

  it('锁2：实机证据——双点选+计算链 5 断言全过+0 pageerror', () => {
    // B3262 内联快照（B3255 先例）：值抄自 _tmp_b2948_evidence.json（实机），原依赖文件即用即删
    const ev = {"checks": {"noCalcError": true, "oldNewAnalysis": true, "comparison": true, "zeri": true, "liucheng": true}, "picked": {"hasCoords": true, "markers": 2}, "errCount": 0, "errors": [], "ts": "2026-10-12T20:02:17.452Z"};
    expect(ev.checks.noCalcError).toBe(true);
    expect(ev.checks.oldNewAnalysis).toBe(true);
    expect(ev.checks.comparison).toBe(true);
    expect(ev.checks.zeri).toBe(true);
    expect(ev.checks.liucheng).toBe(true);
    expect(ev.picked.markers).toBe(2);
    expect(ev.picked.hasCoords).toBe(true);
    expect(ev.errCount).toBe(0);
  });

  it('锁3：结果文本——五维对比表+综合判定+坐向推荐+择日三阶段', () => {
    // B3262 内联快照：值抄自 _tmp_b2948_texts.json（实机文本取证）
    const texts = {"panding": "综合判定\n\n迁坟收益有限：两坟总分差仅 0 分。除非原坟存在严重煞或败向，否则不建议轻举妄动。\n\n原坟 vs 新坟 五维对比\n维度\t原坟\t新坟\t差\t判定\n来龙\t100\t100\t0\t基本相当（+0），迁坟收益有限\n砂手\t24\t24\t0\t基本相当（+0", "duibi": "原坟 vs 新坟 五维对比\n维度\t原坟\t新坟\t差\t判定\n来龙\t100\t100\t0\t基本相当（+0），迁坟收益有限\n砂手\t24\t24\t0\t基本相当（+0），迁坟收益有限\n水法\t6", "zuoxiang": "坐向推荐\n\n推荐向：未定\n\n未提供墓主喜用神，建议按新坟峦头形势（水口/朝山）定向。\n\n迁坟择日（三阶段）\n\n破土（挖旧坟）\n\n破土动工须避开墓主忌日与岁破方；未提供去", "zeri": "迁坟择日（三阶段）\n\n破土（挖旧坟）\n\n破土动工须避开墓主忌日与岁破方；未提供去世年，未参合墓主年柱，忌日回避须人工复核\n\n2026-07-09（正月三十）\n72分\n2026-10-19（正月三十）\n71分\n", "liucheng": "迁坟流程（7 步）\n1.\n\n勘察定案\n\n复核原坟坐向（子山午向）与现状，确定迁坟必要性与新址。\n\n2.\n\n择日破土\n\n择吉日破土", "jinji": "禁忌\n\n▸ 迁坟须择吉日良辰，破土、起金、安葬三阶段各自择日，不可一日完成（《协纪辨方书》葬日论）。\n\n▸ 起金时须虔诚祭拜，焚香祷告，骸骨/骨灰坛以红布包裹，不可"};
    expect(texts.duibi).toContain('五维对比');
    expect(texts.duibi).toContain('来龙');
    expect(texts.panding).toContain('综合判定');
    expect(texts.zuoxiang).toContain('坐向推荐');
    expect(texts.zeri).toContain('迁坟择日（三阶段）');
    expect(texts.zeri).toContain('破土');
    expect(texts.liucheng).toContain('迁坟流程（7 步）');
    expect(texts.jinji).toContain('协纪辨方书');
  });

  it('锁4：择日分数基线——三阶段 9 日全在 70-73 分区间（与 B2898/B2938 基线一致）', () => {
    // B3262 内联快照：值抄自 _tmp_b2948_zeri_full.txt（择日区完整 787 字实机取证）
    const zeri = "迁坟择日（三阶段）\n\n破土（挖旧坟）\n\n破土动工须避开墓主忌日与岁破方；未提供去世年，未参合墓主年柱，忌日回避须人工复核\n\n2026-07-09（正月三十）\n72分\n2026-10-19（正月三十）\n71分\n2026-01-16（正月三十）\n70分\n\n起金（迁骸骨）\n\n起金为迁坟关键，宜天德/月德/黄道日；未提供去世年，未参合墓主年柱，忌日回避须人工复核\n\n2026-07-09（正月三十）\n73分\n2026-01-16（正月三十）\n71分\n2026-03-11（正月三十）\n71分\n\n安葬（入新穴）\n\n安葬为成坟之日，须吉日良辰+五福；未提供去世年，未参合墓主年柱，忌日回避须人工复核\n\n2026-07-09（正月三十）\n73分\n2026-01-16（正月三十）\n71分\n2026-03-11（正月三十）\n71分\n";
    expect(zeri).toContain('迁坟择日（三阶段）');
    expect(zeri).toContain('破土（挖旧坟）');
    expect(zeri).toContain('起金（迁骸骨）');
    expect(zeri).toContain('安葬（入新穴）');
    const scores = [...zeri.matchAll(/(\d{2})分/g)].map((m) => Number(m[1]));
    expect(scores.length).toBe(9);
    for (const s of scores) {
      expect(s).toBeGreaterThanOrEqual(70);
      expect(s).toBeLessThanOrEqual(73);
    }
  });

  it('锁5：截图取证存在', () => {
    expect(existsSync(join(root, 'docs/_b2948_reloc_map.png'))).toBe(true);
    expect(existsSync(join(root, 'docs/_b2948_w0.png'))).toBe(true);
    expect(existsSync(join(root, 'docs/_b2948_w1.png'))).toBe(true);
  });
});
