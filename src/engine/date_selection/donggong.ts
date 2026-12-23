/**
 * 董公法（donggong）— 董德彰《选择要览》逐月逐日实装
 *
 * 权威锚（docs/gj/txt/donggong_zeji.txt，B904 取证落盘，五源）：
 * ①天玉宫·董公择日法（正月逐日 8 格最规整）
 * ②zgjm.wiki·董公選擇日要覽（五月逐日 7 格繁体直录）
 * ③中华典藏·董公择日要览_董德彰（十二建星起例：建星子月起子，丑为除，寅为满，卯为平……
 *   建=岁君元神吉凶众神之主，可坐不可向/除=四利太阳小吉/满=土瘟四利丧门凶又天富小吉/
 *   平=三台士曲四利太阳大吉）
 *
 * 结构：逐月×建除十二神×逐干支——建星随月建流转（正月建寅：寅=建、卯=除、辰=满……），
 * 每格含建除神名+吉凶神煞+宜忌+干支例外（煞集中宫/正四废/天赦等）。
 *
 * B658 背景：congchen「董公日子：每月初七、廿一为吉」系臆造简化已移除（红线 4/3）；
 * 本模块按 B904 语料重建——正月 8 格+五月 7 格逐字实装，缺格（成/收/开/闭等）中性
 * 注记不臆造（红线 4），待后续取证补全后再实装该月全格。
 */
import { getDayPillar, createBaseCandidate } from './utils';
import { recommendHoursForEvent } from './event_hours';
import type { DateSelectionMethod } from './types';

/** 建除十二神序（建星随月建流转：日支=月支+n → 第 n 星） */
export const JIANXING_STAR = ['建', '除', '满', '平', '定', '执', '破', '危', '成', '收', '开', '闭'] as const;

export type DonggongVerdict = '大吉' | '次吉' | '凶' | '更凶' | '中性';

export interface DonggongCell {
  /** 建除神名 */
  star: string;
  /** 吉凶判定 */
  verdict: DonggongVerdict;
  /** 吉凶神煞名（往亡/天富/天贼/黄罗/紫檀/朱雀/勾绞/小红沙等） */
  stars: string;
  /** 宜忌/应期注记 */
  notes: string;
  /** 干支例外（煞集中宫/正四废/天赦等，键=干支） */
  ganzhiExceptions?: Record<string, string>;
}

/** 正月（建寅）——天玉宫版逐字 */
export const DONGGONG_ZHENG_YUE: Record<string, DonggongCell> = {
  '建': { star: '建', verdict: '凶', stars: '往亡', notes: '不利起造、婚姻、纳采；主家长病、招官司；六十日至一百二十日内损小口，一年内见重丧，百事不宜' },
  '除': { star: '除', verdict: '凶', stars: '', notes: '不宜起造、婚姻；犯之六十日内损家长、招官司，三五年内见凶、冷退' },
  '满': { star: '满', verdict: '凶', stars: '天富、天贼、天罗', notes: '百事皆忌，犯之主起首杀人、损财大凶；余辰日亦不吉', ganzhiExceptions: { '甲辰': '虽有气、却与戊辰同，杀集中宫' } },
  '平': { star: '平', verdict: '凶', stars: '小红沙、朱雀、勾绞、到州星', notes: '犯之主招官司、损家长、宅女娘妇；三五年内重重不利，破财大凶' },
  '定': { star: '定', verdict: '大吉', stars: '黄沙、黄罗、紫檀、天皇、地皇、金银库楼、田塘财库、贮星盖照', notes: '宜修造、安葬、移徙、开张、出行、婚姻；六十日至一百二十日内进横财田产，大作大发、小作小发' },
  '执': { star: '执', verdict: '凶', stars: '天贼、朱雀、勾绞', notes: '六十日至一百二十日内损六畜、伤骡马、成恶疾', ganzhiExceptions: { '乙未': '煞集中宫，更忌起造、入宅、婚姻、开张、修整' } },
  '破': { star: '破', verdict: '凶', stars: '朱雀、勾绞', notes: '招官司口舌、退牲财，三五年内见寡妇丑事', ganzhiExceptions: { '庚申': '正四废，更凶' } },
  '危': { star: '危', verdict: '凶', stars: '正四废', notes: '不宜用事；惟丁酉天德、福星盖照，宜安葬、还福愿、出行、开张、参官、见贵吉；只不宜起造及婚姻', ganzhiExceptions: { '辛酉': '正四废，余酉不可用' } },
  '成': { star: '成', verdict: '凶', stars: '天喜却是地网', notes: '诸事不宜，犯之主家长病、人口不安、冷退', ganzhiExceptions: { '丙戌': '煞集中宫，主首杀人，兄弟不义，生离死别', '戊戌': '煞集中宫，主首杀人，兄弟不义，生离死别', '庚戌': '煞集中宫，主首杀人，兄弟不义，生离死别', '壬戌': '煞集中宫，主首杀人，兄弟不义，生离死别' } },
  '收': { star: '收', verdict: '凶', stars: '勾绞', notes: '不宜用事，犯之损家长、害子孙；六十日至一百二十日内主南方刑害、男女多灾，大凶；惟平日地支与月建阴阳合德者次吉' },
  '开': { star: '开', verdict: '凶', stars: '甲子自死之金；壬子木打宝瓶', notes: '不宜起造、婚姻、入宅、开张；戊子、丙子、庚子惟水土生人用之大吉，内有黄罗紫檀天皇地皇金银宝藏联珠众星盖照，六十日至一百二十日内得大财', ganzhiExceptions: { '甲子': '自死之金，五行阴忌之日', '壬子': '木打宝瓶，北方沐浴之地' } },
  // 闭丑日：B911 补全确认（天玉宫）
  '闭': { star: '闭', verdict: '凶', stars: '', notes: '不利婚姻、起造，防虎蛇伤人，骡马踢成恶疾，贫病，大凶' },
};

