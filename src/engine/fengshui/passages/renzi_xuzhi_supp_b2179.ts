/**
 * B2179《地理人子须知》穴法域条文补充（12 条）
 * 语证：docs/gj/txt/renzi_xuzhi.txt @101279~@104300（穴法总论·穴形总纲）。
 * 批次性质：B 方向数据完整性（古籍条文未收录缺口——原 renzi_xuzhi.ts 仅 30 条摘要级，
 * 本批补穴法四标准〔形星证忌〕核心断语与四象总纲）。异体字照录：眞/寔/峯。
 */
import { FengshuiPassage } from './types';

const source = '地理人子须知';
const sourceUrl = 'https://zh.wikisource.org/zh-hans/%E4%BA%BA%E5%AD%90%E9%A0%88%E7%9F%A5';

export const renziXuzhiSuppB2179: FengshuiPassage[] = [
  {
    id: 'RZXZ_B2179_001',
    text: '葬者乘生气也，识得乘生气三字，则地理之能事毕矣，又何用五星九星之拘哉。',
    source, chapter: '穴法总论', sourceUrl,
    sourceVerification: 'verified_original',
    keywords: ['乘生气', '穴法', '五星九星'],
    school: 'xuefa',
  },
  {
    id: 'RZXZ_B2179_002',
    text: '良由一穴之间，数尺之内，眞气融聚，不可过高，不可过低，不可偏左，不可偏右，不可太深，不可太浅。',
    source, chapter: '穴法总论', sourceUrl,
    sourceVerification: 'verified_original',
    keywords: ['眞气融聚', '点穴', '高低左右深浅'],
    school: 'xuefa',
  },
  {
    id: 'RZXZ_B2179_003',
    text: '高一尺则犯罡斗杀，伤龙；低一尺则犯荡脱脉，伤穴。偏左一尺，水蚁侵左；偏右一尺，水蚁侵右。深一尺则气从上过，水自底生；浅一尺则气从下过，蚁自盖入。',
    source, chapter: '穴法总论', sourceUrl,
    sourceVerification: 'verified_original',
    keywords: ['罡斗杀', '荡脱脉', '水蚁', '穴忌'],
    school: 'xuefa',
  },
  {
    id: 'RZXZ_B2179_004',
    text: '浅深得乘，风水自成。',
    source, chapter: '穴法总论（引葬经）', sourceUrl,
    sourceVerification: 'verified_original',
    keywords: ['浅深得乘', '风水自成'],
    school: 'xuefa',
  },
  {
    id: 'RZXZ_B2179_005',
    text: '龙从左来，气从右注；龙从右来，气从左注。就生弃死，葬乘生处。左右如差，福应难许。',
    source, chapter: '穴法总论（引吴景鸾）', sourceUrl,
    sourceVerification: 'verified_original',
    keywords: ['就生弃死', '葬乘生处', '左右'],
    school: 'xuefa',
  },
  {
    id: 'RZXZ_B2179_006',
    text: '下穴不容少偏颇，左右如差福成祸。',
    source, chapter: '穴法总论（引董德彰）', sourceUrl,
    sourceVerification: 'verified_original',
    keywords: ['下穴', '偏颇', '左右'],
    school: 'xuefa',
  },
  {
    id: 'RZXZ_B2179_007',
    text: '天然正穴不须移，案正山齐乃合宜。午向忽然差作丙，即伤龙脉损根基。',
    source, chapter: '穴法总论（引宝鉴）', sourceUrl,
    sourceVerification: 'verified_original',
    keywords: ['天然正穴', '案正山齐', '立向'],
    school: 'xuefa',
  },
  {
    id: 'RZXZ_B2179_008',
    text: '立穴高低裁不正，纵饶吉地也徒然。',
    source, chapter: '穴法总论（引地理指南）', sourceUrl,
    sourceVerification: 'verified_original',
    keywords: ['立穴高低', '吉地徒然'],
    school: 'xuefa',
  },
  {
    id: 'RZXZ_B2179_009',
    text: '夫穴之形体，变态万状，不一而足。寔则不过阴阳两字，曰阴来阳受，阳来阴受而已。其为形则凹凸是也。',
    source, chapter: '穴形总纲', sourceUrl,
    sourceVerification: 'verified_original',
    keywords: ['阴来阳受', '阳来阴受', '凹凸'],
    school: 'xuefa',
  },
  {
    id: 'RZXZ_B2179_010',
    text: '窝、钳、乳、突者，四象也。太极两仪，两仪四象，寔古今之正传，穴法之定论也。',
    source, chapter: '穴形总纲', sourceUrl,
    sourceVerification: 'verified_original',
    keywords: ['窝钳乳突', '四象', '太极两仪'],
    school: 'xuefa',
  },
  {
    id: 'RZXZ_B2179_011',
    text: '论星则胸中有主，喝像使众人皆知。是形像不过为众人设耳。',
    source, chapter: '穴形总纲（引玄机论）', sourceUrl,
    sourceVerification: 'verified_original',
    keywords: ['喝形', '论星', '形像'],
    school: 'xuefa',
  },
  {
    id: 'RZXZ_B2179_012',
    text: '寻龙点穴，不过阴阳动静，足以尽其微妙。间有龙穴融结，偶合物形，因以名之可也。',
    source, chapter: '穴形总纲（引余氏）', sourceUrl,
    sourceVerification: 'verified_original',
    keywords: ['寻龙点穴', '阴阳动静', '融结'],
    school: 'xuefa',
  },
];
