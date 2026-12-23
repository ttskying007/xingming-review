/**
 * 《雪心赋》— 卜则巍（唐）
 *
 * 形势派核心经典，论述龙穴砂水形态，词简理到。
 * 原文来源：ctext.org 及四库全书本
 * 章节划分依传统九章本
 */
import { FengshuiPassage } from './types';

const source = '雪心赋';
const sourceUrl = 'https://ctext.org/wiki.pl?if=gb&res=547698&remap=gb';

export const xuexinFuPassages: FengshuiPassage[] = [
  // ── 第一章·地理之宗 ──
  {
    id: 'XXF_001',
    text: '天开地辟，山峙川流。二气妙运于其间，一理并行而不悖。',
    source,
    chapter: '地理之宗',
    sourceUrl,
    sourceVerification: 'verified_original',
    keywords: ['天地', '山川', '二气', '一理'],
    school: 'luantou',
    rule: { dimension: 'overall', condition: { type: 'always' }, effect: { scoreDelta: 0, confidence: 1.0, aspect: '阴阳二气', recommendation: '山水二气运行为地理之宗，阴阳并行不悖' }, applicableTo: ['yin', 'yang'] },
  },
  {
    id: 'XXF_002',
    text: '气当观其融结，理必达于精微。',
    source,
    chapter: '地理之宗',
    sourceUrl,
    sourceVerification: 'verified_original',
    keywords: ['气', '融结', '精微'],
    school: 'luantou',
  },
  {
    id: 'XXF_003',
    text: '地有佳气，随土所生；山有吉气，因龙而聚。',
    source,
    chapter: '地理之宗',
    sourceUrl,
    sourceVerification: 'verified_original',
    keywords: ['佳气', '吉气', '龙聚'],
    school: 'luantou',
  },
  // ── 第二章·论龙 ──
  {
    id: 'XXF_004',
    text: '龙之行也，如生蛇之出洞，如飞龙之升天，踊跃奔腾，起伏转折。',
    source,
    chapter: '论龙',
    sourceUrl,
    sourceVerification: 'verified_original',
    keywords: ['龙行', '生蛇', '起伏', '转折'],
    school: 'luantou',
    rule: { dimension: 'dragon', condition: { type: 'feature_match', features: ['dragon_undulating'] }, effect: { scoreDelta: 4, confidence: 0.75, aspect: '龙行活泼', recommendation: '龙脉踊跃奔腾起伏转折为生龙行止，力量充沛' }, applicableTo: ['yin'] },
  },
  {
    id: 'XXF_005',
    text: '龙之住也，如渴马之饮泉，如饥鹰之捕物，收束凝聚，停蓄不泄。',
    source,
    chapter: '论龙',
    sourceUrl,
    sourceVerification: 'verified_original',
    keywords: ['龙住', '渴马', '凝聚', '停蓄'],
    school: 'luantou',
  },
  {
    id: 'XXF_006',
    text: '龙要起伏屈曲，活动为主；砂要缠护抱穴，朝案分明。',
    source,
    chapter: '论龙',
    sourceUrl,
    sourceVerification: 'verified_original',
    keywords: ['龙', '起伏', '砂', '缠护'],
    school: 'luantou',
    rule: { dimension: 'sand', condition: { type: 'feature_match', features: ['enclosed_feeling'] }, effect: { scoreDelta: 2, confidence: 0.7, aspect: '砂缠护穴', recommendation: '砂须缠护抱穴朝案分明，龙须起伏屈曲活动' }, applicableTo: ['yin'] },
  },
  {
    id: 'XXF_007',
    text: '来龙须要活泼，切忌死直。直则无气，曲则有情。',
    source,
    chapter: '论龙',
    sourceUrl,
    sourceVerification: 'verified_original',
    keywords: ['来龙', '活泼', '死直', '有情'],
    school: 'luantou',
    rule: {
      dimension: 'dragon',
      condition: { type: 'feature_match', features: ['dragon_straight'] },
      effect: { scoreDelta: -4, confidence: 0.75, aspect: '来龙死直', recommendation: '来龙死直则无气，龙须活泼屈曲方有情' },
      applicableTo: ['yin'],
    },
  },
  {
    id: 'XXF_008',
    text: '龙之过峡，如蜂腰鹤膝，束气清真，则龙真而穴的。',
    source,
    chapter: '论龙',
    sourceUrl,
    sourceVerification: 'verified_original',
    keywords: ['过峡', '蜂腰', '鹤膝', '束气'],
    school: 'luantou',
    rule: { dimension: 'dragon', condition: { type: 'feature_match', features: ['wasp_waist_pass'] }, effect: { scoreDelta: 2, confidence: 0.7, aspect: '过峡束气', recommendation: '龙脉过峡处如蜂腰鹤膝收束，气清真纯则龙真穴的' }, applicableTo: ['yin'] },
  },
  {
    id: 'XXF_009',
    text: '龙有生死，生龙活动起伏，死龙僵直顽硬。生龙结穴必真，死龙虽形无气。',
    source,
    chapter: '论龙',
    sourceUrl,
    sourceVerification: 'verified_original',
    keywords: ['生龙', '死龙', '结穴'],
    school: 'luantou',
    rule: {
      dimension: 'dragon',
      condition: { type: 'feature_match', features: ['dragon_undulating'] },
      effect: { scoreDelta: 4, confidence: 0.75, aspect: '生龙活动', recommendation: '龙脉活动起伏为生龙，结穴必真' },
      applicableTo: ['yin'],
    },
  },
  // ── 第三章·论穴 ──
  {
    id: 'XXF_010',
    text: '穴者，山水相交，阴阳融结之所。非形之谓穴，气之谓穴也。',
    source,
    chapter: '论穴',
    sourceUrl,
    sourceVerification: 'verified_original',
    keywords: ['穴', '山水相交', '阴阳融结'],
    school: 'luantou',
    rule: { dimension: 'xue', condition: { type: 'feature_match', features: ['qi_condensation_point'] }, effect: { scoreDelta: 4, confidence: 0.75, aspect: '气聚成穴', recommendation: '穴非形之谓乃气之谓，山水交会阴阳融结处即为真穴' }, applicableTo: ['yin'] },
  },
  {
    id: 'XXF_011',
    text: '穴有窝、钳、乳、突四体。窝钳为阳，乳突为阴，阴阳交媾，方成穴情。',
    source,
    chapter: '论穴',
    sourceUrl,
    sourceVerification: 'verified_original',
    keywords: ['窝', '钳', '乳', '突', '阴阳'],
    school: 'luantou',
    rule: { dimension: 'xue', condition: { type: 'feature_match', features: ['nest_formation'] }, effect: { scoreDelta: 4, confidence: 0.75, aspect: '穴有四体', recommendation: '穴有窝钳乳突四种形态，阴阳交媾方成穴情' }, applicableTo: ['yin'] },
  },
  {
    id: 'XXF_012',
    text: '点穴须求中正，不可偏倚。中正则乘生气，偏倚则落空亡。',
    source,
    chapter: '论穴',
    sourceUrl,
    sourceVerification: 'verified_original',
    keywords: ['点穴', '中正', '偏倚', '生气'],
    school: 'luantou',
  },
  {
    id: 'XXF_013',
    text: '穴前须有小明堂，可容一人侧卧，微茫之水交合于前，方为真穴。',
    source,
    chapter: '论穴',
    sourceUrl,
    sourceVerification: 'verified_original',
    keywords: ['小明堂', '微茫水', '真穴'],
    school: 'luantou',
    rule: { dimension: 'xue', condition: { type: 'feature_match', features: ['mingtang_present'] }, effect: { scoreDelta: 4, confidence: 0.75, aspect: '小明堂聚水', recommendation: '穴前有小明堂微水交合方为真穴' }, applicableTo: ['yin'] },
  },
  {
    id: 'XXF_014',
    text: '穴星欲其端正，不欲其欹斜。端正则气聚，欹斜则气散。',
    source,
    chapter: '论穴',
    sourceUrl,
    sourceVerification: 'verified_original',
    keywords: ['穴星', '端正', '气聚'],
    school: 'luantou',
    rule: { dimension: 'xue', condition: { type: 'feature_match', features: ['tilted_xue_star'] }, effect: { scoreDelta: -4, confidence: 0.75, aspect: '穴星欹斜', recommendation: '穴星欹斜则气散不聚，须端正方能凝结' }, applicableTo: ['yin'] },
  },
  // ── 第四章·论砂 ──
  {
    id: 'XXF_015',
    text: '砂者，穴之护卫也。左青龙，右白虎，前朱雀，后玄武，四兽咸备，穴乃安固。',
    source,
    chapter: '论砂',
    sourceUrl,
    sourceVerification: 'verified_original',
    keywords: ['砂', '四兽', '青龙', '白虎'],
    school: 'luantou',
    rule: {
      dimension: 'sand',
      condition: { type: 'feature_match', features: ['four_symbols_complete'] },
      effect: { scoreDelta: 4, confidence: 0.75, aspect: '四兽咸备', recommendation: '左青龙右白虎前朱雀后玄武四兽咸备，穴乃安固' },
      applicableTo: ['yin'],
    },
  },
  {
    id: 'XXF_016',
    text: '砂要开面向穴，有情环抱。背穴则为无情，反弓则为煞气。',
    source,
    chapter: '论砂',
    sourceUrl,
    sourceVerification: 'verified_original',
    keywords: ['砂', '开面', '环抱', '反弓'],
    school: 'luantou',
    rule: {
      dimension: 'sand',
      condition: { type: 'feature_match', features: ['sand_flying_away'] },
      effect: { scoreDelta: -4, confidence: 0.75, aspect: '砂体背穴', recommendation: '砂背穴为无情，反弓为煞气，砂宜开面向穴有情环抱' },
      applicableTo: ['yin'],
    },
  },
  {
    id: 'XXF_017',
    text: '朝案之砂，远者为朝，近者为案。朝欲其高而有情，案欲其低而环抱。',
    source,
    chapter: '论砂',
    sourceUrl,
    sourceVerification: 'verified_original',
    keywords: ['朝山', '案山', '高有情', '低环抱'],
    school: 'luantou',
  },
  {
    id: 'XXF_018',
    text: '水口之砂，最为要紧。关锁严密，则气聚而不泄；关锁稀疏，则气散而无收。',
    source,
    chapter: '论砂',
    sourceUrl,
    sourceVerification: 'verified_original',
    keywords: ['水口', '关锁', '气聚'],
    school: 'luantou',
    // B1494：水口之砂关锁严密则气聚——水口守卫 derived token 正向（关锁稀疏为反例）
    rule: { dimension: 'water', condition: { type: 'feature_match', features: ['guarded_water_mouth'] }, effect: { scoreDelta: 3, confidence: 0.7, aspect: '水口关锁', recommendation: '水口之砂最为要紧：关锁严密则气聚而不泄，关锁稀疏则气散而无收（雪心赋）' }, applicableTo: ['yin'] },
  },
  // ── 第五章·论水 ──
  {
    id: 'XXF_019',
    text: '水要弯曲环抱，不欲直冲斜飞。弯曲则有情，直冲则煞重。',
    source,
    chapter: '论水',
    sourceUrl,
    sourceVerification: 'verified_original',
    keywords: ['水法', '弯曲', '环抱', '直冲'],
    school: 'luantou',
    // B1506：水要弯曲环抱不欲直冲斜飞——来水弯曲 produced token 正向
    rule: { dimension: 'water', condition: { type: 'feature_match', features: ['water_curved_incoming'] }, effect: { scoreDelta: 3, confidence: 0.7, aspect: '弯环有情', recommendation: '水要弯曲环抱不欲直冲斜飞：弯曲则有情直冲则煞重（雪心赋）' }, applicableTo: ['yin'] },
  },
  {
    id: 'XXF_020',
    text: '水之大势，来欲其屈曲，去欲其留恋。来不见源，去不见流，斯为吉水。',
    source,
    chapter: '论水',
    sourceUrl,
    sourceVerification: 'verified_original',
    keywords: ['屈曲', '留恋', '吉水'],
    school: 'luantou',
  },
  {
    id: 'XXF_021',
    text: '水聚天心，曰大明堂。四水归堂，富贵绵长。',
    source,
    chapter: '论水',
    sourceUrl,
    sourceVerification: 'verified_original',
    keywords: ['水聚', '大明堂', '四水归堂'],
    school: 'luantou',
    // B1494：水聚天心曰大明堂——明堂水 produced token 正向
    rule: { dimension: 'xue', condition: { type: 'feature_match', features: ['mingtang_water'] }, effect: { scoreDelta: 3, confidence: 0.7, aspect: '四水归堂', recommendation: '水聚天心曰大明堂，四水归堂富贵绵长（雪心赋）' }, applicableTo: ['yin'] },
  },
  {
    id: 'XXF_022',
    text: '水流之声，欲其悠扬，不欲其悲泣。悠扬则气舒，悲泣则气促。',
    source,
    chapter: '论水',
    sourceUrl,
    sourceVerification: 'verified_original',
    keywords: ['水声', '悠扬', '悲泣'],
    school: 'luantou',
  },
  // ── 第六章·论明堂 ──
  {
    id: 'XXF_023',
    text: '明堂者，穴前聚会之处也。有小明堂、中明堂、大明堂之分，总以平正圆净为吉。',
    source,
    chapter: '论明堂',
    sourceUrl,
    sourceVerification: 'verified_original',
    keywords: ['明堂', '平正', '圆净'],
    school: 'luantou',
  },
  {
    id: 'XXF_024',
    text: '明堂如锅底，富贵无人比。明堂如掌心，家富斗量金。',
    source,
    chapter: '论明堂',
    sourceUrl,
    sourceVerification: 'verified_original',
    keywords: ['明堂', '锅底', '掌心', '富贵'],
    school: 'luantou',
    // B1494：明堂如锅底掌心——明堂 present produced token 正向
    rule: { dimension: 'xue', condition: { type: 'feature_match', features: ['mingtang_present'] }, effect: { scoreDelta: 3, confidence: 0.7, aspect: '明堂掌心', recommendation: '明堂如锅底富贵无人比，明堂如掌心家富斗量金（雪心赋）' }, applicableTo: ['yin'] },
  },
  // ── 第七章·论形势 ──
  {
    id: 'XXF_025',
    text: '地理之要，在于形势。势如万马自天而下者，王者之葬也。',
    source,
    chapter: '论形势',
    sourceUrl,
    sourceVerification: 'verified_original',
    keywords: ['形势', '万马', '天降'],
    school: 'luantou',
  },
  {
    id: 'XXF_026',
    text: '山贵起伏，水贵曲折。起伏则龙活，曲折则水有情。',
    source,
    chapter: '论形势',
    sourceUrl,
    sourceVerification: 'verified_original',
    keywords: ['起伏', '曲折', '龙活'],
    school: 'luantou',
    // B1506：山贵起伏水贵曲折起伏则龙活——龙活 derived token 正向
    rule: { dimension: 'dragon', condition: { type: 'feature_match', features: ['dragon_lively'] }, effect: { scoreDelta: 3, confidence: 0.7, aspect: '山贵起伏', recommendation: '山贵起伏水贵曲折：起伏则龙活曲折则水有情（雪心赋）' }, applicableTo: ['yin'] },
  },
  {
    id: 'XXF_027',
    text: '凡看地，先看来龙，次看穴星，再看砂水，然后看明堂、水口，五者俱备，方可扦葬。',
    source,
    chapter: '论形势',
    sourceUrl,
    sourceVerification: 'verified_original',
    keywords: ['看地', '来龙', '穴星', '砂水', '五者俱备'],
    school: 'luantou',
  },
  // ── 第八章·论葬法 ──
  {
    id: 'XXF_028',
    text: '葬法之要，乘生气而已。生气者，阴阳交媾之气也。',
    source,
    chapter: '论葬法',
    sourceUrl,
    sourceVerification: 'verified_original',
    keywords: ['葬法', '乘生气', '阴阳交媾'],
    school: 'luantou',
  },
  {
    id: 'XXF_029',
    text: '深浅之法，以气为准。气浮则浅葬，气沉则深葬。浅深得乘，风水自成。',
    source,
    chapter: '论葬法',
    sourceUrl,
    sourceVerification: 'verified_original',
    keywords: ['深浅', '气浮', '气沉'],
    school: 'luantou',
  },
  // ── 第九章·总论 ──
  {
    id: 'XXF_030',
    text: '吉地终当隐，神所司管，积善之人能得之，将相公侯皆出于此。',
    source,
    chapter: '总论',
    sourceUrl,
    sourceVerification: 'verified_original',
    keywords: ['吉地', '积善', '将相公侯'],
    school: 'luantou',
  },
  // ══ 以下为 1602 万历刊本（重订校正魁板句解消砂经节图地理诀要雪心赋，谢志道注）OCR 补校条文 ══
  // ── 论龙（补校）──
  {
    id: 'XXF_031', text: '祖宗耸拔者，子孙必贵；宾主趋迎者，情意相孚。', source, chapter: '论龙', sourceVerification: 'verified_original', keywords: ['祖宗耸拔', '宾主趋迎', '情意相孚'], school: 'luantou',
    rule: { dimension: 'dragon', condition: { type: 'score_range', dimension: 'dragon', min: 75 }, effect: { scoreDelta: 3, confidence: 0.75, aspect: '祖宗耸拔', recommendation: '祖山宗山耸拔则子孙贵显，宾主山趋迎则情意相孚' }, applicableTo: ['yin'] },
  },
  {
    id: 'XXF_032', text: '一起一伏断了断，到头定有奇踪。龙行退卸博换，愈变愈美。', source, chapter: '论龙', sourceVerification: 'verified_original', keywords: ['起伏', '断了断', '博换', '奇踪'], school: 'luantou',
  },
  // ── 论形势（补校）──
  {
    id: 'XXF_033', text: '山本静，势求动处；水本动，妙在静中。静者池沼之停留，动者龙脉之退卸。', source, chapter: '论形势', sourceVerification: 'verified_original', keywords: ['山静求动', '水动求静', '动静'], school: 'luantou',
  },
  {
    id: 'XXF_034', text: '形势隐拙者反为吉，精神显露者反不祥。隐拙者却有音踪堪索，显露者多是花穴无真。', source, chapter: '论形势', sourceVerification: 'verified_original', keywords: ['隐拙', '显露', '花穴'], school: 'luantou',
  },
  {
    id: 'XXF_035', text: '百川同归者清而又长，众山辐辏者富而且贵。', source, chapter: '论形势', sourceVerification: 'verified_original', keywords: ['百川同归', '众山辐辏', '富贵'], school: 'luantou',
    rule: { dimension: 'overall', condition: { type: 'score_range', dimension: 'overall', min: 75 }, effect: { scoreDelta: 3, confidence: 0.75, aspect: '山水大聚', recommendation: '众山辐辏众水同归为大聚之局，主富贵绵长' }, applicableTo: ['yin', 'yang'] },
  },
  {
    id: 'XXF_036', text: '外貌不足，而内相有余。大势有情，不嫌一节之丑恶。', source, chapter: '论形势', sourceVerification: 'verified_original', keywords: ['外貌不足', '内相有余', '大势有情'], school: 'luantou',
  },
  {
    id: 'XXF_037', text: '后山不宜壁立，大水最怕直流；更嫌来短去长，源水斜流其力不足。', source, chapter: '论形势', sourceVerification: 'verified_original', keywords: ['壁立', '直流', '来短去长'], school: 'luantou',
    rule: { dimension: 'water', condition: { type: 'score_range', dimension: 'water', max: 45 }, effect: { scoreDelta: -3, confidence: 0.75, aspect: '水直去长', recommendation: '大水直流、来短去长为泄气之象，主财禄难聚' }, applicableTo: ['yin', 'yang'] },
  },
  // ── 论穴（补校）──
  {
    id: 'XXF_038', text: '更有异穴怪形，我之所取，人之所弃。平地起培塿，或东或西；石骨过江河，无形无影。', source, chapter: '论穴', sourceVerification: 'verified_original', keywords: ['怪穴', '培塿', '石骨过江'], school: 'luantou',
  },
  {
    id: 'XXF_039', text: '穴怕风寒，须要藏避，莫教割耳吹胸。若还独立无依，切忌当头下穴。', source, chapter: '论穴', sourceVerification: 'verified_original', keywords: ['风寒', '割耳吹胸', '独立无依'], school: 'luantou',
    rule: { dimension: 'xue', condition: { type: 'score_range', dimension: 'sand', max: 40 }, effect: { scoreDelta: -4, confidence: 0.75, aspect: '风寒无避', recommendation: '砂护不足则风寒割耳吹胸，孤露之穴不可当头下葬' }, applicableTo: ['yin'] },
  },
  {
    id: 'XXF_040', text: '更看前官后鬼，方知穴之真伪。穴后须防仰瓦，内直外勾尽堪裁剪，内勾外直枉费心机。', source, chapter: '论穴', sourceVerification: 'verified_original', keywords: ['前官后鬼', '仰瓦', '内直外勾'], school: 'luantou',
  },
  // ── 论水（补校）──
  {
    id: 'XXF_041', text: '发福悠长，定是水缠玄武；为官清贵，多因水绕青龙。', source, chapter: '论水', sourceVerification: 'verified_original', keywords: ['水缠玄武', '水绕青龙', '发福悠长'], school: 'luantou',
    rule: { dimension: 'water', condition: { type: 'score_range', dimension: 'water', min: 75 }, effect: { scoreDelta: 4, confidence: 0.75, aspect: '水缠玄武', recommendation: '水缠玄武环绕有情为上格，主发福悠长' }, applicableTo: ['yin'] },
  },
  {
    id: 'XXF_042', text: '撞城者破家荡业，背城者拂逆性强。水才过穴而反跳，一发便衰。', source, chapter: '论水', sourceVerification: 'verified_original', keywords: ['撞城', '背城', '反跳'], school: 'luantou',
    rule: { dimension: 'water', condition: { type: 'feature_match', features: ['reverse_bow_water'] }, effect: { scoreDelta: -2, confidence: 0.7, aspect: '背城反跳', recommendation: '水撞城直冲主破家，背城反跳主人性拂逆、一发便衰' }, applicableTo: ['yin', 'yang'] },
  },
  {
    id: 'XXF_043', text: '元辰当心直出，未可言凶；外面转首横拦，得之反吉。', source, chapter: '论水', sourceVerification: 'verified_original', keywords: ['元辰直出', '转首横拦'], school: 'luantou',
  },
  {
    id: 'XXF_044', text: '逆水来朝，不许内堂之泄气；翻身作穴，切须外护之周完。', source, chapter: '论水', sourceVerification: 'verified_original', keywords: ['逆水来朝', '内堂泄气', '翻身作穴'], school: 'luantou',
  },
  // ── 论砂·水口（补校）──
  {
    id: 'XXF_045', text: '水口之砂，抱身则贵，其如牛角样；水口爱其如葫芦喉，交牙紧锁生气自固。', source, chapter: '论砂', sourceVerification: 'verified_original', keywords: ['水口砂', '牛角', '葫芦喉', '交牙'], school: 'luantou',
    rule: { dimension: 'water', condition: { type: 'score_range', dimension: 'water', min: 65 }, effect: { scoreDelta: 3, confidence: 0.75, aspect: '水口紧锁', recommendation: '水口砂如牛角抱身、如葫芦喉紧狭，交牙关锁则气聚' }, applicableTo: ['yin'] },
  },
  {
    id: 'XXF_046', text: '华表捍门居水口，楼台鼓角列罗城。若非立郡迁都，定主为官近帝。', source, chapter: '论砂', sourceVerification: 'verified_original', keywords: ['华表捍门', '楼台鼓角', '罗城'], school: 'luantou',
  },
  {
    id: 'XXF_047', text: '罗星忌居当堂，最宜关镇水口。禽星塞水口，身处翰林。', source, chapter: '论砂', sourceVerification: 'paraphrased', keywords: ['罗星', '禽星', '水口关镇'], school: 'luantou',
    // B1495：罗星禽星最宜关镇水口——水口守卫 derived token 正向（忌居当堂为反例）
    rule: { dimension: 'water', condition: { type: 'feature_match', features: ['guarded_water_mouth'] }, effect: { scoreDelta: 3, confidence: 0.7, aspect: '罗星镇水口', recommendation: '罗星忌居当堂最宜关镇水口：禽星塞水口身处翰林（雪心赋）' }, applicableTo: ['yin'] },
  },
  // ── 克择·立向（补校）──
  {
    id: 'XXF_048', text: '山川有小节之疵，不减真龙之厚福；年月有一端之失，反为吉地之深殃。', source, chapter: '论葬法', sourceVerification: 'verified_original', keywords: ['小节之疵', '年月之失', '克择'], school: 'luantou',
  },
  {
    id: 'XXF_049', text: '立向辨方，的以子午针为正；作当依法，须求年月之良。', source, chapter: '论葬法', sourceVerification: 'verified_original', keywords: ['立向辨方', '子午针', '年月'], school: 'luantou',
  },
  // ── 阳宅（补校）──
  {
    id: 'XXF_050', text: '卜居山谷，最怕凹风；卜宅平洋，先须得水。', source, chapter: '总论', sourceVerification: 'verified_original', keywords: ['山谷凹风', '平洋得水', '阳宅'], school: 'luantou',
    rule: { dimension: 'overall', condition: { type: 'always' }, effect: { scoreDelta: 0, confidence: 0.75, aspect: '择居要旨', recommendation: '山谷之宅首避凹风吹射，平洋之宅首重得水聚气' }, applicableTo: ['yang'] },
  },
  {
    id: 'XXF_051', text: '所忌者水尾源头，所戒者神前佛后。', source, chapter: '总论', sourceVerification: 'verified_original', keywords: ['水尾源头', '神前佛后', '阳宅禁忌'], school: 'luantou',
  },
  {
    id: 'XXF_052', text: '墙垣篱堑，俱要回环；水圳池塘，总宜朝抱。草茂木繁，水深土厚，斯为美地。', source, chapter: '总论', sourceVerification: 'verified_original', keywords: ['墙垣回环', '池塘朝抱', '水深土厚'], school: 'luantou',
  },
  {
    id: 'XXF_053', text: '一山一水有情，小人所止；大势大形入局，君子攸居。垣局宽者，何妨旷广；形局小者，不宜穿凿。', source, chapter: '总论', sourceVerification: 'verified_original', keywords: ['一山一水', '大势大形', '垣局'], school: 'luantou',
  },
  {
    id: 'XXF_054', text: '智者乐水，仁者乐山，是之取尔。地理之微，管窥岂能尽述；祸福多自己求，善心即是善地。', source, chapter: '总论', sourceVerification: 'verified_original', keywords: ['智者乐水', '仁者乐山', '祸福自求'], school: 'luantou',
  },
];
