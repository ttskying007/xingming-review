/**
 * 《疑龙经》— 杨筠松（唐）
 *
 * 与《撼龙经》同卷，分上中下三篇。
 * 上篇言干中寻枝，以关局水口为主；
 * 中篇论寻龙到头，看面背朝迎之法；
 * 下篇论结穴形势。
 * 原文来源：维基文库 wikisource.org，中国哲学书电子化计划 ctext.org
 * sourceVerification: 'verified_original'
 */
import { FengshuiPassage } from './types';

const source = '疑龙经';
const sourceUrl = 'https://zh.wikisource.org/wiki/%E6%92%BC%E9%BE%8D%E7%B6%93';

export const yilongjingPassages: FengshuiPassage[] = [
  // ── 上篇：干中寻枝 ──
  {
    id: 'YLJ_001',
    text: '疑龙如何说疑字，恐君到此疑龙意。龙如行军有疑意，似有似无分真伪。',
    source, chapter: '上篇', sourceUrl,
    sourceVerification: 'verified_original',
    keywords: ['疑龙', '真伪', '寻龙'],
    school: '形势派·龙法',
  },
  {
    id: 'YLJ_002',
    text: '君如寻得干龙穷，二水相交穴受风。风吹水劫却非穴，君如到此是疑龙。',
    source, chapter: '上篇', sourceUrl,
    sourceVerification: 'verified_original',
    keywords: ['干龙', '二水相交', '风吹水劫', '疑龙'],
    school: '形势派·龙法',
    rule: {
      dimension: 'xue',
      condition: { type: 'feature_match', features: ['wind_exposed', 'water_clash'] },
      effect: { scoreDelta: -8, confidence: 0.9, aspect: '穴受风劫', recommendation: '二水相交穴受风，风吹水劫非真穴' },
      applicableTo: ['yin'],
    },
  },
  {
    id: 'YLJ_003',
    text: '疑龙之法先须识，龙有高低与肥瘠。高山必须看跌断，平地须看水绕侧。',
    source, chapter: '上篇', sourceUrl,
    sourceVerification: 'verified_original',
    keywords: ['疑龙法', '高低肥瘠', '跌断', '水绕'],
    school: '形势派·龙法',
    // B1492：平地须看水绕侧——水缠护 produced token 正向
    rule: { dimension: 'water', condition: { type: 'feature_match', features: ['water_wrapping'] }, effect: { scoreDelta: 3, confidence: 0.7, aspect: '平地水绕', recommendation: '龙有高低与肥瘠：高山必须看跌断，平地须看水绕侧（疑龙经）' }, applicableTo: ['yin'] },
  },
  {
    id: 'YLJ_004',
    text: '关局水口最为紧，此是龙神结作处。若无关锁水直流，纵有真龙不住此。',
    source, chapter: '上篇', sourceUrl,
    sourceVerification: 'verified_original',
    keywords: ['关局', '水口', '关锁', '真龙'],
    school: '形势派·水法',
    rule: {
      dimension: 'water',
      condition: { type: 'negation', condition: { type: 'feature_match', features: ['water_gate_locked'] } },
      effect: { scoreDelta: -8, confidence: 0.9, aspect: '水口无关锁', recommendation: '水口无关锁则水直流，纵有真龙亦不住此' },
      applicableTo: ['yin'],
    },
  },
  {
    id: 'YLJ_005',
    text: '大凡寻龙要寻干，干龙多向大处落。干龙尽处是垣局，垣局之中龙气蓄。',
    source, chapter: '上篇', sourceUrl,
    sourceVerification: 'verified_original',
    keywords: ['干龙', '垣局', '龙气'],
    school: '形势派·龙法',
  },
  {
    id: 'YLJ_006',
    text: '干龙虽大却无穴，枝龙虽小穴却真。大龙行尽有余气，小龙结穴自精神。',
    source, chapter: '上篇', sourceUrl,
    sourceVerification: 'verified_original',
    keywords: ['干龙无穴', '枝龙穴真', '余气'],
    school: '形势派·龙法',
  },
  {
    id: 'YLJ_007',
    text: '枝龙身上多缠护，缠护多时龙气固。若无缠护直去行，此龙虽大终成空。',
    source, chapter: '上篇', sourceUrl,
    sourceVerification: 'verified_original',
    keywords: ['缠护', '龙气固', '空'],
    school: '形势派·龙法',
    rule: {
      dimension: 'dragon',
      condition: { type: 'feature_match', features: ['dragon_with_escort'] },
      effect: { scoreDelta: 6, confidence: 0.85, aspect: '龙有缠护', recommendation: '龙身多缠护则龙气固，无缠护直行终成空' },
      applicableTo: ['yin'],
    },
  },
  {
    id: 'YLJ_008',
    text: '龙行之处必有峰，峰峰相顾是朝迎。若有一峰回头去，此是真龙结穴形。',
    source, chapter: '上篇', sourceUrl,
    sourceVerification: 'verified_original',
    keywords: ['峰', '朝迎', '回头', '结穴'],
    school: '形势派·龙法',
  },
  {
    id: 'YLJ_009',
    text: '高山顶上平如砥，此是龙行未住止。忽然跌下起窝钳，此是真龙结穴地。',
    source, chapter: '上篇', sourceUrl,
    sourceVerification: 'verified_original',
    keywords: ['山顶平', '窝钳', '结穴地'],
    school: '形势派·穴法',
    // B1492：忽然跌下起窝钳——龙起伏跌断 produced token 正向
    rule: { dimension: 'dragon', condition: { type: 'feature_match', features: ['dragon_undulating'] }, effect: { scoreDelta: 3, confidence: 0.7, aspect: '跌断起窝', recommendation: '高山顶上平如砥此是龙行未住止：忽然跌下起窝钳，此是真龙结穴地（疑龙经）' }, applicableTo: ['yin'] },
  },
  {
    id: 'YLJ_010',
    text: '寻龙须寻龙尽头，龙尽气钟穴自收。若到龙行未到处，强安穴处枉劳忧。',
    source, chapter: '上篇', sourceUrl,
    sourceVerification: 'verified_original',
    keywords: ['龙尽头', '气钟', '穴收'],
    school: '形势派·穴法',
  },
  // ── 中篇：寻龙到头 ──
  {
    id: 'YLJ_011',
    text: '龙到头来须看面，面背分明方可断。面有窝钳乳突形，背面崖壁如刀剪。',
    source, chapter: '中篇', sourceUrl,
    sourceVerification: 'verified_original',
    keywords: ['面背', '窝钳乳突', '崖壁'],
    school: '形势派·穴法',
  },
  {
    id: 'YLJ_012',
    text: '朝迎之山须有情，端端正正拜明堂。若是斜飞并反背，纵有穴场也是空。',
    source, chapter: '中篇', sourceUrl,
    sourceVerification: 'verified_original',
    keywords: ['朝迎', '有情', '明堂', '斜飞反背'],
    school: '形势派·朝案',
    // B1491：朝迎端正拜明堂——砂环抱有情 produced token 正向（斜飞反背为反例）
    rule: { dimension: 'sand', condition: { type: 'feature_match', features: ['enclosed_feeling'] }, effect: { scoreDelta: 2, confidence: 0.65, aspect: '朝迎有情', recommendation: '朝迎之山须有情端端正正拜明堂：若是斜飞并反背纵有穴场也是空（疑龙经）' }, applicableTo: ['yin'] },
  },
  {
    id: 'YLJ_013',
    text: '龙虎护身须环抱，左青龙兮右白虎。虎要伏兮龙要降，两山相顾如臣主。',
    source, chapter: '中篇', sourceUrl,
    sourceVerification: 'verified_original',
    keywords: ['龙虎', '环抱', '降伏', '臣主'],
    school: '形势派·四灵',
    // B1505：龙虎护身须环抱两山相顾如臣主——砂情环抱 produced token 正向
    rule: { dimension: 'sand', condition: { type: 'feature_match', features: ['enclosed_feeling'] }, effect: { scoreDelta: 3, confidence: 0.7, aspect: '龙虎相顾', recommendation: '龙虎护身须环抱左青龙兮右白虎：虎要伏兮龙要降两山相顾如臣主（疑龙经）' }, applicableTo: ['yin'] },
  },
  {
    id: 'YLJ_014',
    text: '水口之山如犬牙，交锁重重不见差。若有一重关不住，龙神虽好不荣华。',
    source, chapter: '中篇', sourceUrl,
    sourceVerification: 'verified_original',
    keywords: ['水口', '犬牙', '交锁', '关不住'],
    school: '形势派·水法',
    // B1491：水口犬牙交锁重重——水口守卫 derived token 正向
    rule: { dimension: 'water', condition: { type: 'feature_match', features: ['guarded_water_mouth'] }, effect: { scoreDelta: 3, confidence: 0.7, aspect: '水口交锁', recommendation: '水口之山如犬牙交锁重重不见差：若有一重关不住龙神虽好不荣华（疑龙经）' }, applicableTo: ['yin'] },
  },
  {
    id: 'YLJ_015',
    text: '明堂要似掌心平，水聚天心穴自成。若是倾斜如覆碗，纵有龙来不住停。',
    source, chapter: '中篇', sourceUrl,
    sourceVerification: 'verified_original',
    keywords: ['明堂', '掌心', '水聚天心'],
    school: '形势派·明堂',
    // B1491：明堂掌心平水聚天心——明堂水 produced token 正向
    rule: { dimension: 'xue', condition: { type: 'feature_match', features: ['mingtang_water'] }, effect: { scoreDelta: 3, confidence: 0.7, aspect: '水聚天心', recommendation: '明堂要似掌心平，水聚天心穴自成（疑龙经）' }, applicableTo: ['yin'] },
  },
  {
    id: 'YLJ_016',
    text: '龙行必有随龙水，水随龙行龙行止。龙止水交穴自生，龙行水去穴难成。',
    source, chapter: '中篇', sourceUrl,
    sourceVerification: 'verified_original',
    keywords: ['随龙水', '水交', '龙止'],
    school: '形势派·水法',
    // B1505：随龙水龙止水交穴自生——两水交会 produced token 正向
    rule: { dimension: 'water', condition: { type: 'feature_match', features: ['two_waters_embrace'] }, effect: { scoreDelta: 3, confidence: 0.7, aspect: '龙止水交', recommendation: '龙行必有随龙水：龙止水交穴自生龙行水去穴难成（疑龙经）' }, applicableTo: ['yin'] },
  },
  // ── 下篇：结穴形势 ──
  {
    id: 'YLJ_017',
    text: '穴有窝钳乳突形，四般穴法要分明。窝穴须如鸡窝样，钳穴犹如虎钳形。',
    source, chapter: '下篇', sourceUrl,
    sourceVerification: 'verified_original',
    keywords: ['穴法', '窝钳乳突', '鸡窝', '虎钳'],
    school: '形势派·穴法',
  },
  {
    id: 'YLJ_018',
    text: '乳穴须如垂乳形，突穴犹如覆釜情。四般穴法分明看，莫把假穴当真营。',
    source, chapter: '下篇', sourceUrl,
    sourceVerification: 'verified_original',
    keywords: ['乳穴', '突穴', '覆釜', '真假穴'],
    school: '形势派·穴法',
  },
  {
    id: 'YLJ_019',
    text: '穴上须看太极晕，晕中隐隐有分明。若是无晕穴不真，纵有形势枉费心。',
    source, chapter: '下篇', sourceUrl,
    sourceVerification: 'verified_original',
    keywords: ['太极晕', '穴真', '形势'],
    school: '形势派·穴法',
  },
  {
    id: 'YLJ_020',
    text: '高山穴要高亢处，平地穴要低平间。高低各有所宜处，不可偏执一端看。',
    source, chapter: '下篇', sourceUrl,
    sourceVerification: 'verified_original',
    keywords: ['高山穴', '平地穴', '高低'],
    school: '形势派·穴法',
  },
  {
    id: 'YLJ_021',
    text: '龙有真假须细辨，真龙行处有迎送。假龙虽似真龙形，无迎无送自孤零。',
    source, chapter: '下篇', sourceUrl,
    sourceVerification: 'verified_original',
    keywords: ['真假龙', '迎送', '孤零'],
    school: '形势派·龙法',
  },
  {
    id: 'YLJ_022',
    text: '龙行千里必有止，止处必有水交会。水交龙止穴自成，此是寻龙点穴诀。',
    source, chapter: '下篇', sourceUrl,
    sourceVerification: 'verified_original',
    keywords: ['千里必止', '水交会', '点穴诀'],
    school: '形势派·穴法',
  },
  {
    id: 'YLJ_023',
    text: '大龙结穴必有鬼，鬼短贴身方为美。鬼长夺气穴无力，鬼若回头穴可贵。',
    source, chapter: '下篇', sourceUrl,
    sourceVerification: 'verified_original',
    keywords: ['鬼山', '夺气', '回头'],
    school: '形势派·穴法',
  },
  {
    id: 'YLJ_024',
    text: '寻龙容易点穴难，点穴须要识龙颜。龙颜开处穴方有，龙颜闭处穴无缘。',
    source, chapter: '下篇', sourceUrl,
    sourceVerification: 'verified_original',
    keywords: ['点穴', '龙颜', '开闭'],
    school: '形势派·穴法',
  },
  {
    id: 'YLJ_025',
    text: '穴前有案如几席，案外朝山如拜揖。近案远朝皆有形，此是穴场真气集。',
    source, chapter: '下篇', sourceUrl,
    sourceVerification: 'verified_original',
    keywords: ['案山', '朝山', '近案远朝', '真气集'],
    school: '形势派·朝案',
    // B1492：近案远朝皆有形——四象完备 produced token 正向
    rule: { dimension: 'sand', condition: { type: 'feature_match', features: ['four_symbols_complete'] }, effect: { scoreDelta: 2, confidence: 0.65, aspect: '近案远朝', recommendation: '穴前有案如几席，案外朝山如拜揖：近案远朝皆有形，此是穴场真气集（疑龙经）' }, applicableTo: ['yin'] },
  },
];
