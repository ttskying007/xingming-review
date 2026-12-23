/**
 * B3059 锁：憎爱赋句群 R51-R56（@410795-412230，全段无注、干支结构直判，B3059 批六）
 * 语证（三命通会_殆知阁.txt 憎爱赋正文）：
 *   「日时居鬼库之中忧多乐少」——鬼库=克我五行之墓库位（丑金库/未木库/辰水库/戌火库），库支藏干必杂（库本气+生/余气），口径=库位且藏干含官杀≥1
 *   「时干带禄朝元定主安然获福」——时干与日干同气归元
 *   「月衰时旺早岁丰肥」——月支十二宫「衰」位（getTwelveChangsheng 单源：甲衰辰/丙戊衰未/庚衰戌/壬衰丑/乙辛衰丑/丁己衰辰/癸衰戌）+时柱印比帮扶
 *   「心高者魁罡为祸性顺者六合为祥」「谋畧多因于壬癸威猛必本于丙丁」「甲乙顺而仁慈大量」——性情句群（魁罡日=庚辰庚戌壬辰戊戌；六合对≥2；日干五行党众≥4）
 *   「穷途逢刼危疑必犯自刑」——劫财透干+自刑支（辰午酉亥）两见
 *   「生时旺气朝元必有晚福」——年月柱藏干全无印比而时柱印比归聚（合计≥2）
 * 对拍定谳（憎爱赋全段 82 句切句 58 在库/24 缺）：已装=R51-R56 六判；诚实登记不装=（①「无絶至絶财命倾危/求生得生」=岁运域沿例
 * ②「帝座守文章之舘/贵马防于学堂」=学堂贵马同象 B2319 学堂逢驿马+贵人在库③「贵地逢伤/平生祸福頼于日时」=泛句
 * ④「徒绞之刑/黔面之苦/五鬼雷伤虎咬」=凶灾列举句无独立判据⑤「合财之地/岁宜生运/禄防之年」=岁运域⑥「水火合于情性/
 * 本重主轻/月衰时旺早岁丰肥已在 R53/时干带禄已 R52」其余泛修辞句）；「绝处逢财妻子应难谐老」=与 R47 五行绝处禄马扶身
 * 同象（绝位藏财），语义互文冲突保守不装（R47 正面已收）。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { assessShengKeZhihua } from '../../src/engine/bazi/bazi_shengke_zhihua';

const root = resolve(__dirname, '../..');
const P = (s: string) => { const [gan, zhi] = s.split(''); return { gan, zhi }; };
const RUN = (arr: string[], d: string) => assessShengKeZhihua(arr.map(P), d).map((h) => h.key);

describe('B3059 憎爱赋句群 R51-R56', () => {
  it('0. 语证 verbatim（源文件锚）', () => {
    const seg = readFileSync(resolve(root, 'docs/古籍原文/三命通会_殆知阁.txt'), 'utf-8');
    const window = seg.slice(410795, 412230);
    for (const q of ['憎爱赋', '日时居鬼库之中忧多乐少', '时干带禄朝元定主安然获福', '月衰时旺早岁丰肥', '心高者魁罡为祸性顺者六合为祥', '穷途逢刼危疑必犯自刑', '生时旺气朝元必有晚福']) {
      expect(window).toContain(q);
    }
  });

  it('R51 日时居鬼库（甲日丑=金库藏辛官）', () => {
    expect(RUN(['辛未', '己巳', '甲申', '癸丑'], '甲')).toContain('riShiGuiKu');
  });

  it('R52 时干带禄朝元', () => {
    expect(RUN(['辛未', '丁酉', '甲子', '甲子'], '甲')).toContain('shiGanDaiLu');
  });

  it('R53 月衰时旺（甲月辰=衰位+时印比）', () => {
    expect(RUN(['庚子', '戊辰', '甲申', '癸酉'], '甲')).toContain('yueShuaiShiWang');
  });

  it('R54 性情句群（魁罡/六合/壬癸丙丁甲乙）', () => {
    expect(RUN(['甲子', '壬申', '庚辰', '戊寅'], '庚')).toContain('kuiGangWeiHuo');
    expect(RUN(['壬子', '壬子', '壬子', '庚申'], '壬')).toContain('renGuiMouLue');
    expect(RUN(['丙午', '丙寅', '丙午', '丙申'], '丙')).toContain('bingDingWeiMeng');
    expect(RUN(['甲寅', '乙卯', '甲子', '乙亥'], '甲')).toContain('jiaYiRenCi');
  });

  it('R55 穷途逢劫犯自刑（劫透+午午）', () => {
    expect(RUN(['庚辰', '乙酉', '甲午', '庚午'], '甲')).toContain('qiongTuFengJie');
  });

  it('R56 生时旺气朝元（年月无帮时柱双帮）', () => {
    // 年月须全无印比（丙寅月寅藏甲=比肩会误触 nySupport→用辛巳月巳藏丙戊=食+财）
    expect(RUN(['庚午', '辛巳', '甲申', '癸亥'], '甲')).toContain('shengShiWangQi');
  });

  it('R51-R56 已入 engine 源码（静态锚）', () => {
    const s = readFileSync(resolve(root, 'src/engine/bazi/bazi_shengke_zhihua.ts'), 'utf-8');
    for (const anchor of ["'riShiGuiKu'", "'shiGanDaiLu'", "'yueShuaiShiWang'", "'kuiGangWeiHuo'", "'liuHeWeiXiang'", "'renGuiMouLue'", "'bingDingWeiMeng'", "'jiaYiRenCi'", "'qiongTuFengJie'", "'shengShiWangQi'", 'B3059 批六']) {
      expect(s).toContain(anchor);
    }
  });
});
