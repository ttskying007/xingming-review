/**
 * 《堪舆说原》 — 清·新安清泉方氏 著
 *
 * 嘉靖丙辰孙孟序刊本（z-lib 影印 PDF，本地 OCR：补充资料_提取/堪輿说原*.ocr.txt）。
 * 全书以"原XX"体例逐题溯源：原气感应、原二十四龙阴阳、原分金、原耳受腰受脑受、
 * 原青龙白虎、原过峡、原葬法（盖粘倚撞架空反插八法）、原金井浅深、原放水法、
 * 原藏风得水、原堂气、原封固、原龙状、原龙穴砂水四篇、原太阳制煞。
 * 立论平实，力破方位迷信（青龙白虎不可拘泥辨尤精），峦头理气并重。
 * OCR 繁体讹字较多，条文经校对转写为简体（以 paraphrased 为主），
 * 其转引之葬经/青囊经通行原句标 verified_original。
 */
import { FengshuiPassage } from './types';

const source = '堪舆说原';

export const kanyuShuoyuanPassages: FengshuiPassage[] = [
  // ── 总纲：峦头兼理气 ──
  {
    id: 'KYSY_001', text: '先之峦头以识山川性情之所止聚，继之理气以辨其真伪。龙不真则穴不正，穴不正则必无福也。峦头为体，理气为用，二者不可偏废。', source, chapter: '原峦头兼理气', sourceVerification: 'paraphrased', keywords: ['峦头为体', '理气为用', '龙真穴正', '体用兼备'], school: 'zonghe',
    rule: { dimension: 'overall', condition: { type: 'always' }, effect: { scoreDelta: 0, confidence: 0.9, aspect: '峦头理气并重', recommendation: '先以峦头审山川止聚，再以理气辨真伪，勿专执一端' }, applicableTo: ['yin', 'yang'] },
  },
  {
    id: 'KYSY_002', text: '专执理气而不顾峦头者，譬如庸将用兵，徒讲阵法而不察地利，必败之道也。方位果吉而山川性情不聚，葬之无益。', source, chapter: '堪舆说原叙', sourceVerification: 'paraphrased', keywords: ['专执理气之弊', '山川性情', '地利为先'], school: 'zonghe',
  },
  // ── 原气感应 ──
  {
    id: 'KYSY_003', text: '葬经曰：天光下临，地德上载。星吉则天吉，天吉则地吉，地吉则人吉，一气相感之理也。将枯骨藏之于吉地之中，以应合善星照临，此葬法之本。', source, chapter: '原气感应', sourceVerification: 'verified_original', keywords: ['天光下临', '地德上载', '一气相感', '葬经'], school: 'luantou',
  },
  {
    id: 'KYSY_004', text: '今人以地理为一事、天文为一事，但求合其地而不求合乎天，此所以葬百而无一应者也。富贵之家所葬之地未必尽佳而反富贵者，是暗合乎天也。', source, chapter: '原天文地理相通', sourceVerification: 'paraphrased', keywords: ['天文地理相通', '暗合乎天', '葬百无一应'], school: 'zonghe',
  },
  // ── 原二十四龙阴阳 ──
  {
    id: 'KYSY_005', text: '二十四方分十二阴龙十二阳龙：壬子癸寅甲乙辰坤申乾戌午皆生数而为阳；艮震兑巽四卦与丙丁庚辛巳亥丑未皆成数而为阴。阳龙当作阳向以应之，阴龙当作阴向。', source, chapter: '原二十四龙阴阳', sourceVerification: 'paraphrased', keywords: ['二十四龙', '十二阴龙', '十二阳龙', '阴阳配向'], school: 'liqi',
    rule: { dimension: 'facing', condition: { type: 'keyword_present', keywords: ['阴龙', '阳龙', '龙向配合'] }, effect: { scoreDelta: 4, confidence: 0.65, aspect: '阴阳龙配向', recommendation: '阳龙作阳向、阴龙作阴向，龙向阴阳相应' }, applicableTo: ['yin'] },
  },
  {
    id: 'KYSY_006', text: '青囊经曰：阴阳相见，福禄永祯。阴龙而作阳向谓之错，阳龙而作阴向谓之差。孤阳不生，独阴不成，阴中有阳、阳中含阴，阴阳配合方为造化之妙。', source, chapter: '原二十四龙阴阳', sourceVerification: 'verified_original', keywords: ['阴阳相见', '福禄永祯', '孤阳不生', '独阴不成'], school: 'liqi',
  },
  // ── 原分金 ──
  {
    id: 'KYSY_007', text: '书云：得金不得卦，漫劳开垦；得卦不得金，虚用功夫。金卦两全，方可穴耳。承龙定穴之后须以分金致其用，体用一原，乃可葬也。', source, chapter: '原分金', sourceVerification: 'verified_original', keywords: ['分金', '得金得卦', '体用一原', '穴向分金'], school: 'liqi',
  },
  {
    id: 'KYSY_008', text: '用分金之妙：龙善穴弱者宜用分金生旺以扶之；穴龙值生旺者宜用胎养以敛之；煞气大露、形强气毅者宜用坐甲空亡以避之。分金之用不可毫厘差错，否则房分不均。', source, chapter: '原分金', sourceVerification: 'paraphrased', keywords: ['分金生旺', '胎养', '坐甲空亡', '房分不均'], school: 'liqi',
    rule: { dimension: 'facing', condition: { type: 'keyword_present', keywords: ['煞气', '形煞外露'] }, effect: { scoreDelta: 0, confidence: 0.6, aspect: '分金避煞', recommendation: '煞气大露者以分金空亡避之，龙弱者以分金生旺扶之' }, applicableTo: ['yin'] },
  },
  // ── 原耳受腰受脑受 ──
  {
    id: 'KYSY_009', text: '经曰：气冲脑散，生新凶而消已福。葬地之法不可直来而直受，当以耳受、腰受乘其生气。如卯龙入首而作酉向，是酉金克卯木，直受冲克，是谓气冲脑散。', source, chapter: '原耳受腰受脑受', sourceVerification: 'verified_original', keywords: ['气冲脑散', '直来直受', '耳受腰受', '葬经'], school: 'luantou',
    rule: { dimension: 'xue', condition: { type: 'keyword_present', keywords: ['直来直受', '顶脉直葬'] }, effect: { scoreDelta: -6, confidence: 0.75, aspect: '气冲脑散', recommendation: '来脉直冲不可正顶直受，当侧受乘气' }, applicableTo: ['yin'] },
  },
  {
    id: 'KYSY_010', text: '耳受之法：如卯龙而作庚向，是左耳乘棺；作辛向是右耳乘棺。隔一二位为耳，隔四五位为腰。龙正者穴以斜受，龙斜者穴以正受；气旋左来则右受，气旋右来则左受。', source, chapter: '原耳受腰受脑受', sourceVerification: 'paraphrased', keywords: ['耳受', '腰受', '左耳乘棺', '正斜互受'], school: 'luantou',
  },
  {
    id: 'KYSY_011', text: '耳受腰受之法不可拘为一定之死法，要观龙虎砂水户开在何方而取向定穴，在乎人心之巧目力之妙，以神会之耳。', source, chapter: '原耳受腰受脑受', sourceVerification: 'paraphrased', keywords: ['不可拘泥', '因形取向', '神而明之'], school: 'luantou',
  },
  // ── 原青龙白虎（破迷信辨） ──
  {
    id: 'KYSY_012', text: '青龙白虎乃左右护砂之名，取象于天官四宿，不可拘泥其名而必求其物。东向、西向、北向之地，有龙无虎可也，有虎无龙亦可也。', source, chapter: '原青龙白虎', sourceVerification: 'paraphrased', keywords: ['青龙白虎', '护砂之名', '不可拘泥'], school: 'luantou',
  },
  {
    id: 'KYSY_013', text: '北方大地平洋广衍数百里，龙虎安在哉？未见其长幼皆凶也。郭氏葬经惟以得水藏风为要，未尝以龙虎一言为拘。龙虎有缺而堂气藏聚者，仍为吉地。', source, chapter: '原青龙白虎', sourceVerification: 'paraphrased', keywords: ['平洋无龙虎', '得水藏风为要', '郭璞葬经'], school: 'luantou',
    rule: { dimension: 'sand', condition: { type: 'keyword_present', keywords: ['平洋', '无龙虎砂'] }, effect: { scoreDelta: 0, confidence: 0.7, aspect: '平洋不拘龙虎', recommendation: '平洋之地以得水为要，龙虎砂缺不必为凶' }, applicableTo: ['yin', 'yang'] },
  },
  // ── 原过峡 ──
  {
    id: 'KYSY_014', text: '峡有蜂腰鹤膝之状则龙气束聚而地大，有懒蛇死鳝之状则龙气散漫而地小，观峡可卜地之大小。峡贵有迎有送、两旁有护以藏风，风吹峡断则气伤。', source, chapter: '原过峡', sourceVerification: 'paraphrased', keywords: ['过峡', '蜂腰鹤膝', '懒蛇死鳝', '迎送护峡'], school: 'luantou',
    rule: { dimension: 'dragon', condition: { type: 'feature_match', features: ['bee_waist_crane_knee'] }, effect: { scoreDelta: 6, confidence: 0.8, aspect: '峡束气聚', recommendation: '过峡如蜂腰鹤膝且有迎送护卫者，龙气束聚地必大' }, applicableTo: ['yin'] },
  },
  {
    id: 'KYSY_015', text: '过峡有六式：阳遇、阴遇、左出、右出、回顾、中抽。峡中之情状与穴中之应验相通，峡正则穴正，峡偏则穴偏，峡穴同应。', source, chapter: '原过峡', sourceVerification: 'paraphrased', keywords: ['过峡六式', '峡穴同应', '峡正穴正'], school: 'luantou',
    // B1497：过峡六式峡正则穴正——过峡紧固 derived token 正向
    rule: { dimension: 'dragon', condition: { type: 'feature_match', features: ['guoxia_tight'] }, effect: { scoreDelta: 3, confidence: 0.7, aspect: '峡正穴正', recommendation: '过峡有六式：阳遇阴遇左右出回顾中抽。峡中之情状与穴中之应验相通，峡正则穴正峡偏则穴偏（堪舆说原）' }, applicableTo: ['yin'] },
  },
  // ── 原葬法：真伪行落四类 ──
  {
    id: 'KYSY_016', text: '葬法有四：真行真落者，龙真穴真，葬法虽差亦发福；伪行真落者，于畜龙尽处乳头取穴；真行伪落者，当于未落处留真舍伪；伪行伪落者，花假之地决不可葬。', source, chapter: '原葬法', sourceVerification: 'paraphrased', keywords: ['真行真落', '伪行真落', '真行伪落', '花假之地'], school: 'luantou',
    rule: { dimension: 'xue', condition: { type: 'keyword_present', keywords: ['花假', '假穴'] }, effect: { scoreDelta: -8, confidence: 0.8, aspect: '花假不葬', recommendation: '伪行伪落之花假地，形似而气非，决不可葬' }, applicableTo: ['yin'] },
  },
  // ── 盖粘倚撞架空反插八法 ──
  {
    id: 'KYSY_017', text: '盖法：气脉上浮者用之。穴结山巅，如帽之覆首，葬其巅以盖乘之。须龙虎高衡、周围拱卫不露风，方可用盖，否则八风吹穴反致祸。', source, chapter: '原葬法·盖', sourceVerification: 'paraphrased', keywords: ['盖法', '天穴', '气脉上浮', '藏风为要'], school: 'luantou',
    rule: { dimension: 'xue', condition: { type: 'feature_match', features: ['peak_xue', 'sheltered_from_wind'] }, effect: { scoreDelta: 4, confidence: 0.65, aspect: '盖法天穴', recommendation: '气浮结顶之穴用盖法，必须四围高护不露风' }, applicableTo: ['yin'] },
  },
  {
    id: 'KYSY_018', text: '粘法：气脉下沉者用之。生气坠于山麓，如粘之着物，葬其麓以粘乘之。脉急而下者缓其气，就低接脉，不可贪高失脉。', source, chapter: '原葬法·粘', sourceVerification: 'paraphrased', keywords: ['粘法', '气脉下沉', '葬麓接脉', '脉急就缓'], school: 'luantou',
  },
  {
    id: 'KYSY_019', text: '倚法：气脉不中不正者用之。脉偏左则倚左，脉偏右则倚右，葬于两角，须辨左右角之吉凶而倚其吉。', source, chapter: '原葬法·倚', sourceVerification: 'paraphrased', keywords: ['倚法', '脉偏侧受', '左倚右倚'], school: 'luantou',
  },
  {
    id: 'KYSY_020', text: '撞法：气脉中聚者用之，扦腰凸乳头之中。撞有明暗：明撞就凸而扦；暗撞者气藏于内，开面潜攻入山二三尺以就其气。', source, chapter: '原葬法·撞', sourceVerification: 'paraphrased', keywords: ['撞法', '气脉中聚', '明撞暗撞', '开面潜攻'], school: 'luantou',
  },
  {
    id: 'KYSY_021', text: '架法：本身无案而架龙虎之案，朝案外之秀峰。穴前虽虚，得龙虎交固、外秀当朝，亦成造化。', source, chapter: '原葬法·架', sourceVerification: 'paraphrased', keywords: ['架法', '架龙虎之案', '外秀当朝'], school: 'luantou',
  },
  {
    id: 'KYSY_022', text: '空法：左右山尖利不得位，避其锋而朝空立向。文天祥祖地即合此式：两旁尖射不可对，向空处反得其吉。', source, chapter: '原葬法·空', sourceVerification: 'paraphrased', keywords: ['空法', '尖砂避锋', '朝空立向', '文天祥祖地'], school: 'luantou',
    rule: { dimension: 'facing', condition: { type: 'keyword_present', keywords: ['尖射', '尖砂冲穴'] }, effect: { scoreDelta: 0, confidence: 0.6, aspect: '避煞朝空', recommendation: '左右尖砂不得位者，避其锋芒改朝空旷之方' }, applicableTo: ['yin'] },
  },
  {
    id: 'KYSY_023', text: '反法：回龙顾祖之穴。小枝回头反顾其祖山，或左反或右反，翻身逆结，以祖山为朝。', source, chapter: '原葬法·反', sourceVerification: 'paraphrased', keywords: ['反法', '回龙顾祖', '翻身逆结'], school: 'luantou',
  },
  {
    id: 'KYSY_024', text: '插法：接花接木之肘外穴。气从旁出，穴结肘外，时人不识以为脱脉，不知肘外乃吉气所聚，插而乘之。', source, chapter: '原葬法·插', sourceVerification: 'paraphrased', keywords: ['插法', '肘外穴', '接花接木', '吉气旁聚'], school: 'luantou',
  },
  // ── 原金井浅深 ──
  {
    id: 'KYSY_025', text: '山陇之脉其气上浮，宜浅葬以乘之；平夷之地气脉下沉，宜深葬以就之。燥润者宜浅，坦夷者宜深。浅深得乘，风水自成。', source, chapter: '原金井浅深', sourceVerification: 'paraphrased', keywords: ['金井浅深', '山陇宜浅', '平夷宜深', '浅深乘气'], school: 'luantou',
    rule: { dimension: 'xue', condition: { type: 'keyword_present', keywords: ['葬深', '葬浅', '金井'] }, effect: { scoreDelta: 0, confidence: 0.65, aspect: '浅深乘气', recommendation: '山地气浮宜浅葬，平洋气沉宜深葬' }, applicableTo: ['yin'] },
  },
  {
    id: 'KYSY_026', text: '葬以三尺为得中：不及三尺谓之浅葬，气不相接；过之谓之压煞，气反受伤。封土象其生克，以助风水之所不及。', source, chapter: '原封固', sourceVerification: 'paraphrased', keywords: ['三尺为中', '浅葬压煞', '封固生克'], school: 'luantou',
  },
  // ── 原放水法 ──
  {
    id: 'KYSY_027', text: '放水用干则吉，用支则凶。生入克出为进神，主进益；生出克入为退神，主退败。放水一道，关乎一局之荣枯，不可苟且。', source, chapter: '原放水法', sourceVerification: 'paraphrased', keywords: ['放水法', '用干不用支', '进神退神', '生入克出'], school: 'liqi',
    rule: { dimension: 'water', condition: { type: 'keyword_present', keywords: ['放水', '出水口'] }, effect: { scoreDelta: 0, confidence: 0.6, aspect: '放水干支', recommendation: '放水宜从天干之位，生入克出为进神则吉' }, applicableTo: ['yin', 'yang'] },
  },
  {
    id: 'KYSY_028', text: '吉水之名：催官水、金带水、六秀水、御街水、学堂水、文秀水、三阳水，来则催贵益财。凶水之名：黄泉水、桃花水、瘟疾水、雷局水、四墓水、五害水，犯之立见灾殃。', source, chapter: '原放水法', sourceVerification: 'paraphrased', keywords: ['催官水', '御街水', '黄泉水', '桃花水'], school: 'liqi',
  },
  // ── 原藏风得水 ──
  {
    id: 'KYSY_029', text: '多山之乡以藏风为务，风藏则气聚；北方平洋以得水为急，水会则气止。藏风得水因地制宜，不可执一法以概天下之地。', source, chapter: '原藏风得水', sourceVerification: 'paraphrased', keywords: ['藏风得水', '因地制宜', '山乡藏风', '平洋得水'], school: 'luantou',
    rule: { dimension: 'overall', condition: { type: 'always' }, effect: { scoreDelta: 0, confidence: 0.8, aspect: '因地制宜', recommendation: '山地以藏风为重，平洋以得水为先，权衡勿执一' }, applicableTo: ['yin', 'yang'] },
  },
  // ── 原堂气 ──
  {
    id: 'KYSY_030', text: '兜襟堂气有四用：一以止来龙，二以为褥气，三以界水——惜水如惜血，四以为罗城遮凶。堂气完固则生气内聚，堂气倾泻则生气外散。', source, chapter: '原堂气法', sourceVerification: 'paraphrased', keywords: ['兜襟堂气', '界水止龙', '惜水如血', '罗城遮凶'], school: 'luantou',
    // B1497：兜襟堂气止龙界水——水聚 produced token 正向
    rule: { dimension: 'water', condition: { type: 'feature_match', features: ['water_gathering'] }, effect: { scoreDelta: 3, confidence: 0.7, aspect: '兜襟堂气', recommendation: '兜襟堂气有四用：一以止来龙二以为褥气三以界水四以为罗城遮凶，堂气完固则生气内聚（堪舆说原）' }, applicableTo: ['yin'] },
  },
  // ── 原龙状 ──
  {
    id: 'KYSY_031', text: '梧桐龙枝脚左右对节而生，最贵；芍药龙枝脚前后不齐而自中行，次之。进龙节节高起，主兴旺日进；退龙节节低下，主退败日消。', source, chapter: '原龙状', sourceVerification: 'paraphrased', keywords: ['梧桐龙', '芍药龙', '进龙', '退龙'], school: 'luantou',
    rule: { dimension: 'dragon', condition: { type: 'feature_match', features: ['ascending_dragon'] }, effect: { scoreDelta: 5, confidence: 0.7, aspect: '进龙之贵', recommendation: '来龙节节高起为进龙，主家业日兴' }, applicableTo: ['yin'] },
  },
  {
    id: 'KYSY_032', text: '病龙之格：狂龙奔窜无制、劫龙分擘无主、游龙散漫无归、独龙孤单无护、死龙硬直无动、孤龙无缠无送、缓龙粗直无变，皆不结地。', source, chapter: '原龙状', sourceVerification: 'paraphrased', keywords: ['病龙', '狂劫游独', '死孤缓龙', '不结地'], school: 'luantou',
  },
  {
    id: 'KYSY_033', text: '善观龙者，但当于动静之中求之：静中求动，动处是生机；动中求静，静处是止聚。龙以活动为生，以止聚为成。', source, chapter: '原龙状', sourceVerification: 'paraphrased', keywords: ['动静观龙', '静中求动', '动中求静', '止聚为成'], school: 'luantou',
  },
  // ── 原龙篇 ──
  {
    id: 'KYSY_034', text: '山起西北，昆仑为诸山之祖。两水会合之处，斯有真龙止聚。大聚之地产圣贤、为帝都，中聚为省邑，小聚为陵墓。观水之会，知龙之聚。', source, chapter: '原龙篇', sourceVerification: 'paraphrased', keywords: ['昆仑祖山', '两水会合', '大聚中聚小聚'], school: 'luantou',
  },
  // ── 原穴篇 ──
  {
    id: 'KYSY_035', text: '穴者，生气之所聚也。证穴之法：观界合、蝉翼、十字、个字、葬口、明堂诸应，众证相符方为真穴。一证不合，须疑而再审。', source, chapter: '原穴篇', sourceVerification: 'paraphrased', keywords: ['生气所聚', '证穴', '蝉翼界合', '众证相符'], school: 'luantou',
  },
  {
    id: 'KYSY_036', text: '穴土之验：石中生土之穴、土中生石之穴皆为奇贵，穴土紫红细腻而有光彩者为真气所钟。伪行真落者须裁剪之穴，无好土色则弃之。', source, chapter: '原穴篇', sourceVerification: 'paraphrased', keywords: ['穴土之验', '石中生土', '土色紫红', '真气所钟'], school: 'luantou',
  },
  // ── 原砂篇 ──
  {
    id: 'KYSY_037', text: '砂所以卫生气也。砂贵特、贵圆、贵朝、贵正静；忌逼、忌凹、忌尖直冲射、忌破碎斜飞。砂秀则人秀，砂恶则人顽。', source, chapter: '原砂篇', sourceVerification: 'paraphrased', keywords: ['砂卫生气', '砂贵圆正', '忌尖射斜飞'], school: 'luantou',
  },
  {
    id: 'KYSY_038', text: '砂形应验：旗鼓主武官，文笔主文官，御屏主近侍之贵，探头主出偷儿。印砂得位失位大异：在离壬坎癸主翰苑清贵，在辰戌则出戏人。', source, chapter: '原砂篇', sourceVerification: 'paraphrased', keywords: ['旗鼓文笔', '探头砂', '印砂得位', '得位失位'], school: 'luantou',
  },
  {
    id: 'KYSY_039', text: '水口之砂最关紧要：葫芦喉锁口者贵，禽星兽星守户者大贵。水口砂交固则内气不泄，水口空旷则财气难聚。', source, chapter: '原砂篇', sourceVerification: 'paraphrased', keywords: ['水口砂', '葫芦喉', '禽星兽星', '交固不泄'], school: 'luantou',
    rule: { dimension: 'water', condition: { type: 'feature_match', features: ['guarded_water_mouth'] }, effect: { scoreDelta: 6, confidence: 0.75, aspect: '水口关锁', recommendation: '水口有禽兽星守户交固者，内气不泄主富贵' }, applicableTo: ['yin', 'yang'] },
  },
  // ── 原水篇 ──
  {
    id: 'KYSY_040', text: '风水之法，得水为上，藏风次之。水有四源：随龙水、证穴水、会局水、淋穴水。前三者用之，淋穴之水急当避之。', source, chapter: '原水篇', sourceVerification: 'verified_original', keywords: ['得水为上', '藏风次之', '水之四源', '淋穴当避'], school: 'luantou',
  },
  {
    id: 'KYSY_041', text: '水形之玄屈曲、腰带环抱者吉；八字分流、川字直去、交剑相冲、反弓背城者凶。来者恶其冲射，去者恶其直流，横者恶其反背。', source, chapter: '原水篇', sourceVerification: 'paraphrased', keywords: ['之玄屈曲', '腰带环抱', '反弓交剑', '冲射直流'], school: 'luantou',
  },
  {
    id: 'KYSY_042', text: '得水三法：就之、迎之、证之。水贵逆朝为上，横抱次之，顺去为下。山急水急者发福亦急、退败亦急；山缓水缓者发福虽迟而悠久。', source, chapter: '原水篇', sourceVerification: 'paraphrased', keywords: ['得水三法', '逆朝为上', '顺去为下', '急缓应期'], school: 'luantou',
  },
  // ── 原太阳 ──
  {
    id: 'KYSY_043', text: '太阳到方到向可制百煞，制煞转煞而为耀。凡修造葬埋，值凶煞占方而不得已用事者，取太阳过宫到其方，诸煞敛伏。', source, chapter: '原太阳', sourceVerification: 'paraphrased', keywords: ['太阳到方', '制煞为耀', '太阳过宫', '择日制煞'], school: 'liqi',
  },
  {
    id: 'KYSY_044', text: '太阳过宫按十二月行十二宫，用之有四格：本宫到方为最，对照次之，三方又次之，四正亦可用。修方立向合太阳者，凶中亦可求安。', source, chapter: '原太阳过宫', sourceVerification: 'paraphrased', keywords: ['太阳过宫', '本宫对照', '三方四正', '择时立向'], school: 'liqi',
  },
];