/** 五月（建午）——zgjm.wiki 版繁体直录 */
export const DONGGONG_WU_YUE: Record<string, DonggongCell> = {
  '建': { star: '建', verdict: '凶', stars: '天地转煞', notes: '余午日埋葬不利；别事主招官司、口舌、孤寡、穷病——五月逢午皆属天地转煞', ganzhiExceptions: { '甲午': '天赦，虽是转煞，埋葬用之次吉' } },
  '除': { star: '除', verdict: '凶', stars: '', notes: '忌娶亲、开张、入宅、修造，主退人口、生疾病、损财', ganzhiExceptions: { '乙未': '最为不利' } },
  '满': { star: '满', verdict: '次吉', stars: '天富、天喜', notes: '甲申、丙申、戊申宜安葬、起造、婚姻、入宅、开张、出行次吉，不宜动土', ganzhiExceptions: { '庚申': '只宜安葬，不宜修造、入宅', '壬申': '西沉之日五行无气不可用，虽是葬日月令不利' } },
  '平': { star: '平', verdict: '凶', stars: '小红沙、朱雀、勾绞、到州星', notes: '主招官司、损长幼、伶仃，百事不宜，犯之大凶' },
  '定': { star: '定', verdict: '大吉', stars: '黄罗、紫檀、天皇、地皇、金银宝、藏田塘、库珠、聚禄、驾马御圣游、顽星盖照', notes: '起造、兴工、动土、入宅、开张、婚姻、埋葬诸事加官进爵、生贵子、益横财', ganzhiExceptions: { '丙戌': '煞入中宫，虽有吉星相解终难受益', '壬戌': '煞入中宫，虽有吉星相解终难受益' } },
  '执': { star: '执', verdict: '次吉', stars: '', notes: '乙亥可小修次吉；丁亥、己亥又次吉', ganzhiExceptions: { '辛亥': '阴府决遗之日', '癸亥': '六甲穷日正四废大凶' } },
  '破': { star: '破', verdict: '凶', stars: '天贼', notes: '不宜娶' },
  '危': { star: '危', verdict: '凶', stars: '', notes: '丁丑、癸丑不宜娶親、造作、安葬、入宅，犯之田產不收、財物失脫、虎咬蛇傷，大凶；余丑亦不吉損六畜招官司' },
  '成': { star: '成', verdict: '大吉', stars: '黄沙；天喜；丙寅天月二德；黄羅紫檀', notes: '丙寅天、月二德，庚寅、戊寅、甲寅有黄羅紫檀天皇地皇金銀庫樓' },
  // 危丑/成寅已补；收/开/闭：B904 语料缺格——中性注记不臆造（红线 4）
};

