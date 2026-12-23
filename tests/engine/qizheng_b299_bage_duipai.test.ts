/**
 * B299 七政【八格赋】章全量落表对拍
 *
 * 语料锚：docs/gj/txt/zhangguo_xingzong.txt @53848（【八格赋】）至 @62866（卷尾标记「张果星宗三」止）。
 * 章区含【八格赋】总起 + 贵/富/贫/贱/寿/夭/贤/愚/女命 9 目，女命格块后随文接章尾论限总断。
 * 体例：解释型落表不计分（红线 5）；换行剥离归一（flat）；末条含卷尾刻本标记照录（B265/B296 律）。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { BAGE_FU, getBageFu, listBageFuNames } from '../../src/engine/qizheng/qizheng_bage_fu';
import { GUOLAO_DINGGE, GUOLAO_GONGZHU_DINGGE } from '../../src/engine/qizheng/qizheng_guolao_dingge';
import { LINGTAI_DINGGE } from '../../src/engine/qizheng/qizheng_lingtai_dingge';
import { XINGGE_ZONGFU } from '../../src/engine/qizheng/qizheng_xingge_zongfu';
import { JINXIANG_GE } from '../../src/engine/qizheng/qizheng_jinxiang_ge';
import { LIANMU_GE } from '../../src/engine/qizheng/qizheng_lianmu_ge';

const corpus = readFileSync('docs/gj/txt/zhangguo_xingzong.txt', 'utf-8').replace(/\r/g, '');
const flat = corpus.replace(/\n/g, '');

/** 章区锚：先在 raw corpus 定位【八格赋】与卷尾标记，再统一映射到 flat 偏移（B297 同源口径） */
const S_RAW = corpus.indexOf('【八格赋】', 45000);
const E_RAW = corpus.indexOf('张果星宗三', S_RAW) + '张果星宗三'.length;
expect(S_RAW).toBeGreaterThan(0);
// flat 偏移 = raw 偏移 - 该偏移前的换行数
const nlBefore = (raw: number) => corpus.slice(0, raw).split('\n').length - 1;
const S = S_RAW - nlBefore(S_RAW);
const E = E_RAW - nlBefore(E_RAW);

describe('B299 八格赋章落表对拍', () => {
  it('10 条齐全且目名章序正确', () => {
    expect(BAGE_FU.length).toBe(10);
    expect(listBageFuNames()).toEqual([
      '八格赋', '贵格', '富格', '贫格', '贱格', '寿格', '夭格', '贤格', '愚格', '女命格',
    ]);
  });

  it('复原校验：Σraw 连排 = 语料章区全长（8990 字含卷尾标记），无缺漏无重叠', () => {
    const joined = BAGE_FU.map((g) => g.raw).join('');
    expect(joined.length).toBe(8990);
    expect(joined).toBe(flat.slice(S, E));
  });

  it('语料直证：各目起句均在语料原位', () => {
    for (const g of BAGE_FU) {
      const idx = flat.indexOf(g.raw, S);
      expect(idx, `「${g.name}」应原位出现`).toBeGreaterThanOrEqual(S);
    }
  });

  it('格名直证：贵格七政入垣释义与三台合格明文', () => {
    expect(flat).toContain('如日居午，月居未，木居寅亥，火居卯戌，土居子丑，金居辰酉，水居巳申，名曰入垣');
    expect(flat).toContain('紫微垣乃帝座鹑火午位，少微垣乃鹑尾巳位');
  });

  it('格名直证：贫贱寿夭四格起句', () => {
    expect(flat).toContain('【贫格】身命受伤，田财失陷');
    expect(flat).toContain('【贱格】主居恶弱，身陷休囚');
    expect(flat).toContain('【寿格】田星司，令寿元逢生');
    expect(flat).toContain('【夭格】主宿失垣，身星傍鬼');
  });

  it('女命格直证：专求用曜精神与夫子俱贵', () => {
    expect(flat).toContain('【女命格】非惟格局取用，专求用曜精神');
    expect(flat).toContain('夫子俱贵，堪期两诰褒封');
  });

  it('随文归属直证：愚格块含「右定八者」八格总结与「此后皆论诸星总断」过渡句', () => {
    const yu = getBageFu('愚格');
    expect(yu).toBeTruthy();
    expect(yu!.raw).toContain('右定八者，允执一中');
    expect(yu!.raw).toContain('此后皆论诸星总断');
    // 女命格块含章尾论限总断
    const nv = getBageFu('女命格');
    expect(nv!.raw).toContain('垣分偏正，当知各宫生肖所属为宗');
    expect(nv!.raw).toContain('一言以为法则');
  });

  it('末条含卷尾刻本标记「张果星宗三」照录不剥离（B296 律）', () => {
    const last = BAGE_FU[BAGE_FU.length - 1];
    expect(last.name).toBe('女命格');
    expect(last.raw.endsWith('张果星宗三')).toBe(true);
    expect(flat.slice(E - 5, E)).toBe('张果星宗三');
  });

  it('跨章零重名：与 B285/B286/B289/B292/B295/B296 落表目名零碰撞', () => {
    const taken = new Set<string>();
    for (const g of GUOLAO_DINGGE) taken.add(g.name);
    for (const g of GUOLAO_GONGZHU_DINGGE) taken.add(g.name);
    for (const g of LINGTAI_DINGGE) taken.add(g.name);
    for (const g of XINGGE_ZONGFU) taken.add(g.name);
    for (const g of JINXIANG_GE) taken.add(g.name);
    for (const g of LIANMU_GE) taken.add(g.name);
    const clash = listBageFuNames().filter((n) => taken.has(n));
    expect(clash, `重名目: ${clash.join(',')}（如撞名需按 B239 同名并行律注记）`).toEqual([]);
  });

  it('无 score 字段：BageFu 接口不含计分属性（红线 5 解释型不计分）', () => {
    for (const g of BAGE_FU) {
      expect(Object.keys(g).some((k) => ['score', 'rule', 'canScore'].includes(k))).toBe(false);
    }
  });
});
