/**
 * B936 永久测试：八字结果字段显示补建（用户指令③）
 *
 * 审计方法：解析 BaziChart 接口全部字段，对拍 src/components 全量源码消费面，
 * 得 6 个零引用字段（均为真实产出、非空路径）：
 *   trueSolarTimeWarning（真太阳时极端经度警告）/ dst（夏令时校正）/
 *   comparative（北京时间柱⇔真太阳时柱双源对比·交界敏感度）/ luckStartDetails（起运详情）/
 *   qiongtong（穷通宝鉴调候用神）/ advancedHehua（暗合·遥合·争合）
 * → 本批在 BaziPanel 新增 <ChartFoundationSection>「排盘基础与校正」区段全部补建展示。
 *
 * 附 BaziChart 字段消费覆盖率锁：零引用即失败（防止「算了不显示」断链再生）。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const readSrc = (p: string) => readFileSync(join(ROOT, p), 'utf8');

function collectComponentSources(dir = 'src/components'): string {
  let out = '';
  for (const e of readdirSync(join(ROOT, dir))) {
    const rel = `${dir}/${e}`;
    if (statSync(join(ROOT, rel)).isDirectory()) out += collectComponentSources(rel);
    else if (/\.tsx?$/.test(e)) out += readSrc(rel);
  }
  return out;
}

describe('B936: 八字「排盘基础与校正」区段接线', () => {
  const s = readSrc('src/components/panels/BaziPanel.tsx');

  it('区段已定义并挂载到渲染树', () => {
    expect(s).toContain('function ChartFoundationSection');
    expect(s).toContain('<ChartFoundationSection chart={bazi} />');
  });

  it('六项此前零显示字段均已渲染', () => {
    for (const f of ['trueSolarTimeWarning', 'dst', 'comparative', 'luckStartDetails', 'qiongtong', 'advancedHehua']) {
      expect(s, `${f} 未渲染`).toContain(`chart.${f}`);
    }
  });

  it('关键子字段读取正确（穷通用神/双源柱/起运法/合化类型）', () => {
    for (const f of [
      'qt.primaryYongShen', 'qt.secondaryYongShen', 'qt.tertiaryYongShen', 'qt.analysis', 'qt.source',
      'comparative.beijingHourPillar', 'comparative.solarHourPillar', 'comparative.isCrossover',
      'luckStartDetails.luckStartMethod', 'luckStartDetails.diffHours',
      'dst.isDST', 'dst.adjustedHour', 'dst.dstNote',
    ]) {
      expect(s, `${f} 未读取`).toContain(f);
    }
  });
});

describe('B936: BaziChart 字段消费覆盖率锁', () => {
  it('接口全部字段在组件层有引用（零引用=失败）', () => {
    const m = /export interface BaziChart\s*\{([\s\S]*?)\n\}/.exec(
      readSrc('src/engine/bazi/bazi_engine.ts'),
    );
    expect(m, 'BaziChart 接口解析失败').toBeTruthy();
    const fields = [...m![1].matchAll(/^ {2}([A-Za-z_]\w*)\??:/gm)].map((x) => x[1]);
    expect(fields.length).toBeGreaterThan(10);
    const comps = collectComponentSources();
    const missing = fields.filter((f) => !comps.includes(f));
    expect(missing, `BaziChart 算了但不显示的字段：${missing.join(', ')}`).toEqual([]);
  });
});
