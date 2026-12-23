/**
 * B1311 永久测试：命海卷一起例总汇双对拍（B1292 待办①②收口）
 *
 * 语源：docs/gj/txt/minghai_quanbian_juan1_xingzong_qili.txt（B1292/B1297 落盘）。
 * ①变曜歌诀十干序「火孛、木金、土月、水炁、計、羅」 vs qizheng_bianyao 十干禄星；
 * ②卦气表「甲壬乾、乙癸坤、六庚震、六辛巽、六丙艮、六丁兑、六戊坎、六己离」
 *   vs 大定 GAN_GUA（命海原文注「与邵子/大定同源」——对拍实证）。
 */
import { describe, it, expect } from 'vitest';
import { GAN_GUA } from '../../src/engine/dading/dading_tables';
import { GAN_LU_STAR } from '../../src/engine/qizheng/qizheng_bianyao';

describe('B1311 命海卷一与引擎双源对拍', () => {
  it('①变曜十干序对拍：命海「火孛木金土月水炁計羅」= qizheng_bianyao GAN_LU_XING', () => {
    const minghaiPairs: [string, string][] = [
      ['甲', '火星'], ['乙', '月孛'], ['丙', '木星'], ['丁', '金星'], ['戊', '土星'],
      ['己', '太阴'], ['庚', '水星'], ['辛', '紫气'], ['壬', '计都'], ['癸', '罗睺'],
    ];
    for (const [gan, star] of minghaiPairs) {
      expect(GAN_LU_STAR[gan], `${gan} 禄星两源一致（命海序=${star}）`).toBe(star);
    }
  });

  it('②卦气表对拍：命海「甲壬乾/乙癸坤/庚震/辛巽/丙艮/丁兑/戊坎/己离」= 大定 GAN_GUA', () => {
    const minghaiGua: Record<string, string> = {
      甲: '乾', 壬: '乾', 乙: '坤', 癸: '坤',
      庚: '震', 辛: '巽', 丙: '艮', 丁: '兑', 戊: '坎', 己: '离',
    };
    for (const [gan, gua] of Object.entries(minghaiGua)) {
      expect(GAN_GUA[gan as keyof typeof GAN_GUA], `${gan} 卦气两源一致`).toBe(gua);
    }
  });
});
