import { describe, expect, it } from 'vitest';
import { buildSectionBlocks } from '../../src/utils/report_section_content';

/**
 * B5033 —— **报告模式里也要出现降级的"具体文字"**（B5032 的第三面）
 *
 * 三面齐清单（`surface_coverage`）对 `yin.veinDegradation` 只认 **label「数据可信度」**，
 * 所以 B5005/B5017/B5030 改的 causes/actions 具体文字在**报告模式**侧同样没有断言。
 * 本锁用纯函数 `buildSectionBlocks()`（不起服务、不跑分析）逐条验文字。
 */

const DEF = (id: string, componentKey: string) => ({ id, title: id, category: 'fengshui', componentKey, defaultEnabled: true, estimatedPages: 1 });

const REPORT = {
  results: [{
    details: {
      bestPoints: [],
      veinDegradation: {
        level: 'fallback',
        realVeinCount: 0,
        syntheticOnly: true,
        causes: [
          '当前为合成地形（非真实测绘数据）',
          '**穴场、朝向、砂法**三类判据都依赖网格密度，这是尺度问题，不是"此处无穴"或"此地无砂"',
        ],
        actions: [
          '切换 DEM 至 30 米（精细）档；如需小尺度点穴，应上传高分 DEM（≤10m）后重跑',
          '重试或更换 DEM 源（GLO-30 优先）',
          '大范围用于定龙脉大局；**半径缩到 ≤3km（跨度 ≤7km）**再算一次穴场（两段式）',
          '结合实地勘察/历史名墓对照',
        ],
      },
    },
  }],
};

describe('B5033 报告模式的降级文字', () => {
  const html = buildSectionBlocks({
    sections: [DEF('xueScore', 'xueScore')],
    mingli: { report: null },
    yang: { data: null },
    yin: { data: REPORT },
  } as never).map((b: { bodyHtml?: string; html?: string }) => String(b.bodyHtml ?? b.html ?? '')).join('\n');

  it('① 标题在，且等级是中文（fallback ⇒ 兜底（仅参考脉））', () => {
    expect(html).toContain('数据可信度');
    expect(html).toContain('兜底（仅参考脉）');
  });

  it('② causes 具体文字在（砂法 / 此地无砂）', () => {
    expect(html).toContain('砂法');
    expect(html).toContain('此地无砂');
  });

  it('③ **4 条 actions 全在**（B5030 上限 3→5 后，第 4 条不许再被丢）', () => {
    for (const frag of ['切换 DEM 至 30 米', '重试或更换 DEM 源', '两段式', '结合实地勘察']) {
      expect(html.includes(frag), `缺 ${frag}`).toBe(true);
    }
  });

  it('④ `**` 粗体被去掉', () => {
    expect(html).not.toContain('**穴场');
    expect(html).not.toContain('**半径缩到');
  });

  it('⑤ 反证：无 veinDegradation 时不产出该标题', () => {
    const bare = buildSectionBlocks({
      sections: [DEF('xueScore', 'xueScore')],
      mingli: { report: null },
      yang: { data: null },
      yin: { data: { results: [{ details: { bestPoints: [] } }] } },
    } as never).map((b: { bodyHtml?: string; html?: string }) => String(b.bodyHtml ?? b.html ?? '')).join('\n');
    expect(bare).not.toContain('数据可信度');
  });
});
