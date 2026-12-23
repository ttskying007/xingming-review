/**
 * 《披肝露胆经》— 旧题刘基（明）
 *
 * 形势派经典，分龙诀、穴情、砂诀、水诀四篇。
 * 原文来源：壹风水网及百度百科
 * 章节划分依原书四篇结构
 */
import { FengshuiPassage } from './types';

const source = '披肝露胆经';
const sourceUrl = 'https://baike.baidu.com/item/%E6%8A%AB%E8%82%9D%E9%9C%B2%E8%83%86%E7%BB%8F/10125836';

export const pigandoudanPassages: FengshuiPassage[] = [
  // ── 龙诀篇 ──
  {
    id: 'PGLDJ_001',
    text: '寻龙须要寻祖宗，祖宗高大子孙雄。祖宗低小子孙弱，此是寻龙第一宗。',
    source,
    chapter: '龙诀篇',
    sourceUrl,
    sourceVerification: 'verified_original',
    keywords: ['寻龙', '祖宗', '子孙', '高大'],
    school: 'luantou',
  },
  {
    id: 'PGLDJ_002',
    text: '过峡灰线短又细，蜂腰鹤膝龙束气。束得气聚穴方真，气束不聚亦枉费。',
    source,
    chapter: '龙诀篇',
    sourceUrl,
    sourceVerification: 'verified_original',
    keywords: ['过峡', '灰线', '蜂腰鹤膝', '束气'],
    school: 'luantou',
    rule: {
      dimension: 'dragon',
      condition: { type: 'feature_match', features: ['guoxia_tight'] },
      effect: { scoreDelta: 6, confidence: 0.85, aspect: '过峡束气龙真', recommendation: '过峡灰线短细蜂腰鹤膝龙束气，束得气聚穴方真' },
      applicableTo: ['yin'],
    },
  },
  {
    id: 'PGLDJ_003',
    text: '龙行必有送有迎，送迎不断龙方真。若无送迎空龙骨，纵有好形无气神。',
    source,
    chapter: '龙诀篇',
    sourceUrl,
    sourceVerification: 'paraphrased',
    keywords: ['送迎', '龙行', '空龙骨'],
    school: 'luantou',
  },
  {
    id: 'PGLDJ_004',
    text: '来龙要活不要死，活龙起伏有精神。死龙僵直如枯木，虽有好形不结穴。',
    source,
    chapter: '龙诀篇',
    sourceUrl,
    sourceVerification: 'paraphrased',
    keywords: ['活龙', '死龙', '起伏', '精神'],
    school: 'luantou',
    rule: {
      dimension: 'dragon',
      condition: { type: 'feature_match', features: ['dragon_straight_no_turn'] },
      effect: { scoreDelta: -7, confidence: 0.85, aspect: '死龙僵直不结穴', recommendation: '来龙要活不要死，活龙起伏有精神，死龙僵直如枯木虽有好形不结穴' },
      applicableTo: ['yin'],
    },
  },
  // ── 穴情篇 ──
  {
    id: 'PGLDJ_005',
    text: '识龙固难当识穴，穴中玄妙难备说。穴如人之有心脏，一身命脉皆系此。',
    source,
    chapter: '穴情篇',
    sourceUrl,
    sourceVerification: 'verified_original',
    keywords: ['识穴', '玄妙', '心脏', '命脉'],
    school: 'luantou',
  },
  {
    id: 'PGLDJ_006',
    text: '穴有窝钳乳突四穴，又有正斜横闪之别。窝穴要窝如锅底，钳穴要钳如虎口。',
    source,
    chapter: '穴情篇',
    sourceUrl,
    sourceVerification: 'paraphrased',
    keywords: ['窝钳乳突', '锅底', '虎口'],
    school: 'luantou',
  },
  {
    id: 'PGLDJ_007',
    text: '乳穴要肥润饱满，突穴要圆净秀嫩。四体之中各有妙，非口传心授不能明。',
    source,
    chapter: '穴情篇',
    sourceUrl,
    sourceVerification: 'paraphrased',
    keywords: ['乳穴', '突穴', '肥润', '圆净'],
    school: 'luantou',
  },
  {
    id: 'PGLDJ_008',
    text: '穴前要小明堂，仅容侧卧便为良。微茫水合交于前，方是真正结穴场。',
    source,
    chapter: '穴情篇',
    sourceUrl,
    sourceVerification: 'paraphrased',
    keywords: ['小明堂', '微茫水', '结穴场'],
    school: 'luantou',
    // B1462 覆盖深化：微茫水合交于前方是真正结穴场——明堂水 token（water_extended 实产，首次接通，xue 维度结穴之验）
    rule: { dimension: 'xue', condition: { type: 'feature_match', features: ['mingtang_water'] }, effect: { scoreDelta: 3, confidence: 0.7, aspect: '微茫水交', recommendation: '穴前要小明堂，微茫水合交于前，方是真正结穴场（披肝露胆经·穴情篇）' }, applicableTo: ['yin'] },
  },
  // ── 砂诀篇 ──
  {
    id: 'PGLDJ_009',
    text: '砂要缠护抱穴情，开面向穴始为真。背穴反弓皆不吉，尖射斜飞更是凶。',
    source,
    chapter: '砂诀篇',
    sourceUrl,
    sourceVerification: 'paraphrased',
    keywords: ['砂', '缠护', '开面', '反弓'],
    school: 'luantou',
  },
  {
    id: 'PGLDJ_010',
    text: '青龙蜿蜒要有力，白虎驯伏要有情。龙强虎弱方为上，虎强龙弱不为美。',
    source,
    chapter: '砂诀篇',
    sourceUrl,
    sourceVerification: 'paraphrased',
    keywords: ['青龙', '白虎', '龙强虎弱'],
    school: 'luantou',
  },
  {
    id: 'PGLDJ_011',
    text: '笔架科名应有分，满床牙笏世为官。砂形秀而端正，主出文贵之人。',
    source,
    chapter: '砂诀篇',
    sourceUrl,
    sourceVerification: 'verified_original',
    keywords: ['笔架', '科名', '牙笏', '文贵'],
    school: 'luantou',
  },
  // ── 水诀篇 ──
  {
    id: 'PGLDJ_012',
    text: '水要弯曲有情来，忌直忌冲忌反弓。弯曲则气蓄聚，直冲则气散败。',
    source,
    chapter: '水诀篇',
    sourceUrl,
    sourceVerification: 'paraphrased',
    keywords: ['水', '弯曲', '直冲', '反弓'],
    school: 'luantou',
  },
  {
    id: 'PGLDJ_013',
    text: '水口要关锁严密，如门户之紧闭。水口不关，财气不聚，虽有好龙好穴，亦主败退。',
    source,
    chapter: '水诀篇',
    sourceUrl,
    sourceVerification: 'paraphrased',
    keywords: ['水口', '关锁', '门户', '财气'],
    school: 'luantou',
    // B1501：水口关锁严密如门户紧闭——水口锁闭 produced token 正向
    rule: { dimension: 'water', condition: { type: 'feature_match', features: ['water_gate_locked'] }, effect: { scoreDelta: 3, confidence: 0.7, aspect: '水口紧闭', recommendation: '水口要关锁严密如门户之紧闭：水口不关财气不聚虽有好龙好穴亦主败退（披肝露胆经）' }, applicableTo: ['yin'] },
  },
  {
    id: 'PGLDJ_014',
    text: '两水交合穴前过，如人合掌向穴来。此是真水交合处，定有真穴在其中。',
    source,
    chapter: '水诀篇',
    sourceUrl,
    sourceVerification: 'paraphrased',
    keywords: ['两水交合', '合掌', '真穴'],
    school: 'luantou',
    // B1462 覆盖深化：两水交合穴前如合掌——二水抱穴 token（实产）定真穴之验
    rule: { dimension: 'water', condition: { type: 'feature_match', features: ['two_waters_embrace'] }, effect: { scoreDelta: 3, confidence: 0.7, aspect: '两水合掌', recommendation: '两水交合穴前过如人合掌向穴来，此真水交合处定有真穴（披肝露胆经·水诀篇）' }, applicableTo: ['yin'] },
  },
  {
    id: 'PGLDJ_015',
    text: '一滴露花垂柳尾，十分香味在花心。穴中真趣谁能识，披肝露胆为君陈。',
    source,
    chapter: '总论',
    sourceUrl,
    sourceVerification: 'verified_original',
    keywords: ['露花', '柳尾', '花心', '披肝露胆'],
    school: 'luantou',
  },
];
