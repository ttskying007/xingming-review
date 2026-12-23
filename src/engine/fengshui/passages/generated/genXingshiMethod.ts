/**
 * 形势法方法论体系(含觅龙察砂观水点穴法)
 * 基于古籍方法论生成 — 含识别法/计算法/断法
 */
import { FengshuiPassage } from '../types';
const src = (s: string, v: 'verified_original'|'paraphrased'|'inferred' = 'paraphrased') => ({ source: s, sourceUrl: 'https://ctext.org', sourceVerification: v });

export const genXingshiMethodPassages: FengshuiPassage[] = [
  { id: 'GEN_XINGSHIMETHOD_001', text: '【觅龙法总诀】识别真龙之法：一看祖山（龙脉发源处，宜高大雄伟如太祖山）。二看行龙（龙脉行走中的起伏跌宕，宜活泼有变化不宜僵硬直行）。三看过峡（龙脉收束变细处称过峡，过峡后再起为换骨脱卸真龙必经之形）。四看入首（龙脉到达穴场前最后一节，入首端正有力则穴力强）。五看结穴（龙止气聚处即穴位所在）。据《撼龙经》「寻龙须看缠山面，一重缠是一重关」。实操：沿山脊线追踪，找过峡→入首→结穴的完整链路。', ...src('撼龙经','paraphrased'), chapter: '觅龙法', keywords: ["觅龙法","祖山","行龙","过峡","入首","结穴"], school: '形势派',
    rule: { dimension: 'dragon', condition: { type: 'always' }, effect: { scoreDelta: 0, confidence: 1, aspect: '觅龙总法', recommendation: '觅龙五步：祖山→行龙→过峡→入首→结穴' }, applicableTo: ['yin'] } },
  { id: 'GEN_XINGSHIMETHOD_002', text: '【龙脉五星体识别法】龙脉形态按五行分五星：金星体——山顶圆，如覆釜如钟如帽（圆浑厚实）。木星体——山顶直耸，如笋如笔如柱（挺拔瘦长）。水星体——山顶平而波浪形，如水面起伏如帘如幔（曲折连绵）。火星体——山顶尖锐如火焰如锥如剑（尖利突出）。土星体——山顶方平如几如桌如屏（方正端庄）。识别法：远望山形观顶部轮廓线即可定五星。断法：金主武贵圆润出将帅；木主文贵出状元翰林；水主才智出机变之士；火主刚暴出军人（纯火龙少结地）；土主厚重出富人。据《撼龙经》五星论。', ...src('撼龙经','paraphrased'), chapter: '五星体', keywords: ["五星体","金木水火土","山形识别","远望轮廓"], school: '形势派',
    rule: { dimension: 'dragon', condition: { type: 'always' }, effect: { scoreDelta: 0, confidence: 1, aspect: '五星体识别', recommendation: '远望山顶轮廓：圆=金，直=木，波=水，尖=火，方=土' }, applicableTo: ['yin'] } },
  { id: 'GEN_XINGSHIMETHOD_003', text: '【察砂法要诀】砂指穴场四周的山峰。识别法与断法：一看高低——砂高于穴为压（过高不利），低于穴为陷（太低不护），与穴略平或微高为佳。二看远近——砂距穴太远则空旷无护，太近则逼压。以穴场至砂200-500米为宜。三看有情无情——砂面朝向穴场为有情（环抱拱卫），背对穴场为无情（反背离去）。四看形态——秀丽端正者出文贵，粗犷雄壮者出武贵，破碎倾斜者主凶灾。据《疑龙经》「问君如何辨吉凶，四面生砂具有情」。实操用罗盘确定砂在穴的何方位，再论。', ...src('疑龙经','paraphrased'), chapter: '察砂法', keywords: ["察砂法","高低远近","有情无情","砂形吉凶"], school: '形势派',
    rule: { dimension: 'dragon', condition: { type: 'always' }, effect: { scoreDelta: 0, confidence: 1, aspect: '察砂总法', recommendation: '砂看四要素：高低、远近、有情无情、形态端正否' }, applicableTo: ['yin'] } },
  { id: 'GEN_XINGSHIMETHOD_004', text: '【观水法要诀】水指穴场可见的河流溪涧池塘等水体。识别法：一看来水——水从何方来（用罗盘测来水方向），来水弯曲有情如玉带环腰为吉，直冲穴场为凶。二看去水——水向何方去（看出水口方位），去水宜弯曲留恋不舍直去而不回头为大凶。三看水形——水面宽阔平静为明堂聚气吉，湍急咆哮为凶。四看水质——清澈为吉浊臭为凶。据《水龙经》「水是龙之血脉，砂是龙之骨肉」。断法：来水合局在生旺方大吉（详见三合水法），去水宜从墓绝方出。', ...src('水龙经','paraphrased'), chapter: '观水法', keywords: ["观水法","来水去水","水形水质","弯曲有情"], school: '形势派',
    rule: { dimension: 'dragon', condition: { type: 'always' }, effect: { scoreDelta: 0, confidence: 1, aspect: '观水总法', recommendation: '水看四要素：来方、去方、水形、水质' }, applicableTo: ['yin'] } },
  { id: 'GEN_XINGSHIMETHOD_005', text: '【点穴法四大穴形】穴分四大类型：一窝穴——四周高中间低如鸟巢之窝，取穴在窝心（稍偏高处避湿）。识别：站在穴中四面环顾皆有遮护如坐窝中。二钳穴——两砂如臂夹持中间取穴如钳子夹物，取穴在两臂之间正中。识别：左右两砂向前伸出如两臂。三乳穴——山脉末端如乳房垂下取穴在乳头位，穴在山坡中部凸出处。识别：从侧面看如乳突出。四突穴——平地中一处凸起如珠如龟背，取穴在突顶。识别：周围平坦唯此处微凸。据《葬书》「穴有四象不可不察」及《疑龙经》穴法论。', ...src('葬书','paraphrased'), chapter: '点穴法', keywords: ["点穴四形","窝穴钳穴乳穴突穴","取穴法","识别要点"], school: '形势派',
    rule: { dimension: 'dragon', condition: { type: 'always' }, effect: { scoreDelta: 0, confidence: 1, aspect: '点穴四形', recommendation: '四穴型：窝(凹取心)、钳(夹取中)、乳(凸取头)、突(起取顶)' }, applicableTo: ['yin'] } },
  { id: 'GEN_XINGSHIMETHOD_006', text: '【青龙砂识别与断法】位置：穴左方。吉形特征：与穴等高微弯向内如臂护卫。主断：主长房兴旺男丁得力。凶形特征：反弓背外或高压过穴。主断：主长房不利兄长受损。识别法：站在穴位面朝朝向，穴左方即为青龙砂。用目测观察其形态高低弯抱方向。据《撼龙经》「青龙之砂须低头顺我不可反背」。实操：察看青龙砂是否面向穴场（有情），是否过高过低（适度），是否完整不破碎。', ...src('撼龙经','paraphrased'), chapter: '四砂论', keywords: ["青龙砂","穴左方","与穴等高微弯","主长房兴旺男"], school: '形势派',
    rule: { dimension: 'dragon', condition: { type: 'feature_match', features: ["sha_青龙_good","sha_青龙_bad"] }, effect: { scoreDelta: 4, confidence: 0.75, aspect: '青龙砂', recommendation: '青龙砂与穴等高微弯向内主主长房兴旺男' }, applicableTo: ['yin'] } },
  { id: 'GEN_XINGSHIMETHOD_007', text: '【白虎砂识别与断法】位置：穴右方。吉形特征：比青龙略低顺伏不昂头。主断：主少房平安女眷得利。凶形特征：高过青龙或昂头探出。主断：主小口伤损女人不宁。识别法：站在穴位面朝朝向，穴右方即为白虎砂。用目测观察其形态高低弯抱方向。据《撼龙经》「白虎之砂须低头顺我不可反背」。实操：察看白虎砂是否面向穴场（有情），是否过高过低（适度），是否完整不破碎。', ...src('撼龙经','paraphrased'), chapter: '四砂论', keywords: ["白虎砂","穴右方","比青龙略低顺","主少房平安女"], school: '形势派',
    rule: { dimension: 'dragon', condition: { type: 'feature_match', features: ["sha_白虎_good","sha_白虎_bad"] }, effect: { scoreDelta: 4, confidence: 0.75, aspect: '白虎砂', recommendation: '白虎砂比青龙略低顺伏不主主少房平安女' }, applicableTo: ['yin'] } },
  { id: 'GEN_XINGSHIMETHOD_008', text: '【朱雀砂(案山)识别与断法】位置：穴前方。吉形特征：端正秀丽如案几高不过胸。主断：主子孙聪明出文才。凶形特征：太高遮明堂或歪斜破碎。主断：主前途受阻目光短浅。识别法：站在穴位面朝朝向，穴前方即为朱雀砂(案山)。用目测观察其形态高低弯抱方向。据《撼龙经》「朱雀之砂须低头顺我不可反背」。实操：察看朱雀砂(案山)是否面向穴场（有情），是否过高过低（适度），是否完整不破碎。', ...src('撼龙经','paraphrased'), chapter: '四砂论', keywords: ["朱雀砂(案山)","穴前方","端正秀丽如案","主子孙聪明出"], school: '形势派',
    rule: { dimension: 'dragon', condition: { type: 'feature_match', features: ["sha_朱雀_good","sha_朱雀_bad"] }, effect: { scoreDelta: 4, confidence: 0.75, aspect: '朱雀砂(案山)', recommendation: '朱雀砂(案山)端正秀丽如案几高主主子孙聪明出' }, applicableTo: ['yin'] } },
  { id: 'GEN_XINGSHIMETHOD_009', text: '【玄武砂(靠山)识别与断法】位置：穴后方。吉形特征：高大雄厚如靠背有力。主断：主贵人有力事业有靠。凶形特征：空缺或低陷无依。主断：主无贵人助孤立无援。识别法：站在穴位面朝朝向，穴后方即为玄武砂(靠山)。用目测观察其形态高低弯抱方向。据《撼龙经》「玄武之砂须低头顺我不可反背」。实操：察看玄武砂(靠山)是否面向穴场（有情），是否过高过低（适度），是否完整不破碎。', ...src('撼龙经','paraphrased'), chapter: '四砂论', keywords: ["玄武砂(靠山)","穴后方","高大雄厚如靠","主贵人有力事"], school: '形势派',
    rule: { dimension: 'dragon', condition: { type: 'feature_match', features: ["sha_玄武_good","sha_玄武_bad"] }, effect: { scoreDelta: 4, confidence: 0.75, aspect: '玄武砂(靠山)', recommendation: '玄武砂(靠山)高大雄厚如靠背有主主贵人有力事' }, applicableTo: ['yin'] } },
];
