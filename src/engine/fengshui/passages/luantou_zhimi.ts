/**
 * 《峦头指迷》八卷 — （清）尹光忠（真夫）删改汇参，何廷珊（玉册）注解
 *
 * 清同治七年成书，民国十五年（1926）奉天关东印书馆排印本。
 * 全书按八卦分八部：乾部删改撼龙经（九星龙格）、坎部疑龙经、
 * 艮部龙法总论（形象背面/干枝/祖宗/过峡/枝脚）、震部入首龙格（十六格/三落三受）、
 * 巽部穴法星格（廖公九星/穴星九变/窝钳乳突）、离部穴砂水断法（六要/证穴/明堂/水法）、
 * 坤部催官挨星、兑部名墓图记。
 * 本地扫描 OCR 后逐条校对（补充资料_提取/峦头指迷*.ocr.txt）。
 * 繁体竖排 OCR 讹字极多，校对稿以 paraphrased 为主，
 * 撼龙经、疑龙经通行原句及流传极广之断语标 verified_original。
 */
import { FengshuiPassage } from './types';

const source = '峦头指迷';

export const luantouZhimiPassages: FengshuiPassage[] = [
  // ── 总论：峦头理气体用 ──
  {
    id: 'LTZM_001', text: '峦头为地理之体，理气为地理之用。有体无用，犹人有百般之志、无运而不能自达；有用无体，犹马有千里之程、无人而不能独往。二者不相悖而相需。', source, chapter: '何序·体用论', sourceVerification: 'paraphrased', keywords: ['峦头', '理气', '体用', '相需'], school: 'luantou',
    rule: { dimension: 'overall', condition: { type: 'always' }, effect: { scoreDelta: 0, confidence: 0.75, aspect: '峦理并重', recommendation: '峦头为体理气为用，形势与方位之法须相互参证' }, applicableTo: ['yin', 'yang'] },
  },
  // ── 乾部：九星龙格 ──
  {
    id: 'LTZM_002', text: '凡龙离祖出身，第一星名曰应星，与粘穴之星相应。观出身第一星，即可预知结穴之星体。', source, chapter: '乾部·九星龙格', sourceVerification: 'paraphrased', keywords: ['应星', '出身第一星', '穴星相应'], school: 'luantou',
  },
  {
    id: 'LTZM_003', text: '贪狼作穴生乳头，巨门作穴窝中求，武曲作穴钗钳觅，禄廉梳齿犁鐴头，文曲穴来坪里作，破军作穴似戈矛，辅星正穴燕巢仰。', source, chapter: '乾部·九星作穴', sourceVerification: 'verified_original', keywords: ['九星作穴', '贪狼乳头', '巨门窝', '武曲钗钳'], school: 'luantou',
  },
  {
    id: 'LTZM_004', text: '贪狼顿笋如初生，尖圆秀丽者贵。若面前崩破带石，为破面贪狼，反主凶祸。', source, chapter: '乾部·贪狼', sourceVerification: 'paraphrased', keywords: ['贪狼', '顿笋', '破面', '尖圆秀丽'], school: 'luantou',
  },
  {
    id: 'LTZM_005', text: '廉贞多作祖山，高尖耸峙如龙楼宝殿，高尖是楼，平顶是殿。大地龙脉多从廉贞发祖，脱卸剥换而后结穴。', source, chapter: '乾部·廉贞', sourceVerification: 'paraphrased', keywords: ['廉贞', '龙楼宝殿', '发祖', '剥换'], school: 'luantou',
  },
  {
    id: 'LTZM_006', text: '禄存虽属四凶星，然三吉行龙要禄存张牙布爪作栏护。凶星护从得宜，反成贵格。', source, chapter: '乾部·禄存', sourceVerification: 'paraphrased', keywords: ['禄存', '四凶星', '栏护', '护从'], school: 'luantou',
  },
  {
    id: 'LTZM_007', text: '右弼无正形，平洋大地皆右弼所生。脱尽煞气，隐脉入平田而结穴者最吉。', source, chapter: '乾部·右弼', sourceVerification: 'paraphrased', keywords: ['右弼', '无正形', '平洋', '脱煞'], school: 'luantou',
    // B1505：右弼平洋脱煞隐脉入平田结穴最吉——平地 produced token 正向
    rule: { dimension: 'xue', condition: { type: 'feature_match', features: ['flat_terrain'] }, effect: { scoreDelta: 2, confidence: 0.7, aspect: '隐脉平田', recommendation: '右弼无正形平洋大地皆右弼所生：脱尽煞气隐脉入平田而结穴者最吉（峦头指迷）' }, applicableTo: ['yin'] },
  },
  {
    id: 'LTZM_008', text: '横龙穴后若无鬼，此是空亡绝气地。横结之穴须有鬼星撑托，鬼宜短不宜长，长则盗泄穴气。', source, chapter: '乾部·鬼星', sourceVerification: 'verified_original', keywords: ['横龙', '鬼星', '空亡绝气', '撑托'], school: 'luantou',
  },
  {
    id: 'LTZM_009', text: '水口若有百重锁，定有王侯居此间。水口之山愈重叠关锁，内局愈尊贵。', source, chapter: '乾部·水口', sourceVerification: 'verified_original', keywords: ['水口', '百重锁', '王侯', '关锁'], school: 'luantou',
    rule: { dimension: 'water', condition: { type: 'feature_match', features: ['water_gate_locked', 'multi_layer_lock'] }, effect: { scoreDelta: 4, confidence: 0.75, aspect: '水口重锁', recommendation: '水口重重关锁为大贵之征' }, applicableTo: ['yin', 'yang'] },
  },
  {
    id: 'LTZM_010', text: '罗星镇守水口为贵，或为巨石或为土墩居水口正中。罗星在罗城之外为吉，在罗城之内反为凶。', source, chapter: '乾部·罗星', sourceVerification: 'paraphrased', keywords: ['罗星', '水口', '罗城外吉', '罗城内凶'], school: 'luantou',
    // B1497：罗星镇守水口为贵——水口守卫 derived token 正向（罗城内反凶为反例）
    rule: { dimension: 'water', condition: { type: 'feature_match', features: ['guarded_water_mouth'] }, effect: { scoreDelta: 3, confidence: 0.7, aspect: '罗星镇水口', recommendation: '罗星镇守水口为贵：或为巨石或为土墩居水口正中，在罗城之外为吉在罗城之内反为凶（峦头指迷）' }, applicableTo: ['yin'] },
  },
  {
    id: 'LTZM_011', text: '水口之山以华表、北辰、日月捍门为尊，禽兽狮象巍居水口者贵。华表居水口出翰林卿相。', source, chapter: '离部·水口砂', sourceVerification: 'paraphrased', keywords: ['华表', '北辰', '日月捍门', '狮象'], school: 'luantou',
  },
  // ── 坎部：平洋龙 ──
  {
    id: 'LTZM_012', text: '凡到平洋莫问踪，只看水绕是真龙。高一寸为山，低一寸为水。平洋一突最为奇。', source, chapter: '坎部·平洋', sourceVerification: 'verified_original', keywords: ['平洋', '水绕真龙', '高一寸为山', '一突为奇'], school: 'luantou',
    rule: { dimension: 'dragon', condition: { type: 'feature_match', features: ['flat_terrain', 'subtle_mound'] }, effect: { scoreDelta: 4, confidence: 0.75, aspect: '平洋突穴', recommendation: '平洋以水绕为龙，微突之处即是奇穴' }, applicableTo: ['yin'] },
  },
  // ── 艮部：形象·背面·干枝·祖宗 ──
  {
    id: 'LTZM_013', text: '阳气形圆是窝钳，阴气形直是乳突。阳龙来则阴受穴，阴龙来则阳受穴。脉来有脊形如覆掌，入穴处有圆窝，是阴来阳受。', source, chapter: '艮部·阴阳形象', sourceVerification: 'paraphrased', keywords: ['阴阳形象', '窝钳', '乳突', '阴来阳受'], school: 'luantou',
    rule: { dimension: 'xue', condition: { type: 'feature_match', features: ['yin_yang_exchange'] }, effect: { scoreDelta: 4, confidence: 0.75, aspect: '阴阳互受', recommendation: '来脉与穴形阴阳互换（阴来阳受、阳来阴受）为化生之正' }, applicableTo: ['yin'] },
  },
  {
    id: 'LTZM_014', text: '登山相地当先观其背面。面在何处，粘穴即在何处。面必平坦光净、手脚抱向内；背必陡峻凶恶、手脚反扯向外。', source, chapter: '艮部·形势背面', sourceVerification: 'paraphrased', keywords: ['背面', '面平坦光净', '背陡峻', '手脚内抱'], school: 'luantou',
  },
  {
    id: 'LTZM_015', text: '大干龙行度千百里，有大江大河夹送；小干龙有大溪小河夹送二三百里；枝龙则数十里数里而止。龙大局亦大，龙小局亦小。', source, chapter: '艮部·干枝', sourceVerification: 'paraphrased', keywords: ['大干龙', '小干龙', '枝龙', '江河夹送'], school: 'luantou',
  },
  {
    id: 'LTZM_016', text: '太祖如龙楼宝殿，少祖近穴而尊，父母乃入首后高大之山。寻龙者当以少祖为主，以入首为准。', source, chapter: '艮部·祖宗父母', sourceVerification: 'paraphrased', keywords: ['太祖', '少祖', '父母山', '入首为准'], school: 'luantou',
  },
  {
    id: 'LTZM_017', text: '真龙出身即脱卸开帐，脉从帐中穿心而出，过峡护送周密，重重剥换，枝脚节节均匀。假龙出身臃肿，虽有帐幕而脉不穿心。', source, chapter: '艮部·龙分真假', sourceVerification: 'paraphrased', keywords: ['真龙', '开帐穿心', '剥换', '假龙臃肿'], school: 'luantou',
    rule: { dimension: 'dragon', condition: { type: 'feature_match', features: ['curtain_piercing_center'] }, effect: { scoreDelta: 4, confidence: 0.75, aspect: '开帐穿心', recommendation: '龙脉开帐穿心、剥换均匀为真龙之证' }, applicableTo: ['yin'] },
  },
  {
    id: 'LTZM_018', text: '过峡最喜蜂腰鹤膝。峡高者穴亦高，峡低者穴亦低；峡短而直者穴必近，长而倾者穴必远。正峡要个字送，横峡要有护。', source, chapter: '艮部·过峡', sourceVerification: 'paraphrased', keywords: ['过峡', '蜂腰鹤膝', '峡高穴高', '个字送'], school: 'luantou',
    rule: { dimension: 'dragon', condition: { type: 'feature_match', features: ['wasp_waist_pass'] }, effect: { scoreDelta: 4, confidence: 0.75, aspect: '峡证穴情', recommendation: '过峡如蜂腰鹤膝有迎送，且峡之高低远近可预证穴位' }, applicableTo: ['yin'] },
  },
  {
    id: 'LTZM_019', text: '枝脚以梧桐枝为上格，左右对节均匀；兼枝长短交互而齐收为次格；杨柳枝有边无边为贱格，左边缺主长房绝，右边缺主小房绝。', source, chapter: '艮部·枝脚', sourceVerification: 'paraphrased', keywords: ['梧桐枝', '兼枝', '杨柳枝', '有边无边'], school: 'luantou',
    rule: { dimension: 'dragon', condition: { type: 'feature_match', features: ['one_sided_branches'] }, effect: { scoreDelta: -4, confidence: 0.75, aspect: '枝脚偏枯', recommendation: '龙身枝脚有边无边如杨柳枝为贱格，主偏房衰绝' }, applicableTo: ['yin'] },
  },
  {
    id: 'LTZM_020', text: '望势寻局：如环堵之山大势重叠稠密处无局，惟一处宽平豁然开朗，此密中取疏，乃是真局。', source, chapter: '艮部·望势寻局', sourceVerification: 'paraphrased', keywords: ['望势寻局', '密中取疏', '豁然开朗'], school: 'luantou',
    rule: { dimension: 'overall', condition: { type: 'feature_match', features: ['open_amid_dense'] }, effect: { scoreDelta: 4, confidence: 0.7, aspect: '密中取疏', recommendation: '重山稠密中独得宽平开朗之处方是真局' }, applicableTo: ['yin', 'yang'] },
  },
  // ── 震部：入首·十六龙格·三落三受 ──
  {
    id: 'LTZM_021', text: '千里来龙，惟重入首。入首一节论初代，二三节论二三代。入首若真，虽远龙稍差亦可发福；入首既假，纵来龙贵美亦属虚花。', source, chapter: '震部·论龙入首', sourceVerification: 'paraphrased', keywords: ['千里来龙', '入首', '论代', '虚花'], school: 'luantou',
    rule: { dimension: 'dragon', condition: { type: 'feature_match', features: ['entry_node_true'] }, effect: { scoreDelta: 4, confidence: 0.75, aspect: '入首为重', recommendation: '入首一节最关吉凶，入首真而有力方论其余' }, applicableTo: ['yin'] },
  },
  {
    id: 'LTZM_022', text: '生龙起伏摆折而多变，强龙形似马奔而有力，顺龙枝脚抱向前，进龙节节高起，此四格皆吉龙。', source, chapter: '震部·十六龙格', sourceVerification: 'paraphrased', keywords: ['生龙', '强龙', '顺龙', '进龙'], school: 'luantou',
    rule: { dimension: 'dragon', condition: { type: 'feature_match', features: ['dragon_lively_undulating'] }, effect: { scoreDelta: 4, confidence: 0.75, aspect: '生强顺进', recommendation: '龙格生动起伏、枝脚顺抱、节节高进为吉龙' }, applicableTo: ['yin'] },
  },
  {
    id: 'LTZM_023', text: '死龙形同死鳝直硬无变，弱龙懒坦臃瘦，逆龙枝脚反扯，退龙头高尾弱，病龙破碎，劫龙分劈多而牵扯，杀龙身瘦带刀，孤龙无枝无护，此皆凶龙不结。', source, chapter: '震部·十六龙格', sourceVerification: 'paraphrased', keywords: ['死龙', '逆龙', '劫龙', '杀龙', '孤龙'], school: 'luantou',
    rule: { dimension: 'dragon', condition: { type: 'feature_match', features: ['dragon_stiff_dead'] }, effect: { scoreDelta: -4, confidence: 0.75, aspect: '凶龙十格', recommendation: '龙身死硬破碎、反扯分劈、孤露带杀者不结真穴' }, applicableTo: ['yin'] },
  },
  {
    id: 'LTZM_024', text: '龙穴有三落：初落者离祖未远而结，发越近而易衰；中落者行度中间而结，力量中平；末落者龙尽气钟，力量最全。', source, chapter: '震部·龙穴三落', sourceVerification: 'paraphrased', keywords: ['三落', '初落', '中落', '末落'], school: 'luantou',
  },
  {
    id: 'LTZM_025', text: '龙穴有三受：正受者正脉尽处结穴，力量最专；分受者大龙分枝而结，力量次之；旁受者旁脉偷结，力量又次之。', source, chapter: '震部·龙穴三受', sourceVerification: 'paraphrased', keywords: ['三受', '正受', '分受', '旁受'], school: 'luantou',
  },
  {
    id: 'LTZM_026', text: '八贵龙者：三台、玉尺、天梯、芦鞭、之玄、飞蛾、蝴蝶、贯珠，皆行度活动秀丽之格。惟剑脊龙硬直如剑脊，为凶格，扦之伤人败家。', source, chapter: '震部·八贵龙', sourceVerification: 'paraphrased', keywords: ['八贵龙', '三台', '芦鞭', '贯珠', '剑脊龙'], school: 'luantou',
    rule: { dimension: 'dragon', condition: { type: 'feature_match', features: ['sword_ridge_dragon'] }, effect: { scoreDelta: -4, confidence: 0.75, aspect: '剑脊凶龙', recommendation: '龙身硬直如剑脊为凶格，不可扦穴' }, applicableTo: ['yin'] },
  },
  // ── 巽部：穴星九变·窝钳乳突 ──
  {
    id: 'LTZM_027', text: '廖公九星穴法：太阳、太阴、金水、紫气、天财为吉星；天罡、孤曜、燥火、扫荡为凶星。凶星非剥换成吉体不可下穴。', source, chapter: '巽部·廖公九星', sourceVerification: 'paraphrased', keywords: ['廖公九星', '太阳太阴', '天罡孤曜', '燥火扫荡'], school: 'luantou',
  },
  {
    id: 'LTZM_028', text: '穴星有九变：正体、开口、悬乳、弓脚、双臂、单股、侧脑、没骨、平面。每星皆具九变，识变方能识穴。', source, chapter: '巽部·穴星九变', sourceVerification: 'paraphrased', keywords: ['穴星九变', '正体', '开口', '悬乳', '平面'], school: 'luantou',
  },
  {
    id: 'LTZM_029', text: '金星不开口，神仙难下手。穴星须开口吐唇，化出窝钳乳突之形，方有真穴可扦。', source, chapter: '巽部·开口', sourceVerification: 'verified_original', keywords: ['金星不开口', '开口吐唇', '窝钳乳突'], school: 'luantou',
    rule: { dimension: 'xue', condition: { type: 'feature_match', features: ['star_body_no_opening'] }, effect: { scoreDelta: -4, confidence: 0.75, aspect: '穴星不开口', recommendation: '穴星浑然不开口无化生之形，不可强扦' }, applicableTo: ['yin'] },
  },
  {
    id: 'LTZM_030', text: '窝穴要弦棱圆满，切忌淋头水；下要唇毡兜起，须防倾泻。窝中微有突泡者为窝中之乳，尤真。', source, chapter: '巽部·窝穴', sourceVerification: 'paraphrased', keywords: ['窝穴', '弦棱圆满', '淋头', '唇毡'], school: 'luantou',
    rule: { dimension: 'xue', condition: { type: 'feature_match', features: ['wo_xue_rim_complete'] }, effect: { scoreDelta: 4, confidence: 0.75, aspect: '窝穴弦棱', recommendation: '窝穴弦棱圆满、唇毡兜起为真，忌淋头倾泻' }, applicableTo: ['yin'] },
  },
  {
    id: 'LTZM_031', text: '乳穴务要两砂交抱、近案关拦。乳头孤露无遮、八风交吹者不可下。', source, chapter: '巽部·乳穴', sourceVerification: 'paraphrased', keywords: ['乳穴', '两砂交抱', '近案关拦', '孤露'], school: 'luantou',
    rule: { dimension: 'xue', condition: { type: 'feature_match', features: ['ru_xue_exposed'] }, effect: { scoreDelta: -4, confidence: 0.75, aspect: '乳穴孤露', recommendation: '乳穴无两砂交抱近案关拦则孤露受风，不可下' }, applicableTo: ['yin'] },
  },
  {
    id: 'LTZM_032', text: '突穴在高山要突中有窝，在平地要窝中有突。平洋得一突，兼得水绕，最为奇贵。', source, chapter: '巽部·突穴', sourceVerification: 'paraphrased', keywords: ['突穴', '突中有窝', '窝中有突', '平洋一突'], school: 'luantou',
    // B1500：平洋得一突兼得水绕最为奇贵——水缠护 produced token 正向
    rule: { dimension: 'water', condition: { type: 'feature_match', features: ['water_wrapping'] }, effect: { scoreDelta: 3, confidence: 0.7, aspect: '突兼水绕', recommendation: '突穴在高山要突中有窝在平地要窝中有突：平洋得一突兼得水绕最为奇贵（峦头指迷）' }, applicableTo: ['yin'] },
  },
  {
    id: 'LTZM_033', text: '不入星格者：覆箕、黛裙、铁背、仰箕之类，星体破碎顽懒无化生脑，皆不结穴之山。', source, chapter: '巽部·不入星格', sourceVerification: 'paraphrased', keywords: ['不入星格', '覆箕', '铁背', '顽懒'], school: 'luantou',
    rule: { dimension: 'xue', condition: { type: 'feature_match', features: ['star_body_degenerate'] }, effect: { scoreDelta: -4, confidence: 0.75, aspect: '不入星格', recommendation: '山体如覆箕铁背顽懒破碎者不入星格，不结穴' }, applicableTo: ['yin'] },
  },
  // ── 离部：穴法切要·证穴·明堂·砂水 ──
  {
    id: 'LTZM_034', text: '穴法切要：高一尺则犯罡，低一尺则脱气；偏左一尺水蚁侵右，偏右一尺水蚁侵左。上下左右不可有失，一毫之差千里之失。', source, chapter: '离部·穴法切要', sourceVerification: 'paraphrased', keywords: ['穴法切要', '犯罡', '脱气', '毫厘千里'], school: 'luantou',
    rule: { dimension: 'xue', condition: { type: 'always' }, effect: { scoreDelta: 0, confidence: 0.75, aspect: '裁穴精微', recommendation: '定穴高低左右须精准，高犯罡低脱气偏则水蚁侵棺' }, applicableTo: ['yin'] },
  },
  {
    id: 'LTZM_035', text: '真穴必有太极圆晕，晕上分水弦棱微起，晕下合水气脉界断。远看有形，近看无迹。穴中胎息孕育，乘气宜就毬檐之下。', source, chapter: '离部·太极晕', sourceVerification: 'paraphrased', keywords: ['太极晕', '分合水', '胎息', '毬檐'], school: 'luantou',
  },
  {
    id: 'LTZM_036', text: '郭公四证穴法：乘金、相水、穴土、印木。上有化生圆满为乘金，两旁界水上分下合为相水，穴居正中为穴土，两旁蝉翼牛角砂为印木。', source, chapter: '离部·四证穴', sourceVerification: 'paraphrased', keywords: ['乘金', '相水', '穴土', '印木'], school: 'luantou',
    // B1505：郭公四证穴法界水上分下合——水聚 produced token 正向
    rule: { dimension: 'water', condition: { type: 'feature_match', features: ['water_gathering'] }, effect: { scoreDelta: 2, confidence: 0.7, aspect: '相水证穴', recommendation: '郭公四证穴法乘金相水穴土印木：两旁界水上分下合为相水（峦头指迷）' }, applicableTo: ['yin'] },
  },
  {
    id: 'LTZM_037', text: '穴有生气，土色必贵：红黄滋润为吉，坚凝温润如切玉、似石非石乃为佳穴。若土散如沙、湿烂成泥、青黑寒冷者，决主有水蚁，不可下。', source, chapter: '离部·土色', sourceVerification: 'paraphrased', keywords: ['土色', '红黄温润', '似石非石', '青黑寒冷'], school: 'luantou',
    rule: { dimension: 'xue', condition: { type: 'feature_match', features: ['soil_loose_wet'] }, effect: { scoreDelta: -4, confidence: 0.75, aspect: '土色凶征', recommendation: '穴土散沙湿泥青黑无生气者主水蚁侵棺' }, applicableTo: ['yin'] },
  },
  {
    id: 'LTZM_038', text: '贴身之砂有蝉翼牛角：短直薄小形似蝉翼者护乳穴，弯环抱转形似牛角者护窝穴。穴旁小水有虾须、蟹眼、金鱼、人中四格，上分下合所以聚生气。', source, chapter: '离部·衬身砂水', sourceVerification: 'paraphrased', keywords: ['蝉翼砂', '牛角砂', '虾须蟹眼', '金鱼水'], school: 'luantou',
    // B1500：蝉翼牛角弯环抱转护穴——砂情环抱 produced token 正向
    rule: { dimension: 'sand', condition: { type: 'feature_match', features: ['enclosed_feeling'] }, effect: { scoreDelta: 2, confidence: 0.7, aspect: '蝉翼牛角', recommendation: '贴身之砂有蝉翼牛角：形似蝉翼者护乳穴弯环抱转形似牛角者护窝穴（峦头指迷）' }, applicableTo: ['yin'] },
  },
  {
    id: 'LTZM_039', text: '龙虎以先到者为生、后到者为死，弯抱者为生、直硬者为死，细嫩低小者为生、粗顽高大者为死。龙左来生气归右宜挨右，龙右来生气归左宜挨左。', source, chapter: '离部·龙虎', sourceVerification: 'paraphrased', keywords: ['龙虎生死', '弯抱', '挨生弃死'], school: 'luantou',
    rule: { dimension: 'sand', condition: { type: 'feature_match', features: ['arms_stiff_coarse'] }, effect: { scoreDelta: -4, confidence: 0.75, aspect: '龙虎死硬', recommendation: '龙虎直硬粗顽为死砂，扦穴当挨生弃死' }, applicableTo: ['yin'] },
  },
  {
    id: 'LTZM_040', text: '龙有情长者主发一四七房，虎有情短者主发三六九房，案山特秀者主发二五八房。左无龙要水缠左宫，右无虎要水抱右畔。', source, chapter: '离部·龙虎断', sourceVerification: 'paraphrased', keywords: ['龙虎房分', '案山', '水缠代砂'], school: 'luantou',
  },
  {
    id: 'LTZM_041', text: '案者穴前近而低小之山，秀丽横列、不逼不压，高宜齐眉低则应心。伸手摸着案，税契千万贯。案近则元辰不泄，邀朝千重不若眠弓一案。', source, chapter: '离部·案山', sourceVerification: 'verified_original', keywords: ['案山', '齐眉应心', '眠弓案', '摸着案'], school: 'luantou',
    rule: { dimension: 'sand', condition: { type: 'feature_match', features: ['table_hill_close_embrace'] }, effect: { scoreDelta: 4, confidence: 0.75, aspect: '眠弓近案', recommendation: '穴前近案如眠弓、高齐眉低应心为聚财贵征' }, applicableTo: ['yin', 'yang'] },
  },
  {
    id: 'LTZM_042', text: '朝者穴前远而高大之山，最要端正尖秀、与我相对如宾主相见、毫无偏倚，谓之特朝。朝案无情总是偏，穴必不真。', source, chapter: '离部·朝山', sourceVerification: 'paraphrased', keywords: ['朝山', '特朝', '宾主相见', '朝案无情'], school: 'luantou',
  },
  {
    id: 'LTZM_043', text: '大地之水有三分三合：穴上分水至毬下交会为第一合，名小明堂，仅容人侧卧；龙虎嘴前交会为第二合，名中明堂；面案内外聚会为第三合，名大明堂。内堂宜紧聚，外堂宜开朗。', source, chapter: '离部·明堂', sourceVerification: 'paraphrased', keywords: ['三分三合', '小明堂', '中明堂', '大明堂'], school: 'luantou',
    rule: { dimension: 'xue', condition: { type: 'feature_match', features: ['triple_convergence_clear'] }, effect: { scoreDelta: 4, confidence: 0.75, aspect: '三分三合', recommendation: '穴场三分三合层次分明、内紧外宽为真结' }, applicableTo: ['yin'] },
  },
  {
    id: 'LTZM_044', text: '明堂方广可容万马者贵，明堂平坦切忌倾泻。明堂如锅底，富贵世无比。穴低堂近当代即发，穴高堂远初代不利。', source, chapter: '离部·明堂吉凶', sourceVerification: 'paraphrased', keywords: ['明堂方广', '锅底', '倾泻', '堂近速发'], school: 'luantou',
    // B1497：明堂方广可容万马——明堂 present produced token 正向（倾泻为反例）
    rule: { dimension: 'xue', condition: { type: 'feature_match', features: ['mingtang_present'] }, effect: { scoreDelta: 3, confidence: 0.7, aspect: '明堂方广', recommendation: '明堂方广可容万马者贵明堂平坦切忌倾泻：明堂如锅底富贵世无比（峦头指迷）' }, applicableTo: ['yin'] },
  },
  {
    id: 'LTZM_045', text: '龙者水之君，气者水之母。水交合则龙气住，水飞走则龙气散，水融注则龙气聚。来水宜屈曲开天门，去水宜窄狭闭地户。', source, chapter: '离部·水法', sourceVerification: 'paraphrased', keywords: ['水交合', '天门开', '地户闭', '龙气聚散'], school: 'luantou',
    rule: { dimension: 'water', condition: { type: 'feature_match', features: ['heaven_gate_open_earth_door_closed'] }, effect: { scoreDelta: 4, confidence: 0.75, aspect: '天门地户', recommendation: '来水屈曲宽展、去水窄狭关闭为聚气之法' }, applicableTo: ['yin', 'yang'] },
  },
  {
    id: 'LTZM_046', text: '凡龙顺水而来，穴必逆水而粘，方有力有势。水声潺潺如鸣佩环者贵，悲泣呜咽、急流激湍者凶。', source, chapter: '离部·水法', sourceVerification: 'paraphrased', keywords: ['逆水粘穴', '水声', '鸣佩环', '悲泣'], school: 'luantou',
    rule: { dimension: 'water', condition: { type: 'feature_match', features: ['reverse_water_receiving'] }, effect: { scoreDelta: 4, confidence: 0.75, aspect: '逆水有力', recommendation: '顺水龙须逆水结穴收拦，方有力量' }, applicableTo: ['yin'] },
  },
  {
    id: 'LTZM_047', text: '欲知结穴稳不稳，下砂重重逆水奔。看地如何富，下砂重重转；看地如何贫，下砂顺水奔。', source, chapter: '离部·下砂', sourceVerification: 'verified_original', keywords: ['下砂', '逆水奔', '重重转', '顺水贫'], school: 'luantou',
    rule: { dimension: 'sand', condition: { type: 'feature_match', features: ['lower_sand_reverse_lock'] }, effect: { scoreDelta: 4, confidence: 0.75, aspect: '下砂逆收', recommendation: '下砂重重逆水收拦主富，顺水而奔主贫' }, applicableTo: ['yin', 'yang'] },
  },
  {
    id: 'LTZM_048', text: '凡大地砂水案堂之外，四面山环周密无缺，如罗围如城垣，故曰罗城。城上星峰方圆如仓库者主富，尖耸如剑印文笔者主贵。', source, chapter: '离部·罗城', sourceVerification: 'paraphrased', keywords: ['罗城', '周密无缺', '仓库主富', '文笔主贵'], school: 'luantou',
    rule: { dimension: 'sand', condition: { type: 'feature_match', features: ['outer_city_wall_complete'] }, effect: { scoreDelta: 4, confidence: 0.75, aspect: '罗城周密', recommendation: '外围罗城四面周密无缺为大地之证' }, applicableTo: ['yin'] },
  },
  {
    id: 'LTZM_049', text: '两山相夹一条空槽，谓之凹洞风，此风最烈，横直射穴主绝嗣，决主翻棺覆椁。平原无风，山谷有风；高处风散，低处风聚，惟忌凹射。', source, chapter: '离部·风', sourceVerification: 'paraphrased', keywords: ['凹洞风', '空槽射穴', '翻棺覆椁', '绝嗣'], school: 'luantou',
    rule: { dimension: 'sand', condition: { type: 'feature_match', features: ['concave_wind_gap'] }, effect: { scoreDelta: -4, confidence: 0.75, aspect: '凹风射穴', recommendation: '两山夹空槽凹风直射穴场为大凶，主绝嗣' }, applicableTo: ['yin'] },
  },
  {
    id: 'LTZM_050', text: '混沌初开，天倾西北地陷东南，天地造化原无全功，故地理生成亦无全美。山川有小节之疵，不减真龙厚福。破伤缺陷者宜培之使平满，目力之巧、工力之具，趋全避缺，增高益下。', source, chapter: '离部·地无全美', sourceVerification: 'paraphrased', keywords: ['地无全美', '小节之疵', '裁剪培补', '趋全避缺'], school: 'luantou',
    rule: { dimension: 'overall', condition: { type: 'always' }, effect: { scoreDelta: 0, confidence: 0.75, aspect: '裁成补救', recommendation: '地无全美，小疵可以人工培补裁剪趋全避缺' }, applicableTo: ['yin', 'yang'] },
  },
  {
    id: 'LTZM_051', text: '葬有三不发：一穴有失，二立向有差，三年月日时不利。地吉葬凶与弃尸同，地吉而葬多凶者终无一发。', source, chapter: '离部·三不发', sourceVerification: 'paraphrased', keywords: ['三不发', '穴失', '向差', '课凶'], school: 'luantou',
  },
  {
    id: 'LTZM_052', text: '龙真穴的，怪穴何容疑。有窝不葬窝内陡跌，有钳不葬钳中直硬，有乳不葬乳头粗肿，有突不葬突无分合。怪穴须凭龙真穴的为据，不可徒以形怪而弃。', source, chapter: '离部·怪穴', sourceVerification: 'paraphrased', keywords: ['怪穴', '龙真穴的', '窝钳乳突病忌'], school: 'luantou',
  },
  {
    id: 'LTZM_053', text: '阳基形势与阴地理同，但穴场宜开阔，龙虎如手足向内，前空不缺为上。门宜正向，向正则气顺。惟要穴低近水，明堂宽聚，外阳开旷，水源长大。', source, chapter: '离部·阳基切要', sourceVerification: 'paraphrased', keywords: ['阳基', '穴场开阔', '门正气顺', '明堂宽聚'], school: 'luantou',
    rule: { dimension: 'overall', condition: { type: 'feature_match', features: ['yang_site_open_front'] }, effect: { scoreDelta: 4, confidence: 0.75, aspect: '阳基开阳', recommendation: '阳宅基址宜开阔近水、门向端正、明堂宽聚' }, applicableTo: ['yang'] },
  },
  // ── 坤部：催官乘气 ──
  {
    id: 'LTZM_054', text: '凡龙脉入穴有正有偏，扦穴必须在八尺之内左右加减一二分，使正气贯入棺中。挨加得当，坐穴乘气，方为催官之本。', source, chapter: '坤部·乘气挨加', sourceVerification: 'paraphrased', keywords: ['乘气', '挨加', '正气入棺', '催官'], school: 'luantou',
  },
  {
    id: 'LTZM_055', text: '相穴六要：一要星头已明露粘穴情形，二要生气脉出仔细看，三要明堂容人卧不倾泻，四要两砂龙虎有情抱穴，五要水城弯抱有情，六要四应端正不空缺。', source, chapter: '离部·相穴六要歌', sourceVerification: 'paraphrased', keywords: ['相穴六要', '星头', '生气脉', '四应'], school: 'luantou',
    rule: { dimension: 'xue', condition: { type: 'score_range', dimension: 'xue', min: 70 }, effect: { scoreDelta: 4, confidence: 0.75, aspect: '六要俱备', recommendation: '星体明、脉气真、堂正、砂抱、水弯、四应全为六要俱备' }, applicableTo: ['yin'] },
  },
];