/** 二月（建卯）——天玉宫版逐字 */
export const DONGGONG_ER_YUE: Record<string, DonggongCell> = {
  '建': { star: '建', verdict: '凶', stars: '天地转煞', notes: '不宜用事，犯之损家长及少房、子孙遭瘟疫；三年五年或迟至九年横讼败亡——二月建卯日皆为天地转煞之日' },
  '除': { star: '除', verdict: '凶', stars: '', notes: '不利移居入宅、婚姻、开张一切营为；犯之六十日至一百二十日内主招官司、损财、败田蚕、失产业', ganzhiExceptions: { '甲辰': '杀集中宫更凶，主三五年内损宅长', '戊辰': '杀集中宫更凶，主三五年内损宅长' } },
  '满': { star: '满', verdict: '大吉', stars: '黄罗、紫檀、田塘库贮星', notes: '不宜动土（往亡天空）；如修造百事俱吉，若在乾巽二宫起造皆吉；出行、开张、婚姻、入宅；年内生贵子、田蚕兴旺、永代吉昌', ganzhiExceptions: { '己巳': '' } },
  '平': { star: '平', verdict: '凶', stars: '', notes: '只宜做生基（寿木及喜墓）；六十日至一百二十日内招官司、损人口，三六九年冷退' },
  '定': { star: '定', verdict: '凶', stars: '白虎入中宫（乙未）', notes: '不利婚姻、起造；系阴宫主事，不宜向家内动作，一切屋外修为不妨', ganzhiExceptions: { '癸未': '水入秦州（癸水当长生相旺），内有黄罗、紫檀、天皇、地皇星盖照，利人眷、添子孙、进田地，大吉', '乙未': '白虎入中宫更凶，犯之损人口' } },
  '执': { star: '执', verdict: '大吉', stars: '天月二德、黄罗、紫檀、金银库楼、宝藏星', notes: '宜修造动土、埋葬、婚姻、开张、入宅、出行等事', ganzhiExceptions: { '庚申': '正四废，百事皆忌' } },
  '破': { star: '破', verdict: '凶', stars: '小虹砂、天贼', notes: '不利婚姻；犯之六十日至一百二十日内招官司、阴人劫', ganzhiExceptions: { '辛酉': '正四废更凶，此日乃月破大凶之日' } },
  '开': { star: '开', verdict: '凶', stars: '', notes: '不利造作、装修、婚姻、会亲；犯之主田蚕不收、室有产厄、汤火之灾', ganzhiExceptions: { '丁丑': '煞入中宫更凶，主官司、损小口、小人侵害', '癸丑': '煞入中宫更凶，主官司、损小口、小人侵害' } },
  '闭': { star: '闭', verdict: '凶', stars: '黄沙、活曜星', notes: '宜合板、作生基，但不利修造、动土及婚姻、入宅、开张；是日乃五行无气，平常之用则可，虽无大害但不用为妙' },
  // 危/成/收：B904 语料缺格——中性注记不臆造（红线 4）
};

/** 三月（建辰）——jinhaw.cn 版逐字 */
export const DONGGONG_SAN_YUE: Record<string, DonggongCell> = {
  '建': { star: '建', verdict: '凶', stars: '地网、勾绞', notes: '不利修造、安葬、婚姻、开张；犯之主汤火惊伤，纵生男生女皆丑拙恶陋无益', ganzhiExceptions: { '甲辰': '煞入中宫更凶，主三年内家破人亡', '戊辰': '煞入中宫更凶，主三年内家破人亡' } },
  '除': { star: '除', verdict: '大吉', stars: '', notes: '丁巳宜修造、入宅、移居、动土、婚姻等事大吉；己巳造作入宅等事亦吉', ganzhiExceptions: { '丁巳': '宜修造、入宅、移居、动土、婚姻，大吉', '己巳': '造作入宅等事亦吉，如埋葬犯重丧不利', '乙巳': '有十恶凶', '辛巳': '有猖鬼败亡又是十恶伐日不宜用', '癸巳': '天上空亡又犯土鬼不宜用' } },
  '满': { star: '满', verdict: '凶', stars: '天富', notes: '甲午有土鬼；丙午平常不能见吉；戊午有猖鬼败亡并犯重丧，安葬亦不宜', ganzhiExceptions: { '庚午': '十恶日不可用', '壬午': '天月二德，用之次吉' } },
  '平': { star: '平', verdict: '凶', stars: '天罡、勾绞、朱雀（乙未）', notes: '与正五月相似，不宜用事，即小小营为亦不利；乙未更加凶险' },
  '定': { star: '定', verdict: '大吉', stars: '', notes: '甲申、丙申宜斩草、破土、定磉、拴架、安葬，大吉；主二三年内益子孙、进财禄', ganzhiExceptions: { '壬申': '有天月二德、黄罗、紫檀、天皇、地皇、金银库楼星盖照，十全大吉大利', '戊申': '天罡、空亡、猖鬼、败亡煞临，凶', '庚申': '正四废亦凶，申属往亡日，出行出军赴任不宜取此' } },
  // 执酉残段/危/成/收/开/闭：B904 语料缺格——中性注记不臆造（红线 4）
};

