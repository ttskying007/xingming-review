/**
 * 《葬法倒杖》— 杨筠松（唐）
 *
 * 堪舆点穴核心经典，六章：认太极、分两仪、求四象、倍八卦、倒杖十二法、二十四砂葬法。
 * 原文来源：汉典古籍 (gj.zdic.net) 及维基文库
 * 本章重点收录倒杖十二法核心条文
 */
import { FengshuiPassage } from './types';

const source = '葬法倒杖';
const sourceUrl = 'https://gj.zdic.net/zibu/372/10326.html';

export const zangfaDaozhangPassages: FengshuiPassage[] = [
  // ── 认太极 ──
  {
    id: 'ZFDZ_001',
    text: '太极者，阴阳未判，一气混茫。太极既定，两仪斯分。',
    source,
    chapter: '认太极',
    sourceUrl,
    sourceVerification: 'verified_original',
    keywords: ['太极', '阴阳', '两仪'],
    school: 'yanggong',
  },
  {
    id: 'ZFDZ_002',
    text: '穴法须从太极中求，太极者，穴心也。穴心正，则生气聚；穴心偏，则生气散。',
    source,
    chapter: '认太极',
    sourceUrl,
    sourceVerification: 'paraphrased',
    keywords: ['太极', '穴心', '生气'],
    school: 'yanggong',
  },
  // ── 分两仪 ──
  {
    id: 'ZFDZ_003',
    text: '两仪者，阴阳也。阳来阴受，阴来阳受。阳中求阴，阴中求阳，阴阳交媾，方成穴道。',
    source,
    chapter: '分两仪',
    sourceUrl,
    sourceVerification: 'verified_original',
    keywords: ['两仪', '阴阳', '交媾', '穴道'],
    school: 'yanggong',
    rule: {
      dimension: 'xue',
      condition: { type: 'feature_match', features: ['yin_yang_exchange'] },
      effect: { scoreDelta: 7, confidence: 0.85, aspect: '阴阳交媾成穴', recommendation: '阳来阴受阴来阳受，阴阳交媾方成穴道' },
      applicableTo: ['yin'],
    },
  },
  // ── 求四象 ──
  {
    id: 'ZFDZ_004',
    text: '四象者，脉、息、窟、突也。脉是晕间微有脊，乃少阴之象；息是晕间微有形，乃少阳之象；窟是晕间微有窝，乃太阴之象；突是晕间微有泡，乃太阳之象。各因其象而定穴法。',
    source,
    chapter: '求四象',
    sourceUrl,
    // 反校修正：原误作“窝钳乳突”（那是穴形四式），《葬法倒杖》四象实为脉息窟突，
    // 与类编排印本廖禹十六葬法“脉息窝突是生四象”互证（堪舆集成2 p11）。
    sourceVerification: 'paraphrased',
    keywords: ['四象', '脉', '息', '窟', '突'],
    school: 'yanggong',
  },
  // ── 倒杖十二法·顺杖 ──
  {
    id: 'ZFDZ_005',
    text: '脉缓中落用顺杖以正受，谓之撞。穴如龙势软活，脉情逶迤，不藉饶减。凑脉葬吞，阳来阴受，阴来阳提，直奔直送是也。',
    source,
    chapter: '倒杖十二法',
    sourceUrl,
    sourceVerification: 'verified_original',
    keywords: ['顺杖', '撞', '脉缓', '凑脉'],
    school: 'yanggong',
  },
  // ── 倒杖十二法·逆杖 ──
  {
    id: 'ZFDZ_006',
    text: '脉急中冲用逆杖，以旁求龙之倚穴，如龙势雄强，气脉急硬，饶减转跌。避煞葬吐，拂耳枕臂，挫急归缓，斜倚直倚是也。',
    source,
    chapter: '倒杖十二法',
    sourceUrl,
    sourceVerification: 'verified_original',
    keywords: ['逆杖', '倚穴', '脉急', '挫急'],
    school: 'yanggong',
  },
  // ── 倒杖十二法·缩杖 ──
  {
    id: 'ZFDZ_007',
    text: '脉甚急，就顶盖曰缩，有如柱剑之聚环头者，谓之降煞穴、坐煞穴、寒桶漏穴是也。如四山高峻环抱，本山低缠而脉短，打开百会凑紧盖，送拂顶斗脉葬之。',
    source,
    chapter: '倒杖十二法',
    sourceUrl,
    sourceVerification: 'verified_original',
    keywords: ['缩杖', '降煞', '坐煞', '百会'],
    school: 'yanggong',
  },
  // ── 倒杖十二法·离杖 ──
  {
    id: 'ZFDZ_008',
    text: '脉甚急就龙虚粘曰离，有如悬笔之垂珠滴者，谓之脱煞穴、抛穴、接穴、大阳影光穴，悬棺长鬣封是也。如龙雄势猛，卸落平洋，结成盘珠，铺毡展席。',
    source,
    chapter: '倒杖十二法',
    sourceUrl,
    sourceVerification: 'verified_original',
    keywords: ['离杖', '脱煞', '虚粘', '悬笔'],
    school: 'yanggong',
  },
  // ── 倒杖十二法·没杖 ──
  {
    id: 'ZFDZ_009',
    text: '形俯面饱用没杖。如肥乳顽金，气脉微茫，乘其所止，开金取水，阔理台道，端正沉葬，谓之葬煞穴。',
    source,
    chapter: '倒杖十二法',
    sourceUrl,
    sourceVerification: 'verified_original',
    keywords: ['没杖', '形俯', '面饱', '葬煞'],
    school: 'yanggong',
  },
  // ── 倒杖十二法·穿杖 ──
  {
    id: 'ZFDZ_010',
    text: '形仰口小用穿杖。如瘦体削木，气脉浅促，串其所来。取宛宛之中，凿孔穿入，侧撞斜插，横撞深插，谓之被煞穴。',
    source,
    chapter: '倒杖十二法',
    sourceUrl,
    sourceVerification: 'verified_original',
    keywords: ['穿杖', '形仰', '口小', '被煞'],
    school: 'yanggong',
  },
  // ── 倒杖十二法·斗杖 ──
  {
    id: 'ZFDZ_011',
    text: '山长横体用斗杖。如斗斧眼，然龙势延袤，借堂收纳，于后乐端正之中，前朝登对之所，贯腰架折，贴脊实倚，重插、深插，谓之驭煞。',
    source,
    chapter: '倒杖十二法',
    sourceUrl,
    sourceVerification: 'verified_original',
    keywords: ['斗杖', '横体', '驭煞', '贯腰'],
    school: 'yanggong',
  },
  // ── 倒杖十二法·截杖 ──
  {
    id: 'ZFDZ_012',
    text: '山长直体用截杖。如骑马脊，然气脉不住，直卸前去，于稍停弱缓之处，四证有情之所，求觅微窝，随脉骑截，依法造作，谓之栏煞。',
    source,
    chapter: '倒杖十二法',
    sourceUrl,
    sourceVerification: 'verified_original',
    keywords: ['截杖', '直体', '栏煞', '骑龙'],
    school: 'yanggong',
  },
  // ── 倒杖十二法·对杖 ──
  {
    id: 'ZFDZ_013',
    text: '上刚下柔，就刚柔交接处对脉中扦，故曰对。盖居高则峻急，处卑则微软，乃于高低相代之所，干湿暂判之间，平分缓急，刚柔相济，中正对撞，随势裁成。',
    source,
    chapter: '倒杖十二法',
    sourceUrl,
    sourceVerification: 'verified_original',
    keywords: ['对杖', '刚柔', '中扦', '平分'],
    school: 'yanggong',
  },
  // ── 倒杖十二法·缀杖 ──
  {
    id: 'ZFDZ_014',
    text: '势强脉急，就山麓低缓处顶脉实粘，故曰缀。当脉则大斗，脱脉则犯冷。乃于息气已脱之前，劲气既阑之后，稍离三尺，缓其悍急，使其冲和，谓之脱煞粘穴。',
    source,
    chapter: '倒杖十二法',
    sourceUrl,
    sourceVerification: 'verified_original',
    keywords: ['缀杖', '山麓', '实粘', '脱煞粘穴'],
    school: 'yanggong',
  },
  // ── 倒杖十二法·犯杖 ──
  {
    id: 'ZFDZ_015',
    text: '饶龙减虎，犯过脉中，如侵境相犯之犯，即弃死挨生，外趋堂气者是也，此多乳突结作。',
    source,
    chapter: '倒杖十二法',
    sourceUrl,
    sourceVerification: 'verified_original',
    keywords: ['犯杖', '饶龙减虎', '弃死挨生', '堂气'],
    school: 'yanggong',
  },
  // ── 倒杖十二法·顿杖（误法反例）──
  {
    id: 'ZFDZ_016',
    text: '顿杖者，来势本刚，落穴险峻，勉强斗杀直撞，以遭急射之凶，葬后人财耗散，不吉。诀曰：到头崎峻势还雄，凑脚当锋不免凶。时人不晓安因顿，养户无益应家穷。盖前十是法，顿犯二者非法：顿者顿于未止，犯者犯其死气，违乎生气之乘。',
    source,
    chapter: '倒杖十二法',
    sourceUrl,
    // 反校升级：据类编排印本（堪舆集成2 p109/p112）“前十是法，后二者非”，
    // 顿杖为误法反例而非正面作法，原 paraphrased 文本方向性错误，已改为原文口径。
    sourceVerification: 'verified_original',
    keywords: ['顿杖', '误法', '斗杀直撞', '人财耗散'],
    school: 'yanggong',
    rule: {
      dimension: 'xue',
      condition: { type: 'score_range', dimension: 'xue', max: 40 },
      effect: { scoreDelta: -3, confidence: 0.7, aspect: '顿犯之诫', recommendation: '来势刚急落穴险峻者切勿凑脚当锋勉强斗杀（顿杖之误），宜缩、离、缀诸法避急乘缓' },
      applicableTo: ['yin'],
    },
  },
  // ── 二十四砂葬法 ──
  {
    id: 'ZFDZ_017',
    text: '砂者，穴之侍卫也。二十四砂各有其形，各有其性，须因形就势，随性而葬。',
    source,
    chapter: '二十四砂葬法',
    sourceUrl,
    sourceVerification: 'paraphrased',
    keywords: ['二十四砂', '侍卫', '因形就势'],
    school: 'yanggong',
  },
  {
    id: 'ZFDZ_018',
    text: '要下砂逆关前案，特朝胎水，交结于前，大小横过锁断，作福必大。',
    source,
    chapter: '倒杖十二法',
    sourceUrl,
    sourceVerification: 'verified_original',
    keywords: ['下砂', '逆关', '胎水', '作福'],
    school: 'yanggong',
  },
  {
    id: 'ZFDZ_019',
    text: '要众山拱固，众水交结，明堂平正，四兽咸备，作福甚速。',
    source,
    chapter: '倒杖十二法',
    sourceUrl,
    sourceVerification: 'verified_original',
    keywords: ['众山', '众水', '明堂', '四兽'],
    school: 'yanggong',
  },
  {
    id: 'ZFDZ_020',
    text: '然不可以棺头正顶其气，恐气冲脑散。',
    source,
    chapter: '倒杖十二法',
    sourceUrl,
    sourceVerification: 'verified_original',
    keywords: ['棺头', '气冲', '脑散'],
    school: 'yanggong',
  },
  {
    id: 'ZFDZ_021',
    text: '要四兽全备，并不孤露，主后跌断复起，穴前明堂又有一泓真水者方结，否则粗气未脱，八风交吹。',
    source,
    chapter: '倒杖十二法',
    sourceUrl,
    sourceVerification: 'verified_original',
    keywords: ['四兽全备', '跌断复起', '八风'],
    school: 'yanggong',
  },
  {
    id: 'ZFDZ_022',
    text: '遥对来脉，垒土浮封，高大为坟，便知聚气须用客土堆成，要有微窝靥或草蛇灰线者方结。',
    source,
    chapter: '倒杖十二法',
    sourceUrl,
    sourceVerification: 'verified_original',
    keywords: ['来脉', '客土', '微窝', '草蛇灰线'],
    school: 'yanggong',
  },
  {
    id: 'ZFDZ_023',
    text: '要左右相登，并无凹陷，穴情明白，生气呈露方结，不然上泄下陡，难免土蚁之患。',
    source,
    chapter: '倒杖十二法',
    sourceUrl,
    sourceVerification: 'verified_original',
    keywords: ['左右相登', '穴情', '生气', '土蚁'],
    school: 'yanggong',
  },
  {
    id: 'ZFDZ_024',
    text: '要四兽皆低，并不凌压，真气滴落，众水有情方结，不然脱气尖脉，难免泥水之患。',
    source,
    chapter: '倒杖十二法',
    sourceUrl,
    sourceVerification: 'verified_original',
    keywords: ['四兽皆低', '真气', '泥水'],
    school: 'yanggong',
  },
  {
    id: 'ZFDZ_025',
    text: '却不可错认顽硬天罡以误人。却不可错认欹斜扫荡以误人。',
    source,
    chapter: '倒杖十二法',
    sourceUrl,
    sourceVerification: 'verified_original',
    keywords: ['顽硬天罡', '欹斜扫荡', '误人'],
    school: 'yanggong',
  },
  // ── 倒杖·开杖（类编排印本传本补录）──
  {
    id: 'ZFDZ_026',
    text: '凡开杖之法，脉势雄硬，上之则冲杀难当，下之则气散不结。别寻生气趋向何边，看左右相顾之水，收前后朝应之山，稍离来脉，此谓开杖。经云：直杀冲中，夺葬其旁。然止离二三尺，不可太脱脉也。倚左长先发，倚右小先发，侧受倚穴用开杖。',
    source,
    chapter: '倒杖十二法',
    sourceUrl,
    // 类编排印本（堪舆集成2 p111）传本十杖含开杖，现库原缺，此为补录。
    sourceVerification: 'verified_original',
    keywords: ['开杖', '直杀冲中', '夺葬其旁', '倚穴'],
    school: 'yanggong',
    rule: {
      dimension: 'xue',
      condition: { type: 'score_range', dimension: 'dragon', min: 65 },
      effect: { scoreDelta: 2, confidence: 0.7, aspect: '开杖避杀', recommendation: '脉势雄硬直冲者勿当锋正受，宜稍离来脉二三尺夺葬其旁，依砂水朝应定倚左倚右' },
      applicableTo: ['yin'],
    },
  },
];
