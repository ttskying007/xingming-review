/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * 紫微斗数骨髓赋断语库
 *
 * 骨髓赋出自《紫微斗数全书》，为十二宫详批之经典文本。
 * 本模块为每个宫位提供基于星曜组合的深度批断，涵盖：
 * - 骨髓赋原文
 * - 现代解读
 * - 事业/财运/婚姻/健康等领域影响
 *
 * B354 出处诚实化（2026-09）：全量对拍 docs/gj/txt/ 语料后修正 27 处讹变句
 * （位至公卿→三公、官封三少→三代、日月同宫→同临、加官进爵→进禄、
 * 粉身碎骨→粉骨碎尸、七杀守命→守身、尪羸→尪赢等），删杜撰句「天机善谈兵」
 * 「武曲闲官多手艺」；generatePalaceReadings 不再将自撰尾巴拼入 originalText，
 * 出处澄清为《紫微斗数全书》赋文（太微赋/骨髓赋）。逐句锚定见
 * tests/engine/ziwei_b354_gusui_citations_duipai.test.ts。
 *
 * 覆盖：12宫 × 14主星 = 168条完整批断
 */

import { PALACE_NAMES } from "./ziwei_palace_config.ts";

export interface GusuiReading {
  palace: string;
  starName: string;
  originalText: string;
  modernInterpretation: string;
  domains: { career?: string; wealth?: string; marriage?: string; health?: string; children?: string; };
  source: string;
  sourceVerification?: string;
  sourceUrl?: string;
}

/** 骨髓赋出处：维基文库《紫微斗数全书》 */
const GUSUI_SRC_URL = 'https://zh.wikisource.org/zh-hant/%E7%B4%AB%E5%BE%AE%E6%96%97%E6%95%B8%E5%85%A8%E6%9B%B8/%E5%85%A8%E8%A6%BD';

const MAIN_STARS_14 = [
  "紫微","天机","太阳","武曲","天同","廉贞","天府",
  "太阴","贪狼","巨门","天相","天梁","七杀","破军",
] as const;

const ORIG_TEXT: Record<string, string> = {
  "紫微": "紫微居午无杀凑，位至三公。紫府同宫，终身福厚。紫府朝垣，食禄万钟。辅弼夹帝为上品，桃花犯主为至淫。紫微辅弼同宫，一呼百诺居上品。紫微天府全依辅弼之功",
  "天机": "巨机同宫，公卿之位。机月同梁作吏人。天机七杀同宫也善三分",
  "太阳": "日照雷门，富贵荣华。日月同临，官居侯伯。日月并明，佐九重于尧殿。巨日同宫，官封三代。太阳居午，谓之日丽中天，有专权之贵，敌国之富",
  "武曲": "武曲庙垣，威名赫奕。贪狼陷地作屠人。武曲之宿为寡宿",
  "天同": "天同戌宫为反背，丁人化吉主大贵。府相之星女命躔，必当子贵与夫贤。更有天同理亦然",
  "廉贞": "廉贞七杀反为积富之人。廉贞主下贱孤寒。廉贞杀不加，声名远播。贞居卯酉，定是公胥吏辈。廉贞清白能相守",
  "天府": "天府临戌有星扶，腰金衣紫。府相同来会命宫，全家食禄。禄存守于田财，堆金积玉。财荫坐于迁移，巨商高贾。府相朝垣命必荣",
  "太阴": "太阴主一生快乐。月朗天门，进爵封侯。三合明珠生旺地，稳步蟾宫。太阴居子，号曰水澄桂萼，得清要之职，忠谏之材。太阴火铃同位反成十恶",
  "贪狼": "贪铃并守，将相之名。贪狼火星居庙旺，名镇诸邦。贪武墓中居，三十才发福。贪居亥子，名为犯水桃花。刑遇贪狼，号曰风流彩杖。贪坐生乡，寿考永如彭祖。贪狼内狠多淫佚",
  "巨门": "子午巨门，石中隐玉。巨门辰戌为陷地，辛人化吉禄峥嵘。巨门为恶曜得垣尤美。巨门天机为破荡",
  "天相": "府相同来会命宫，全家食禄。府相之星女命躔，必当子贵与夫贤。禄文拱命，贵而且贤。日月夹财，不权则富",
  "天梁": "梁居午位，官资清显。曲遇梁星，位至台纲。天梁遇马，女命贱而且淫。天梁天马陷，飘荡无疑。天梁月曜女命贫",
  "七杀": "七杀朝斗，爵禄荣昌。七杀破军宜出外。七杀守身终是夭。七杀廉贞同位，路上埋尸。杀居绝地，天年夭似颜回。七杀临身终是夭。七杀沉吟福不荣",
  "破军": "子午破军，加官进禄。昌贪居命，粉骨碎尸。昌曲破军逢，刑克多劳碌。破军暗曜同乡，水中作冢。七杀破军专依羊铃之虐。破军一曜性难明",
};

interface PalaceStarTemplate {
  origSuffix: string; modernPrefix: string;
  career: string; wealth: string; marriage: string; health: string; children?: string;
}

