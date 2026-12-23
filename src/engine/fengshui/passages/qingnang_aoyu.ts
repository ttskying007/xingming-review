/**
 * 《青囊奥语》— 杨筠松（唐）
 *
 * 理气派（玄空）核心经典，与《青囊经》《青囊序》《天玉经》《都天宝照经》
 * 并列为"玄空五经"。全文以歌诀形式阐述雌雄交媾、挨星法、玄空大卦之理。
 * 原文来源：新浪博客、国学导航、知乎专栏
 * sourceVerification: 'verified_original'（广为引用的原文段落）
 */
import { FengshuiPassage } from './types';

const source = '青囊奥语';
const sourceUrl = 'https://k.sina.cn/article_6448553191_1805d1ce700100ce2v.html';

export const qingnangAoyuPassages: FengshuiPassage[] = [
  // ── 青囊序 ──
  {
    id: 'QNA_001',
    text: '杨公养老看雌雄，天下诸书对不同。先看金龙动不动，次察血脉认来龙。',
    source, chapter: '青囊序', sourceUrl,
    sourceVerification: 'verified_original',
    keywords: ['杨公', '雌雄', '金龙', '来龙'],
    school: 'xuankong',
  },
  // ── 正篇 ──
  {
    id: 'QNA_002',
    text: '龙分两片阴阳取，水对三叉细认踪。江南龙来江北望，江西龙去望江东。',
    source, chapter: '正篇', sourceUrl,
    sourceVerification: 'verified_original',
    keywords: ['龙分两片', '阴阳', '三叉', '江东'],
    school: 'xuankong',
  },
  {
    id: 'QNA_003',
    text: '是以圣人卜河洛，瀍涧二水交华嵩。相其阴阳观流泉，卜年卜世宅都宫。',
    source, chapter: '正篇', sourceUrl,
    sourceVerification: 'verified_original',
    keywords: ['河洛', '瀍涧', '华嵩', '卜年卜世'],
    school: 'xuankong',
  },
  {
    id: 'QNA_004',
    text: '晋世景纯传此术，演经立意出玄空。朱雀发原生旺气，一一讲说开愚蒙。',
    source, chapter: '正篇', sourceUrl,
    sourceVerification: 'verified_original',
    keywords: ['景纯', '玄空', '朱雀', '生旺气'],
    school: 'xuankong',
  },
  {
    id: 'QNA_005',
    text: '一生二兮二生三，三生万物是玄关。山管山兮水管水，此是阴阳不待言。',
    source, chapter: '正篇', sourceUrl,
    sourceVerification: 'verified_original',
    keywords: ['一生二', '三生万物', '玄关', '山管山', '水管水'],
    school: 'xuankong',
    rule: { dimension: 'overall', condition: { type: 'always' }, effect: { scoreDelta: 0, confidence: 1.0, aspect: '山水分管', recommendation: '山管人丁水管财禄，山水各有所主不可混淆' }, applicableTo: ['yin', 'yang'] },
  },
  {
    id: 'QNA_006',
    text: '识得阴阳玄妙理，知其衰旺生与死。不问坐山与来水，但逢死气皆无取。',
    source, chapter: '正篇', sourceUrl,
    sourceVerification: 'verified_original',
    keywords: ['阴阳', '衰旺', '死气', '无取'],
    school: 'xuankong',
    rule: {
      dimension: 'facing',
      condition: { type: 'feature_match', features: ['dead_qi_facing'] },
      effect: { scoreDelta: -9, confidence: 0.85, aspect: '死气朝向', recommendation: '坐山或来水逢死气皆不可取，阴阳衰旺须辨明' },
      applicableTo: ['yin'],
    },
  },
  // ── 二十四山与阴阳 ──
  {
    id: 'QNA_007',
    text: '先天罗经十二支，后天再用干与维。八干四维辅支位，子母公孙同此推。',
    source, chapter: '罗经', sourceUrl,
    sourceVerification: 'verified_original',
    keywords: ['罗经', '十二支', '八干四维', '子母公孙'],
    school: 'xuankong',
  },
  {
    id: 'QNA_008',
    text: '二十四山分顺逆，共成四十有八局。五行即在此中分，祖宗却从阴阳出。',
    source, chapter: '二十四山', sourceUrl,
    sourceVerification: 'verified_original',
    keywords: ['二十四山', '顺逆', '四十八局', '五行'],
    school: 'xuankong',
  },
  {
    id: 'QNA_009',
    text: '阳从左边团团转，阴从右路转相遇。有人识得阴阳者，何愁大地不相逢。',
    source, chapter: '阴阳', sourceUrl,
    sourceVerification: 'verified_original',
    keywords: ['阳从左', '阴从右', '阴阳', '大地'],
    school: 'xuankong',
  },
  {
    id: 'QNA_010',
    text: '阳山阳向水流阳，执定此说甚荒唐。阴山阴向水流阴，笑杀拘疑都一般。',
    source, chapter: '阴阳', sourceUrl,
    sourceVerification: 'verified_original',
    keywords: ['阳山阳向', '荒唐', '阴山阴向', '拘疑'],
    school: 'xuankong',
    rule: { dimension: 'facing', condition: { type: 'always' }, effect: { scoreDelta: 0, confidence: 0.8, aspect: '阴阳不拘', recommendation: '不可死执阳山阳向水流阳之说，须灵活审辨阴阳交媾' }, applicableTo: ['yin', 'yang'] },
  },
  {
    id: 'QNA_011',
    text: '若能勘破个中理，妙用本来同一体。阴阳相见两为难，一山一水何足言。',
    source, chapter: '阴阳', sourceUrl,
    sourceVerification: 'verified_original',
    keywords: ['个中理', '同一体', '阴阳相见'],
    school: 'xuankong',
  },
  {
    id: 'QNA_012',
    text: '二十四山双双起，少有时师通此义。五行分布二十四，时师此诀何曾记。',
    source, chapter: '二十四山', sourceUrl,
    sourceVerification: 'verified_original',
    keywords: ['双双起', '五行分布', '二十四山'],
    school: 'xuankong',
  },
  // ── 山水龙神 ──
  {
    id: 'QNA_013',
    text: '山上龙神不下水，水里龙神不上山。用此量山与步水，百里江山一响间。',
    source, chapter: '龙神', sourceUrl,
    sourceVerification: 'verified_original',
    keywords: ['山上龙神', '水里龙神', '量山步水', '百里江山'],
    school: 'xuankong',
    rule: { dimension: 'facing', condition: { type: 'feature_match', features: ['mountain_water_mismatch'] }, effect: { scoreDelta: -8, confidence: 0.9, aspect: '山水龙神错配', recommendation: '山上龙神不可下水、水里龙神不可上山，配错则凶' }, applicableTo: ['yin', 'yang'] },
  },
  {
    id: 'QNA_014',
    text: '更有净阴净阳法，前后八尺不宜杂。斜正受来阴阳取，气乘生旺方无煞。',
    source, chapter: '净阴净阳', sourceUrl,
    sourceVerification: 'verified_original',
    keywords: ['净阴净阳', '八尺', '生旺无煞'],
    school: 'xuankong',
    rule: { dimension: 'facing', condition: { type: 'keyword_present', keywords: ['阴阳驳杂', 'net_yin_yang_mixed'] }, effect: { scoreDelta: -5, confidence: 0.75, aspect: '净阴净阳纳气纯杂', recommendation: '前后八尺阴阳杂气，宜调整坐向或放水使阴阳纯净（QNA_014）' }, applicableTo: ['yin', 'yang'] },
  },
  // ── 水法与富贵 ──
  {
    id: 'QNA_015',
    text: '富贵贫贱在水神，水是山家血脉精。山静水动昼夜定，水主财禄山人丁。',
    source, chapter: '水法', sourceUrl,
    sourceVerification: 'verified_original',
    keywords: ['水神', '血脉精', '水主财禄', '山人丁'],
    school: 'xuankong',
    rule: { dimension: 'water', condition: { type: 'feature_match', features: ['water_gathering'] }, effect: { scoreDelta: 7, confidence: 0.9, aspect: '水主财禄', recommendation: '水为山家血脉精华，水聚则财旺，水主财禄山主人丁' }, applicableTo: ['yin', 'yang'] },
  },
  {
    id: 'QNA_016',
    text: '乾坤艮巽号御街，四大神尊在内排。生克须凭五行布，要识天机玄妙处。',
    source, chapter: '四神', sourceUrl,
    sourceVerification: 'verified_original',
    keywords: ['乾坤艮巽', '御街', '四大神尊', '天机'],
    school: 'xuankong',
    rule: { dimension: 'water', condition: { type: 'feature_match', features: ['yujie_water'] }, effect: { scoreDelta: 4, confidence: 0.7, aspect: '四维御街水法', recommendation: '乾坤艮巽四维来水，四大神尊在位，须按五行生克布置（QNA_016）' }, applicableTo: ['yin', 'yang'] },
  },
  {
    id: 'QNA_017',
    text: '乾坤艮巽水长流，吉神先入家豪富。请验一家旧日坟，十坟埋下九坟贫。',
    source, chapter: '水法', sourceUrl,
    sourceVerification: 'verified_original',
    keywords: ['水长流', '家豪富', '十坟九贫'],
    school: 'xuankong',
    rule: { dimension: 'water', condition: { type: 'keyword_present', keywords: ['御街'] }, effect: { scoreDelta: 3, confidence: 0.7, aspect: '四维水吉神先入', recommendation: '四维水长流吉神先入主富；若失度则十坟九贫，放水须审（QNA_017）' }, applicableTo: ['yin', 'yang'] },
  },
  // ── 挨星诀 ──
  {
    id: 'QNA_018',
    text: '坤壬乙，巨门从头出。艮丙辛，位位是破军。巽辰亥，尽是武曲位。甲癸申，贪狼一路行。',
    source, chapter: '挨星诀', sourceUrl,
    sourceVerification: 'verified_original',
    keywords: ['挨星', '巨门', '破军', '武曲', '贪狼'],
    school: 'xuankong',
    rule: { dimension: 'facing', condition: { type: 'direction_match', directions: ['坤', '壬', '乙', '艮', '丙', '辛', '巽', '辰', '亥', '甲', '癸', '申'] }, effect: { scoreDelta: 5, confidence: 0.8, aspect: '挨星分金', recommendation: '坤壬乙属巨门、艮丙辛属破军、巽辰亥属武曲、甲癸申属贪狼，据此分判吉凶' }, applicableTo: ['yin'] },
  },
  {
    id: 'QNA_019',
    text: '左为阳，子癸至亥壬。右为阴，午丁至巳丙。雌与雄，交会合玄空。雄与雌，玄空卦内推。',
    source, chapter: '挨星诀', sourceUrl,
    sourceVerification: 'verified_original',
    keywords: ['左阳右阴', '雌雄', '玄空', '交会'],
    school: 'xuankong',
  },
  // ── 十要诀 ──
  {
    id: 'QNA_020',
    text: '第一义，要识龙身行与止。第二言，来脉明堂不可偏。第三法，传送功曹不高压。',
    source, chapter: '十要诀', sourceUrl,
    sourceVerification: 'verified_original',
    keywords: ['龙身行止', '来脉明堂', '传送功曹'],
    school: 'xuankong',
  },
  {
    id: 'QNA_021',
    text: '第四奇，明堂十字有玄微。第五妙，前后青龙两相照。第六秘，八国城门锁正气。',
    source, chapter: '十要诀', sourceUrl,
    sourceVerification: 'verified_original',
    keywords: ['明堂十字', '青龙相照', '八国城门'],
    school: 'xuankong',
    rule: { dimension: 'sand', condition: { type: 'keyword_present', keywords: ['four_symbols_present'] }, effect: { scoreDelta: 4, confidence: 0.7, aspect: '前后龙虎两相照', recommendation: '四象俱备、前后相照，明堂十字有玄微（QNA_021）' }, applicableTo: ['yin', 'yang'] },
  },
  {
    id: 'QNA_022',
    text: '第七奥，要向天心寻十道。第八裁，屈曲流神认来去。第九神，任他平地与青云。第十真，若有一缺非真情。',
    source, chapter: '十要诀', sourceUrl,
    sourceVerification: 'verified_original',
    keywords: ['天心十道', '屈曲流神', '平地青云', '十真'],
    school: 'xuankong',
    rule: { dimension: 'water', condition: { type: 'keyword_present', keywords: ['屈曲流神', 'winding_water_spirit'] }, effect: { scoreDelta: 5, confidence: 0.75, aspect: '屈曲流神认来去', recommendation: '来水弯环有情非反弓，第八裁水法有情（QNA_022）' }, applicableTo: ['yin', 'yang'] },
  },
  // ── 结语 ──
  {
    id: 'QNA_023',
    text: '明倒杖，卦坐阴阳何必想。识掌模，太极分明必有图。知化气，生克制化须熟记。',
    source, chapter: '结语', sourceUrl,
    sourceVerification: 'verified_original',
    keywords: ['倒杖', '掌模', '太极', '化气'],
    school: 'xuankong',
  },
  {
    id: 'QNA_024',
    text: '翻天倒地对不同，其中秘密在玄空。认龙立穴要分明，在人仔细辨天心。',
    source, chapter: '结语', sourceUrl,
    sourceVerification: 'verified_original',
    keywords: ['翻天倒地', '玄空', '认龙立穴', '天心'],
    school: 'xuankong',
  },
  {
    id: 'QNA_025',
    text: '劝君再把星辰辨，吉凶祸福如神现。识得此篇真微妙，又见郭璞再出现。',
    source, chapter: '结语', sourceUrl,
    sourceVerification: 'verified_original',
    keywords: ['星辰', '吉凶祸福', '郭璞', '微妙'],
    school: 'xuankong',
  }
];
