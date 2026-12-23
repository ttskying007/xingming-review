/**
 * 《堪舆经》 — 地仙蘭克智（深甫）著 心法四十九篇
 *
 * 雍正己酉会稽锺式林氏藏板（z-lib 影印 PDF，本地 OCR：补充资料_提取/堪輿經*.ocr.txt）。
 * 明靖难时人，隐居栎溪。全书上下二卷四十九篇附诗歌三百，纯峦头心法专著：
 * 以龙脉为本、峦头为体、砂水为用、情性证穴、生气为究，力辟天星卦例之说。
 * 独特体系：穴气五辨（煞杀和死生）、外气内气相应、脉阴气阳、知性捉脉、观情定穴、
 * 支垅之分、增补穴法（旧八法外增闪捶腰手头腕口角窝气等）、放棺乘内气、平洋水法、阳宅气局。
 * OCR 繁体讹字较多，条文经校对转写为简体，以 paraphrased 为主。
 */
import { FengshuiPassage } from './types';

const source = '堪舆经';

export const kanyuJingPassages: FengshuiPassage[] = [
  // ── 正宗第一：山川情性为本，辟天星卦例 ──
  {
    id: 'KYJ_001', text: '山川自有山川之生旺，贵贱自有贵贱之形体。要识龙脉为本、峦头为体、砂水为用，察情性、剥闪、俯仰、顺逆、生死、阴阳、急缓、动静、向背之理，方为堪舆正宗。', source, chapter: '正宗第一', sourceVerification: 'paraphrased', keywords: ['山川生旺', '峦头为体', '砂水为用', '情性向背'], school: 'luantou',
    rule: { dimension: 'overall', condition: { type: 'always' }, effect: { scoreDelta: 0, confidence: 0.85, aspect: '峦头正宗', recommendation: '以龙脉为本、峦头为体、砂水为用，察情性生死为堪舆正宗' }, applicableTo: ['yin', 'yang'] },
  },
  {
    id: 'KYJ_002', text: '邪师无知，不以山川情性气脉为本，专攻天星理气生旺之说，眩目惑心使人易习，罗经列于案上指龙指向，利口欺人，可哀可叹。不察形体而专恃方位者必误。', source, chapter: '正宗第一', sourceVerification: 'paraphrased', keywords: ['辟卦例', '专恃方位之弊', '情性气脉为本'], school: 'luantou',
  },
  // ── 真传第二：气化形生 ──
  {
    id: 'KYJ_003', text: '山川之性微妙难明，阴阳配偶、气化形生。内乘生气、荫骨之不朽，外接堂气、砂明水绕，四兽拱卫、水聚砂抱有向，方成真地。', source, chapter: '真传第二', sourceVerification: 'paraphrased', keywords: ['气化形生', '内乘生气', '外接堂气', '荫骨'], school: 'luantou',
    // B1499：外接堂气水聚砂抱——水聚 produced token 正向（泛赞语弱量）
    rule: { dimension: 'water', condition: { type: 'feature_match', features: ['water_gathering'] }, effect: { scoreDelta: 2, confidence: 0.7, aspect: '水聚砂抱', recommendation: '内乘生气荫骨之不朽，外接堂气砂明水绕，四兽拱卫水聚砂抱有向（堪舆经）' }, applicableTo: ['yin'] },
  },
  // ── 阴阳中和第四 ──
  {
    id: 'KYJ_004', text: '阴阳二气不离，阳变阴合、万物化生。乳者纯阴，不取其平反凑其急则误；窝者纯阳，不可不辨。有八分阳二分阴之脉，有二分阳八分阴之脉，阴多者取阳、阳多者就阴，裁穴以为急务。', source, chapter: '阴阳中和第四', sourceVerification: 'paraphrased', keywords: ['阴阳中和', '乳取平', '窝辨急缓', '阴来阳受'], school: 'luantou',
    rule: { dimension: 'xue', condition: { type: 'keyword_present', keywords: ['阴阳中和', '阴来阳受', '阳来阴受'] }, effect: { scoreDelta: 5, confidence: 0.7, aspect: '穴取中和', recommendation: '阴多取阳、阳多就阴，穴贵阴阳中和' }, applicableTo: ['yin'] },
  },
  {
    id: 'KYJ_005', text: '纯阳为死脉，要借阴堆；纯阴为孤脉，须得阳窝。阳来须要受胎，阴若来时阳内裁。变阳看合、就阳觅窝，便可穴之。', source, chapter: '阴阳中和第四', sourceVerification: 'paraphrased', keywords: ['纯阳死脉', '纯阴孤脉', '借阴觅窝'], school: 'luantou',
  },
  {
    id: 'KYJ_006', text: '阳气原来地下升，下头生上是真形，或窝或仰分消息，前缩后迎有重轻。阴气自天而降、脉浮阴敛之中造化深藏，穴中如乳、春光包硬。', source, chapter: '阴阳中和第四', sourceVerification: 'paraphrased', keywords: ['阳升阴降', '窝仰消息', '前缩后迎'], school: 'luantou',
  },
  // ── 有神第五：无形无影察性 ──
  {
    id: 'KYJ_007', text: '至妙无形，无形至妙。山本有形，剥落平洋至于无形；或高田平地隐隐如影，穿田渡水则为无影。无影无形、变化动静，须察其性、观其止聚，非道眼不能识。', source, chapter: '有神第五', sourceVerification: 'paraphrased', keywords: ['平洋无形', '穿田渡水', '察性识止'], school: 'luantou',
    // B1514：山剥落平洋高田平地隐隐如影——平洋地 produced token 正向
    rule: { dimension: 'xue', condition: { type: 'feature_match', features: ['flat_terrain'] }, effect: { scoreDelta: 2, confidence: 0.7, aspect: '平洋无影', recommendation: '山本有形，剥落平洋至于无形；高田平地隐隐如影，穿田渡水则为无影（堪舆经）' }, applicableTo: ['yin'] },
  },
  // ── 剥换第六 ──
  {
    id: 'KYJ_008', text: '看龙须辨剥换与奇特：剥换者粗出细、细出粗；奇特者大中出小、小中出大。龙不断则不真，不伏则不起，到底起要成星。落峡分开个字，起峡两手相迎，一剥一换，蜂腰鹤膝须明。', source, chapter: '剥换第六', sourceVerification: 'paraphrased', keywords: ['剥换', '粗出细', '蜂腰鹤膝', '个字分开'], school: 'luantou',
    rule: { dimension: 'dragon', condition: { type: 'feature_match', features: ['dragon_transformation'] }, effect: { scoreDelta: 6, confidence: 0.8, aspect: '龙经剥换', recommendation: '龙经剥换脱粗成细、过峡蜂腰鹤膝分明为真龙' }, applicableTo: ['yin'] },
  },
  {
    id: 'KYJ_009', text: '剥换如人换衣裳、如蝉退壳蚕退筐：或从大山剥下低小，或从高峰剥下平洋，退卸剥换方成美质。凡九节乱杂之中却有一条真者，若是真时不怕断。', source, chapter: '剥换第六', sourceVerification: 'paraphrased', keywords: ['蝉退壳', '退卸剥换', '真龙不怕断'], school: 'luantou',
    // B1499：退卸剥换方成美质——剥换 produced token 正向
    rule: { dimension: 'dragon', condition: { type: 'feature_match', features: ['dragon_peeling'] }, effect: { scoreDelta: 3, confidence: 0.7, aspect: '退卸剥换', recommendation: '剥换如人换衣裳如蝉退壳蚕退筐：或从大山剥下低小或从高峰剥下平洋，退卸剥换方成美质（堪舆经）' }, applicableTo: ['yin'] },
  },
  // ── 交锁第七：相水 ──
  {
    id: 'KYJ_010', text: '相水之法，平洋与山谷不同：山谷以交为上，平洋以锁为佳。交则气之不走，锁则城门紧闭。交锁为真龙之住结，水聚山围方为大地。', source, chapter: '相水交锁第七', sourceVerification: 'paraphrased', keywords: ['相水交锁', '山谷取交', '平洋取锁', '城门'], school: 'luantou',
    rule: { dimension: 'water', condition: { type: 'feature_match', features: ['water_gate_locked'] }, effect: { scoreDelta: 7, confidence: 0.85, aspect: '水口交锁', recommendation: '水口交锁紧闭、城门有关拦为真龙住结' }, applicableTo: ['yin', 'yang'] },
  },
  // ── 龙分贵贱第二十八 ──
  {
    id: 'KYJ_011', text: '贵龙者：迢望而气旺，直视而神清，出五星之端巧，列贵峰之与相，或隐或显、形容古怪，收八方之拱伏，纳诸水之交会，产英灵而不替。贱龙者：势如拖絮、骨肉粗浮、精神枯燥，五星不明、不起不伏、无性无情。', source, chapter: '龙分贵贱第二十八', sourceVerification: 'paraphrased', keywords: ['贵龙气旺神清', '贱龙拖絮', '八方拱伏'], school: 'luantou',
    rule: { dimension: 'dragon', condition: { type: 'feature_match', features: ['dragon_noble_spirit'] }, effect: { scoreDelta: 7, confidence: 0.8, aspect: '龙贵神清', recommendation: '迢望气旺、直视神清、五星端巧为贵龙' }, applicableTo: ['yin'] },
  },
  {
    id: 'KYJ_012', text: '恶龙劙脊猛露如狮，带甲麒麟头角狰狞，误下者绝人丁。病龙身上瘦伶仃，过峡风吹水劫，来脉破碎无生气，到头空有贵人形。死龙颓然不动，硬直之中无活踪，万里到头无断续，儿孙下后便遭凶。', source, chapter: '龙格歌', sourceVerification: 'paraphrased', keywords: ['恶龙带甲', '病龙风吹水劫', '死龙硬直'], school: 'luantou',
  },
  {
    id: 'KYJ_013', text: '生龙出脉似腾蛇，罗列奇峰四面遮，好穴何须观手足，自然藤蔓见荣华。间强龙若冲天似马奔，一起一伏如捧笏，排衙列杖出三公。肥满行龙如金如玉似体解，到头水聚圆峰密，万顷千仓富极深。', source, chapter: '龙格歌', sourceVerification: 'paraphrased', keywords: ['生龙腾蛇', '强龙捧笏', '肥龙水聚'], school: 'luantou',
    // B1514：生龙出脉一起一伏如捧笏——龙脉起伏 produced token 正向
    rule: { dimension: 'dragon', condition: { type: 'feature_match', features: ['dragon_undulating'] }, effect: { scoreDelta: 2, confidence: 0.7, aspect: '一起一伏', recommendation: '生龙出脉似腾蛇，奇峰四面遮；强龙冲天似马奔，一起一伏如捧笏（堪舆经）' }, applicableTo: ['yin'] },
  },
  // ── 观气五辨 ──
  {
    id: 'KYJ_014', text: '凡龙到头必出生气为穴。气者有五：有煞气、有杀气、有和气、有死气、有生气。煞气者外象刚急之形；杀气者开茔伤人之气，不可开凿；和气者温润亲人；死气与生气者切宜辨明。', source, chapter: '观气五辨', sourceVerification: 'paraphrased', keywords: ['穴气五辨', '煞气杀气', '和气', '生死气'], school: 'luantou',
    rule: { dimension: 'xue', condition: { type: 'keyword_present', keywords: ['生气', '辨气'] }, effect: { scoreDelta: 4, confidence: 0.65, aspect: '五气之辨', recommendation: '到头之气分煞杀和死生五种，惟乘生气可穴' }, applicableTo: ['yin'] },
  },
  {
    id: 'KYJ_015', text: '弦活而仰者为生，弦硬而覆者为死。生者自然嫩活圆肥，死者臃肿蠢燥覆突。古云：外气活动内气始生，外死绝则内气亦灭，必观其外而知其内。', source, chapter: '观气五辨', sourceVerification: 'paraphrased', keywords: ['弦仰为生', '弦覆为死', '外气知内'], school: 'luantou',
  },
  {
    id: 'KYJ_016', text: '穴中之气大小阔狭长短深浅，皆从外面可观：土皮肥润阔一丈，则内气亦一丈；润阔二丈，则内气亦二丈。外气之现，有隐隐微露如龟蛇戴泥之状，有肥嫩露出似螺吐肉之形，有铺毡拖褥流动如水股之貌。', source, chapter: '观气外象', sourceVerification: 'paraphrased', keywords: ['土皮肥润', '外气度内气', '铺毡拖褥', '螺吐肉'], school: 'luantou',
  },
  {
    id: 'KYJ_017', text: '气之现又有不一：穴上现者则顶，穴中现者则肉，穴下现者则唇，穴左右现者则穴中之证佐，穴后现者则毯。若四处不露，难以裁穴。生气乃穴之正，据其生、弃其死。', source, chapter: '观气外象', sourceVerification: 'paraphrased', keywords: ['气现五位', '顶肉唇毯', '证佐裁穴'], school: 'luantou',
  },
  {
    id: 'KYJ_018', text: '龙旺不若脉旺，脉旺不若气旺。脉多隐、气多现；脉属阴、气属阳。脉无阳不旺，气无阴不现。有脉现而气不现者，当观其生死；有气现而脉不现者，须察其明暗。此为山川之精，钟人之急务。', source, chapter: '脉阴气阳', sourceVerification: 'paraphrased', keywords: ['气旺为上', '脉阴气阳', '明暗生死'], school: 'luantou',
  },
  // ── 知性第二十六 ──
  {
    id: 'KYJ_019', text: '性禀乎天，形生乎地，刚柔美恶皆现于形。性本无形，形随性发：龙无性不成势，穴无性不结，砂无性不拱。其性仰则穴仰取，其性俯则俯取，随性取砂、随穴合水。', source, chapter: '知性第二十六', sourceVerification: 'paraphrased', keywords: ['知性捉脉', '形随性发', '随性取穴'], school: 'luantou',
  },
  {
    id: 'KYJ_020', text: '刚而无柔不育，柔而无刚不生；不可太刚，刚而无柔则燥；不可太柔，柔而无刚则弱。能刚能柔其性自现。刚取阳、柔取阴，俯仰之间性情自见。', source, chapter: '知性第二十六', sourceVerification: 'paraphrased', keywords: ['刚柔相济', '刚取阳柔取阴'], school: 'luantou',
  },
  // ── 观情第二十七 ──
  {
    id: 'KYJ_021', text: '情者穴之证佐也：归左则左，归右则右，聚上则高，垂下则低，砂水向抱、穴随而取。情分则行，情聚则止；情奔则走，情抱则结。有形而无情则假，无形而有情犹真。', source, chapter: '观情第二十七', sourceVerification: 'paraphrased', keywords: ['观情定穴', '情聚则止', '情抱则结'], school: 'luantou',
    rule: { dimension: 'xue', condition: { type: 'feature_match', features: ['sand_water_embrace'] }, effect: { scoreDelta: 6, confidence: 0.8, aspect: '情聚证穴', recommendation: '砂水向抱有情处为穴之证佐，情聚则气止' }, applicableTo: ['yin'] },
  },
  {
    id: 'KYJ_022', text: '龙贵穴的在于情、性、气、脉四者：气乃树之荣，脉为人身之枢机。山川一派千枝万叶，皆源于脉；情通万物之性。四者兼察，龙穴自明。', source, chapter: '观情第二十七', sourceVerification: 'paraphrased', keywords: ['情性气脉', '四者兼察', '脉为枢机'], school: 'luantou',
  },
  // ── 穴明真假第二十九 ──
  {
    id: 'KYJ_023', text: '落脉清微为真穴，乘生气为的。莫贪于对顶之中，休扦拥肿懒坦之所；旁开皆为真的，兴顶多是虚花。出脉贵个字分明，结穴当求界水圆中心。', source, chapter: '真假第二十九', sourceVerification: 'paraphrased', keywords: ['落脉清微', '对顶虚花', '个字分明'], school: 'luantou',
  },
  {
    id: 'KYJ_024', text: '假穴之情：穴虽端正脉不明，界水直流无分合，明堂不聚向前倾，两砂虽抱头归外，中乳无阳穴不成，左缺右空非吉地，朝山斜侧不相应。', source, chapter: '真假第二十九', sourceVerification: 'paraphrased', keywords: ['假穴七忌', '界水直流', '明堂前倾', '两砂头外'], school: 'luantou',
    rule: { dimension: 'xue', condition: { type: 'feature_match', features: ['mingtang_tilted', 'water_straight_out'] }, effect: { scoreDelta: -7, confidence: 0.8, aspect: '假穴之象', recommendation: '界水直流、明堂前倾、砂头外归者为假穴' }, applicableTo: ['yin'] },
  },
  {
    id: 'KYJ_025', text: '形体美而不贵者，多为落脉之粗；砂水全而不真者，皆由孤阴无气。有分无合者可寻，有合无分者难扦。毯褥铺展、浪花滚月，隐而不露者多是阳中就阴，平中之突最堪扦。', source, chapter: '真假第二十九', sourceVerification: 'paraphrased', keywords: ['分合辨真', '毯褥浪花', '平中之突'], school: 'luantou',
  },
  // ── 垅支之分第三十 ──
  {
    id: 'KYJ_026', text: '垅龙与支龙不同：垅龙接脉，支龙接气；垅龙剥换，薄中取厚；支龙迤逦，厚中取薄。垅龙大山也，得峡东之气乳出贵坛；支龙平洋小山也，得阳气旺而生。', source, chapter: '垅支第三十', sourceVerification: 'paraphrased', keywords: ['垅接脉', '支接气', '垅支之分'], school: 'luantou',
  },
  {
    id: 'KYJ_027', text: '支中观气，垅中观脉：支龙有气可裁，不避风、不忌凹、不拘巅头；垅龙须避风藏聚。支龙阴极生阳者多为阳宅，阳极成阴者多为贵地。', source, chapter: '垅支第三十', sourceVerification: 'paraphrased', keywords: ['支中观气', '垅中观脉', '支不避风'], school: 'luantou',
  },
  // ── 穴法第三十一：增补穴法 ──
  {
    id: 'KYJ_028', text: '乳中之穴：缓则盖、急则粘、直则倚、平则撞，此古之四法。其意不备，增以离、闪、捶、腰、手、头、腕、口、角、窝、气诸法：斜侧而来曰闪，乳上立高杆曰捶，气乘脉止曰气穴。穴有万状，必随脉而止、明气而受。', source, chapter: '穴法第三十一', sourceVerification: 'paraphrased', keywords: ['盖粘倚撞', '增补穴法', '闪捶腰腕', '随脉明气'], school: 'luantou',
  },
  {
    id: 'KYJ_029', text: '斩穴骑龙葬在中，两山夹拱不通风，须将棺椁乘生气，生气如无绝后踪。横天财穴用高垄，莫嫌斜结在中腰，只求真脉乘生气，粗突无生枉自劳。', source, chapter: '穴法第三十一', sourceVerification: 'paraphrased', keywords: ['骑龙斩关', '天财横穴', '乘生气'], school: 'luantou',
  },
  // ── 放棺第三十二 ──
  {
    id: 'KYJ_030', text: '放棺贵乘内气，立向全在堂局。放棺如树之接汁，分毫之不可开、分毫之不可离：开则伤骨，离则脱气。可斜而不可倚，可横而不可偏。', source, chapter: '放棺第三十二', sourceVerification: 'paraphrased', keywords: ['放棺乘内气', '如树接汁', '可斜不可倚'], school: 'luantou',
  },
  {
    id: 'KYJ_031', text: '脉来急直须斜放，免冲其气有伤棺；大凡多横放以截生气，但不可偏倚，偏则失脉。缓生急死，须凑明阳；缓加吞吐，看浮沉而下；浅深顺逆，逆来顺放。', source, chapter: '放棺第三十二', sourceVerification: 'paraphrased', keywords: ['急脉斜放', '横放截气', '吞吐浮沉'], school: 'luantou',
  },
  // ── 穴情第十五：窝钳乳突气五字 ──
  {
    id: 'KYJ_032', text: '旧有一百二十之穴，千变万化难以枚举，总不出窝、钳、乳、突、气五字而已。窝者不独金星之窝，凡下圆中平皆是；窝口有八般：鹅口、燕雀口、蟹口、虎口；乳则中生嫩枝，突则穴发之越气，气则形现之生气。高低大小皆要穴情稳的。', source, chapter: '穴情第十五', sourceVerification: 'paraphrased', keywords: ['窝钳乳突气', '五字穴情', '窝口八般'], school: 'luantou',
  },
  // ── 平洋第四十七 ──
  {
    id: 'KYJ_033', text: '一到平原以水为脉、以水为护：平洋本无脉而脉从水现，龙随水行、砂依水抱、脉从水止。曲直生死吉凶，尽在乎水。', source, chapter: '平洋第四十七', sourceVerification: 'paraphrased', keywords: ['平洋水为脉', '龙随水行', '脉从水止'], school: 'luantou',
    rule: { dimension: 'water', condition: { type: 'feature_match', features: ['flatland_water_dragon'] }, effect: { scoreDelta: 6, confidence: 0.8, aspect: '平洋水龙', recommendation: '平洋以水为脉，龙随水行、砂依水抱' }, applicableTo: ['yin', 'yang'] },
  },
  {
    id: 'KYJ_034', text: '大聚则府郡，小聚则市村。龙无水不峡，气无水不收；一峡一收，气象万千。水大龙亦大，水小龙亦小；大者须防散，小者又怕狭。水贵曲而不贵直，贵聚而不贵散。', source, chapter: '平洋第四十七', sourceVerification: 'paraphrased', keywords: ['大聚府郡', '水贵曲聚', '一峡一收'], school: 'luantou',
  },
  {
    id: 'KYJ_035', text: '一水之澄曲处可求，三水之流合处所贵，四水之聚公侯所出。贵者龙气之清，富者水神之厚。长子之荣定源左畔之流长，中男之福须源堂水之停蓄，季子兴家聚归右畔。', source, chapter: '平洋第四十七', sourceVerification: 'paraphrased', keywords: ['四水聚公侯', '左中右应房分', '水神厚富'], school: 'luantou',
  },
  // ── 界水第四十六 ──
  {
    id: 'KYJ_036', text: '龙脉直至：小界则本身之受穴所止，大江则来脉自尽。古云：龙过千江不过一堂。未见水而止则脉自止，若见水而止则脉自尽。大抵龙为主、水为用：大干龙大江大水相送，小干龙小江小水相随；龙大水小者为用，龙小水大者为殃。', source, chapter: '界水第四十六', sourceVerification: 'paraphrased', keywords: ['大江界脉', '龙过千江', '龙水相配'], school: 'luantou',
  },
  // ── 阳宅第四十八 ──
  {
    id: 'KYJ_037', text: '阳宅以龙气为本，次观砂水为用。气局两全乃为福地：有局而无气者人丁不旺，有气而无局者财禄不长。干龙尽为州府，支龙尽作市村；气大亦大、气小亦小。久远不衰者为龙气之长，财禄不绝者得水口之关。', source, chapter: '阳宅第四十八', sourceVerification: 'paraphrased', keywords: ['阳宅龙气为本', '气局两全', '干尽州府支作市村'], school: '阳宅派',
    rule: { dimension: 'overall', condition: { type: 'feature_match', features: ['yang_qi_ju_complete'] }, effect: { scoreDelta: 6, confidence: 0.75, aspect: '气局两全', recommendation: '阳宅须龙气与堂局兼备：无气则丁衰，无局则财薄' }, applicableTo: ['yang'] },
  },
  {
    id: 'KYJ_038', text: '阳宅喜气旺而低藏，宜水深而环聚；要以气胜宅，不可以宅胜气，宅胜则火宅难安。有虎无龙者出寡，有龙无虎者孤翁；先败于下砂不收之乡，继损于风寒无蔽之处。', source, chapter: '阳宅第四十八', sourceVerification: 'paraphrased', keywords: ['气胜宅', '龙虎缺应', '下砂不收'], school: '阳宅派',
  },
  {
    id: 'KYJ_039', text: '前塘伤人财：塘于后屋之立凶，塘于前屋之难存；在左莫住左，在右莫住右；小而藏者祸轻，环而活者无妨。来脉休穿井，塘财散人离不可当；穿井须防穿界水，井在明堂不利，非寡母即孤郎。', source, chapter: '阳宅第四十八', sourceVerification: 'paraphrased', keywords: ['前塘之忌', '穿井防界水', '井在明堂'], school: '阳宅派',
    rule: { dimension: 'overall', condition: { type: 'feature_match', features: ['pond_front_close'] }, effect: { scoreDelta: -5, confidence: 0.7, aspect: '塘居不当', recommendation: '塘紧迫前后皆非宜，小而藏者祸轻、环而活者无妨' }, applicableTo: ['yang'] },
  },
  {
    id: 'KYJ_040', text: '起屋三间并五间，两进廊厢福无边；一间无助二间凶，四间成对不相容。后面楼房要胜前，若然低下福难延；丁字楼房极不宜。青龙头畔起高楼，闭塞逼压使人愁；白虎若楼如此起，一家儿女尽皆休。前厅后堂须相称，左廊右舍忌参差。', source, chapter: '阳宅第四十八', sourceVerification: 'paraphrased', keywords: ['间数吉凶', '后楼胜前', '丁字楼房', '龙虎高楼'], school: '阳宅派',
  },
  // ── 择日第四十九 ──
  {
    id: 'KYJ_041', text: '山川为万古之根本，年月乃近日之吉凶。年月吉凶取用得宜：众吉一凶，得五行七政相制而不能为害。年月有可信而不可信者、有可从而不可从者，不可拘执百二十家神煞之说而失好日。', source, chapter: '择日第四十九', sourceVerification: 'paraphrased', keywords: ['山川为本年月为用', '众吉制一凶', '不拘神煞'], school: 'zonghe',
  },
  {
    id: 'KYJ_042', text: '取日当以太阳、贵人、禄马为主，年克月克次之。选日之法：或得太阳，或得贵人，或得禄马，或以相生相旺，天干地支皆能有力便为好日。杨公止收二十四家年月为用，全在多通融活变，五行生旺休囚、纳音贵禄取吉而已。', source, chapter: '择日第四十九', sourceVerification: 'paraphrased', keywords: ['太阳贵人禄马', '选日活变', '杨公年月'], school: 'zonghe',
  },
];