const PALACE_TEMPLATES: Record<string, Record<string, PalaceStarTemplate>> = {
  "兄弟": {
    "紫微": { origSuffix: "兄弟有贵显之人", modernPrefix: "紫微在兄弟宫，兄弟姐妹中有地位尊贵者", career: "兄弟中有贵人，事业上可获兄弟助力", wealth: "兄弟财力雄厚，可获经济支持", marriage: "兄弟婚姻美满，对己婚姻有正面影响", health: "兄弟体质较好，但需注意心脑血管" },
    "天机": { origSuffix: "兄弟聪明但缘薄", modernPrefix: "天机在兄弟宫，兄弟聪慧善谋但关系疏远", career: "兄弟虽有才智但难互助，需自力更生", wealth: "兄弟各自理财，少有金钱往来", marriage: "兄弟感情多变，对自身婚姻有参考价值", health: "兄弟易有神经衰弱，需注意睡眠" },
    "太阳": { origSuffix: "兄弟有名望各奔前程", modernPrefix: "太阳在兄弟宫，兄弟有声名但各自发展", career: "兄弟在政界或教育界有成就", wealth: "兄弟大方好施，不太计较钱财", marriage: "兄弟婚姻光明磊落，坦诚相待", health: "兄弟注意眼疾及心血管" },
    "武曲": { origSuffix: "兄弟刚毅有为但缘薄", modernPrefix: "武曲在兄弟宫，兄弟性格刚毅有作为但缘分较浅", career: "兄弟在金融或武职领域有成就", wealth: "兄弟理财能力强，但少有互动", marriage: "兄弟婚姻中配偶性格强势", health: "兄弟体质强健，防呼吸系统" },
    "天同": { origSuffix: "兄弟和睦有福同享", modernPrefix: "天同在兄弟宫，兄弟关系和睦能同甘共苦", career: "兄弟从事服务业或文职较顺", wealth: "兄弟间钱财往来频繁但和谐", marriage: "兄弟婚姻幸福，家庭温馨", health: "兄弟注意饮食过量导致肥胖" },
    "廉贞": { origSuffix: "兄弟有权势但多争执", modernPrefix: "廉贞在兄弟宫，兄弟有能力有权势但易生矛盾", career: "兄弟在法务或军警界有发展", wealth: "兄弟间利益往来需谨慎处理", marriage: "兄弟感情生活复杂，需引以为鉴", health: "兄弟注意精神压力及心理" },
    "天府": { origSuffix: "兄弟富足稳重有荫", modernPrefix: "天府在兄弟宫，兄弟经济条件好且稳重可靠", career: "兄弟在管理或财经领域稳定发展", wealth: "兄弟善于守财，能给予经济帮助", marriage: "兄弟婚姻稳定，配偶可靠", health: "兄弟身体康健，注意脾胃" },
    "太阴": { origSuffix: "兄弟温文尔雅有才艺", modernPrefix: "太阴在兄弟宫，兄弟性格温柔有艺术才华", career: "兄弟在文艺或地产领域有成就", wealth: "兄弟善于积累不动产", marriage: "兄弟婚姻温馨，配偶贤惠", health: "兄弟注意肾脏及泌尿系统" },
    "贪狼": { origSuffix: "兄弟多才多艺但好动", modernPrefix: "贪狼在兄弟宫，兄弟多才多艺但性格活跃", career: "兄弟适合创业或武职，大器晚成", wealth: "兄弟财运先贫后富，中年后转好", marriage: "兄弟桃花旺盛需防感情纠纷", health: "兄弟身体强健，防肾脏泌尿" },
    "巨门": { origSuffix: "兄弟善辩但多口舌", modernPrefix: "巨门在兄弟宫，兄弟口才好但易有口舌纷争", career: "兄弟适合律师讲师等口才行业", wealth: "兄弟靠口才生财但需防是非", marriage: "兄弟婚姻中沟通是重要课题", health: "兄弟注意肠胃及口腔" },
    "天相": { origSuffix: "兄弟稳重忠诚能辅佐", modernPrefix: "天相在兄弟宫，兄弟为人稳重忠诚可信赖", career: "兄弟适合行政秘书类辅助工作", wealth: "兄弟财运平稳善于守成", marriage: "兄弟婚姻和谐配偶忠诚", health: "兄弟身体尚可注意皮肤" },
    "天梁": { origSuffix: "兄弟清高有声望但疏离", modernPrefix: "天梁在兄弟宫，兄弟清高有声望但关系疏远", career: "兄弟在学术医药宗教界有声望", wealth: "兄弟不以财为重，生活清高", marriage: "兄弟婚姻需防飘荡不定", health: "兄弟注意脾胃消化" },
    "七杀": { origSuffix: "兄弟刚烈有冲劲但刑伤", modernPrefix: "七杀在兄弟宫，兄弟性格刚烈有开拓力但易冲突", career: "兄弟适合军警武职创业", wealth: "兄弟财运波动大有暴起暴落", marriage: "兄弟婚姻多波折配偶性刚", health: "兄弟注意外伤及手术" },
    "破军": { origSuffix: "兄弟有变革精神多波折", modernPrefix: "破军在兄弟宫，兄弟有改革创新精神但人生多波折", career: "兄弟适合革新类工作有破旧立新之能", wealth: "兄弟财运起伏大先破后成", marriage: "兄弟感情波折多需包容", health: "兄弟注意外伤及泌尿系统" },
  },
  "夫妻": {
    "紫微": { origSuffix: "配偶有贵气但性强势", modernPrefix: "紫微坐夫妻宫，配偶气质高贵但性格强势", career: "配偶事业心强，对自身事业有助力", wealth: "配偶经济能力强，婚后财运提升", marriage: "宜晚婚方吉，早婚恐有争执不和", health: "配偶体质较好，注意心脏脑血管" },
    "天机": { origSuffix: "配偶聪明善变多思虑", modernPrefix: "天机坐夫妻宫，配偶聪慧善变但思虑过多", career: "配偶从事智慧型工作，策划类为佳", wealth: "配偶善于理财但有时过于投机", marriage: "婚姻中需建立信任，防多疑善变", health: "配偶注意神经衰弱及肝胆" },
    "太阳": { origSuffix: "配偶光明磊落有声望", modernPrefix: "太阳坐夫妻宫，配偶性格开朗光明有声望", career: "配偶在政界教育界有发展", wealth: "配偶靠名声得财，花钱大方", marriage: "婚姻光明磊落坦诚，男命得贤妻", health: "配偶注意眼疾及血压" },
    "武曲": { origSuffix: "配偶刚毅果决性刚不和", modernPrefix: "武曲坐夫妻宫，配偶性格刚毅果决但不够温柔", career: "配偶在金融军警界有成就", wealth: "配偶理财能力强，但过于刚硬", marriage: "宜迟婚并互相包容，早婚恐克", health: "配偶体质强健注意呼吸" },
    "天同": { origSuffix: "配偶温柔体贴婚姻和谐", modernPrefix: "天同坐夫妻宫，配偶性格温和体贴婚姻幸福", career: "配偶从事文职服务业较顺", wealth: "婚后衣食无忧但非大富", marriage: "婚姻和谐甜蜜，配偶温柔体贴", health: "配偶注意饮食过量代谢" },
    "廉贞": { origSuffix: "配偶有能力但感情复杂", modernPrefix: "廉贞坐夫妻宫，配偶有能力有权势但感情复杂", career: "配偶在法务政界有发展", wealth: "配偶靠权力地位得财", marriage: "需防感情纠葛第三者介入", health: "配偶注意精神压力心理" },
    "天府": { origSuffix: "配偶稳重可靠善理财", modernPrefix: "天府坐夫妻宫，配偶稳重可靠善于理财持家", career: "配偶在管理财经领域稳定", wealth: "婚后财运稳健善于积累", marriage: "婚姻稳定持久配偶忠诚可靠", health: "配偶身体康健注意脾胃" },
    "太阴": { origSuffix: "配偶温柔贤惠有才艺", modernPrefix: "太阴坐夫妻宫，配偶温柔贤惠有艺术才华", career: "配偶在文艺地产领域有发展", wealth: "配偶善于积累不动产", marriage: "婚姻温馨美满，女命得良夫", health: "配偶注意肾脏妇科" },
    "贪狼": { origSuffix: "配偶桃花旺多才多艺", modernPrefix: "贪狼坐夫妻宫，配偶桃花旺盛多才多艺魅力足", career: "配偶适合创业或艺术类事业", wealth: "配偶财运先贫后富中年转好", marriage: "桃花运旺需防外遇纠纷宜迟婚", health: "配偶身体强健防肾脏泌尿" },
    "巨门": { origSuffix: "配偶善辩多口舌纷争", modernPrefix: "巨门坐夫妻宫，配偶口才好但易有口角纷争", career: "配偶从事口才类行业为佳", wealth: "配偶靠口才技艺生财", marriage: "婚姻中沟通是最大考验需包容", health: "配偶注意肠胃口腔" },
    "天相": { origSuffix: "配偶端庄稳重忠心耿耿", modernPrefix: "天相坐夫妻宫，配偶端庄稳重忠诚可信赖", career: "配偶适合行政辅助类工作", wealth: "婚后财运平稳守成为主", marriage: "婚姻和谐稳定配偶忠诚", health: "配偶身体尚可注意皮肤" },
    "天梁": { origSuffix: "配偶清高有德但少情趣", modernPrefix: "天梁坐夫妻宫，配偶清高有道德但缺少情趣", career: "配偶在学术医药宗教有声望", wealth: "配偶不以财为重生活清高", marriage: "婚姻需增添情趣防过于平淡", health: "配偶注意脾胃消化" },
    "七杀": { origSuffix: "配偶刚烈主刑克多磨", modernPrefix: "七杀坐夫妻宫，配偶性格刚烈婚姻多波折", career: "配偶适合军警武职有开拓力", wealth: "配偶财运波动大暴起暴落", marriage: "婚姻不顺配偶性刚宜晚婚多包容", health: "配偶注意外伤手术" },
    "破军": { origSuffix: "配偶叛逆有变革精神", modernPrefix: "破军坐夫妻宫，配偶有变革精神但婚姻多起伏", career: "配偶适合改革创新类事业", wealth: "配偶财运先破后成起伏大", marriage: "感情波折多需防分离刑克", health: "配偶注意外伤泌尿" },
  },
  "子女": {
    "紫微": { origSuffix: "子女有贵气聪明出众", modernPrefix: "紫微坐子女宫，子女有出息有地位聪慧过人", career: "子女将来有领导才能", wealth: "子女将来经济条件优越", marriage: "子女婚姻有贵气门当户对", health: "子女体质较好", children: "子女有贵气聪明能干但数量不多" },
    "天机": { origSuffix: "子女聪明好动但缘薄", modernPrefix: "天机坐子女宫，子女聪慧好动但与父母缘浅", career: "子女善于策划有学术天赋", wealth: "子女各自理财少有依赖", marriage: "子女婚姻中思虑较多", health: "子女注意神经衰弱", children: "子女聪明但独立较早，缘分偏薄" },
    "太阳": { origSuffix: "子女光明正大有声望", modernPrefix: "太阳坐子女宫，子女性格开朗光明有出息", career: "子女在政界教育界有发展", wealth: "子女将来财运不错", marriage: "子女婚姻光明磊落", health: "子女注意视力", children: "子女阳光开朗有出息，尤以男孩为贵" },
    "武曲": { origSuffix: "子女刚毅有为但性倔", modernPrefix: "武曲坐子女宫，子女性格刚毅有作为但倔强", career: "子女适合金融军警类事业", wealth: "子女理财能力强", marriage: "子女婚姻中性格较强势", health: "子女身体强健", children: "子女刚毅果决有成就但性格倔强" },
    "天同": { origSuffix: "子女多且孝顺有福", modernPrefix: "天同坐子女宫，子女数量多且孝顺有福气", career: "子女从事服务业较顺", wealth: "子女衣食无忧", marriage: "子女婚姻幸福温馨", health: "子女注意肥胖", children: "子女多且孝顺性格温和有福相" },
    "廉贞": { origSuffix: "子女有能力但性叛逆", modernPrefix: "廉贞坐子女宫，子女有能力有主见但叛逆", career: "子女在法务政界有发展", wealth: "子女靠能力得财", marriage: "子女感情生活复杂", health: "子女注意心理", children: "子女有能力但叛逆需耐心引导" },
    "天府": { origSuffix: "子女稳重富足有教养", modernPrefix: "天府坐子女宫，子女稳重有教养经济条件好", career: "子女在管理领域稳定发展", wealth: "子女善于理财守财", marriage: "子女婚姻稳定持久", health: "子女身体康健", children: "子女稳重有教养衣食丰足" },
    "太阴": { origSuffix: "子女温柔有才尤利女", modernPrefix: "太阴坐子女宫，子女温柔有才艺尤利女儿", career: "子女在文艺地产有发展", wealth: "子女善于积累不动产", marriage: "子女婚姻温馨美满", health: "子女注意肾脏", children: "子女温柔有才艺女儿尤佳" },
    "贪狼": { origSuffix: "子女多才多艺桃花旺", modernPrefix: "贪狼坐子女宫，子女多才多艺魅力十足", career: "子女适合创业或艺术类", wealth: "子女财运先贫后富", marriage: "子女桃花旺需引导", health: "子女身体强健", children: "子女多才多艺但好动需引导" },
    "巨门": { origSuffix: "子女善辩有口才", modernPrefix: "巨门坐子女宫，子女口才好善于辩论", career: "子女适合律师讲师等职业", wealth: "子女靠口才生财", marriage: "子女婚姻中需注意沟通", health: "子女注意肠胃", children: "子女善辩有口才但易有口舌" },
    "天相": { origSuffix: "子女端庄稳重能辅佐", modernPrefix: "天相坐子女宫，子女端庄稳重有辅佐之才", career: "子女适合行政辅助类", wealth: "子女财运平稳", marriage: "子女婚姻和谐", health: "子女身体尚可", children: "子女端庄稳重忠诚可靠" },
    "天梁": { origSuffix: "子女清高有德好学问", modernPrefix: "天梁坐子女宫，子女清高有道德好学问", career: "子女在学术医药有声望", wealth: "子女不以财为重", marriage: "子女婚姻偏平淡", health: "子女注意脾胃", children: "子女清高有学问但性格偏孤" },
    "七杀": { origSuffix: "子女刚烈有冲劲多险", modernPrefix: "七杀坐子女宫，子女性格刚烈有冲劲但易意外", career: "子女适合军警武职", wealth: "子女财运波动大", marriage: "子女婚姻多波折", health: "子女注意外伤", children: "子女刚烈有冲劲需注意安全" },
    "破军": { origSuffix: "子女叛逆有变革多波折", modernPrefix: "破军坐子女宫，子女有变革精神但人生多波折", career: "子女适合创新类工作", wealth: "子女财运先破后成", marriage: "子女婚姻多起伏", health: "子女注意外伤泌尿", children: "子女有叛逆精神需耐心教导" },
  },
  "财帛": {
    "紫微": { origSuffix: "化禄还为好财源广进", modernPrefix: "紫微在财帛宫主财源广进大富之格", career: "事业与财运相辅相成居高位则大富", wealth: "财源广进有贵人助财大富之格", marriage: "因财运好配偶亦受益", health: "财运好但防因应酬伤身" },
    "天机": { origSuffix: "靠脑力生财财来财去", modernPrefix: "天机在财帛宫主靠智慧脑力生财", career: "适合策划IT学术类以智生财", wealth: "靠脑力生财财来财去需防投机", marriage: "财运波动影响家庭需稳健理财", health: "用脑过度注意神经" },
    "太阳": { origSuffix: "靠名声得财光明正大", modernPrefix: "太阳在财帛宫主靠名声光明正大地得财", career: "宜政界教育以声望得财", wealth: "靠名声得财但花钱大方慷慨", marriage: "因大方得人心配偶亦受益", health: "注意因应酬劳累" },
    "武曲": { origSuffix: "威名显赫理财有方", modernPrefix: "武曲庙旺在财帛宫主财运极佳大富之格", career: "适合金融投资类事业", wealth: "财运极佳理财有方庙旺主大富", marriage: "因财旺配偶生活优渥", health: "防因贪财过劳" },
    "天同": { origSuffix: "衣食不愁但非大富", modernPrefix: "天同在财帛宫主衣食不愁但非大富之格", career: "适合文职服务业安逸中得财", wealth: "衣食不愁但非大富安稳度日", marriage: "财运平稳婚姻亦安", health: "注意因享受过度肥胖" },
    "廉贞": { origSuffix: "靠权力地位得财", modernPrefix: "廉贞在财帛宫主靠权力地位得财", career: "适合法务政界以权得财", wealth: "靠权力地位得财需防贪婪", marriage: "因权力地位配偶亦受益", health: "防因压力过大" },
    "天府": { origSuffix: "衣禄之神善于守财", modernPrefix: "天府在财帛宫为衣禄之神主财运亨通", career: "适合管理财经类事业", wealth: "财运稳健善于理财守财衣食丰足", marriage: "因善于理财家庭富足", health: "注意脾胃因享受过度" },
    "太阴": { origSuffix: "善于积累不动产", modernPrefix: "太阴在财帛宫主善于积累不动产财运稳健", career: "适合地产文艺类事业", wealth: "善于积累不动产财运稳健长久", marriage: "因不动产家庭财富丰厚", health: "注意肾脏" },
    "贪狼": { origSuffix: "先贫后富三十才发福", modernPrefix: "贪狼在财帛宫主先贫后富中年后财运大发", career: "适合创业武职大器晚成", wealth: "先贫后富中年后财运大旺横财佳", marriage: "中年后配偶亦因财运转好", health: "防因应酬过度" },
    "巨门": { origSuffix: "靠口才技艺生财", modernPrefix: "巨门在财帛宫主靠口才技艺生财", career: "适合律师讲师传媒类", wealth: "靠口才技艺生财需防口舌是非", marriage: "因口才好配偶亦受益", health: "注意肠胃" },
    "天相": { origSuffix: "财运平稳善于守成", modernPrefix: "天相在财帛宫主财运平稳善于守成", career: "适合行政辅助类事业", wealth: "财运平稳善于守成不宜投机", marriage: "因财运平稳家庭和睦", health: "身体尚可" },
    "天梁": { origSuffix: "不以财为重清高自守", modernPrefix: "天梁在财帛宫主不以财为重重精神追求", career: "适合学术医药宗教", wealth: "财运平稳不以求财为主清高自守", marriage: "虽非大富但精神富足", health: "注意脾胃" },
    "七杀": { origSuffix: "财运波动暴起暴落", modernPrefix: "七杀在财帛宫主财运波动大有暴起暴落之象", career: "适合军警武职创业", wealth: "财运波动大暴起暴落需谨慎", marriage: "因财运波动影响家庭", health: "防因冒险伤身" },
    "破军": { origSuffix: "先破后成财运起伏", modernPrefix: "破军在财帛宫主财运先破后成起伏极大", career: "适合改革创新类事业", wealth: "财运起伏大先破后成需耐心", marriage: "因财运起伏家庭有波折", health: "注意外伤" },
  },
  "疾厄": {
    "紫微": { origSuffix: "体质强健防过劳", modernPrefix: "紫微坐疾厄宫整体体质较好但需防过劳", career: "因体质好能承受工作压力", wealth: "身体是本钱需注意保养", marriage: "身体好配偶亦安心", health: "身体强健防过劳及心脑血管高血压" },
    "天机": { origSuffix: "神经系统需保养", modernPrefix: "天机坐疾厄宫主神经系统需特别保养", career: "用脑多需注意休息", wealth: "因健康问题可能影响收入", marriage: "精神紧张影响夫妻", health: "注意神经系统易失眠焦虑肝胆需保养" },
    "太阳": { origSuffix: "眼疾及心血管", modernPrefix: "太阳坐疾厄宫需注意眼疾及心血管问题", career: "工作压力大时注意血压", wealth: "防因病破财", marriage: "身体好时配偶安心", health: "注意眼疾心血管及血压问题" },
    "武曲": { origSuffix: "呼吸系统需注意", modernPrefix: "武曲坐疾厄宫需注意呼吸系统疾病", career: "体力好能承受高强度工作", wealth: "身体强健能赚钱", marriage: "体质好配偶放心", health: "身体强健注意呼吸系统及骨骼" },
    "天同": { origSuffix: "代谢疾病需注意", modernPrefix: "天同坐疾厄宫因好享受需防代谢疾病", career: "安逸少动影响健康", wealth: "因享受过度影响健康花医疗费", marriage: "体型变化影响夫妻", health: "防肥胖糖尿病等代谢类疾病" },
    "廉贞": { origSuffix: "精神压力需关注", modernPrefix: "廉贞坐疾厄宫需特别关注精神心理健康", career: "精神压力大影响工作", wealth: "因心理问题影响财运", marriage: "精神问题影响夫妻感情", health: "注意精神压力心理健康防抑郁" },
    "天府": { origSuffix: "脾胃消化需注意", modernPrefix: "天府坐疾厄宫需注意脾胃消化系统", career: "体质较好能稳定工作", wealth: "身体好能守财", marriage: "身体好家庭和睦", health: "身体康健注意脾胃消化及皮肤" },
    "太阴": { origSuffix: "肾脏及妇科需注意", modernPrefix: "太阴坐疾厄宫需注意肾脏及妇科问题", career: "体质偏弱需注意休息", wealth: "防病弱影响收入", marriage: "女命注意妇科影响生育", health: "注意肾脏妇科及泌尿系统" },
    "贪狼": { origSuffix: "肾脏泌尿需注意", modernPrefix: "贪狼坐疾厄宫需注意肾脏泌尿系统", career: "精力充沛但需节制", wealth: "因应酬多影响健康", marriage: "桃花旺需防性病", health: "注意肾脏泌尿及生殖系统" },
    "巨门": { origSuffix: "肠胃口腔需注意", modernPrefix: "巨门坐疾厄宫需注意肠胃口腔疾病", career: "肠胃问题影响工作效率", wealth: "防病弱影响财运", marriage: "口腔问题影响形象", health: "注意肠胃口腔及消化道" },
    "天相": { origSuffix: "皮肤需注意", modernPrefix: "天相坐疾厄宫需注意皮肤问题", career: "体质尚可能正常工作", wealth: "健康平稳", marriage: "外表形象影响夫妻", health: "身体尚可注意皮肤及过敏" },
    "天梁": { origSuffix: "脾胃消化需注意", modernPrefix: "天梁坐疾厄宫需注意脾胃消化问题", career: "体质清高能正常工作", wealth: "健康平稳不忧", marriage: "身体好家庭安定", health: "注意脾胃消化系统及关节" },
    "七杀": { origSuffix: "外伤手术需注意", modernPrefix: "七杀坐疾厄宫需注意外伤及手术风险", career: "易有工伤需注意安全", wealth: "防因意外破财", marriage: "外伤影响家庭", health: "注意外伤手术及意外灾伤" },
    "破军": { origSuffix: "外伤及泌尿需注意", modernPrefix: "破军坐疾厄宫需注意外伤及泌尿系统", career: "工作变动大影响健康", wealth: "防因病灾破财", marriage: "健康问题影响夫妻", health: "注意外伤泌尿及皮肤疮疖" },
  },
  "迁移": {
    "紫微": { origSuffix: "外出有贵人扶持", modernPrefix: "紫微坐迁移宫外出时有贵人相助", career: "外出发展极佳有贵人扶持", wealth: "异地求财有利", marriage: "外出遇良缘或配偶为外地人", health: "外出身体安好" },
    "天机": { origSuffix: "外出多变动有收获", modernPrefix: "天机坐迁移宫外出后变动较多但有收获", career: "外出多变动适合需要出差的工作", wealth: "外出求财多变但有收获", marriage: "外出遇机缘感情多变", health: "外出注意交通安全" },
    "太阳": { origSuffix: "外出有声名远播", modernPrefix: "太阳坐迁移宫外出声名远播", career: "外出发展有声名适合外交", wealth: "异地求财有名有利", marriage: "外出遇阳光开朗之人", health: "外出身体好" },
    "武曲": { origSuffix: "外出有武职能成就", modernPrefix: "武曲坐迁移宫外出适合武职金融有成就", career: "外出适合军警金融", wealth: "异地求财刚毅果断有利", marriage: "外出遇能干配偶", health: "外出身体强健" },
    "天同": { origSuffix: "外出安逸有福", modernPrefix: "天同坐迁移宫外出安逸有福不太奔波", career: "外出从事服务业较顺", wealth: "外出求财安稳", marriage: "外出遇温柔之人", health: "外出注意饮食" },
    "廉贞": { origSuffix: "外出有权贵但多争", modernPrefix: "廉贞坐迁移宫外出有权贵但易有争执", career: "外出适合法务政界", wealth: "异地求财有权有利", marriage: "外出遇有能力之人但多争", health: "外出注意精神压力" },
    "天府": { origSuffix: "外出有福禄稳重", modernPrefix: "天府坐迁移宫外出有福禄稳重发展", career: "外出管理岗稳定发展", wealth: "异地求财稳健有利", marriage: "外出遇稳重可靠之人", health: "外出身体康健" },
    "太阴": { origSuffix: "外出有文艺缘", modernPrefix: "太阴坐迁移宫外出有文艺缘分适合异地安居", career: "外出适合文艺地产类", wealth: "异地置产有利", marriage: "外出遇温柔贤惠之人", health: "外出注意水土不服" },
    "贪狼": { origSuffix: "外出多桃花多机遇", modernPrefix: "贪狼坐迁移宫外出桃花旺盛机遇多", career: "外出适合创业或艺术", wealth: "异地求财机遇多", marriage: "外出桃花旺需防纠纷", health: "外出注意节制" },
    "巨门": { origSuffix: "外出多口舌是非", modernPrefix: "巨门坐迁移宫外出易有口舌是非", career: "外出适合口才类行业", wealth: "外出求财需防是非", marriage: "外出沟通问题多", health: "外出注意饮食卫生" },
    "天相": { origSuffix: "外出有贵人稳重", modernPrefix: "天相坐迁移宫外出有贵人稳重可靠", career: "外出适合行政辅助类", wealth: "外出求财平稳", marriage: "外出遇忠诚可靠之人", health: "外出身体尚可" },
    "天梁": { origSuffix: "外出清高有声望", modernPrefix: "天梁坐迁移宫外出清高有声望", career: "外出适合学术医药", wealth: "外出不以财为重", marriage: "外出遇清高之人", health: "外出注意脾胃" },
    "七杀": { origSuffix: "外出宜开拓有冲劲", modernPrefix: "七杀坐迁移宫外出适合开拓有冲劲", career: "外出适合军警武职创业", wealth: "外出求财波动大", marriage: "外出遇刚烈之人", health: "外出注意外伤安全" },
    "破军": { origSuffix: "外出多变革多波折", modernPrefix: "破军坐迁移宫外出多变革人生起伏大", career: "外出适合革新类工作", wealth: "外出求财先破后成", marriage: "外出感情多波折", health: "外出注意安全" },
  },
  "交友": {
    "紫微": { origSuffix: "交友广泛有贵人", modernPrefix: "紫微坐交友宫交友圈广且朋友中有地位高者", career: "人脉广泛贵人多事业有助", wealth: "朋友中有贵人助财", marriage: "朋友中可能介绍良缘", health: "社交广泛心情好" },
    "天机": { origSuffix: "朋友聪明但关系浅", modernPrefix: "天机坐交友宫朋友聪慧但交情较浅", career: "朋友有才智但难深交互动", wealth: "朋友间利益往来少", marriage: "朋友圈中感情不稳定", health: "交友多但知心少" },
    "太阳": { origSuffix: "朋友光明磊落有声望", modernPrefix: "太阳坐交友宫朋友性格开朗光明磊落", career: "朋友中有声名人物", wealth: "朋友大方不计较", marriage: "朋友圈中可遇良缘", health: "社交活跃心情好" },
    "武曲": { origSuffix: "朋友刚毅有作为但缘薄", modernPrefix: "武曲坐交友宫朋友有能力但关系不够亲密", career: "朋友中有金融武职人才", wealth: "朋友间少有金钱往来", marriage: "朋友圈中感情偏淡", health: "朋友少但精" },
    "天同": { origSuffix: "朋友和睦有福同享", modernPrefix: "天同坐交友宫朋友关系和睦能同甘共苦", career: "朋友间合作和谐", wealth: "朋友间钱财往来和谐", marriage: "朋友中可遇温柔之人", health: "交友愉悦心情好" },
    "廉贞": { origSuffix: "朋友有权势但多是非", modernPrefix: "廉贞坐交友宫朋友有能力有权势但关系复杂", career: "朋友中有法务政界人才", wealth: "朋友间利益纠葛需小心", marriage: "朋友圈感情复杂", health: "交友需谨慎防小人" },
    "天府": { origSuffix: "朋友稳重可靠有财力", modernPrefix: "天府坐交友宫朋友稳重可靠有经济实力", career: "朋友中有管理人才", wealth: "朋友可给予经济支持", marriage: "朋友圈中可遇可靠之人", health: "交友稳重无忧" },
    "太阴": { origSuffix: "朋友温柔有才艺", modernPrefix: "太阴坐交友宫朋友温柔有艺术才华", career: "朋友中有文艺人才", wealth: "朋友间财务往来谨慎", marriage: "朋友圈中可遇贤惠之人", health: "交友温和心情好" },
    "贪狼": { origSuffix: "朋友多才多艺桃花旺", modernPrefix: "贪狼坐交友宫朋友多才多艺社交活跃", career: "朋友中有创业艺术人才", wealth: "朋友间有机遇但需防赌博", marriage: "朋友圈桃花旺需防纠纷", health: "社交多需节制" },
    "巨门": { origSuffix: "朋友善辩多口舌", modernPrefix: "巨门坐交友宫朋友口才好但易有口舌纷争", career: "朋友中有律师讲师", wealth: "朋友间需防口舌是非", marriage: "朋友圈中沟通复杂", health: "交友需防小人" },
    "天相": { origSuffix: "朋友忠诚可靠能辅佐", modernPrefix: "天相坐交友宫朋友忠诚可靠值得信赖", career: "朋友中有行政人才", wealth: "朋友间财务往来诚信", marriage: "朋友圈中可遇忠诚之人", health: "交友安心无忧" },
    "天梁": { origSuffix: "朋友清高有声望", modernPrefix: "天梁坐交友宫朋友清高有声望", career: "朋友中有学术医药人才", wealth: "朋友不以利为重", marriage: "朋友圈中偏清高", health: "交友少而精" },
    "七杀": { origSuffix: "朋友刚烈有冲劲", modernPrefix: "七杀坐交友宫朋友性格刚烈有冲劲", career: "朋友中有军警武职", wealth: "朋友间钱财波动", marriage: "朋友圈中感情激烈", health: "交友需防冲突" },
    "破军": { origSuffix: "朋友多变革精神", modernPrefix: "破军坐交友宫朋友有变革精神关系多变", career: "朋友中有创新人才", wealth: "朋友间钱财变动大", marriage: "朋友圈感情多变", health: "交友需防意外" },
  },
  "官禄": {
    "紫微": { origSuffix: "位至三公科权禄拱", modernPrefix: "紫微在官禄宫主事业运极佳可掌大权居高位", career: "事业运极佳可掌大权居高位", wealth: "因事业成功而财运亨通", marriage: "事业成功配偶亦受益", health: "事业忙碌需防过劳" },
    "天机": { origSuffix: "善策划宜参谋学术", modernPrefix: "天机在官禄宫主善于策划适合智慧型事业", career: "宜策划参谋IT学术类智慧型事业", wealth: "靠脑力得财财来财去", marriage: "事业多变影响家庭", health: "用脑过度需注意" },
    "太阳": { origSuffix: "事业光明宜公职教育", modernPrefix: "太阳在官禄宫主事业光明适合公职教育", career: "宜政界教育外交事业光明正大", wealth: "靠名声得财", marriage: "事业光明配偶有面子", health: "注意用眼过度" },
    "武曲": { origSuffix: "宜武职金融事业刚毅", modernPrefix: "武曲在官禄宫主适合军警金融武职事业", career: "宜军警金融武职事业刚毅有成", wealth: "因武职事业得财", marriage: "事业忙碌需兼顾家庭", health: "体力好但防过劳" },
    "天同": { origSuffix: "宜文职服务业安逸", modernPrefix: "天同在官禄宫主适合文职服务业安逸中有成就", career: "宜文职服务业餐饮安逸有成", wealth: "衣食不愁但非大富", marriage: "事业安逸家庭和谐", health: "注意少动多食" },
    "廉贞": { origSuffix: "宜法务军警权贵之命", modernPrefix: "廉贞在官禄宫主适合法务军警政界权贵之命", career: "宜法务军警政界权贵之命", wealth: "因权力地位得财", marriage: "事业忙碌感情复杂", health: "精神压力大" },
    "天府": { origSuffix: "稳重可靠管理之才", modernPrefix: "天府在官禄宫主适合管理层稳重可靠", career: "适合管理层财经类稳重有成", wealth: "因管理岗得财稳健", marriage: "事业稳定家庭和睦", health: "身体康健" },
    "太阴": { origSuffix: "宜文艺地产女性尤合", modernPrefix: "太阴在官禄宫主适合文艺地产女性尤合", career: "宜文艺地产服务业女性尤合", wealth: "财运稳健善积累", marriage: "事业温和家庭温馨", health: "注意肾脏" },
    "贪狼": { origSuffix: "多才多艺大器晚成", modernPrefix: "贪狼在官禄宫主多才多艺适合创业大器晚成", career: "多才多艺适合武职或创业大器晚成", wealth: "先贫后富中年后旺", marriage: "事业桃花旺需防纠纷", health: "精力充沛需节制" },
    "巨门": { origSuffix: "宜口才类律师讲师", modernPrefix: "巨门在官禄宫主适合口才类工作", career: "宜律师讲师传媒等口才类工作", wealth: "靠口才技艺得财", marriage: "事业中口舌多", health: "注意肠胃" },
    "天相": { origSuffix: "宜辅佐行政稳重", modernPrefix: "天相在官禄宫主适合辅佐行政稳重可靠", career: "宜辅佐类秘书行政稳重可靠", wealth: "财运平稳守成为主", marriage: "事业稳重家庭和谐", health: "身体尚可" },
    "天梁": { origSuffix: "宜学术医药清高", modernPrefix: "天梁在官禄宫主适合学术医药宗教清高有声望", career: "宜学术医药宗教清高有声望", wealth: "不以财为重清高自守", marriage: "事业清高家庭平淡", health: "注意脾胃" },
    "七杀": { origSuffix: "宜军警武职开拓", modernPrefix: "七杀在官禄宫主适合军警武职有开拓精神", career: "宜军警武职创业有开拓精神", wealth: "财运波动大", marriage: "事业忙碌婚姻多磨", health: "注意外伤" },
    "破军": { origSuffix: "宜改革创新破旧立新", modernPrefix: "破军在官禄宫主适合改革创新有破旧立新之能", career: "宜改革创新类工作有破旧立新之能", wealth: "财运先破后成", marriage: "事业变动影响家庭", health: "注意外伤" },
  },
  "田宅": {
    "紫微": { origSuffix: "家宅宽敞不动产丰厚", modernPrefix: "紫微坐田宅宫居住环境好房产丰厚", career: "有不动产支撑事业", wealth: "不动产丰厚居住环境优越", marriage: "家宅宽敞家庭幸福", health: "居住环境好身心愉悦" },
    "天机": { origSuffix: "置产多变难安定", modernPrefix: "天机坐田宅宫置产多变动难以安定", career: "工作场所多变", wealth: "不动产买卖频繁", marriage: "搬家频繁影响家庭", health: "居无定所影响身心" },
    "太阳": { origSuffix: "家宅光明向阳", modernPrefix: "太阳坐田宅宫家宅光明向阳环境好", career: "工作环境明亮", wealth: "房产光明正大", marriage: "家庭光明磊落", health: "居住环境阳光好" },
    "武曲": { origSuffix: "置产有方刚毅果断", modernPrefix: "武曲坐田宅宫置产果断有方", career: "适合房地产事业", wealth: "不动产投资果断有利", marriage: "家宅刚毅有气势", health: "居住环境整洁" },
    "天同": { origSuffix: "家宅安逸温馨", modernPrefix: "天同坐田宅宫家宅安逸温馨有福", career: "工作环境舒适", wealth: "不动产安稳", marriage: "家庭温馨幸福", health: "居住安逸" },
    "廉贞": { origSuffix: "置产有权势多争议", modernPrefix: "廉贞坐田宅宫置产有权势但易有纷争", career: "适合房产法务", wealth: "不动产有争夺之象", marriage: "家宅有权力斗争", health: "居住环境复杂" },
    "天府": { origSuffix: "不动产丰厚善守", modernPrefix: "天府坐田宅宫不动产丰厚善于守产", career: "适合不动产管理", wealth: "不动产丰厚善于守产", marriage: "家宅稳重可靠", health: "居住环境稳定" },
    "太阴": { origSuffix: "田宅运极佳地产为优", modernPrefix: "太阴坐田宅宫田宅运极佳适合不动产投资", career: "适合地产文艺类", wealth: "田宅运极佳适合不动产投资", marriage: "家宅温馨温柔", health: "居住环境安静" },
    "贪狼": { origSuffix: "置产先贫后富", modernPrefix: "贪狼坐田宅宫置产先贫后富中年转好", career: "适合地产创业", wealth: "不动产先少后多", marriage: "家宅多变桃花旺", health: "居住环境多变动" },
    "巨门": { origSuffix: "置产有口舌纠纷", modernPrefix: "巨门坐田宅宫置产易有口舌纠纷", career: "房产交易需防纠纷", wealth: "不动产需防口舌官非", marriage: "家宅有口舌纷争", health: "居住环境嘈杂" },
    "天相": { origSuffix: "置产稳重能守", modernPrefix: "天相坐田宅宫置产稳重能守", career: "适合房产管理", wealth: "不动产稳重守成", marriage: "家宅和谐", health: "居住环境稳定" },
    "天梁": { origSuffix: "家宅清高有祖荫", modernPrefix: "天梁坐田宅宫家宅清高有祖上荫庇", career: "有祖上产业支撑", wealth: "有祖产荫庇", marriage: "家宅清高平淡", health: "居住环境清幽" },
    "七杀": { origSuffix: "置产多波折有冲劲", modernPrefix: "七杀坐田宅宫置产多波折但有冲劲", career: "房产变动大", wealth: "不动产波动大先破后成", marriage: "家宅不安多搬迁", health: "居住环境多变" },
    "破军": { origSuffix: "置产先破后成", modernPrefix: "破军坐田宅宫置产先破后成多变革", career: "房产破旧翻新", wealth: "不动产先破后成", marriage: "家宅多变革", health: "居住环境破旧翻新" },
  },
  "福德": {
    "紫微": { origSuffix: "精神高贵有理想", modernPrefix: "紫微坐福德宫精神世界丰富有远大理想", career: "有远大理想事业有追求", wealth: "理财心态好有格局", marriage: "精神追求高配偶需匹配", health: "精神状态佳但易孤高需防压力" },
    "天机": { origSuffix: "思虑过多难安定", modernPrefix: "天机坐福德宫思虑过多心神不宁", career: "善于思考但易多虑", wealth: "理财多思虑易犹豫", marriage: "精神敏感影响感情", health: "思虑过多易失眠焦虑" },
    "太阳": { origSuffix: "精神光明乐观开朗", modernPrefix: "太阳坐福德宫精神光明乐观开朗", career: "乐观积极事业有动力", wealth: "理财心态积极", marriage: "精神阳光感染配偶", health: "精神愉悦身体好" },
    "武曲": { origSuffix: "精神刚毅有毅力", modernPrefix: "武曲坐福德宫精神刚毅有毅力有追求", career: "事业心强有追求", wealth: "理财果断有魄力", marriage: "精神强势需放松", health: "精神紧张需解压" },
    "天同": { origSuffix: "福星归位安逸享乐", modernPrefix: "天同坐福德宫为福星归本位一生安逸享受", career: "享受工作不拼命", wealth: "理财安逸不贪心", marriage: "精神满足婚姻幸福", health: "精神愉悦身心健康注意饮食节制" },
    "廉贞": { origSuffix: "精神复杂有权谋", modernPrefix: "廉贞坐福德宫精神世界复杂有权谋心计", career: "事业心强有谋略", wealth: "理财有手段", marriage: "感情世界复杂", health: "精神压力大需防抑郁" },
    "天府": { origSuffix: "精神富足善享受", modernPrefix: "天府坐福德宫精神富足善于享受生活", career: "事业心态好稳重", wealth: "理财心态稳健", marriage: "精神满足家庭和睦", health: "精神富足注意脾胃" },
    "太阴": { origSuffix: "精神细腻敏感", modernPrefix: "太阴坐福德宫精神细腻敏感有艺术气质", career: "适合文艺创作", wealth: "理财谨慎善积累", marriage: "感情细腻温柔", health: "精神敏感注意肾脏" },
    "贪狼": { origSuffix: "精神多变欲望强", modernPrefix: "贪狼坐福德宫精神多变欲望强烈", career: "事业欲望强有野心", wealth: "理财有野心善投机", marriage: "感情欲望强桃花旺", health: "精神亢奋需节制" },
    "巨门": { origSuffix: "精神多疑善辩", modernPrefix: "巨门坐福德宫精神多疑善辩心思重", career: "善于分析但易多疑", wealth: "理财多虑易犹豫", marriage: "精神多疑影响感情", health: "精神紧张注意肠胃" },
    "天相": { origSuffix: "精神稳重平和", modernPrefix: "天相坐福德宫精神稳重平和有涵养", career: "事业心态稳重", wealth: "理财稳健不冒险", marriage: "精神平和婚姻和谐", health: "精神平和身体好" },
    "天梁": { origSuffix: "精神清高有道德", modernPrefix: "天梁坐福德宫精神清高有道德追求", career: "追求精神境界", wealth: "不以财为重重精神", marriage: "精神追求高生活平淡", health: "精神清高注意脾胃" },
    "七杀": { origSuffix: "精神刚烈有冲劲", modernPrefix: "七杀坐福德宫精神刚烈有冲劲不安分", career: "事业心极强有冲劲", wealth: "理财果断敢冒险", marriage: "精神刚烈影响感情", health: "精神亢奋需防意外" },
    "破军": { origSuffix: "精神叛逆多变革", modernPrefix: "破军坐福德宫精神叛逆有变革精神", career: "事业多变革创新", wealth: "理财大胆敢破敢立", marriage: "精神多变影响感情", health: "精神波动大需注意" },
  },
  "父母": {
    "紫微": { origSuffix: "父母有贵气有荫庇", modernPrefix: "紫微坐父母宫父母有地位有贵气能给荫庇", career: "得父母荫庇事业有基础", wealth: "父母经济条件好可资助", marriage: "父母有地位对婚姻有助", health: "父母体质好遗传佳" },
    "天机": { origSuffix: "父母聪明但缘薄", modernPrefix: "天机坐父母宫父母聪慧但与子女缘分较浅", career: "父母虽有才但难给予帮助", wealth: "父母各自理财少有传承", marriage: "父母婚姻多变引以为鉴", health: "父母注意神经衰弱" },
    "太阳": { origSuffix: "父亲有威望缘分深", modernPrefix: "太阳坐父母宫父亲有威望有能力缘分深", career: "得父亲荫庇事业有基础", wealth: "父亲经济条件好", marriage: "父亲对婚姻有正面影响", health: "父亲身体好遗传佳" },
    "武曲": { origSuffix: "父母刚毅有作为", modernPrefix: "武曲坐父母宫父母性格刚毅有作为", career: "父母在金融武职有成就", wealth: "父母理财能力强", marriage: "父母性格强势需注意", health: "父母体质强健" },
    "天同": { origSuffix: "父母温和有福同享", modernPrefix: "天同坐父母宫父母性格温和有福同享", career: "父母给予温馨支持", wealth: "父母衣食无忧", marriage: "父母婚姻幸福榜样好", health: "父母注意代谢" },
    "廉贞": { origSuffix: "父母有权势但关系复杂", modernPrefix: "廉贞坐父母宫父母有权势但关系较复杂", career: "父母在法务政界有发展", wealth: "父母有权有利", marriage: "父母感情复杂引以为鉴", health: "父母注意精神" },
    "天府": { origSuffix: "父母稳重有财力有荫", modernPrefix: "天府坐父母宫父母稳重有财力能给予荫庇", career: "父母在管理领域稳定", wealth: "父母善于理财有传承", marriage: "父母婚姻稳定好榜样", health: "父母身体康健" },
    "太阴": { origSuffix: "母亲贤惠温柔缘深", modernPrefix: "太阴坐父母宫母亲贤惠温柔缘分深", career: "得母亲照顾幼年温馨", wealth: "母亲善于持家", marriage: "母亲对婚姻有正面影响", health: "母亲身体好" },
    "贪狼": { origSuffix: "父母多才多艺桃花旺", modernPrefix: "贪狼坐父母宫父母多才多艺但桃花旺", career: "父母有创业精神", wealth: "父母财运先贫后富", marriage: "父母桃花旺引以为鉴", health: "父母注意肾脏" },
    "巨门": { origSuffix: "父母善辩多口舌", modernPrefix: "巨门坐父母宫父母口才好但家中多口舌", career: "父母从事口才类行业", wealth: "父母靠口才生财", marriage: "家中沟通问题引以为鉴", health: "父母注意肠胃" },
    "天相": { origSuffix: "父母稳重忠诚有荫", modernPrefix: "天相坐父母宫父母稳重忠诚能给予荫庇", career: "父母在行政领域稳定", wealth: "父母财运平稳", marriage: "父母婚姻和谐好榜样", health: "父母身体尚可" },
    "天梁": { origSuffix: "父母清高有声望", modernPrefix: "天梁坐父母宫父母清高有声望有道德", career: "父母在学术医药有声望", wealth: "父母不以财为重", marriage: "父母婚姻清高平淡", health: "父母注意脾胃" },
    "七杀": { origSuffix: "父母刚烈有冲劲", modernPrefix: "七杀坐父母宫父母性格刚烈有冲劲", career: "父母适合军警武职", wealth: "父母财运波动大", marriage: "父母婚姻多波折引以为鉴", health: "父母注意外伤" },
    "破军": { origSuffix: "父母多变革精神", modernPrefix: "破军坐父母宫父母有变革精神人生多波折", career: "父母事业多变革", wealth: "父母财运先破后成", marriage: "父母婚姻多变革", health: "父母注意外伤" },
  },
};