/** 四月（建巳）——8s8s/howzhan 版逐字 */
export const DONGGONG_SI_YUE: Record<string, DonggongCell> = {
  '建': { star: '建', verdict: '凶', stars: '小红沙', notes: '不利出行、嫁娶、安葬、造作、入宅、开张；犯之主冷退、疾病、田蚕不收、客死不归、财产破散，受死之日也' },
  '除': { star: '除', verdict: '大吉', stars: '黄沙；庚午月德；甲午壬午黄罗紫檀天皇地皇星', notes: '甲午、壬午宜修造、婚姻、开张、出行、入宅；六十日至一百二十日内增田地、进人口、生贵子，大旺', ganzhiExceptions: { '丙午': '天地转煞，用之凶', '戊午': '天地转煞，用之凶', '庚午': '月德' } },
  '满': { star: '满', verdict: '次吉', stars: '天富、天贼；辛未天月二德；己未火星', notes: '宜定磉、造架、埋葬，但婚姻、起造二事不载；白虎入中宫，用之非不利，须查年月日有吉星与命宫相合方可；月厌天贼犯之主凶冷退' },
  '平': { star: '平', verdict: '凶', stars: '朱雀、勾绞', notes: '不利起造、出行、安葬、婚姻、入宅；主招官司、口舌、小口生灾', ganzhiExceptions: { '甲申': '煞入中宫更凶，必主小人牵连、祸事、破财', '庚申': '煞入中宫更凶，必主小人牵连、祸事、破财' } },
  '定': { star: '定', verdict: '凶', stars: '九土鬼', notes: '不宜动土、安葬；若小小营为四月酉为次吉之日；如婚姻、入宅、修造断不可用，主凶' },
  '执': { star: '执', verdict: '凶', stars: '勾绞', notes: '丙戌、壬戌煞入中宫百事大凶；甲戌小小营为次吉', ganzhiExceptions: { '丙戌': '煞入中宫，百事大凶', '壬戌': '煞入中宫，百事大凶', '甲戌': '小小营为次吉' } },
  // 破亥/危子残段/成/收/开/闭：B904 语料缺格——中性注记不臆造（红线 4）
};

/** 六月（建未）——8s8s/ichingtrilogy 版逐字 */
export const DONGGONG_LIU_YUE: Record<string, DonggongCell> = {
  '建': { star: '建', verdict: '凶', stars: '煞入中宫（乙未）', notes: '乙未煞入中宫，不利修造、婚姻、入宅、开张、上官；犯之招时气瘟疫、损人、失旧物，大凶' },
  '除': { star: '除', verdict: '大吉', stars: '天月二德（甲申）、黄罗、紫檀星', notes: '甲申利竖柱、起造、安葬、动土、开山、斩草、出行、开张，百事皆吉；戊申、壬申亦大吉', ganzhiExceptions: { '丙申': '五行无气，不可用', '庚申': '慎用' } },
  '满': { star: '满', verdict: '次吉', stars: '天喜、天富', notes: '乙酉、辛酉伐木、拴架、定磉、起造乃次吉；己酉九土鬼日；癸酉小葬日又犯黑煞仅可备急用；丁酉亦不利——吉中有凶用之宜慎', ganzhiExceptions: { '己酉': '九土鬼日', '癸酉': '小葬日又犯黑煞，仅可备急用', '丁酉': '亦不利' } },
  '平': { star: '平', verdict: '凶', stars: '朱雀、勾绞、到州星', notes: '不利入宅、婚姻；犯之招官司、损人口、退血财，大凶', ganzhiExceptions: { '甲戌': '玄女偷修之日，八方俱白，二十四向诸神朝天，有气之日可用' } },
  '定': { star: '定', verdict: '大吉', stars: '黄罗、紫檀、天皇、地皇（丁亥）；文昌（乙亥）', notes: '丁亥有黄罗紫檀天皇地皇星盖照；乙亥文昌值日，宜出行、入宅、婚姻、入学、修造、动土、参官、见贵，招财禄、生贵子，大作大发', ganzhiExceptions: { '己亥': '火星', '辛亥': '妇人之金阴气全盛，不宜用', '癸亥': '六甲穷日五行无气，不宜用' } },
  '执': { star: '执', verdict: '次吉', stars: '黄沙', notes: '丙子、庚子利起造、兴工、动土、及仓库、入宅、移徙、开张' },
  // 破丑/危寅残段/成/收/开/闭：B904 语料缺格——中性注记不臆造（红线 4）
};

