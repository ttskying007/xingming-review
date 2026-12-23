/**
 * B295 七政《张果星宗》【金箱歌】章 28 目全量落表对拍测试
 *
 * 语料锚：zhangguo_xingzong.txt @44395 起（【金箱歌】至【帘幕歌、论女命】前），
 * 章体「格名：断语。」连排 28 目（老人寿看木气目后过渡句、日月失经成败目内隔界诀
 * 均按章序归前目 raw，复原校验保证无缺漏无重叠）。
 * 甄别：与 B285/B286/B289/B292 落表零重名（程序化扫描）；
 * 解释型数据不计分（红线 5）；断语凶吉自明，无「此系忌格」明文 taboo 全 false。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { JINXIANG_GE, getJinxiangGe, listJinxiangGeNames } from '../../src/engine/qizheng/qizheng_jinxiang_ge';
import { GUOLAO_DINGGE } from '../../src/engine/qizheng/qizheng_guolao_dingge';
import { LINGTAI_DINGGE } from '../../src/engine/qizheng/qizheng_lingtai_dingge';
import { XINGGE_ZONGFU } from '../../src/engine/qizheng/qizheng_xingge_zongfu';

/** 语料（CRLF 规范化，B292 教训） */
const CORPUS = readFileSync('docs/gj/txt/zhangguo_xingzong.txt', 'utf-8').replace(/\r/g, '');

/** 章切片（动态定位，不依赖硬编码 offset） */
const CHAPTER = CORPUS.slice(CORPUS.indexOf('【金箱歌】'), CORPUS.indexOf('【帘幕歌、论女命】'));

describe('B295 金箱歌 28 目结构完整性', () => {
  it('28 目计数且格名唯一', () => {
    expect(JINXIANG_GE).toHaveLength(28);
    expect(new Set(JINXIANG_GE.map((g) => g.name)).size).toBe(28);
  });

  it('章头 28 目格名序与预期一致', () => {
    expect(listJinxiangGeNames()).toEqual([
      '日月分明', '木主寿长', '土星肥大', '金水性巧', '火计孛粗',
      '女重太阴', '月强主旺夫子', '土计夹月产凶', '夫星坐禄', '水孛倡优',
      '气罗克子', '女火为夫', '小儿看木', '土命忌木', '老人寿看木气',
      '克父母', '昼日忌木夜月怕计', '男女数目', '五脏所属', '日月眼目',
      '金孛淫痨', '木气脚疾风肠', '土主咳嗽肉疮', '火罗脓血', '金恶死、水淫荡',
      '计孛夭寿', '日月失经成败', '令星',
    ]);
  });

  it('语料复原校验：【金箱歌】+Σraw+尾换行=章长无缺漏无重叠', () => {
    const joined = '【金箱歌】' + JINXIANG_GE.map((g) => g.raw).join('') + '\n';
    expect(joined).toBe(CHAPTER);
  });

  it('每目 condition=「：」后第一句歌诀且 raw 以格名开头', () => {
    for (const g of JINXIANG_GE) {
      expect(g.raw.startsWith(g.name + '：'), g.name).toBe(true);
      expect(g.condition, g.name).toBe(g.raw.split('：')[1].split('。')[0]);
    }
  });

  it('与既有七政落表零重名（B285/B289/B292）', () => {
    const prev = new Set([...GUOLAO_DINGGE, ...LINGTAI_DINGGE, ...XINGGE_ZONGFU].map((x) => x.name));
    for (const g of JINXIANG_GE) {
      expect(prev.has(g.name), g.name).toBe(false);
    }
  });
});

describe('B295 关键条目直证（语料逐字）', () => {
  it('日月分明（章首目）', () => {
    const g = getJinxiangGe('日月分明')!;
    expect(g.raw).toBe('日月分明：贵人日月要分明，日月不明非贵人。');
    expect(CORPUS).toContain(g.raw);
  });
  it('土计夹月产凶（产难断语自明）', () => {
    const g = getJinxiangGe('土计夹月产凶')!;
    expect(g.raw).toBe('土计夹月产凶：太阴带杀土计夹，若非产难木石压。');
  });
  it('老人寿看木气（含章中过渡句归前目）', () => {
    const g = getJinxiangGe('老人寿看木气')!;
    expect(g.raw).toBe('老人寿看木气：更又论及老人翁，木气高强寿必崇。更看贵勋垣殿驾，昼夜春夏与秋冬。又有一段奇妙诀，天机妙处细与说。');
  });
  it('男女数目（一水二火三木宿四金五土）', () => {
    const g = getJinxiangGe('男女数目')!;
    expect(g.raw).toBe('男女数目：若论男女是多少，一水二火三木宿。四金五土若得地，男女须教屈指数。');
  });
  it('五脏所属（五曜疾患论）', () => {
    const g = getJinxiangGe('五脏所属')!;
    expect(g.raw).toBe('五脏所属：胃属土兮肝属木，肾属水兮肺属金心。属火兮动运用，五曜相攻疾患侵。');
  });
  it('金恶死、水淫荡（格名顿号照录 B265 律）', () => {
    const g = getJinxiangGe('金恶死、水淫荡')!;
    expect(g.raw).toBe('金恶死、水淫荡：金星羊刃主恶死，水性淫荡多反复。');
  });
  it('日月失经成败（含隔界安身命诀连排）', () => {
    const g = getJinxiangGe('日月失经成败')!;
    expect(g.raw).toBe('日月失经成败：须看日月为主宰，日月失经多成败。隔界之上安身命，过房出祖前分定。');
  });
  it('令星（章尾目，四季令星推详）', () => {
    const g = getJinxiangGe('令星')!;
    expect(g.raw).toBe('令星：夜月春木为令星，夏火昼日与秋金，冬水季土细推详，昭然祸福值千金。');
  });
  it('getJinxiangGe 未知名返回 undefined', () => {
    expect(getJinxiangGe('不存在的格')).toBeUndefined();
  });
});
