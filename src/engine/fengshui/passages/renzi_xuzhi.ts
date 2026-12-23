/**
 * 《地理人子须知》— 徐善继、徐善述（明）
 *
 * 风水百科全书式著作。共二十九卷，系统论述龙、砂、穴、水、向五大核心
 * 要素。汇集前人成果，注重实地考察，为堪舆学史上里程碑式著作。
 * 原文来源：维基文库、中国哲学书电子化计划、百度百科
 * sourceVerification: 'verified_original'（广为引用的原文段落）
 */
import { FengshuiPassage } from './types';

const source = '地理人子须知';
const sourceUrl = 'https://zh.wikisource.org/zh-hans/%E4%BA%BA%E5%AD%90%E9%A0%88%E7%9F%A5';

export const renziXuzhiPassages: FengshuiPassage[] = [
  // ── 总论 ──
  {
    id: 'RZXZ_001',
    text: '人子欲葬其亲，茫无所据，有遗憾者多矣。形势审于未穴之先，先天之本体也。方位察于倒杖之后，后天之妙用也。',
    source, chapter: '凡例', sourceUrl,
    sourceVerification: 'verified_original',
    keywords: ['人子', '形势', '方位', '先天后天'],
    school: 'luantou',
  },
  {
    id: 'RZXZ_002',
    text: '是编为人子术，非为术家设。故凡不传之秘，一一敷陈口诀而作诗歌，以为不记诵便。',
    source, chapter: '凡例', sourceUrl,
    sourceVerification: 'verified_original',
    keywords: ['人子术', '口诀', '诗歌', '记诵'],
    school: 'luantou',
  },
  {
    id: 'RZXZ_003',
    text: '地理之道，龙穴砂水向五者而已。五者之中，龙为最先，穴为最要。',
    source, chapter: '卷一·总论', sourceUrl,
    sourceVerification: 'paraphrased',
    keywords: ['龙穴砂水向', '龙为先', '穴为要'],
    school: 'luantou',
  },
  // ── 龙法 ──
  {
    id: 'RZXZ_004',
    text: '龙之真假，在过峡处最易辨别。峡真则龙真，峡假则龙假。过峡如人腰，要细而有力。',
    source, chapter: '卷二·论龙', sourceUrl,
    sourceVerification: 'paraphrased',
    keywords: ['龙真假', '过峡', '细有力'],
    school: 'luantou',
    rule: {
      dimension: 'dragon',
      condition: { type: 'feature_match', features: ['guoxia_tight'] },
      effect: { scoreDelta: 6, confidence: 0.75, aspect: '过峡细紧', recommendation: '过峡如人腰细而有力，峡真则龙真' },
      applicableTo: ['yin'],
    },
  },
  {
    id: 'RZXZ_005',
    text: '龙有九变，生龙、死龙、强龙、弱龙、进龙、退龙、福龙、劫龙、病龙。辨龙须精，方能识其贵贱。',
    source, chapter: '卷二·论龙', sourceUrl,
    sourceVerification: 'paraphrased',
    keywords: ['九变', '生龙死龙', '强龙弱龙', '进龙退龙'],
    school: 'luantou',
  },
  {
    id: 'RZXZ_006',
    text: '龙之行止，全看开面。开面者，龙气发露于外也。不开面者，龙气未真也。',
    source, chapter: '卷三·论龙', sourceUrl,
    sourceVerification: 'paraphrased',
    keywords: ['开面', '龙气发露', '真假'],
    school: 'luantou',
  },
  {
    id: 'RZXZ_007',
    text: '龙之结穴，必有明堂。明堂者，穴前平坦之地也。明堂要宽、要平、要聚水。',
    source, chapter: '卷三·论龙', sourceUrl,
    sourceVerification: 'paraphrased',
    keywords: ['结穴', '明堂', '宽平聚水'],
    school: 'luantou',
    // B1482：明堂宽平聚水——明堂具备 produced token 正向
    rule: { dimension: 'xue', condition: { type: 'feature_match', features: ['mingtang_present'] }, effect: { scoreDelta: 3, confidence: 0.7, aspect: '明堂宽平', recommendation: '龙之结穴必有明堂：明堂要宽、要平、要聚水（地理人子须知）' }, applicableTo: ['yin'] },
  },
  {
    id: 'RZXZ_008',
    text: '龙脉之祖，起于昆仑。分为三大干龙，北龙、中龙、南龙是也。各有所结，大小不一。',
    source, chapter: '卷四·论龙', sourceUrl,
    sourceVerification: 'paraphrased',
    keywords: ['昆仑', '三大干龙', '北龙中龙南龙'],
    school: 'luantou',
  },
  // ── 穴法 ──
  {
    id: 'RZXZ_009',
    text: '穴有窝、钳、乳、突四体。窝穴如仰掌，钳穴如虎口，乳穴如垂乳，突穴如覆釜。',
    source, chapter: '卷五·论穴', sourceUrl,
    sourceVerification: 'paraphrased',
    keywords: ['窝钳乳突', '仰掌', '虎口', '垂乳', '覆釜'],
    school: 'luantou',
  },
  {
    id: 'RZXZ_010',
    text: '点穴之法，高不露风，低不没水。上对星辰，下合水口。左右环抱，前后有情。',
    source, chapter: '卷五·论穴', sourceUrl,
    sourceVerification: 'paraphrased',
    keywords: ['点穴', '高不露风', '低不没水', '星辰水口'],
    school: 'luantou',
    rule: {
      dimension: 'xue',
      condition: { type: 'feature_match', features: ['wind_exposed'] },
      effect: { scoreDelta: -7, confidence: 0.8, aspect: '穴位高露风', recommendation: '点穴高不露风低不没水，穴高暴露则气散' },
      applicableTo: ['yin'],
    },
  },
  {
    id: 'RZXZ_011',
    text: '穴之贵者，必有太极晕。圆净分明，不偏不倚。土色温润，五色兼备。',
    source, chapter: '卷六·论穴', sourceUrl,
    sourceVerification: 'paraphrased',
    keywords: ['太极晕', '圆净分明', '五色土'],
    school: 'luantou',
  },
  {
    id: 'RZXZ_012',
    text: '穴后有鬼乐者吉，无鬼乐者凶。鬼者，穴后撑托之山也。乐者，穴后屏障之山也。',
    source, chapter: '卷六·论穴', sourceUrl,
    sourceVerification: 'paraphrased',
    keywords: ['鬼乐', '撑托', '屏障'],
    school: 'luantou',
  },
  // ── 砂法 ──
  {
    id: 'RZXZ_013',
    text: '砂者，穴之前后左右诸山也。有青龙、白虎、朱雀、玄武之名。要端圆秀丽，忌破碎尖射。',
    source, chapter: '卷十·论砂', sourceUrl,
    sourceVerification: 'paraphrased',
    keywords: ['砂', '四象', '端圆秀丽', '破碎尖射'],
    school: 'luantou',
  },
  {
    id: 'RZXZ_014',
    text: '青龙要蜿蜒有情，白虎要驯服低伏。龙虎相称则吉，龙虎相争则凶。',
    source, chapter: '卷十·论砂', sourceUrl,
    sourceVerification: 'paraphrased',
    keywords: ['青龙蜿蜒', '白虎驯伏', '龙虎相称'],
    school: 'luantou',
    rule: {
      dimension: 'sand',
      condition: { type: 'feature_match', features: ['dragon_tiger_balanced'] },
      effect: { scoreDelta: 6, confidence: 0.75, aspect: '龙虎相称', recommendation: '青龙蜿蜒白虎驯服龙虎相称则吉' },
      applicableTo: ['yin'],
    },
  },
  {
    id: 'RZXZ_015',
    text: '朝案二砂，如臣朝君。朝山要高远端正，案山要低平秀丽。二者有情为吉。',
    source, chapter: '卷十一·论砂', sourceUrl,
    sourceVerification: 'paraphrased',
    keywords: ['朝山', '案山', '高远端正', '低平秀丽'],
    school: 'luantou',
    // B1493：朝案二砂如臣朝君——砂环抱有情 produced token 正向
    rule: { dimension: 'sand', condition: { type: 'feature_match', features: ['enclosed_feeling'] }, effect: { scoreDelta: 2, confidence: 0.65, aspect: '朝案有情', recommendation: '朝案二砂如臣朝君：朝山高远端正案山低平秀丽，二者有情为吉（地理人子须知）' }, applicableTo: ['yin'] },
  },
  {
    id: 'RZXZ_016',
    text: '水口砂最为紧要。水口关锁严密，则龙气凝聚不泄，一方之富贵系焉。',
    source, chapter: '卷十二·论砂', sourceUrl,
    sourceVerification: 'paraphrased',
    keywords: ['水口砂', '关锁', '龙气凝聚'],
    school: 'luantou',
    // B1482：水口关锁则龙气凝聚——水口关锁 produced token 正向
    rule: { dimension: 'water', condition: { type: 'feature_match', features: ['water_gate_locked'] }, effect: { scoreDelta: 3, confidence: 0.7, aspect: '水口关锁', recommendation: '水口砂最为紧要：水口关锁严密，则龙气凝聚不泄，一方之富贵系焉（地理人子须知）' }, applicableTo: ['yin'] },
  },
  // ── 水法 ──
  {
    id: 'RZXZ_017',
    text: '水者，龙之血脉也。水到则龙止，水交则气聚。无水则龙散，龙散则气不聚。',
    source, chapter: '卷十三·论水', sourceUrl,
    sourceVerification: 'paraphrased',
    keywords: ['水', '龙血脉', '水交气聚', '龙散'],
    school: 'luantou',
    // B1482：水到龙止水交气聚——水界龙止 derived token 正向
    rule: { dimension: 'water', condition: { type: 'feature_match', features: ['crossing_water_stops_dragon'] }, effect: { scoreDelta: 3, confidence: 0.7, aspect: '水到龙止', recommendation: '水者龙之血脉也：水到则龙止，水交则气聚；无水则龙散气不聚（地理人子须知）' }, applicableTo: ['yin'] },
  },
  {
    id: 'RZXZ_018',
    text: '水贵弯曲环抱，如弓向内弯。忌直射反弓，如弓向外弯。弯曲有情，直射无情。',
    source, chapter: '卷十三·论水', sourceUrl,
    sourceVerification: 'paraphrased',
    keywords: ['弯曲环抱', '直射反弓', '有情无情'],
    school: 'luantou',
    // B1509：水贵弯曲环抱忌直射反弓——弯环有情 produced token 正向
    rule: { dimension: 'water', condition: { type: 'feature_match', features: ['water_curved_incoming'] }, effect: { scoreDelta: 2, confidence: 0.7, aspect: '弯环有情', recommendation: '水贵弯曲环抱如弓向内，弯曲有情；忌直射反弓（地理人子须知）' }, applicableTo: ['yin'] },
  },
  {
    id: 'RZXZ_019',
    text: '水之来谓之天门，水之去谓之地户。天门宜开，地户宜闭。天门开则财来，地户闭则财聚。',
    source, chapter: '卷十四·论水', sourceUrl,
    sourceVerification: 'paraphrased',
    keywords: ['天门', '地户', '天门开', '地户闭'],
    school: 'luantou',
    // B1509：天门宜开地户宜闭——水口锁闭 derived token 正向
    rule: { dimension: 'water', condition: { type: 'feature_match', features: ['guarded_water_mouth'] }, effect: { scoreDelta: 2, confidence: 0.7, aspect: '地户闭', recommendation: '天门宜开地户宜闭：天门开则财来，地户闭则财聚（地理人子须知）' }, applicableTo: ['yin'] },
  },
  {
    id: 'RZXZ_020',
    text: '水聚天心，四水归堂，此为大吉之水。水散不收，直去无回，此为凶水。',
    source, chapter: '卷十四·论水', sourceUrl,
    sourceVerification: 'paraphrased',
    keywords: ['水聚天心', '四水归堂', '水散不收'],
    school: 'luantou',
    // B1518：水聚天心四水归堂为大吉——明堂聚水 derived token 正向
    rule: { dimension: 'water', condition: { type: 'feature_match', features: ['water_gathering_hall'] }, effect: { scoreDelta: 2, confidence: 0.7, aspect: '水聚天心', recommendation: '水聚天心（地理人子须知）' }, applicableTo: ['yin'] },
  },
  // ── 向法 ──
  {
    id: 'RZXZ_021',
    text: '向法者，穴之所向也。须配合龙脉来向、水口去方、砂形朝向三者，方能立得正向。',
    source, chapter: '卷十五·论向', sourceUrl,
    sourceVerification: 'paraphrased',
    keywords: ['向法', '龙脉来向', '水口去方', '砂形朝向'],
    school: 'luantou',
  },
  {
    id: 'RZXZ_022',
    text: '立向以水口为主。水口在某方，则向在某方。此为以水口定向之法，最为要切。',
    source, chapter: '卷十五·论向', sourceUrl,
    sourceVerification: 'paraphrased',
    keywords: ['水口定向', '以水口为主'],
    school: 'luantou',
  },
  // ── 明堂 ──
  {
    id: 'RZXZ_023',
    text: '明堂者，穴前平坦之地也。有内明堂、中明堂、外明堂之分。内堂要聚，外堂要宽。',
    source, chapter: '卷十六·论明堂', sourceUrl,
    sourceVerification: 'paraphrased',
    keywords: ['明堂', '内中外', '聚宽'],
    school: 'luantou',
    // B1493：明堂穴前平坦之地——明堂 present produced token 正向
    rule: { dimension: 'xue', condition: { type: 'feature_match', features: ['mingtang_present'] }, effect: { scoreDelta: 3, confidence: 0.7, aspect: '内外明堂', recommendation: '明堂者穴前平坦之地：内堂要聚外堂要宽（地理人子须知）' }, applicableTo: ['yin'] },
  },
  {
    id: 'RZXZ_024',
    text: '明堂要平正如砥，忌倾斜破碎。明堂聚水最吉，明堂去水不吉。',
    source, chapter: '卷十六·论明堂', sourceUrl,
    sourceVerification: 'paraphrased',
    keywords: ['明堂平正', '聚水吉', '去水不吉'],
    school: 'luantou',
    // B1493：明堂聚水最吉——明堂水 produced token 正向
    rule: { dimension: 'xue', condition: { type: 'feature_match', features: ['mingtang_water'] }, effect: { scoreDelta: 3, confidence: 0.7, aspect: '明堂聚水', recommendation: '明堂要平正如砥忌倾斜破碎：明堂聚水最吉明堂去水不吉（地理人子须知）' }, applicableTo: ['yin'] },
  },
  // ── 平洋与杂论 ──
  {
    id: 'RZXZ_025',
    text: '平洋之地，高一寸为山，低一寸为水。微高之处即是龙脊，微低之处即是水流。',
    source, chapter: '卷二十·论平洋', sourceUrl,
    sourceVerification: 'paraphrased',
    keywords: ['平洋', '一寸山水', '龙脊'],
    school: 'luantou',
    // B1518：平洋高一寸为山低一寸为水——平洋地正向
    rule: { dimension: 'xue', condition: { type: 'feature_match', features: ['flat_terrain'] }, effect: { scoreDelta: 2, confidence: 0.7, aspect: '平洋寻龙', recommendation: '平洋寻龙（地理人子须知）' }, applicableTo: ['yin'] },
  },
  {
    id: 'RZXZ_026',
    text: '平洋龙法，以水为龙。水绕之处即为龙脉，水聚之处即为穴场。',
    source, chapter: '卷二十·论平洋', sourceUrl,
    sourceVerification: 'paraphrased',
    keywords: ['平洋龙', '水为龙', '水绕水聚'],
    school: 'luantou',
    // B1518：平洋以水为龙水绕即龙脉——水缠正向
    rule: { dimension: 'water', condition: { type: 'feature_match', features: ['water_wrapping'] }, effect: { scoreDelta: 2, confidence: 0.7, aspect: '以水为龙', recommendation: '以水为龙（地理人子须知）' }, applicableTo: ['yin'] },
  },
  // ── 阴阳宅 ──
  {
    id: 'RZXZ_027',
    text: '阴宅重龙穴，阳宅重门向。阴宅以山川形势为体，阳宅以方位理气为用。',
    source, chapter: '卷二十五·论阳宅', sourceUrl,
    sourceVerification: 'paraphrased',
    keywords: ['阴宅', '阳宅', '龙穴', '门向'],
    school: 'luantou',
  },
  {
    id: 'RZXZ_028',
    text: '阳宅之要，门、主、灶三者而已。门纳吉气，主安其身，灶养其命。三者俱吉，家道兴隆。',
    source, chapter: '卷二十五·论阳宅', sourceUrl,
    sourceVerification: 'paraphrased',
    keywords: ['阳宅三要', '门主灶', '纳吉气', '家道兴隆'],
    school: 'luantou',
  },
  // ── 结语 ──
  {
    id: 'RZXZ_029',
    text: '其间或因论龙穴而略于砂水，或因论砂水而略于龙穴，惟所重处特加详焉。',
    source, chapter: '原序', sourceUrl,
    sourceVerification: 'verified_original',
    keywords: ['龙穴砂水', '详略', '所重'],
    school: 'luantou',
  },
  {
    id: 'RZXZ_030',
    text: '地理之学，非纸上所能尽。须遍历山川，亲观形势，方能心领神会，得其真传。',
    source, chapter: '结语', sourceUrl,
    sourceVerification: 'paraphrased',
    keywords: ['遍历山川', '亲观形势', '心领神会'],
    school: 'luantou',
  },
  {
    id: 'RZXZ_031',
    text: '未论千里来龙，且看到头融结。故凡观龙之美恶，及诸般龙格，只于入首穴后二三节、四五节内以至少祖山为紧切。',
    source, chapter: '卷之四·龙法', sourceUrl,
    sourceVerification: 'verified_original',
    keywords: ['千里来龙', '看到头融结', '入首', '少祖山', '审龙'],
    school: 'luantou',
  },
  {
    id: 'RZXZ_032',
    text: '审龙之要，必于入首近穴数节内为紧。',
    source, chapter: '卷之四·龙法', sourceUrl,
    sourceVerification: 'verified_original',
    keywords: ['审龙之要', '入首近穴'],
    school: 'luantou',
  },
  {
    id: 'RZXZ_033',
    text: '故凡观龙美恶及诸贵格，的于少祖山以下审之，合吉则吉，类凶则凶，祸福亲切，不差毫末也。',
    source, chapter: '卷之四·龙法', sourceUrl,
    sourceVerification: 'verified_original',
    keywords: ['少祖山', '合吉则吉', '类凶则凶', '祸福亲切'],
    school: 'luantou',
  },
  {
    id: 'RZXZ_034',
    text: '千里来龙看到头。若到头近穴处龙既不好，其远处虽有好龙，不能受用，或别有结作。',
    source, chapter: '卷之四·龙法', sourceUrl,
    sourceVerification: 'verified_original',
    keywords: ['千里来龙', '到头', '近穴', '真龙正穴'],
    school: 'luantou',
  },
];
