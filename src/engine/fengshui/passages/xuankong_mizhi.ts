/**
 * 《玄空秘旨》— 传为吴景鸾（宋）或目讲僧所著
 *
 * 玄空飞星核心典籍。以飞星组合论断吉凶，兼论山向配合、元运旺衰。
 * 五行生克在玄空盘中的具体运用。文辞精炼，对仗工整，为研习玄空风水必读之书。
 * 原文来源：星侨中国五术网、白鹤鸣风水歌诀精解
 * sourceVerification: 'verified_original'（广为引用的原文段落）
 */
import { FengshuiPassage } from './types';

const source = '玄空秘旨';
const sourceUrl = 'https://www.ncc.com.tw/fate/paleo/eg/eg_03.htm';

export const xuankongMizhiPassages: FengshuiPassage[] = [
  // ── 总论 ──
  {
    id: 'XKMZ_001',
    text: '不知来路，焉知入路，盘中八卦皆空。未识内堂，焉识外堂，局内五行尽错。',
    source, chapter: '总论', sourceUrl,
    sourceVerification: 'verified_original',
    keywords: ['来路', '入路', '八卦', '五行'],
    school: 'xuankong',
  },
  {
    id: 'XKMZ_002',
    text: '乘气脱气，转祸福于指掌之间。左挨右挨，辨吉凶于毫芒之际。',
    source, chapter: '总论', sourceUrl,
    sourceVerification: 'verified_original',
    keywords: ['乘气', '脱气', '左挨右挨', '吉凶'],
    school: 'xuankong',
  },
  {
    id: 'XKMZ_003',
    text: '一天星斗，运用只在中央。千瓣莲花，根蒂生于点滴。',
    source, chapter: '总论', sourceUrl,
    sourceVerification: 'verified_original',
    keywords: ['一天星斗', '中央', '莲花', '根蒂'],
    school: 'xuankong',
  },
  // ── 飞星组合吉凶 ──
  {
    id: 'XKMZ_004',
    text: '夫妇相逢于道路，却嫌阻隔不通情。儿孙尽在门庭，犹忌凶顽非孝义。',
    source, chapter: '飞星配合', sourceUrl,
    sourceVerification: 'verified_original',
    keywords: ['夫妇', '道路', '儿孙', '门庭'],
    school: 'xuankong',
  },
  {
    id: 'XKMZ_005',
    text: '卦爻杂乱，异性同居。吉凶相并，螟蛉为嗣。',
    source, chapter: '飞星配合', sourceUrl,
    sourceVerification: 'verified_original',
    keywords: ['卦爻杂乱', '异性同居', '螟蛉'],
    school: 'xuankong',
  },
  {
    id: 'XKMZ_006',
    text: '山风值而泉石膏盲。午酉逢而江湖花酒。',
    source, chapter: '飞星组合', sourceUrl,
    sourceVerification: 'verified_original',
    keywords: ['山风', '泉石', '午酉', '江湖花酒'],
        rule: {
      dimension: 'overall',
      condition: { type: 'feature_match', features: ['wu_you_wine'] },
      effect: { scoreDelta: -6, confidence: 0.7, aspect: '午酉花酒(句2)', recommendation: '午酉逢主江湖花酒之败，星组合9/7逢主酒色耗散，宜静修化解' },
      applicableTo: ['yang'],
    },
    school: 'xuankong',
  },
  {
    id: 'XKMZ_007',
    text: '虚联奎壁，启八代之文章。胃入斗牛，积千箱之玉帛。',
    source, chapter: '飞星组合', sourceUrl,
    sourceVerification: 'verified_original',
    keywords: ['虚联奎壁', '文章', '胃入斗牛', '玉帛'],
    school: 'xuankong',
  },
  {
    id: 'XKMZ_008',
    text: '鸡交鼠而倾泻，必犯徒流。雷出地而相冲，定遭桎梏。',
    source, chapter: '飞星组合', sourceUrl,
    sourceVerification: 'verified_original',
    keywords: ['鸡交鼠', '徒流', '雷出地', '桎梏'],
        rule: {
      dimension: 'overall',
      // B1449：句1 鸡鼠徒流（ji_shu_banish）+ 句2 雷地相冲（lei_di_shackle）双 token 并列，任一在场即触发（keyword_present 语义）
      condition: { type: 'keyword_present', keywords: ['ji_shu_banish', 'lei_di_shackle'] },
      effect: { scoreDelta: -8, confidence: 0.75, aspect: '鸡鼠徒流/雷地相冲', recommendation: '酉兑7交坎1主倾泻徒流之犯；震3出坤2相冲定遭桎梏，宜通关化解（XKMZ_008 两句全接通）' },
      applicableTo: ['yang'],
    },
    school: 'xuankong',
  },
  {
    id: 'XKMZ_009',
    text: '火克金兼化木，数惊回禄之灾。土制水复生金，自主田庄之富。',
    source, chapter: '飞星组合', sourceUrl,
    sourceVerification: 'verified_original',
    keywords: ['火克金', '回禄', '土制水', '田庄之富'],
    school: 'xuankong',
    rule: {
      dimension: 'overall',
      condition: { type: 'feature_match', features: ['fire_metal_clash'] },
      effect: { scoreDelta: -8, confidence: 0.8, aspect: '飞星火克金', recommendation: '飞星组合火克金兼化木，主回禄之灾，宜用土泄火生金化解' },
      applicableTo: ['yang'],
    },
  },
  {
    id: 'XKMZ_010',
    text: '木见火而生聪明奇士。火见土而出愚钝顽夫。',
    source, chapter: '飞星组合', sourceUrl,
    sourceVerification: 'verified_original',
    keywords: ['木见火', '聪明', '火见土', '愚钝'],
    school: 'xuankong',
    rule: {
      dimension: 'overall',
      condition: { type: 'feature_match', features: ['wood_fire_generate'] },
      effect: { scoreDelta: 6, confidence: 0.75, aspect: '飞星木火通明', recommendation: '木火通明之格，主文昌聪慧，利读书科考' },
      applicableTo: ['yang'],
    },
  },
  // ── 阴阳交媾 ──
  {
    id: 'XKMZ_011',
    text: '无家室之相依，奔走于东西道路。鲜姻缘之作合，寄食于南北人家。',
    source, chapter: '阴阳配合', sourceUrl,
    sourceVerification: 'verified_original',
    keywords: ['家室', '道路', '姻缘', '南北'],
    school: 'xuankong',
  },
  {
    id: 'XKMZ_012',
    text: '男女多情，无媒妁则为私约。阴阳相见，遇冤仇而反无猜。',
    source, chapter: '阴阳配合', sourceUrl,
    sourceVerification: 'verified_original',
    keywords: ['男女', '媒妁', '私约', '阴阳相见'],
    school: 'xuankong',
  },
  {
    id: 'XKMZ_013',
    text: '非正配而一交，有梦兰之兆。得干神之双至，多折桂之英。',
    source, chapter: '阴阳配合', sourceUrl,
    sourceVerification: 'verified_original',
    keywords: ['正配', '梦兰', '干神双至', '折桂'],
    school: 'xuankong',
  },
  {
    id: 'XKMZ_014',
    text: '阴神满地成群，红粉场中空快乐。火曜连珠相值，青云路上自逍遥。',
    source, chapter: '阴阳配合', sourceUrl,
    sourceVerification: 'verified_original',
    keywords: ['阴神', '红粉', '火曜连珠', '青云'],
    school: 'xuankong',
  },
  {
    id: 'XKMZ_015',
    text: '非类相从，家多淫乱。雌雄配合，世出贤良。',
    source, chapter: '阴阳配合', sourceUrl,
    sourceVerification: 'verified_original',
    keywords: ['非类相从', '淫乱', '雌雄配合', '贤良'],
    school: 'xuankong',
  },
  // ── 吉凶旺衰 ──
  {
    id: 'XKMZ_016',
    text: '栋入南离，骤见厅堂再焕。车驱北阙，时闻丹诏频来。',
    source, chapter: '吉凶论断', sourceUrl,
    sourceVerification: 'verified_original',
    keywords: ['南离', '厅堂', '北阙', '丹诏'],
    school: 'xuankong',
  },
  {
    id: 'XKMZ_017',
    text: '苟无生气入门，粮艰一宿。会有旺星到穴，富积千钟。',
    source, chapter: '吉凶论断', sourceUrl,
    sourceVerification: 'verified_original',
    keywords: ['生气入门', '旺星到穴', '富积千钟'],
    school: 'xuankong',
  },
  {
    id: 'XKMZ_018',
    text: '相克而有相济之功，先天之乾坤大定。相生而有相凌之害，后天之金木交并。',
    source, chapter: '吉凶论断', sourceUrl,
    sourceVerification: 'verified_original',
    keywords: ['相克相济', '乾坤', '相生相凌', '金木交并'],
    school: 'xuankong',
  },
  {
    id: 'XKMZ_019',
    text: '吉神衰而忌神旺，乃入室而操戈。凶神旺而吉神衰，直开门而揖盗。',
    source, chapter: '吉凶论断', sourceUrl,
    sourceVerification: 'verified_original',
    keywords: ['吉神衰', '忌神旺', '入室操戈', '开门揖盗'],
    school: 'xuankong',
  },
  {
    id: 'XKMZ_020',
    text: '重重克入，立见消亡。位位生来，连添财喜。',
    source, chapter: '吉凶论断', sourceUrl,
    sourceVerification: 'verified_original',
    keywords: ['重重克入', '消亡', '位位生来', '财喜'],
    school: 'xuankong',
  },
  {
    id: 'XKMZ_021',
    text: '不克我而我克，多出鳏寡之人。不生我而我生，乃生俊秀聪明之子。',
    source, chapter: '吉凶论断', sourceUrl,
    sourceVerification: 'verified_original',
    keywords: ['不克我', '我克', '鳏寡', '俊秀聪明'],
    school: 'xuankong',
  },
  // ── 疾病与灾祸 ──
  {
    id: 'XKMZ_022',
    text: '腹多水而膨胀。足以金而蹒跚。巽宫水路绕乾，为悬梁之犯。兑位明堂破震，主吐血之灾。',
    source, chapter: '疾病灾祸', sourceUrl,
    sourceVerification: 'verified_original',
    keywords: ['膨胀', '蹒跚', '悬梁', '吐血'],
    school: 'xuankong',
  },
  {
    id: 'XKMZ_023',
    text: '坎宫高塞而耳聋。离位摧残而目瞎。兑缺陷而唇亡齿寒，艮伤残而筋枯臂折。',
    source, chapter: '疾病灾祸', sourceUrl,
    sourceVerification: 'verified_original',
    keywords: ['坎宫', '耳聋', '离位', '目瞎', '兑缺陷'],
    school: 'xuankong',
  },
  {
    id: 'XKMZ_024',
    text: '山地被风，还生疯疾。雷风金伐，定被刀伤。',
    source, chapter: '疾病灾祸', sourceUrl,
    sourceVerification: 'verified_original',
    keywords: ['山地被风', '疯疾', '雷风金伐', '刀伤'],
    school: 'xuankong',
  },
  // ── 富贵格局 ──
  {
    id: 'XKMZ_025',
    text: '富并陶朱，断是坚金遇土。贵比王谢，总缘乔木扶桑。',
    source, chapter: '富贵格局', sourceUrl,
    sourceVerification: 'verified_original',
    keywords: ['陶朱', '坚金遇土', '王谢', '乔木扶桑'],
        rule: {
      dimension: 'overall',
      condition: { type: 'feature_match', features: ['metal_earth_rich'] },
      effect: { scoreDelta: 8, confidence: 0.75, aspect: '坚金遇土(句1)', recommendation: '六白七赤金星遇二五八土主富堪陶朱，宜催旺财位' },
      applicableTo: ['yang'],
    },
    school: 'xuankong',
  },
  {
    id: 'XKMZ_026',
    text: '震庚会局，文臣而兼武将之权。丁丙朝乾，贵客而有耆耄之寿。',
    source, chapter: '富贵格局', sourceUrl,
    sourceVerification: 'verified_original',
    keywords: ['震庚会局', '文武兼权', '丁丙朝乾', '耆耄之寿'],
        rule: {
      dimension: 'overall',
      condition: { type: 'feature_match', features: ['zhen_geng_marshal'] },
      effect: { scoreDelta: 8, confidence: 0.75, aspect: '震庚会局(句1)', recommendation: '震3兑7会局文武兼权，主权贵显达（句2丁丙朝乾语证待三星组合）' },
      applicableTo: ['yang'],
    },
    school: 'xuankong',
  },
  {
    id: 'XKMZ_027',
    text: '天市合丙坤，富堪敌国。离壬会子癸，喜产多男。',
    source, chapter: '富贵格局', sourceUrl,
    sourceVerification: 'verified_original',
    keywords: ['天市合丙坤', '富堪敌国', '离壬会子癸', '多男'],
    school: 'xuankong',
  },
  // ── 九星杂论 ──
  {
    id: 'XKMZ_028',
    text: '见禄存瘟皇必发，遇文曲荡子无归。值廉贞而顿见火灾，逢破军而多亏身体。',
    source, chapter: '九星杂论', sourceUrl,
    sourceVerification: 'verified_original',
    keywords: ['禄存', '文曲', '廉贞', '破军'],
    school: 'xuankong',
  },
  {
    id: 'XKMZ_029',
    text: '四墓非吉，阳土阴土之所裁。四生非凶，卦内卦外由我取。',
    source, chapter: '九星杂论', sourceUrl,
    sourceVerification: 'verified_original',
    keywords: ['四墓', '四生', '阳土阴土', '卦内卦外'],
    school: 'xuankong',
  },
  {
    id: 'XKMZ_030',
    text: '要知祸福缘由，妙在天心櫜籥。',
    source, chapter: '九星杂论', sourceUrl,
    sourceVerification: 'verified_original',
    keywords: ['祸福', '天心', '櫜籥'],
    school: 'xuankong',
  },
];