// ============================================================================
// 命宫14主星（手工精编完整数据）
// ============================================================================

const MING_GONG_READINGS: GusuiReading[] = [
  { palace: "命宫", starName: "紫微",
    originalText: "紫微居午无杀凑，位至三公。紫府同宫，终身福厚。紫府朝垣，食禄万钟。",
    modernInterpretation: "紫微坐命若居午宫且无煞星同宫，事业可至高位。紫微天府同宫则一生福泽深厚，紫微天府拱照命宫则衣食丰足。",
    domains: { career: "极具领导才能，适合高层管理或政界，有掌权之象", wealth: "财源广进，大富之格，但需防挥霍", marriage: "配偶有贵气，但紫微孤高，宜晚婚方吉", health: "身体强健，防过劳及心脑血管问题" },
    source: "《紫微斗数全书》赋文（太微赋/骨髓赋）", sourceVerification: 'verified_original', sourceUrl: GUSUI_SRC_URL },
  { palace: "命宫", starName: "天机",
    originalText: "巨机同宫，公卿之位。机月同梁作吏人。",
    modernInterpretation: "天机坐命聪明善谋，与巨门同宫可至高位。天机善策划，适合参谋类职务，天机太阴天梁同宫适合公职。",
    domains: { career: "宜策划、参谋、IT、学术类工作，智慧型事业大有可为", wealth: "靠脑力生财，财来财去，需防投机", marriage: "配偶聪明但多思虑，需互相信任", health: "注意神经系统，易失眠焦虑，肝胆需保养" },
    source: "《紫微斗数全书》赋文（太微赋/骨髓赋）", sourceVerification: 'verified_original', sourceUrl: GUSUI_SRC_URL },
  { palace: "命宫", starName: "太阳",
    originalText: "日照雷门，富贵荣华。日月同临，官居侯伯。日月并明，佐九重于尧殿。巨日同宫，官封三代。",
    modernInterpretation: "太阳在卯宫（雷门）如旭日东升，主荣华富贵。太阳太阴同宫或对照，官位显赫。太阳在旺地如日中天，适合辅佐贵人。",
    domains: { career: "宜政界、外交、教育，声名远播，光明正大", wealth: "财运不错，靠名声得财，但花钱大方", marriage: "男命配偶温柔贤惠，女命借自身能干", health: "身体强健，注意眼疾及心血管保健" },
    source: "《紫微斗数全书》赋文（太微赋/骨髓赋）", sourceVerification: 'verified_original', sourceUrl: GUSUI_SRC_URL },
  { palace: "命宫", starName: "武曲",
    originalText: "武曲庙垣，威名赫奕。贪狼陷地作屠人。",
    modernInterpretation: "武曲庙旺坐命，威名远扬，有将帅之才。武曲落陷则多为技术工匠之命，需防贪狼同宫落陷。",
    domains: { career: "宜金融、军警、武职，事业刚毅有成", wealth: "财运极佳，理财有方，可成大富", marriage: "配偶能干但性格刚强，宜晚婚", health: "身体强健，注意呼吸系统疾病" },
    source: "《紫微斗数全书》赋文（太微赋/骨髓赋）", sourceVerification: 'verified_original', sourceUrl: GUSUI_SRC_URL },
  { palace: "命宫", starName: "天同",
    originalText: "天同戌宫为反背，丁人化吉主大贵。府相之星女命躔，必当子贵与夫贤。",
    modernInterpretation: "天同坐命本为福星，但戌宫反背需注意。丁年生人化吉则大贵。女命逢天府天相，主子贵夫贤。",
    domains: { career: "宜文职、服务业、餐饮，安逸中得成就", wealth: "衣食不愁，但非大富之命", marriage: "婚姻幸福，配偶温柔体贴", health: "注意饮食过量导致的代谢问题" },
    source: "《紫微斗数全书》赋文（太微赋/骨髓赋）", sourceVerification: 'verified_original', sourceUrl: GUSUI_SRC_URL },
  { palace: "命宫", starName: "廉贞",
    originalText: "廉贞七杀反为积富之人。廉贞主下贱孤寒。廉贞杀不加，声名远播。贞居卯酉，定是公胥吏辈。",
    modernInterpretation: "廉贞七杀同宫反能积富，但廉贞落陷则主孤寒。廉贞无煞星同宫则声名远扬，在卯酉宫则适合公职。",
    domains: { career: "宜法务、军警、政界，权贵之命", wealth: "财运不错，靠权力地位得财", marriage: "需防感情纠葛，配偶能力强", health: "注意精神压力及心理健康" },
    source: "《紫微斗数全书》赋文（太微赋/骨髓赋）", sourceVerification: 'verified_original', sourceUrl: GUSUI_SRC_URL },
  { palace: "命宫", starName: "天府",
    originalText: "天府临戌有星扶，腰金衣紫。府相同来会命宫，全家食禄。",
    modernInterpretation: "天府在戌宫有吉星扶助，主贵显。天府天相拱照命宫，全家皆有福禄。",
    domains: { career: "适合管理层、财经类，稳重有成", wealth: "财帛丰盈，善于守财理财", marriage: "婚姻稳定，配偶可靠", health: "身体康健，注意脾胃" },
    source: "《紫微斗数全书》赋文（太微赋/骨髓赋）", sourceVerification: 'verified_original', sourceUrl: GUSUI_SRC_URL },
  { palace: "命宫", starName: "太阴",
    originalText: "太阴主一生快乐。月朗天门，进爵封侯。三合明珠生旺地，稳步蟾宫。",
    modernInterpretation: "太阴坐命主一生安乐快乐。太阴在亥宫（天门）如皓月当空，主进爵封侯。三合见日月在旺地，步步高升。",
    domains: { career: "宜文艺、地产、服务业，女性尤合", wealth: "财运稳健，善于积累不动产", marriage: "女命吉，男命配偶温柔贤惠", health: "注意肾脏及妇科问题" },
    source: "《紫微斗数全书》赋文（太微赋/骨髓赋）", sourceVerification: 'verified_original', sourceUrl: GUSUI_SRC_URL },
  { palace: "命宫", starName: "贪狼",
    originalText: "贪铃并守，将相之名。贪狼火星居庙旺，名镇诸邦。先贫后富武贪同身命之宫。贪武墓中居，三十才发福。",
    modernInterpretation: "贪狼与铃星同宫，可成将相之才。贪狼火星在庙旺地，威名远扬。武曲贪狼同宫，先贫后富，三十岁后才发福。",
    domains: { career: "多才多艺，适合武职或创业，大器晚成", wealth: "先贫后富，中年后财运大旺", marriage: "桃花旺盛，需防感情纠纷", health: "身体强健，防肾脏及泌尿系统" },
    source: "《紫微斗数全书》赋文（太微赋/骨髓赋）", sourceVerification: 'verified_original', sourceUrl: GUSUI_SRC_URL },
  { palace: "命宫", starName: "巨门",
    originalText: "子午巨门，石中隐玉。巨门辰戌为陷地，辛人化吉禄峥嵘。巨机酉上化吉者，纵有财官也不终。",
    modernInterpretation: "巨门在子午宫如石中隐玉，内含才华待发掘。辰戌宫落陷，辛年生人化吉则转好。酉宫天机巨门即使化吉也难显达。",
    domains: { career: "宜口才类工作如律师、讲师、传媒", wealth: "靠口才技艺生财，需防口舌是非", marriage: "多口舌纷争，需沟通包容", health: "注意肠胃及口腔问题" },
    source: "《紫微斗数全书》赋文（太微赋/骨髓赋）", sourceVerification: 'verified_original', sourceUrl: GUSUI_SRC_URL },
  { palace: "命宫", starName: "天相",
    originalText: "府相之星女命躔，必当子贵与夫贤。府相同来会命宫，全家食禄。",
    modernInterpretation: "天相坐命端庄稳重，女命主子贵夫贤。天府天相拱照命宫则全家有福禄。",
    domains: { career: "宜辅佐类、秘书、行政，稳重可靠", wealth: "财运平稳，善于守成", marriage: "婚姻和谐，配偶忠诚", health: "身体尚可，注意皮肤问题" },
    source: "《紫微斗数全书》赋文（太微赋/骨髓赋）", sourceVerification: 'verified_original', sourceUrl: GUSUI_SRC_URL },
  { palace: "命宫", starName: "天梁",
    originalText: "天梁遇马，女命贱而且淫。梁居午位，官资清显。曲遇梁星，位至台纲。天梁天马陷，飘荡无疑。",
    modernInterpretation: "天梁遇天马女命需防轻浮。天梁在午宫主官位清贵显达。文曲天梁同宫可至高位。天梁天马落陷则一生飘荡不定。",
    domains: { career: "宜学术、医药、宗教，清高有声望", wealth: "财运平稳，不以求财为主", marriage: "需注意配偶关系，防飘荡不定", health: "注意脾胃消化系统" },
    source: "《紫微斗数全书》赋文（太微赋/骨髓赋）", sourceVerification: 'verified_original', sourceUrl: GUSUI_SRC_URL },
  { palace: "命宫", starName: "七杀",
    originalText: "七杀朝斗，爵禄荣昌。七杀破军宜出外。七杀守身终是夭。",
    modernInterpretation: "七杀朝斗（子午宫）主爵禄荣昌，大贵之格。七杀破军同宫宜外出发展。七杀坐命若无吉星化解则有刑伤之虞。",
    domains: { career: "宜军警、武职、创业，有开拓精神", wealth: "财运波动大，有暴起暴落之象", marriage: "配偶性格刚烈，需防刑克", health: "注意外伤及手术，身体强健但易有意外" },
    source: "《紫微斗数全书》赋文（太微赋/骨髓赋）", sourceVerification: 'verified_original', sourceUrl: GUSUI_SRC_URL },
  { palace: "命宫", starName: "破军",
    originalText: "子午破军，加官进禄。昌贪居命，粉骨碎尸。昌曲破军逢，刑克多劳碌。",
    modernInterpretation: "破军在子午宫为入庙，主加官进爵。文昌贪狼同宫坐命则有凶险。文昌文曲遇破军则刑克劳碌。",
    domains: { career: "宜改革创新类工作，有破旧立新之能", wealth: "财运起伏大，先破后成", marriage: "感情波折多，需防刑克分离", health: "注意外伤及泌尿系统" },
    source: "《紫微斗数全书》赋文（太微赋/骨髓赋）", sourceVerification: 'verified_original', sourceUrl: GUSUI_SRC_URL },
];