/** 十月（建亥）——laiboyee 董公選擇日要覽逐字 */
export const DONGGONG_SHI_YUE: Record<string, DonggongCell> = {
  '建': { star: '建', verdict: '凶', stars: '', notes: '不利起造、开张、嫁娶、入宅、出行、安葬；用之招官司、损家长；乙亥、己亥亦只宜小作营为，缘十月建亥不利' },
  '除': { star: '除', verdict: '凶', stars: '转煞', notes: '虽是五行旺相，但秋冬交界之初有转煞之凶；古云转煞而伤未可轻用', ganzhiExceptions: { '甲子': '天赦，不是转煞' } },
  '满': { star: '满', verdict: '凶', stars: '天富、天成、天贼', notes: '丁丑、癸丑煞入中宫不利起造、嫁娶；余丑亦不宜用只可清魂入墓；凡金入丑宫五行无气，并犯月厌天贼之凶', ganzhiExceptions: { '丁丑': '煞入中宫', '癸丑': '煞入中宫' } },
  '平': { star: '平', verdict: '凶', stars: '天富、天成、到州星', notes: '事到官府而后散；壬寅、庚寅次吉小小修为则可，大作不宜；余寅日凶', ganzhiExceptions: { '甲寅': '上吉', '壬寅': '次吉', '庚寅': '次吉' } },
  '定': { star: '定', verdict: '大吉', stars: '乙卯天德', notes: '乙卯天德、辛卯、己卯宜动土、兴工、定磉、上梁、嫁娶、入宅、出行、开张等用之，吉曜照临；余卯次吉' },
  '执': { star: '执', verdict: '凶', stars: '天月二德（甲辰）', notes: '甲辰只可偷修，若起造、兴工、嫁娶、入宅则不利；十月虽不是败日然终有凶；余辰亦不利，惟丙辰可开山斩草安葬次吉', ganzhiExceptions: { '戊辰': '煞入中宫，大凶', '丙辰': '可开山、斩草、安葬次吉' } },
  '破': { star: '破', verdict: '凶', stars: '小红沙、朱雀、勾绞', notes: '诸事不宜；丁巳正四废，犯之雷霆散败、横事、失财', ganzhiExceptions: { '乙巳': '有天德，小小营为用之次吉', '丁巳': '正四废，犯之雷霆散败、横事、失财' } },
  // 危午残段/成/收/开/闭：B904 语料缺格——中性注记不臆造（红线 4）
};

/** 七月（建申）——howzhan 野山老人版逐字 */
export const DONGGONG_QI_YUE: Record<string, DonggongCell> = {
  '建': { star: '建', verdict: '凶', stars: '', notes: '戊申天赦，甲申、壬申为比和之日只宜埋葬，然月建大凶不可用；庚申煞入中宫、丙申五行无气更主凶', ganzhiExceptions: { '戊申': '天赦', '庚申': '煞入中宫', '丙申': '五行无气，更主凶' } },
  '除': { star: '除', verdict: '次吉', stars: '往亡', notes: '乙酉无凶星，开山、斩草、安葬、兴工、定磉、拴架、修方、造作、出行、开张、入宅、移居，次吉', ganzhiExceptions: { '己酉': '九土鬼', '丁酉': '凶败', '癸酉': '伏剑之金，北方黑煞将军之气，损伤凶恶', '辛酉': '天地转煞，正四废，凶' } },
  '满': { star: '满', verdict: '次吉', stars: '天富、天贼', notes: '满戌日有天富天贼；丙戌、壬戌煞入中宫（朱雀勾绞白虎）用之主招官司、家门衰败、损人口、疾病缠绵，大凶忌之', ganzhiExceptions: { '丙戌': '朱雀勾绞白虎入中宫，大凶忌之', '壬戌': '朱雀勾绞白虎入中宫，大凶忌之' } },
  '平': { star: '平', verdict: '凶', stars: '螣蛇', notes: '螣蛇缠绕，损人口、遭官司、口舌、横祸，凶' },
  '定': { star: '定', verdict: '大吉', stars: '黄罗、紫檀（丙子）', notes: '丙子水洁净之时又遇旺地，宜修造、安葬、娶亲、开张、出行、入宅、兴工、动土大吉；庚子、戊子次吉', ganzhiExceptions: { '壬子': '木打宝瓶水不逢时，乃叶落之木', '甲子': '自死之金，此值秋金杀气方盛，不宜用' } },
  '执': { star: '执', verdict: '凶', stars: '朱雀、勾绞、螣蛇、白虎入中宫', notes: '有朱雀、勾绞、螣蛇、白虎入中宫之煞' },
  // 破寅/危卯残段/成/收/开/闭：B904 语料缺格——中性注记不臆造（红线 4）
};

