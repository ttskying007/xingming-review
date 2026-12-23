/**
 * HexagramSVG 卦名解析单测（神数可视化：铁板/皇极 64 卦名映射 + 显式降级）
 *
 * 断言：纯卦名/X为X/单双字 64 卦名/自然意象全名 解析正确；未知卦名不静默回退全阴，
 * 返回无上下卦供渲染层画占位；trigram 模式线序正确。
 */
import { describe, it, expect } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import HexagramSVG, {
  parseHexagramName, canonicalTrigram, TRIGRAM_LINES,
} from '../../src/components/visualizations/HexagramSVG';
import { HEXAGRAM_MAP } from '../../src/engine/huangji/huangji_hexagrams';

describe('parseHexagramName 64 卦名映射', () => {
  it('单字纯卦名（乾/坤/坎…）→ 上下同卦', () => {
    expect(parseHexagramName('乾')).toEqual({ upper: '乾', lower: '乾', name: '乾' });
    expect(parseHexagramName('坤')).toEqual({ upper: '坤', lower: '坤', name: '坤' });
    expect(parseHexagramName('坎')).toEqual({ upper: '坎', lower: '坎', name: '坎' });
  });

  it('「X为X」纯卦全名 → 上下同卦', () => {
    expect(parseHexagramName('乾为天')).toEqual({ upper: '乾', lower: '乾', name: '乾为天' });
    expect(parseHexagramName('坤为地')).toEqual({ upper: '坤', lower: '坤', name: '坤为地' });
  });

  it('铁板/皇极输出单双字 64 卦名（无妄/同人/夬/姤/鼎/革…）→ 正确上下卦', () => {
    expect(parseHexagramName('无妄')).toEqual({ upper: '乾', lower: '震', name: '无妄' });
    expect(parseHexagramName('同人')).toEqual({ upper: '乾', lower: '离', name: '同人' });
    expect(parseHexagramName('夬')).toEqual({ upper: '兑', lower: '乾', name: '夬' });
    expect(parseHexagramName('姤')).toEqual({ upper: '乾', lower: '巽', name: '姤' });
    expect(parseHexagramName('鼎')).toEqual({ upper: '离', lower: '巽', name: '鼎' });
    expect(parseHexagramName('革')).toEqual({ upper: '兑', lower: '离', name: '革' });
    expect(parseHexagramName('丰')).toEqual({ upper: '震', lower: '离', name: '丰' });
    expect(parseHexagramName('未济')).toEqual({ upper: '离', lower: '坎', name: '未济' });
    expect(parseHexagramName('既济')).toEqual({ upper: '坎', lower: '离', name: '既济' });
    expect(parseHexagramName('小畜')).toEqual({ upper: '巽', lower: '乾', name: '小畜' });
    expect(parseHexagramName('大畜')).toEqual({ upper: '艮', lower: '乾', name: '大畜' });
    expect(parseHexagramName('中孚')).toEqual({ upper: '巽', lower: '兑', name: '中孚' });
    expect(parseHexagramName('归妹')).toEqual({ upper: '震', lower: '兑', name: '归妹' });
    expect(parseHexagramName('噬嗑')).toEqual({ upper: '离', lower: '震', name: '噬嗑' });
    expect(parseHexagramName('明夷')).toEqual({ upper: '坤', lower: '离', name: '明夷' });
  });

  it('64 卦全表覆盖：名单由引擎 HEXAGRAM_MAP 派生，上下卦与引擎表逐卦一致（防硬编码漂移）', () => {
    const names = Object.keys(HEXAGRAM_MAP);
    expect(names.length).toBeGreaterThanOrEqual(60); // 周易六十四卦（引擎表收录）
    for (const n of names) {
      const engine = HEXAGRAM_MAP[n];
      const r = parseHexagramName(n);
      expect(r.upper).toBe(engine.upperTrigram);
      expect(r.lower).toBe(engine.lowerTrigram);
      expect(TRIGRAM_LINES[r.upper as string]).toBeTruthy();
      expect(TRIGRAM_LINES[r.lower as string]).toBeTruthy();
    }
  });

  it('自然意象全名（首字上卦/末字下卦）', () => {
    expect(parseHexagramName('水雷屯')).toEqual({ upper: '坎', lower: '震', name: '水雷屯' });
    expect(parseHexagramName('天泽履')).toEqual({ upper: '乾', lower: '兑', name: '天泽履' });
  });

  it('未知卦名：显式降级（上下卦缺省，供渲染层画占位，不静默回退全阴）', () => {
    expect(parseHexagramName('某某卦')).toEqual({ name: '某某卦' });
    expect(parseHexagramName('')).toEqual({ name: '' });
  });

  it('六爻模式单侧卦名非法 → 显式占位（不再静默渲染全阴坤象）', () => {
    // 通过 upper/lower props 直传：upper 非法 + lower 合法 → unknown=true 画占位
    expect(renderToStaticMarkup(HexagramSVG({ upper: '未知', lower: '坤' }))).toContain('未知卦');
    // 三爻模式可合法缺省下卦：仅上卦合法时不占位（渲染爻线）
    expect(renderToStaticMarkup(HexagramSVG({ upper: '乾', trigram: true }))).not.toContain('未知卦');
    // 三爻模式上卦非法 → 占位
    expect(renderToStaticMarkup(HexagramSVG({ upper: '未知', trigram: true }))).toContain('未知卦');
    // 六爻模式单侧合法 + 另一侧合法 → 正常渲染爻线
    expect(renderToStaticMarkup(HexagramSVG({ upper: '乾', lower: '坤' }))).not.toContain('未知卦');
  });

  it('canonicalTrigram 自然意象别名', () => {
    expect(canonicalTrigram('天')).toBe('乾');
    expect(canonicalTrigram('水')).toBe('坎');
    expect(canonicalTrigram('巽')).toBe('巽');
    expect(canonicalTrigram(undefined)).toBeUndefined();
  });
});