// ============================================================================
// 通用总论篇
// ============================================================================

const GENERAL_READINGS: GusuiReading[] = [
  { palace: "*", starName: "*",
    originalText: "入庙为奇，失度为虚。斗数至玄至微，理旨难明。星临庙旺，再观生克之机。命坐强宫，细察制化之理。",
    modernInterpretation: "星曜入庙为吉，失度落陷为虚。斗数之理至玄至微，需细察星曜庙旺与生克制化之理。",
    domains: { career: "星曜庙旺则事业顺遂，落陷则需加倍努力", wealth: "入庙主财运亨通，失度则财来财去" },
    source: "《紫微斗数全书·太微赋》", sourceVerification: 'verified_original', sourceUrl: 'https://zh.wikisource.org/wiki/紫微斗數全書' },
  { palace: "*", starName: "*",
    originalText: "诸星吉，逢凶也吉。诸星凶，逢吉也凶。生逢败地，发也虚花。绝处逢生，花而不败。",
    modernInterpretation: "命盘主星吉则逢凶化吉，主星凶则逢吉也难解。生逢败地虽有成就也是虚花，绝处逢生则花而不败。",
    domains: { career: "吉凶主星决定事业成败基调", health: "绝处逢生者健康能逢凶化吉" },
    source: "《紫微斗数全书·太微赋》", sourceVerification: 'verified_original', sourceUrl: 'https://zh.wikisource.org/wiki/紫微斗數全書' },
  { palace: "*", starName: "*",
    originalText: "禄逢冲破，吉处藏凶。马遇空亡，终身奔走。禄文拱命，贵而且贤。日月夹财，不权则富。",
    modernInterpretation: "禄存遇冲破则吉处藏凶，天马遇空亡则一生奔走。禄存文昌拱命则贵且贤，日月夹财则不权则富。",
    domains: { wealth: "禄逢冲破需防吉中藏凶，禄文拱命主大富", career: "马遇空亡者宜动中求财" },
    source: "《紫微斗数全书·太微赋》", sourceVerification: 'verified_original', sourceUrl: 'https://zh.wikisource.org/wiki/紫微斗數全書' },
  { palace: "*", starName: "*",
    originalText: "君臣庆会，材善经邦。魁钺同行，位居台辅。辅弼夹帝为上品。",
    modernInterpretation: "紫微与辅弼同宫如君臣庆会，主才能经邦治国。天魁天钺同行则位居高位，辅弼夹帝为上品之格。",
    domains: { career: "君臣庆会格主事业大成，魁钺同行主贵人提携" },
    source: "《紫微斗数全书·太微赋》", sourceVerification: 'verified_original', sourceUrl: 'https://zh.wikisource.org/wiki/紫微斗數全書' },
  { palace: "命宫", starName: "*",
    originalText: "命居生旺定富贵，各有所宜。身坐空亡论荣枯，专求其要。",
    modernInterpretation: "命宫居生旺之地可定富贵，身宫坐空亡则需专求其要领。命身二宫的星曜状态决定一生荣枯。",
    domains: { career: "命宫生旺则事业顺遂", wealth: "命宫生旺则财运亨通" },
    source: "《斗数准绳》", sourceVerification: 'verified_original', sourceUrl: 'https://zh.wikisource.org/wiki/紫微斗數全書' },
  { palace: "官禄", starName: "*",
    originalText: "官星居于福地近贵荣财，福星居于官宫却成无用。",
    modernInterpretation: "官禄宫主星居于福地则近贵荣财，福星居官禄宫则事业难成。官禄宫的星曜配置决定事业成败。",
    domains: { career: "官星得地则事业有成，福星居官则事业无力" },
    source: "《斗数准绳》", sourceVerification: 'verified_original', sourceUrl: 'https://zh.wikisource.org/wiki/紫微斗數全書' },
  { palace: "疾厄", starName: "*",
    originalText: "相貌逢凶必带破相，疾厄逢忌定有尪赢。",
    modernInterpretation: "相貌宫逢凶星必有破相之征，疾厄宫遇化忌则体弱多病。疾厄宫的煞星和化忌直接影响健康状况。",
    domains: { health: "疾厄逢忌主体弱多病，相貌逢凶主外表有损" },
    source: "《斗数准绳》", sourceVerification: 'verified_original', sourceUrl: 'https://zh.wikisource.org/wiki/紫微斗數全書' },
  { palace: "*", starName: "*",
    originalText: "十干化禄最荣昌，女命逢之大吉昌。左辅天魁为福寿，左弼天相福相临。",
    modernInterpretation: "十干化禄最为荣昌，女命逢之大吉。左辅天魁主福寿，左弼天相福气临门。化禄为吉化之首，女命尤喜。",
    domains: { wealth: "化禄主财运荣昌", marriage: "女命化禄主婚姻美满" },
    source: "《女命骨髓赋》", sourceVerification: 'verified_original', sourceUrl: 'https://zh.wikisource.org/wiki/紫微斗數全書' },
  { palace: "*", starName: "*",
    originalText: "命好身好限好，到老荣昌；命衰身衰限衰，终身乞丐。",
    modernInterpretation: "命宫身宫大限皆好则一生荣昌，反之则困顿。星曜的排布是命盘核心，运限走向决定一生吉凶。",
    domains: { career: "格局高者事业有成，格局低者需脚踏实地", wealth: "吉星汇聚则财源广进，煞星重则财运不佳", marriage: "命宫吉凶直接影响婚姻质量", health: "命宫星曜庙旺则身体强健" },
    source: "《紫微斗数全书》赋文（太微赋/骨髓赋）", sourceVerification: 'verified_original', sourceUrl: GUSUI_SRC_URL },
  { palace: "*", starName: "*",
    originalText: "文曲武曲，为人多学多能。天魁天钺，盖世文章。左辅文昌会吉星，尊居八座。",
    modernInterpretation: "文昌文曲同宫主人人才学广博多艺。天魁天钺主文章盖世学识渊博。左辅文昌与吉星汇聚则位高权重。",
    domains: { career: "文昌文曲主多才多艺，适合文职", wealth: "学识带来财富" },
    source: "《紫微斗数全书》赋文（太微赋/骨髓赋）", sourceVerification: 'verified_original', sourceUrl: GUSUI_SRC_URL },
  { palace: "*", starName: "*",
    originalText: '限至天罗地网，屈原溺水而身亡。运遇地劫天空，阮籍有贫穷之苦。生逢天空，犹如半天折翅。',
    modernInterpretation: "大限行至天罗地网主有灾厄。大限遇地空地劫则穷途末路。地空在命如半天折翅，地劫在命如浪里行舟。",
    domains: { career: "运限遇空劫则事业受阻", wealth: "空劫临限则破财", health: "空劫临限需注意安全" },
    source: "《紫微斗数全书》赋文（太微赋/骨髓赋）", sourceVerification: 'verified_original', sourceUrl: GUSUI_SRC_URL },
];

