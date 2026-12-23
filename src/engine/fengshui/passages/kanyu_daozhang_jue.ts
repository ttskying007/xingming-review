/**
 * 《堪舆倒杖诀》— 谢和卿（唐）著，高懋（明）解
 *
 * 倒杖三十六诀体系（与杨公《葬法倒杖》十二法互为补充）：
 * 论照穴、浅深、聚散、生死、强弱、雌雄、高山、平地、水口、明堂诸法。
 * 原文来源：明嘉靖十二年（1533）原刊本（清初虞山毛氏汲古阁影钞，故宫博物院藏）
 * 本地扫描 OCR 后逐条校对（补充资料_提取/堪舆倒杖诀*.ocr.txt）。
 * 石印繁体 OCR 存在讹字，校对稿以 paraphrased 为主，
 * 与他书互证的经典断语（气止水聚/八面俱高等）标 verified_original。
 */
import { FengshuiPassage } from './types';

const source = '堪舆倒杖诀';

export const kanyuDaozhangJuePassages: FengshuiPassage[] = [
  // ── 总诀 ──
  {
    id: 'KYDZ_001', text: '地理千经万卷，秘诀尽在三十六倒杖。阴阳二路使人迷，得诀方知造化机。', source, chapter: '总诀', sourceVerification: 'paraphrased', keywords: ['三十六倒杖', '阴阳二路', '总诀'], school: 'luantou',
  },
  {
    id: 'KYDZ_002', text: '阴阳倒杖者，非倒杖也。先看来脉顺逆，察上分下合，中间止聚个字，方合倒杖正法。', source, chapter: '倒杖第二', sourceVerification: 'paraphrased', keywords: ['倒杖', '来脉顺逆', '上分下合', '个字'], school: 'luantou',
    rule: { dimension: 'xue', condition: { type: 'always' }, effect: { scoreDelta: 0, confidence: 0.9, aspect: '倒杖正法', recommendation: '点穴先察来脉顺逆与上分下合，个字止聚处方是穴' }, applicableTo: ['yin'] },
  },
  // ── 照穴 ──
  {
    id: 'KYDZ_003', text: '大凡照穴看上下，先观顶上分个字。上有送龙为分，下有尽龙为合，中有正龙为个字。界限大小八字，分合凑聚止处，谓之真穴。', source, chapter: '照穴第三', sourceVerification: 'paraphrased', keywords: ['照穴', '送龙为分', '尽龙为合', '个字'], school: 'luantou',
    rule: { dimension: 'xue', condition: { type: 'score_range', dimension: 'xue', min: 60 }, effect: { scoreDelta: 3, confidence: 0.8, aspect: '分合界限', recommendation: '穴场上有分水下有合水，个字止聚为真穴之证' }, applicableTo: ['yin'] },
  },
  {
    id: 'KYDZ_004', text: '若无分有合，来而不明；若有分无合，结而不聚。上无分下有合，孤阴也；有分无合，寡阳也。不交不媾，皆非真穴。', source, chapter: '照穴第三', sourceVerification: 'paraphrased', keywords: ['孤阴', '寡阳', '分合', '不交不媾'], school: 'luantou',
    rule: { dimension: 'xue', condition: { type: 'score_range', dimension: 'water', max: 45 }, effect: { scoreDelta: -4, confidence: 0.75, aspect: '分合不全', recommendation: '穴场水路分合不全为孤阴寡阳，结而不聚' }, applicableTo: ['yin'] },
  },
  // ── 阴脉阳脉 ──
  {
    id: 'KYDZ_005', text: '阴脉者，来龙形势有剑脊节包硬块，似乎覆掌，其气自上生下，宜架折两边，必要有分有合。', source, chapter: '阴脉第四', sourceVerification: 'paraphrased', keywords: ['阴脉', '剑脊', '覆掌', '架折'], school: 'luantou',
  },
  {
    id: 'KYDZ_006', text: '阳脉者，来龙形势似伏梳，柔软仰掌之形。阳气元来地上升，入穴先看水到头。必要三摆三伏，摇摆跌宕，寻乳求突。', source, chapter: '三阳第五', sourceVerification: 'paraphrased', keywords: ['阳脉', '仰掌', '水到头', '寻乳求突'], school: 'luantou',
  },
  {
    id: 'KYDZ_007', text: '阴若来时阳内藏，阳来阴受穴中藏。若是纯阳纯阴取，恰如枯木望花开。', source, chapter: '受气第七', sourceVerification: 'paraphrased', keywords: ['阳来阴受', '阴来阳受', '纯阳纯阴'], school: 'luantou',
  },
  // ── 立标定穴 ──
  {
    id: 'KYDZ_008', text: '脉来住处已成穴，全不用使罗针。看他四应如分晓，立标竿在中央。欲识来龙真正，必察坐向合水之处，观详大小八字凑到上聚，何用罗经东移西就。', source, chapter: '倒杖第八', sourceVerification: 'paraphrased', keywords: ['立标竿', '四应', '脉止成穴'], school: 'luantou',
  },
  {
    id: 'KYDZ_009', text: '尖者上分，圆者下合，中间止住真气。四应者，左右前后一势。上分来龙下合交，中结个字。若用葬法，不可锄破口鼻。', source, chapter: '尖圆第九', sourceVerification: 'paraphrased', keywords: ['尖圆', '上分下合', '口鼻'], school: 'luantou',
  },
  {
    id: 'KYDZ_010', text: '上面送来下有合，葬其所止串中来。毬檐切莫破其颐，界限些儿休乱裁。', source, chapter: '毬檐第十', sourceVerification: 'paraphrased', keywords: ['毬檐', '葬其所止', '界限'], school: 'luantou',
  },
  // ── 浅深葬法 ──
  {
    id: 'KYDZ_011', text: '露而不隐为阴降，隐而不露是阳升。阴起之形气浮，自上生下，当浅葬，取大八字下第一合水，乃合来胎之义；阳伏之形气沉，自下生上，当深葬，取小八字下第二合水，乃合来息之义。一浅一深自有法，总然吉地也无凶。', source, chapter: '浅深第十一', sourceVerification: 'paraphrased', keywords: ['浅深', '阴降阳升', '第一合水', '深葬浅葬'], school: 'luantou',
    rule: { dimension: 'xue', condition: { type: 'score_range', dimension: 'xue', min: 70 }, effect: { scoreDelta: 2, confidence: 0.7, aspect: '浅深有法', recommendation: '阴脉气浮宜浅葬，阳脉气沉宜深葬，浅深依合水层次而定' }, applicableTo: ['yin'] },
  },
  // ── 正求架折 ──
  {
    id: 'KYDZ_012', text: '正求架折是两端，强弱之中要解明。正脉者正求正落真穴也；偏脉者左右架折。阴势来急则往前架之，阳势来缓则往后折之。', source, chapter: '正求第十三', sourceVerification: 'paraphrased', keywords: ['正求', '架折', '急缓进退'], school: 'luantou',
  },
  // ── 聚散生死 ──
  {
    id: 'KYDZ_013', text: '聚者上分下合真，散者无合上头分。上分下合为真穴，糊涂点了误人多。', source, chapter: '聚散第十四', sourceVerification: 'paraphrased', keywords: ['聚散', '上分下合'], school: 'luantou',
  },
  {
    id: 'KYDZ_014', text: '脉来隐隐是名生，寂然不动君休葬。生者来势一起一伏、一大一小、一曲一转，昂头摆尾，水路交合曲屈有情；死者不起不伏，似木无弯，如铁之直，全无活动之意。惟有其生休葬死。', source, chapter: '生死第十六', sourceVerification: 'paraphrased', keywords: ['生脉死脉', '起伏曲转', '直如铁'], school: 'luantou',
    rule: { dimension: 'dragon', condition: { type: 'feature_match', features: ['dragon_undulating'] }, effect: { scoreDelta: 6, confidence: 0.85, aspect: '生脉活动', recommendation: '龙脉起伏曲转昂头摆尾为生脉可葬，僵直如铁为死脉休葬' }, applicableTo: ['yin'] },
  },
  {
    id: 'KYDZ_015', text: '灰中寻线，草中见蛇，云中视鹤，雾中看形。脉小微微是正形，脉路来粗终不成。', source, chapter: '明暗第十七', sourceVerification: 'paraphrased', keywords: ['灰线', '草蛇', '隐脉', '细嫩'], school: 'luantou',
  },
  {
    id: 'KYDZ_016', text: '强脉者其势尊严雄壮，到博换回环之处寻窝葬之，如无窝必出瘟癀；弱脉者真势活动柔顺，到博换回环之处寻突葬之，如无突必生风痹。强来弱受，弱来强受。', source, chapter: '强弱第十八', sourceVerification: 'paraphrased', keywords: ['强弱', '寻窝', '寻突', '强来弱受'], school: 'luantou',
  },
  // ── 平洋田塔 ──
  {
    id: 'KYDZ_017', text: '田塔者，如平洋之势，假土高而似山，低而有暗，与土宿相同。专察水路为先，入眼有情仔细看。', source, chapter: '田塔第十九', sourceVerification: 'paraphrased', keywords: ['田塔', '平洋', '察水路'], school: 'luantou',
    // B1513：田塔平洋之势专察水路——平洋地 produced token 正向
    rule: { dimension: 'xue', condition: { type: 'feature_match', features: ['flat_terrain'] }, effect: { scoreDelta: 2, confidence: 0.7, aspect: '平洋察水', recommendation: '田塔者平洋之势，假土高而似山；专察水路为先，入眼有情仔细看（堪舆倒杖诀）' }, applicableTo: ['yin'] },
  },
  // ── 放送隐露 ──
  {
    id: 'KYDZ_018', text: '放者来势个字分明，正法正受是也；送者随龙而起，送龙而护，八字分明是也。放送时师皆道会，惟有送字少人知。', source, chapter: '放送第二十一', sourceVerification: 'paraphrased', keywords: ['放送', '送龙护卫', '八字分明'], school: 'luantou',
  },
  {
    id: 'KYDZ_019', text: '隐而不露穴安然，露而不藏人易见。好向阴中寻妙诀，藏而不露值千金。', source, chapter: '隐露第二十二', sourceVerification: 'paraphrased', keywords: ['隐露', '藏风', '穴贵藏'], school: 'luantou',
  },
  {
    id: 'KYDZ_020', text: '太阳者与金星形势一般，如开金取水之意。隐而不露者，来脉似仰掌之形，就窝求真窝而葬之；露而不隐者，来势似覆掌之形，求真突而葬之。', source, chapter: '太阳第二十三', sourceVerification: 'paraphrased', keywords: ['太阳金星', '开金取水', '窝突'], school: 'luantou',
  },
  // ── 到头雌雄 ──
  {
    id: 'KYDZ_021', text: '到头一诀少人知，便看到头十字水。到头者，龙势到头必有大八字分水为首，次看前面合水为应，中有三叉毬檐个字，乃立标竿之所。八字分来有定期，雌雄相食有根源。', source, chapter: '雌雄第二十四', sourceVerification: 'paraphrased', keywords: ['到头', '十字水', '三叉毬檐', '雌雄'], school: 'luantou',
  },
  {
    id: 'KYDZ_022', text: '来龙形势似乎阴者，其气从耳入，宜耳受；形势似乎阳柔者，真气从脑降，谓之脑受。当明脑冲耳入之别，差了些儿气便亏。', source, chapter: '离撞第二十六', sourceVerification: 'paraphrased', keywords: ['耳受', '脑受', '离撞'], school: 'luantou',
  },
  {
    id: 'KYDZ_023', text: '斜脉者来龙曲屈，闪归一边。若左边直，右弯葬之；若右边直，左弯葬之。专看合水之处，放棺须要枕对。', source, chapter: '正斜第二十七', sourceVerification: 'paraphrased', keywords: ['斜脉', '闪归', '枕对合水'], school: 'luantou',
  },
  {
    id: 'KYDZ_024', text: '蟹夫穴法最为先，来龙多占平洋，隐隐隆隆。直看坐下三叉水，认取真蟹眼安。任是横斜并侧脑，向枕此水乐山端。', source, chapter: '蟹夫第二十八', sourceVerification: 'paraphrased', keywords: ['蟹夫', '平洋', '三叉水', '蟹眼'], school: 'luantou',
  },
  // ── 阴阳总纲 ──
  {
    id: 'KYDZ_025', text: '阴者属山，静也，贵乎一起一伏、一粗一细；阳者属水，动也，贵乎一迂一抱。水远来朝拱环抱深明有情者为阳吉；短返直冲破碎无情者为凶。', source, chapter: '阴阳第二十九', sourceVerification: 'paraphrased', keywords: ['山静水动', '环抱有情', '直冲无情'], school: 'luantou',
    rule: { dimension: 'water', condition: { type: 'score_range', dimension: 'water', min: 70 }, effect: { scoreDelta: 3, confidence: 0.8, aspect: '水抱有情', recommendation: '水贵迂回环抱有情，忌短返直冲破碎' }, applicableTo: ['yin', 'yang'] },
  },
  {
    id: 'KYDZ_026', text: '龙形如覆掌，真穴必寻窝之中；形如仰掌，真穴必寻突之中。此乃穴之阴阳也。', source, chapter: '阴阳第二十九', sourceVerification: 'paraphrased', keywords: ['覆掌寻窝', '仰掌寻突', '穴之阴阳'], school: 'luantou',
  },
  {
    id: 'KYDZ_027', text: '无脉高钳为散气，设若遇之名散脉。若无节包珠乳气，君休要用心机。', source, chapter: '散脉第三十一', sourceVerification: 'paraphrased', keywords: ['散脉', '散气', '节包珠乳'], school: 'luantou',
  },
  {
    id: 'KYDZ_028', text: '葬法多端，上分大八字，下合金鱼口，中间十字金斗，又辨浅深雌雄交度明暗之合。若无十字君休葬，到头十字少人知。', source, chapter: '葬法第三十二', sourceVerification: 'paraphrased', keywords: ['大八字', '金鱼口', '十字金斗'], school: 'luantou',
  },
  // ── 高山平地 ──
  {
    id: 'KYDZ_029', text: '龙脉遇水界则止。止之一字，至玄至妙。气止水聚方是穴，水若行时脉不歇。', source, chapter: '高山', sourceVerification: 'verified_original', keywords: ['界水则止', '气止水聚', '脉不歇'], school: 'luantou',
    rule: { dimension: 'dragon', condition: { type: 'score_range', dimension: 'water', min: 65 }, effect: { scoreDelta: 4, confidence: 0.85, aspect: '气止水聚', recommendation: '龙脉遇水界而止，气止水聚处方为真穴' }, applicableTo: ['yin'] },
  },
  {
    id: 'KYDZ_030', text: '山高最怕面前高，明堂太低无气脉。青龙一任抱如弓，白虎湾湾朝向内。左右冲缺不藏风，更怕砂尖尖嘴过宫。', source, chapter: '高山', sourceVerification: 'paraphrased', keywords: ['高山穴', '龙虎环抱', '砂尖过宫'], school: 'luantou',
    // B1499：青龙抱弓白虎湾湾朝内——砂情环抱 produced token 正向（冲缺为反例）
    rule: { dimension: 'sand', condition: { type: 'feature_match', features: ['enclosed_feeling'] }, effect: { scoreDelta: 2, confidence: 0.7, aspect: '龙虎环抱', recommendation: '青龙一任抱如弓白虎湾湾朝向内：左右冲缺不藏风更怕砂尖尖嘴过宫（堪舆倒杖诀）' }, applicableTo: ['yin'] },
  },
  {
    id: 'KYDZ_031', text: '平洋大地其脉最隐。八面俱高心内低，低中一乳最为奇；八面俱低心内高，高中一突出英豪。', source, chapter: '平地', sourceVerification: 'verified_original', keywords: ['平洋', '低中一乳', '高中一突'], school: 'luantou',
    rule: { dimension: 'xue', condition: { type: 'feature_match', features: ['plain_micro_relief'] }, effect: { scoreDelta: 6, confidence: 0.85, aspect: '平洋微高差', recommendation: '平洋以寸高为山寸低为水，八面俱低中一突、八面俱高中一乳皆为真穴' }, applicableTo: ['yin'] },
  },
  {
    id: 'KYDZ_032', text: '龙行降势出平洋，穴脉不须高耸起。水城只要绕微茫，好向穴中仔细寻。青龙隐隐来朝案，白虎湾湾捍墓堂。', source, chapter: '平地', sourceVerification: 'paraphrased', keywords: ['平洋龙', '水城微茫', '隐隐隆隆'], school: 'luantou',
  },
  // ── 上山看水法 ──
  {
    id: 'KYDZ_033', text: '第一上山看水法，且要水口狭。水口狭来地脉全，富贵欲滔天；水口大开无山拦，寡妇受孤寒，山水走财禄。', source, chapter: '上山看水法', sourceVerification: 'paraphrased', keywords: ['水口狭', '水口大开', '地脉全'], school: 'luantou',
    rule: { dimension: 'water', condition: { type: 'feature_match', features: ['water_mouth_open'] }, effect: { scoreDelta: -5, confidence: 0.8, aspect: '水口散气', recommendation: '水口大开无山拦锁则气散财走，水口紧狭则地脉完固' }, applicableTo: ['yin'] },
  },
  {
    id: 'KYDZ_034', text: '第二上山看龙虎，大凡龙虎千般说，最喜无空缺。重抱家大富，左右箭射及相冲，便对此房出祸凶。左右山水一齐去，一代无人住。', source, chapter: '上山看水法', sourceVerification: 'paraphrased', keywords: ['龙虎无空缺', '箭射相冲', '房分'], school: 'luantou',
    rule: { dimension: 'sand', condition: { type: 'score_range', dimension: 'sand', max: 40 }, effect: { scoreDelta: -4, confidence: 0.75, aspect: '龙虎空缺', recommendation: '龙虎空缺或箭射相冲，主对应房分有凶' }, applicableTo: ['yin'] },
  },
  // ── 明堂篇 ──
  {
    id: 'KYDZ_035', text: '明堂容万马，富贵传天下；明堂如手掌心，富贵出官人；明堂两头尖，家业不久全；明堂歪斜及倾侧，其家财散更人亡。', source, chapter: '明堂', sourceVerification: 'paraphrased', keywords: ['明堂容万马', '掌心明堂', '歪斜倾侧'], school: 'luantou',
    rule: { dimension: 'xue', condition: { type: 'feature_match', features: ['bright_hall_spacious'] }, effect: { scoreDelta: 5, confidence: 0.8, aspect: '明堂端聚', recommendation: '明堂宽平如掌心为吉，两头尖或歪斜倾泻为凶' }, applicableTo: ['yin', 'yang'] },
  },
  {
    id: 'KYDZ_036', text: '堂要聚，堂不聚，钱财不住。明堂只喜弯环水，水直无情似投枪。番弓反背最为凶，父子不和同。', source, chapter: '明堂', sourceVerification: 'paraphrased', keywords: ['明堂聚气', '弯环水', '反弓'], school: 'luantou',
    rule: { dimension: 'water', condition: { type: 'feature_match', features: ['river_back_bow'] }, effect: { scoreDelta: -6, confidence: 0.85, aspect: '反弓无情', recommendation: '明堂前水反弓背城为无情，主亲情失和财散' }, applicableTo: ['yin', 'yang'] },
  },
];
