/**
 * B934 永久测试：显示缺口补建（用户指令③）——奇门 / 六爻 / 合婚三模块
 *
 * 审计方法：解析各模块结果接口字段（QimenChart / YongshenResult / LiuyaoChart /
 * SynastryResult），对拍 src/components/ 全量源码消费面，得零引用字段：
 *   - 奇门 YongshenResult.classicAdjustment（Phase C 古籍条文证据链）
 *   - 六爻 LiuyaoChart.castTime（起卦时间）/ guaShen（卦身）
 *   - 合婚 SynastryResult.classicAdjustment（古籍条文校正分）
 * → 本批全部补建展示。
 *
 * 本测试同时建立**三模块字段消费覆盖率锁**：接口字段零引用即失败，防止「算了不显示」
 * 断链再生。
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

/** 提取接口顶层字段名（2 空格缩进的属性声明） */
function interfaceFields(path: string, name: string): string[] {
  const s = readSrc(path);
  const m = new RegExp(`export interface ${name}\\s*\\{([\\s\\S]*?)\\n\\}`).exec(s);
  if (!m) return [];
  return [...m[1].matchAll(/^ {2}([A-Za-z_]\w*)\??:/gm)].map((x) => x[1]);
}

describe('B934: 三模块显示补建接线', () => {
  it('六爻：卦身 guaShen + 起卦时间 castTime 已渲染', () => {
    const s = readSrc('src/components/panels/LiuyaoPanel.tsx');
    expect(s).toContain('chart.guaShen');
    expect(s).toContain('卦身');
    expect(s).toContain('chart.castTime');
    expect(s).toContain('起卦');
  });

  it('奇门：古籍校正证据链 classicAdjustment 已渲染（含 netAdjustment/evidences）', () => {
    const s = readSrc('src/components/panels/QimenPanel.tsx');
    expect(s).toContain('classicAdjustment');
    expect(s).toContain('古籍校正');
    expect(s).toContain('netAdjustment');
    expect(s).toContain('evidences.map');
  });

  it('合婚：古籍校正分 classicAdjustment 已渲染', () => {
    const s = readSrc('src/components/panels/SynastryPanel.tsx');
    expect(s).toContain('classicAdjustment');
    expect(s).toContain('古籍校正');
  });
});

describe('B934: 三模块结果字段消费覆盖率锁', () => {
  const cases: Array<[string, string, string]> = [
    ['奇门', 'src/engine/qimen/qimen_engine.ts', 'QimenChart'],
    ['奇门用神', 'src/engine/qimen/qimen_engine.ts', 'YongshenResult'],
    ['六爻', 'src/engine/liuyao/liuyao_engine.ts', 'LiuyaoChart'],
    ['合婚', 'src/engine/synastry_engine.ts', 'SynastryResult'],
  ];

  it('全部接口字段在组件层有引用（零引用=失败）', () => {
    const comps = collectComponentSources();
    const report: string[] = [];
    for (const [label, path, name] of cases) {
      const fields = interfaceFields(path, name);
      expect(fields.length, `${label}.${name} 字段解析失败`).toBeGreaterThan(0);
      const missing = fields.filter((f) => !comps.includes(f));
      if (missing.length) report.push(`${label}.${name}: ${missing.join(', ')}`);
    }
    expect(report, `算了但不显示的字段：\n${report.join('\n')}`).toEqual([]);
  });
});

describe('B934: 引擎侧字段确实产出（非空字段）', () => {
  it('六爻 castByCoin 产出 guaShen（卦身非空）', async () => {
    const { castByCoin } = await import('../../src/engine/liuyao/liuyao_engine.ts');
    const chart = castByCoin([[1, 1, 1], [1, 1, 0], [1, 0, 0], [0, 1, 1], [0, 0, 1], [1, 0, 1]], {
      castTime: new Date('2024-06-01T10:00:00+08:00'),
    });
    expect(chart.guaShen).toBeTruthy();
    expect(chart.castTime).toBeInstanceOf(Date);
  });
});