/** 八月（建酉）——8s8s/howzhan 版逐字 */
export const DONGGONG_BA_YUE: Record<string, DonggongCell> = {
  '建': { star: '建', verdict: '凶', stars: '小红沙、天成；天地转煞', notes: '乃五行自败之时，百事皆凶，兼犯天地转煞更凶；遭官司、产厄、水火生灾、子孙逃散、家败不止' },
  '除': { star: '除', verdict: '次吉', stars: '天月二德（庚戌）', notes: '庚戌天月二德，戊戌、甲戌宜兴工、动土、入宅、开张、婚姻等事，用之次吉', ganzhiExceptions: { '丙戌': '煞入中宫，诸事不宜，犯之主失财冷退，大凶', '壬戌': '煞入中宫，诸事不宜，犯之主失财冷退，大凶' } },
  '满': { star: '满', verdict: '大吉', stars: '天富；乙亥文昌；丁亥己亥黄罗紫檀天皇地皇禄马诸星', notes: '利起造、兴工、动土、拴架、入宅、嫁娶、开张、出行、营为诸事，大作大发；六十日、一百二十日内迟至一年内便见获财，成家生贵子、旺田产、兴六畜', ganzhiExceptions: { '辛亥': '阴府决遗之日，非阳间所用', '癸亥': '六甲穷日，五行无气，不可用' } },
  '平': { star: '平', verdict: '凶', stars: '往亡、朱雀、勾绞', notes: '招官司，损宅长；丙子水洁净之时，庚子火星傍天月二德，戊子等三日利起造、嫁娶、入宅、出行、动土，用之却吉', ganzhiExceptions: { '丙子': '水洁净之时，用之却吉', '庚子': '火星傍天月二德，用之却吉', '戊子': '用之却吉', '甲子': '亦有火星但北方黑煞之气', '壬子': '草木凋零之时五行无气，不可用' } },
  '定': { star: '定', verdict: '次吉', stars: '', notes: '辛丑、癸丑、乙丑、丁丑亦次吉；惟己丑不利诸事不宜，犯之主疾病生災，凶', ganzhiExceptions: { '己丑': '不利，诸事不宜，犯之主疾病生災，凶' } },
  '破': { star: '破', verdict: '凶', stars: '天贼', notes: '癸卯、己卯用…' },
  // 危/成/收/开/闭：B904 语料缺格——中性注记不臆造（红线 4）
};

/** 九月（建戌）——8s8s 版逐字 */
export const DONGGONG_JIU_YUE: Record<string, DonggongCell> = {
  '建': { star: '建', verdict: '凶', stars: '', notes: '丙戌天月二德却吉；余戌不利，若用之主损财、贫穷大凶', ganzhiExceptions: { '丙戌': '天月二德，却吉' } },
  '除': { star: '除', verdict: '大吉', stars: '天成', notes: '乙亥、丁亥宜起造、开张、嫁娶、入宅、出行、动土，诸事大吉，子孙兴旺，永远富贵', ganzhiExceptions: { '癸亥': '六甲穷日，不可用', '辛亥': '纯阴之气，非阳间所用', '己亥': '火星，惟起造、嫁娶吉' } },
  '满': { star: '满', verdict: '大吉', stars: '黄沙、天富', notes: '丙子水洁净之时，兼有天月二德、黄罗紫檀天皇地皇层霄连珠禄马诸吉星，宜嫁娶、开张、出行、入宅、兴工、动土、定磉、拴架、安葬，益家门利子孙，六十日、一百二十日内便验', ganzhiExceptions: { '壬子': '木打宝瓶，草木凋零，大凶', '甲子': '有黄罗紫檀星盖照，可用' } },
  '平': { star: '平', verdict: '凶', stars: '小红沙、朱雀、勾绞', notes: '有福生惜被月建冲破；招官司、拮据，诸事不利' },
  // 定寅/执卯/破辰/危巳/成午/收未/开申/闭酉：B904 语料缺格——中性注记不臆造（红线 4）
};

