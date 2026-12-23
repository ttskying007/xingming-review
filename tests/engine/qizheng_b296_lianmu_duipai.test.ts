/**
 * B296 七政《张果星宗》【帘幕歌、论女命】章 16 目全量落表对拍测试
 *
 * 语料锚：zhangguo_xingzong.txt @45117 起（【帘幕歌、论女命】至【通元赋、郑希诚注】前），
 * 章体「目名：断语。」连排 16 目。甄别：与 B285/B286/B289/B292/B295 落表零重名；
 * 章内「金水」重出两目（傍贵断/产难断）同名重出并行（B239 先例）；
 * 「水孛」目断语作「火孛」名实异文照录（B265 律）；末目含卷尾标记「张果星宗六」照录；
 * 解释型数据不计分（红线 5）。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { LIANMU_GE, getLianmuGe, getAllLianmuGe, listLianmuGeNames } from '../../src/engine/qizheng/qizheng_lianmu_ge';
import { GUOLAO_DINGGE } from '../../src/engine/qizheng/qizheng_guolao_dingge';
import { LINGTAI_DINGGE } from '../../src/engine/qizheng/qizheng_lingtai_dingge';
import { XINGGE_ZONGFU } from '../../src/engine/qizheng/qizheng_xingge_zongfu';
import { JINXIANG_GE } from '../../src/engine/qizheng/qizheng_jinxiang_ge';

/** 语料（CRLF 规范化，B292 教训） */
const CORPUS = readFileSync('docs/gj/txt/zhangguo_xingzong.txt', 'utf-8').replace(/\r/g, '');

/** 章切片（动态定位） */
const CHAPTER = CORPUS.slice(CORPUS.indexOf('【帘幕歌、论女命】'), CORPUS.indexOf('【通元赋、郑希诚注】'));

describe('B296 帘幕歌 16 目结构完整性', () => {
  it('16 目计数且 name+raw 全局唯一', () => {
    expect(LIANMU_GE).toHaveLength(16);
    expect(new Set(LIANMU_GE.map((g) => g.name + '|' + g.raw)).size).toBe(16);
  });

  it('章头 16 目目名序与预期一致（含金水重出）', () => {
    expect(listLianmuGeNames()).toEqual([
      '罗计', '禄马', '金水', '木罗', '水孛',
      '金水', '金水孛咸', '迁移夫星', '孛气五宫', '孛咸',
      '金水孛沐', '金木气', '水气空华', '金火罗', '主坐咸池',
      '望前木气',
    ]);
  });

  it('语料复原校验：【帘幕歌、论女命】+Σraw=章长无缺漏无重叠（本章尾无换行）', () => {
    const joined = '【帘幕歌、论女命】' + LIANMU_GE.map((g) => g.raw).join('');
    expect(joined).toBe(CHAPTER);
  });

  it('每目 condition=「：」后第一句歌诀且 raw 以目名开头', () => {
    for (const g of LIANMU_GE) {
      expect(g.raw.startsWith(g.name + '：'), g.name).toBe(true);
      expect(g.condition, g.name).toBe(g.raw.split('：')[1].split('。')[0]);
    }
  });

  it('与既有七政落表零重名（B285/B289/B292/B295）', () => {
    const prev = new Set([...GUOLAO_DINGGE, ...LINGTAI_DINGGE, ...XINGGE_ZONGFU, ...JINXIANG_GE].map((x) => x.name));
    for (const g of LIANMU_GE) {
      expect(prev.has(g.name), g.name).toBe(false);
    }
  });

  it('章内「金水」重出两目并行（B239 先例）：傍贵断/产难断义理各异', () => {
    const both = getAllLianmuGe('金水');
    expect(both).toHaveLength(2);
    expect(both[0].raw).toBe('金水：女人不喜见金水，金水分明多傍贵。玉容花貌又妖娆，行止犹如娼妓辈。');
    expect(both[1].raw).toBe('金水：妇人不喜金水并，若非忌曜权最盛。流年恶杀并其身，产难之时应丧命。');
    expect(getLianmuGe('金水')!.condition).toBe(both[0].condition); // 首见目
  });
});

describe('B296 关键条目直证（语料逐字）', () => {
  it('罗计（章首目，重权豪贵断）', () => {
    const g = getLianmuGe('罗计')!;
    expect(g.raw).toBe('罗计：妇人只要罗计全，罗计得地主重权，朱门出身主豪贵，定为豪贵结姻缘。');
    expect(CORPUS).toContain(g.raw);
  });
  it('禄马（爱禄不爱马，马衔花早嫁）', () => {
    const g = getLianmuGe('禄马')!;
    expect(g.raw).toBe('禄马：女人爱禄不爱马，坐马之命好淫冶。生来若遇马衔花，未及笄年须早嫁。');
  });
  it('水孛（名实异文：断语作火孛，B265 照录）', () => {
    const g = getLianmuGe('水孛')!;
    expect(g.raw).toBe('水孛：妇人不喜见火孛，白带之疾不时出。众星不杂性最清，寿山高兮福广阔。');
  });
  it('孛气五宫（五宫孛气+七宫主陷克夫害子）', () => {
    const g = getLianmuGe('孛气五宫')!;
    expect(g.raw).toBe('孛气五宫：第五宫中带孛气，先生女子方得地。那堪七宫主星陷，克夫害子常守制。');
  });
  it('迁移夫星（命妇光门楣）', () => {
    const g = getLianmuGe('迁移夫星')!;
    expect(g.raw).toBe('迁移夫星：妇人须是看迁移，迁移得地福自宜。夫星高兮夫显贵，必为命妇光门楣。');
  });
  it('望前木气（章尾目，含卷尾标记「张果星宗六」照录）', () => {
    const g = getLianmuGe('望前木气')!;
    expect(g.raw).toBe('望前木气：望前木气望后火，女命逢之为最怒。不因产难丧其身，嫁夫杀子应无数。张果星宗六');
  });
  it('getAllLianmuGe 未知名返回空数组、getLianmuGe 返回 undefined', () => {
    expect(getAllLianmuGe('不存在的目')).toEqual([]);
    expect(getLianmuGe('不存在的目')).toBeUndefined();
  });
});