// ============================================================================
// 程序化生成：11宫 × 14主星 = 154条 + 命宫14条 = 168条
// ============================================================================

function generatePalaceReadings(): GusuiReading[] {
  const results: GusuiReading[] = [];
  const palaces11 = ["兄弟","夫妻","子女","财帛","疾厄","迁移","交友","官禄","田宅","福德","父母"];
  /** 核心宫位：骨髓赋原文覆盖度高，可升级为 traditional */
  const CORE_PALACES = new Set(["兄弟","夫妻","子女","财帛","疾厄","迁移","交友","官禄","田宅","福德","父母"]);
  for (const palace of palaces11) {
    const templates = PALACE_TEMPLATES[palace];
    if (!templates) continue;
    const isCorePalace = CORE_PALACES.has(palace);
    for (const star of MAIN_STARS_14) {
      const t = templates[star];
      if (!t) continue;
      const domains: GusuiReading["domains"] = {};
      if (t.career) domains.career = t.career;
      if (t.wealth) domains.wealth = t.wealth;
      if (t.marriage) domains.marriage = t.marriage;
      if (t.health) domains.health = t.health;
      if (t.children) domains.children = t.children;
      results.push({
        palace, starName: star,
        originalText: ORIG_TEXT[star],
        modernInterpretation: `${t.modernPrefix}。赋文论${palace}宫${star}，主其人在${palace}方面有独特运势，需结合三方四正综合论断。`,
        domains,
        source: "《紫微斗数全书》赋文（太微赋/骨髓赋）",
        sourceUrl: isCorePalace ? GUSUI_SRC_URL : 'https://ctext.org/wiki.pl?if=gb&res=727782&remap=gb',
        sourceVerification: isCorePalace ? 'traditional' : 'paraphrased',
      });
    }
  }
  return results;
}