/** 十一月（建子）——8s8s 版逐字 */
export const DONGGONG_SHIYI_YUE: Record<string, DonggongCell> = {
  '建': { star: '建', verdict: '凶', stars: '火星', notes: '甲子天赦日进神惜被月建冲破，用之主官司、破败；丙子进神为地转亦与月建相冲，终是吉中凶兆，主先益后害，冰消瓦裂之时', ganzhiExceptions: { '甲子': '天赦日进神，惜被月建冲破' } },
  '除': { star: '除', verdict: '大吉', stars: '天瘟', notes: '乙丑金墓之乡，宜娶亲、起造、出行、开张、动土、伐木、开山，有吉星盖照，主贵人接引、谋望遂意；余丑次吉' },
  '满': { star: '满', verdict: '大吉', stars: '黄沙、天富', notes: '是土瘟但不宜动土，然有福星并黄罗、紫檀、天皇、地皇星盖照，宜婚姻、入宅、起造、安葬、出行、开张，百事顺遂', ganzhiExceptions: { '壬寅': '次吉', '庚寅': '次吉', '甲寅': '又次吉' } },
  '平': { star: '平', verdict: '凶', stars: '天贼', notes: '辛卯火星却犯朱雀勾绞，用之招官司、损财物、起争斗、伤情义、多恶疾；余卯主父子兄弟不义、争斗、自缢，恶人劫害破败，大凶', ganzhiExceptions: { '乙卯': '一日次吉' } },
  '定': { star: '定', verdict: '凶', stars: '天罗地网', notes: '贵人不临，营为不利，煞入中宫犯之杀人；是日乃死气之日，犯官符劫煞飞宫官符同到此方', ganzhiExceptions: { '壬辰': '虽犯官符内有天德黄罗紫檀天皇地皇星盖照，只宜安葬、安门、嫁娶、入宅，余事慎用' } },
  // 执巳：B904 残段（乙巳、癸巳、己巳…）；破午待取证不臆造
  '危': { star: '危', verdict: '大吉', stars: '', notes: '丁未大海水潔淨之時，用之百事全吉；己未埋葬次吉；此二日用事主進人口、增田產、得橫財', ganzhiExceptions: { '辛未': '諸事不利', '癸未': '諸事不利', '乙未': '煞入中宮，更兇' } },
  '成': { star: '成', verdict: '大吉', stars: '天喜；黄羅、紫檀、金銀寶藏庫樓', notes: '壬申天月二德，甲申、戊申五行有氣之時，一切作為、百福駕臻、諸事順遂、生貴子、旺財祿', ganzhiExceptions: { '庚申': '只宜安葬及屋外小小修造則可，起造婚姻入宅開張立見凶禍，五行无气煞神聚入中宮', '丙申': '驚犯鬼哭神號，更宜慎之' } },
  '收': { star: '收', verdict: '凶', stars: '小紅沙、到州星', notes: '主事到官而後散，只宜埋葬次吉，忌起造、開張、出行、入宅、嫁娶；犯之官非、冷退、損傷財物，兇；余酉不利' },
  '开': { star: '开', verdict: '次吉', stars: '往亡', notes: '小葬亦僅備於急用乃次吉；甲戌八方俱白二十四向諸神朝天玄女偷修之日可用', ganzhiExceptions: { '丙戌': '煞入中宮，諸事忌用', '壬戌': '煞入中宮，諸事忌用', '甲戌': '八方俱白，玄女偷修之日，可用' } },
  '闭': { star: '闭', verdict: '大吉', stars: '文昌贵显之星（乙亥、己亥）；黄罗、紫檀、天皇', notes: '乙亥、己亥文昌贵显之星黄罗紫檀天皇' },
};

/** 十二月（建丑）——8s8s/howzhan 野山老人版逐字 */
export const DONGGONG_SHIER_YUE: Record<string, DonggongCell> = {
  '建': { star: '建', verdict: '次吉', stars: '小红沙、往亡', notes: '乙丑、己丑宜开山、斩草、兴工、动土、嫁娶、开张、出行、入宅，次吉之日', ganzhiExceptions: { '丁丑': '煞入中宫，不宜鼓乐、喧哗、婚姻，主刑家长、宅母', '癸丑': '六煞入中宫，损伤人口，凶' } },
  '除': { star: '除', verdict: '大吉', stars: '火星、天月二德（庚寅）；黄罗、紫檀、宝辇库珠、福禄、文昌、禄马', notes: '甲寅、丙寅、壬寅盖众吉星照临，宜起造、婚姻、安葬、入宅、开张、出行，百事顺利，家门发达、田产双进、名登虎榜；※版本歧义：ichingtrilogy 引协纪「十二月寅为天贼」二说存参（既有先例）', ganzhiExceptions: { '戊寅': '亦有火星，乃次吉之日可用' } },
  '满': { star: '满', verdict: '次吉', stars: '天富、土瘟', notes: '不宜动土，天瘟一人；用卯日娶亲、问名小吉，但有六成六不合之疑；惟辛卯造作兴工乃次吉', ganzhiExceptions: { '辛卯': '造作、兴工，乃次吉之日' } },
  '平': { star: '平', verdict: '凶', stars: '到州星', notes: '事到官而后散；戊辰草木雕零之时五行无气，乃退星又兼煞入中宫，诸事不利，凶', ganzhiExceptions: { '壬辰': '宜埋葬、娶亲、兴工、出行、入宅，次吉', '庚辰': '天月二德，宜小作亦次吉', '戊辰': '五行无气退星，煞入中宫，诸事不利，凶' } },
  '定': { star: '定', verdict: '凶', stars: '天成；一云官符星', notes: '是死气之日，如修方值飞宫州县官符立见' },
  '执': { star: '执', verdict: '大吉', stars: '天月二德（庚午）；黄羅、紫檀、天皇、地皇、金銀、庫樓', notes: '主益子孫、旺家門、進田產、遷祿位；壬午並吉；餘午次吉', ganzhiExceptions: { '丙午': '正四廢，凶' } },
  '破': { star: '破', verdict: '凶', stars: '', notes: '丁未水居巨蟹；癸未水入秦州内有文昌贵显之星，动工、兴工、出行、入宅、娶親、開張百事大吉', ganzhiExceptions: { '癸未': '水入秦州，内有文昌贵显之星，百事大吉（例外不计分）', '己未': '煞入中宮，凶', '辛未': '煞入中宮，凶', '乙未': '亦不利' } },
  '危': { star: '危', verdict: '次吉', stars: '天月二德（庚申）', notes: '宜修理、安葬，小小營為次吉；大起造開張入宅婚姻卻不宜，煞入中宮不利家長人眷；甲申起造安葬二事吉；丙申壬申只宜埋葬', ganzhiExceptions: { '甲申': '起造、安葬二事吉', '丙申': '只宜埋葬', '壬申': '只宜埋葬' } },
  // 成酉/收戌/开亥/闭子：B904 语料缺格——中性注记不臆造（红线 4）
};

