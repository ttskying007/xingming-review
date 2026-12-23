/**
 * B1304 永久测试：命海卷二「七政四余入庙乘旺好乐宫歌」深度对拍
 *
 * 语源：docs/gj/txt/minghai_quanbian_juan2.txt（識典 HY1442，B1297 落盘）
 * 「○七政四餘入廟乘旺，好樂宫歌」段（四歌：入庙/乘旺/好乐/喜星）。
 * 对拍结论：好乐/喜星/乘旺三歌与果老（ZHANGGUO_XIGONG_ANCHOR 系）逐星一致；
 * 入庙歌九星一致、两处异读（日月午未 vs 戌=派别异读 B1299 已锁；水罗午卯
 * 卯字两拆不仲裁）。
 * 锁：①四歌 minghaiText 锚照录在位 ②逐星对拍矩阵（引擎表值 vs 命海读法）
 * ③异读注记在位（不混装维持） ④OCR 讹字照录。
 */
import { describe, it, expect } from 'vitest';
import {
  QIZHENG_MIAO_VERSES,
  getMiaoPalaces,
} from '../../src/engine/qizheng/qizheng_miao_table';

const verse = (key: string) => QIZHENG_MIAO_VERSES.find((v) => v.key === key)!;

describe('B1304 命海卷二入庙乘旺好乐宫歌对拍', () => {
  it('四歌 minghaiText 锚在位、dianyuan 无命海对应', () => {
    for (const key of ['rumiao', 'chengwang', 'legong', 'xigong']) {
      expect(verse(key).minghaiText, `${key} 缺命海锚`).toBeTruthy();
      expect(verse(key).minghaiNote).toContain('命海卷二');
    }
    expect(verse('dianyuan').minghaiText).toBeUndefined();
  });

  it('入庙歌：九星一致 + 日月异读注记（不混装）', () => {
    // 命海一致项：土丑/罗寅/火卯/金辰/计巳(亥)/水午/孛未/炁申/木亥
    expect(getMiaoPalaces('土星', 'rumiao')).toContain('丑');
    expect(getMiaoPalaces('罗睺', 'rumiao')).toContain('寅');
    expect(getMiaoPalaces('火星', 'rumiao')).toEqual(['卯']);
    expect(getMiaoPalaces('金星', 'rumiao')).toEqual(['辰']);
    expect(getMiaoPalaces('计都', 'rumiao')).toEqual(['巳', '亥']);
    expect(getMiaoPalaces('水星', 'rumiao')).toEqual(['午']);
    expect(getMiaoPalaces('月孛', 'rumiao')).toEqual(['未']);
    expect(getMiaoPalaces('紫气', 'rumiao')).toEqual(['申']);
    expect(getMiaoPalaces('木星', 'rumiao')).toEqual(['亥']);
    // 派别异读：命海「日月午未」vs 果老「日月戌上」——引擎维持果老口径
    expect(getMiaoPalaces('太阳', 'rumiao')).toEqual(['戌']);
    expect(getMiaoPalaces('太阴', 'rumiao')).toEqual(['戌']);
    expect(verse('rumiao').minghaiNote).toContain('日月午未');
    expect(verse('rumiao').minghaiNote).toContain('不混装');
  });

  it('乘旺歌：逐星矩阵一致（含霄鉴异文双列维持）', () => {
    expect(getMiaoPalaces('水星', 'chengwang')).toEqual(['子', '巳']);
    expect(getMiaoPalaces('火星', 'chengwang')).toEqual(['丑']);
    expect(getMiaoPalaces('月孛', 'chengwang')).toEqual(['寅']);
    expect(getMiaoPalaces('土星', 'chengwang')).toEqual(['卯', '辰']);
    expect(getMiaoPalaces('太阳', 'chengwang')).toEqual(['巳', '戌']);
    expect(getMiaoPalaces('金星', 'chengwang')).toEqual(['午', '亥']);
    expect(getMiaoPalaces('木星', 'chengwang')).toEqual(['未', '亥']);
    expect(getMiaoPalaces('紫气', 'chengwang')).toEqual(['申']);
    expect(getMiaoPalaces('太阴', 'chengwang')).toEqual(['酉']);
    expect(getMiaoPalaces('罗睺', 'chengwang')).toEqual(['卯']);
    expect(getMiaoPalaces('计都', 'chengwang')).toEqual(['卯']);
  });

  it('好乐歌：全一致（命海无四余句维持大成单源）', () => {
    expect(getMiaoPalaces('土星', 'legong')).toEqual(['子', '丑']);
    expect(getMiaoPalaces('木星', 'legong')).toEqual(['寅', '亥']);
    expect(getMiaoPalaces('火星', 'legong')).toEqual(['卯', '戌']);
    expect(getMiaoPalaces('金星', 'legong')).toEqual(['辰', '酉']);
    expect(getMiaoPalaces('水星', 'legong')).toEqual(['巳', '申']);
    expect(getMiaoPalaces('太阳', 'legong')).toEqual(['午']);
    expect(getMiaoPalaces('太阴', 'legong')).toEqual(['未']);
    expect(verse('legong').minghaiText).toContain('水到巳申');
  });

  it('喜星歌：七星一致 + OCR 讹字照录（已=巳/朩=木/𫝕=辰）', () => {
    expect(getMiaoPalaces('太阳', 'xigong')).toEqual(['寅']);
    expect(getMiaoPalaces('太阴', 'xigong')).toEqual(['卯']);
    expect(getMiaoPalaces('水星', 'xigong')).toEqual(['辰']);
    expect(getMiaoPalaces('金星', 'xigong')).toEqual(['巳']);
    expect(getMiaoPalaces('土星', 'xigong')).toEqual(['午']);
    expect(getMiaoPalaces('木星', 'xigong')).toEqual(['未']);
    expect(getMiaoPalaces('火星', 'xigong')).toEqual(['申']);
    expect(verse('xigong').minghaiText).toContain('朩未火申');
    expect(verse('xigong').minghaiNote).toContain('朩=木');
  });
});