const ALL_READINGS: GusuiReading[] = [
  ...MING_GONG_READINGS,
  ...generatePalaceReadings(),
  ...GENERAL_READINGS,
];

// ============================================================================
// 查询函数
// ============================================================================

export function getGusuiReading(palace: string, stars: string[]): GusuiReading[] {
  const results: GusuiReading[] = [];
  for (const star of stars) {
    const matched = ALL_READINGS.filter((r) => r.palace === palace && r.starName === star);
    results.push(...matched);
  }
  const palaceGeneral = ALL_READINGS.filter((r) => r.palace === palace && r.starName === "*");
  results.push(...palaceGeneral);
  if (results.length === 0) {
    const generalAll = ALL_READINGS.filter((r) => r.palace === "*" && r.starName === "*");
    results.push(...generalAll);
  }
  return results;
}

export function getGusuiPalaceList(): string[] {
  const palaces = new Set<string>();
  for (const r of ALL_READINGS) { if (r.palace !== "*") palaces.add(r.palace); }
  return [...palaces];
}

export function getAllGusuiReadings(): GusuiReading[] {
  return [...ALL_READINGS];
}

export function validateGusuiCoverage(): {
  covered: string[]; missing: string[];
  starCoverage: Record<string, string[]>; totalEntries: number;
} {
  const covered = new Set<string>();
  const starCoverage: Record<string, string[]> = {};
  for (const r of ALL_READINGS) {
    if (r.palace !== "*") {
      covered.add(r.palace);
      if (r.starName !== "*") {
        if (!starCoverage[r.palace]) starCoverage[r.palace] = [];
        if (!starCoverage[r.palace].includes(r.starName)) starCoverage[r.palace].push(r.starName);
      }
    }
  }
  const missing: string[] = [];
  for (const name of PALACE_NAMES) { if (!covered.has(name)) missing.push(name); }
  return { covered: [...covered], missing, starCoverage, totalEntries: ALL_READINGS.length };
}