/** 月建→董公逐月表（正月建寅=公历 2 月起，B606 月建约定与 huangdao/jianchu MONTH_JIAN 同源） */
export const DONGGONG_TABLE: Record<string, Record<string, DonggongCell>> = {
  '寅': DONGGONG_ZHENG_YUE, // 正月
  '卯': DONGGONG_ER_YUE,    // 二月
  '辰': DONGGONG_SAN_YUE,   // 三月
  '巳': DONGGONG_SI_YUE,    // 四月
  '午': DONGGONG_WU_YUE,    // 五月
  '未': DONGGONG_LIU_YUE,   // 六月
  '申': DONGGONG_QI_YUE,    // 七月
  '酉': DONGGONG_BA_YUE,    // 八月
  '戌': DONGGONG_JIU_YUE,   // 九月
  '亥': DONGGONG_SHI_YUE,   // 十月
  '子': DONGGONG_SHIYI_YUE, // 十一月
  '丑': DONGGONG_SHIER_YUE, // 十二月——全十二月覆盖
};

/** 建星判定：日支=月支+n → 第 n 建星（十二建星起例：建星子月起子，丑为除……） */
export function getJianxing(monthBranch: string, dayBranch: string): string {
  const ZHI = '子丑寅卯辰巳午未申酉戌亥';
  const mi = ZHI.indexOf(monthBranch);
  const di = ZHI.indexOf(dayBranch);
  if (mi < 0 || di < 0) return '';
  return JIANXING_STAR[(di - mi + 12) % 12];
}

/** 评分尺度：参照建除法与 B654 鸣吠法（±15 档）——大吉 +15/次吉 +8/凶 -15/更凶 -20 */
const VERDICT_SCORE: Record<DonggongVerdict, number> = {
  '大吉': 15, '次吉': 8, '凶': -15, '更凶': -20, '中性': 0,
};

export const donggongMethod: DateSelectionMethod = {
  id: 'donggong',
  name: '董公法',
  description: '董德彰《选择要览》十二月建除法：建星随月建流转，逐月逐日吉凶',
  score(ctx, year, month, day) {
    const cand = createBaseCandidate(ctx, year, month, day);
    const p = getDayPillar(year, month, day);
    // 月建：公历月号→节气月支
    const MONTH_JIAN_DG: Record<number, string> = {
      1: '丑', 2: '寅', 3: '卯', 4: '辰', 5: '巳', 6: '午',
      7: '未', 8: '申', 9: '酉', 10: '戌', 11: '亥', 12: '子',
    };
    // B3956：月建越界 ⇒ 空串（旧写法 `?? '寅'` 会按"正月"查董公表并加减分）
    const monthJian = MONTH_JIAN_DG[month] ?? '';
    const star = getJianxing(monthJian, p.branch);
    const monthTable = DONGGONG_TABLE[monthJian];
    if (star && monthTable) {
      const cell = monthTable[star];
      if (cell) {
        const delta = VERDICT_SCORE[cell.verdict];
        if (delta !== 0) cand.score += delta;
        const label = `董公${cell.star}日（${cell.verdict}）`;
        if (cell.verdict === '大吉' || cell.verdict === '次吉') {
          cand.auspiciousFactors.push(`${label}${cell.stars ? '：' + cell.stars : ''}`);
          cand.clauses.push(`董公法：${cell.star}日${cell.verdict}（${cell.notes}）`);
        } else {
          cand.inauspiciousFactors.push(`${label}${cell.stars ? '：' + cell.stars : ''}——${cell.notes}`);
        }
        // 干支例外（煞集中宫/正四废/天赦等）
        const gz = `${p.stem}${p.branch}`;
        const exception = cell.ganzhiExceptions?.[gz];
        if (exception) {
          cand.inauspiciousFactors.push(`董公法干支例外：${gz}日${exception}`);
        }
      } else {
        // 缺格：中性注记不臆造（红线 4）——B904 语料缺该月该星格，待取证补全
        cand.auspiciousFactors.push(`董公法：${monthJian}月${star}日格待取证`);
      }
    }
    // recommendedHours：通用吉时推荐（与其他法同源，B654 守门要求非空）
    cand.recommendedHours = recommendHoursForEvent(
      p.stem, ctx.eventType,
    ).map(({ branch, hour, timeRange, score: hs, reason }) => ({
      branch, hour, timeRange, score: hs, reason,
    }));
    return cand;
  },
};
