/**
 * 《阳宅爱众篇》条文库
 *
 * 清·张觉正撰，四卷，清光绪六年扫叶山房刊本。
 * 八宅派阳宅专著："爱众"取"德施于众"之义。卷一论东四西四、大游年、先后天八卦；
 * 卷二为静宅图断诀（本书精华，以宅形组合逐图断吉凶并附修改法）；
 * 卷三论动宅化宅层进游年；卷四论修造年月吉凶神煞。
 * 本库精选卷二静宅断诀中现库未覆盖的宅形组合断语，及卷一/卷三方法论纲要。
 * 底本为影印本 OCR 识别校对，断诀七言歌诀部分按韵脚与上下文校勘，标 paraphrased。
 */
import type { FengshuiPassage } from './types';

const source = '阳宅爱众篇';

export const yangzhaiAizhongPassages: FengshuiPassage[] = [
  // ── 卷一 · 总纲方法论 ──
  {
    id: 'YZAZ_001',
    text: '阳宅之要，不外宅之东四西四各不相犯，修造遵大游年法。用大游年歌顺布八方，星宫相生助吉，相克则凶。',
    source,
    chapter: '卷一·总纲',
    sourceVerification: 'paraphrased',
    keywords: ['东四西四', '大游年', '星宫相生'],
    school: 'bazhai',
  },
  {
    id: 'YZAZ_002',
    text: '以福元定东西四宅，以人之生年命卦为主，不以宅向为主。夫年东四生人、妻年西四生人者，各合生年另立门户，必不同室居方可。',
    source,
    chapter: '卷一·福元',
    sourceVerification: 'paraphrased',
    keywords: ['福元', '生年命卦', '东四命', '西四命'],
    school: 'bazhai',
  },
  {
    id: 'YZAZ_003',
    text: '阳宅本先天八卦为体主静，后天八卦为用主动。体用兼明，方知宅法之源。',
    source,
    chapter: '卷一·先后天八卦解',
    sourceVerification: 'paraphrased',
    keywords: ['先天为体', '后天为用', '体静用动'],
    school: 'bazhai',
  },
  // ── 卷二 · 静宅图断诀 ──
  {
    id: 'YZAZ_004',
    text: '宅无主房混当家，妇道主事家必贫。此宅虽有南房东厢西厢，而北房低小无主，主人常出外，男子懦内，妇女理事多凶。急修北房高大居中方吉。值君封臣易，臣立君难，一定之理。',
    source,
    chapter: '卷二·静宅断诀',
    sourceVerification: 'paraphrased',
    keywords: ['宅无主房', '妇道主事', '主房低小'],
    school: 'bazhai',
    rule: {
      dimension: 'overall',
      condition: { type: 'feature_match', features: ['no_main_room'] },
      effect: { scoreDelta: -7, confidence: 0.8, aspect: '宅无主房', recommendation: '宅无主房如国无君，急修主房高大居中方吉' },
      applicableTo: ['yang'],
    },
  },
  {
    id: 'YZAZ_005',
    text: '方局已定四面匀，聚星拱向竟北辰。手力扶紫微当座，一朝天子一朝臣。主房高大居中，四面房屋匀齐环拱，如众星之拱北辰，上吉之宅。',
    source,
    chapter: '卷二·静宅断诀',
    sourceVerification: 'paraphrased',
    keywords: ['四面匀聚', '拱向北辰', '主房居中'],
    school: 'bazhai',
    rule: {
      dimension: 'overall',
      condition: { type: 'feature_match', features: ['main_room_central'] },
      effect: { scoreDelta: 5, confidence: 0.8, aspect: '众星拱辰', recommendation: '主房高大居中四面匀聚环拱为上吉格局' },
      applicableTo: ['yang'],
    },
  },
  {
    id: 'YZAZ_006',
    text: '世谓财为养命源，宅上缺此不周全。一正两厢而缺一隅，无地行龙，财帛薄寡受饥寒。虽有人丁，难有生意。宜补缺修全，使气脉周流活而不死。',
    source,
    chapter: '卷二·静宅断诀',
    sourceVerification: 'paraphrased',
    keywords: ['宅缺一隅', '财帛薄寡', '补缺修全'],
    school: 'bazhai',
    rule: {
      dimension: 'overall',
      condition: { type: 'feature_match', features: ['missing_corner'] },
      effect: { scoreDelta: -4, confidence: 0.75, aspect: '宅缺一隅', recommendation: '宅形缺隅气脉不周，主财帛薄寡，宜补缺修全' },
      applicableTo: ['yang'],
    },
  },
  {
    id: 'YZAZ_007',
    text: '六煞压地金叉生，忌位易主分贵贱。此宅西房前高，主向阴盛阳衰，妻压夫主，妇女揽家。厢房高过主房，尊卑倒置，家必不宁。',
    source,
    chapter: '卷二·静宅断诀',
    sourceVerification: 'paraphrased',
    keywords: ['厢高压主', '阴盛阳衰', '妇女揽家'],
    school: 'bazhai',
    rule: {
      dimension: 'overall',
      condition: { type: 'feature_match', features: ['wing_higher_than_main'] },
      effect: { scoreDelta: -6, confidence: 0.8, aspect: '厢高压主', recommendation: '厢房高过主房主阴盛阳衰尊卑倒置，宜降厢扶主' },
      applicableTo: ['yang'],
    },
  },
  {
    id: 'YZAZ_008',
    text: '五鬼粘掌势更团，两开截长一周余，新体虽好亦难居。此宅西房一周偏西南，坤宫为五鬼六煞结党，凶病怪异横伤人丁，百事不顺。速拆西房盖南房，还归坤地作中厕吉。',
    source,
    chapter: '卷二·静宅断诀',
    sourceVerification: 'paraphrased',
    keywords: ['五鬼结党', '凶病伤丁', '拆改化解'],
    school: 'bazhai',
    rule: {
      dimension: 'overall',
      condition: { type: 'feature_match', features: ['bazhai_五鬼'] },
      effect: { scoreDelta: -6, confidence: 0.8, aspect: '五鬼结党', recommendation: '五鬼方起高房结党为凶，宜拆改或改作厕所压制' },
      applicableTo: ['yang'],
    },
  },
  {
    id: 'YZAZ_009',
    text: '东边有屋空西方，一名纯阳妇难长。有东无西家无老妻，有西无东家无老翁。且阳宅以后天为主，后天以东北为阳、西南为阴，纯阳纯阴之宅，急修所缺补之。',
    source,
    chapter: '卷二·静宅断诀',
    sourceVerification: 'paraphrased',
    keywords: ['纯阳宅', '纯阴宅', '有东无西', '克妻克夫'],
    school: 'bazhai',
    rule: {
      dimension: 'overall',
      condition: { type: 'feature_match', features: ['pure_yang_house', 'pure_yin_house'] },
      effect: { scoreDelta: -5, confidence: 0.75, aspect: '纯阳纯阴宅', recommendation: '有东无西克妻、有西无东克夫，宜修补所缺使阴阳相配' },
      applicableTo: ['yang'],
    },
  },
  {
    id: 'YZAZ_010',
    text: '延年入坎星生宫，广进财源富贵隆。主房坐得延年吉星，星宫相生，主家道亨通人平安。若主房不是真延年，凡事多有滞碍。',
    source,
    chapter: '卷二·静宅断诀',
    sourceVerification: 'paraphrased',
    keywords: ['延年入宫', '星生宫', '主房得吉星'],
    school: 'bazhai',
    rule: {
      dimension: 'overall',
      condition: { type: 'feature_match', features: ['bazhai_延年'] },
      effect: { scoreDelta: 5, confidence: 0.8, aspect: '延年星生宫', recommendation: '主房坐延年吉星且星宫相生主富贵平安' },
      applicableTo: ['yang'],
    },
  },
  {
    id: 'YZAZ_011',
    text: '东房属震生木，若开门见水，水虽生木，然门不宜见水冲，见水助伤丁破财。门内宜修曲尺影墙遮拦，外开门户内设影壁，避冲之法又旺丁。',
    source,
    chapter: '卷二·静宅断诀',
    sourceVerification: 'paraphrased',
    keywords: ['门不宜冲水', '曲尺影墙', '影壁避冲'],
    school: 'bazhai',
  },
  {
    id: 'YZAZ_012',
    text: '神堂南北墙勿与院墙相粘连。院中水道使院内之水循水道而出为大吉，水道宜暗不宜直冲门户。',
    source,
    chapter: '卷二·静宅断诀',
    sourceVerification: 'paraphrased',
    keywords: ['神堂勿粘墙', '水道出院', '暗排为吉'],
    school: 'bazhai',
  },
  // ── 卷三 · 动宅化宅层进 ──
  {
    id: 'YZAZ_013',
    text: '动宅化宅以门起贪狼，按层进翻卦轮布九星。吉星所到之层宜高大，凶星所到之层宜低小。如遇廉贞火星到向，速截去火星，另开便门改作别用，使吉星入宅。',
    source,
    chapter: '卷三·动宅层进',
    sourceVerification: 'paraphrased',
    keywords: ['动宅层进', '吉层宜高', '凶层宜低', '截去火星'],
    school: 'bazhai',
  },
  // ── 卷四 · 修造神煞纲要 ──
  {
    id: 'YZAZ_014',
    text: '太岁坐本年地支为众煞之君，可坐不可向，犯太岁岁破修造大凶，千古不易。三煞所占之方可向不可坐，不得已而坐三煞，必按月日克制降服方可修补。紫白飞到之方为修造第一吉星。',
    source,
    chapter: '卷四·年家神煞',
    sourceVerification: 'paraphrased',
    keywords: ['太岁可坐不可向', '三煞可向不可坐', '紫白吉星'],
    school: 'bazhai',
  },
];
