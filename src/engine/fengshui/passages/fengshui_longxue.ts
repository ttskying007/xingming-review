/**
 * 《风水龙穴——中国传统环境地理全书》 — 张清渊 著
 *
 * 中央编译出版社 2011 年版（ISBN 978-7-5117-0759-8）。
 * 现代峦头体系化著作：寻龙（吉凶四龙诀/真假龙辨/枝脚过峡开帐入首/官鬼禽曜）、
 * 点穴（富贵贫贱穴诀/天心十字定穴/十种证穴法/点穴总结要诀）、
 * 砂法（天门地户/兄弟分房/五星喜忌）、水法（吉水十三格/凶水十八格/五大水局）、
 * 明堂（吉八格/凶九格）、十二倒杖法。
 * 本地 EPUB 提取文本逐条校对（补充资料_提取/风水龙穴_张清渊_中国传统环境地理全书.txt）。
 * 现代版权书：仅提炼其转引之古籍原文（通行经典句标 verified_original）
 * 与体系化断法要点（paraphrased / modern_composition），案例故事不入库。
 */
import { FengshuiPassage } from './types';

const source = '风水龙穴';

export const fengshuiLongxuePassages: FengshuiPassage[] = [
  // ── 总论：峦头理气体用 ──
  {
    id: 'FSLX_001', text: '峦头不佳，理气不合，天星亦无用。峦头本也，理气末也，天星末之又末也。', source, chapter: '寻龙·峦头是什么（引姜垚从师随笔）', sourceVerification: 'verified_original', keywords: ['峦头为本', '理气为末', '姜垚', '从师随笔'], school: 'luantou',
    rule: { dimension: 'overall', condition: { type: 'always' }, effect: { scoreDelta: 0, confidence: 0.75, aspect: '峦头优先', recommendation: '峦头与理气兼顾，万不得已则峦头为重、理气次之' }, applicableTo: ['yin', 'yang'] },
  },
  {
    id: 'FSLX_002', text: '峦头专论龙、穴、砂、水、向之形势，重外部山脉起伏与穴场小环境之生气所在；理气着重元运卦气克应。阴宅多近山脉故重峦头，阳宅多在平阳，峦头之外还须理气。', source, chapter: '寻龙·峦头是什么', sourceVerification: 'paraphrased', keywords: ['峦头', '理气', '阴宅重峦头', '阳宅兼理气'], school: 'luantou',
  },
  {
    id: 'FSLX_003', text: '山管人丁，水管财。左青龙方高起男人掌权，右白虎方高起则女人当家。山峰龙脉主丁，带来健康寿考，也带来富贵兴旺。', source, chapter: '寻龙·峦头是什么（引地理辨正疏）', sourceVerification: 'verified_original', keywords: ['山管人丁', '水管财', '青龙主男', '白虎主女'], school: 'luantou',
  },
  // ── 寻龙：望气与吉凶 ──
  {
    id: 'FSLX_004', text: '龙来十里，气高一丈；龙来百里，气高十丈。气正则脉从中落而穴正，气偏则脉从侧落而穴偏。辨气高低，识龙长短，别山强弱，究气旺衰。', source, chapter: '寻龙·如何寻龙看地（引邱延翰天机素书）', sourceVerification: 'verified_original', keywords: ['望气寻龙', '气正穴正', '气偏穴偏', '天机素书'], school: 'luantou',
  },
  {
    id: 'FSLX_005', text: '气数旺盛之地，一入其乡即见家畜繁衍、草木茂盛、风气和暖、水深土厚、景色清奇，此旺盛之气必然地灵人杰。', source, chapter: '寻龙·如何寻龙看地', sourceVerification: 'paraphrased', keywords: ['旺气之地', '草木茂盛', '水深土厚', '地灵人杰'], school: 'luantou',
    rule: { dimension: 'overall', condition: { type: 'feature_match', features: ['lush_vegetation', 'thick_soil'] }, effect: { scoreDelta: 4, confidence: 0.75, aspect: '生气旺盛', recommendation: '草木茂盛、水深土厚为生气发越之验' }, applicableTo: ['yin', 'yang'] },
  },
  {
    id: 'FSLX_006', text: '大率行龙自有真，星峰磊落是龙身。高山须认星峰起，平地龙行别有名。大为都邑帝王州，小为郡县君公侯。', source, chapter: '寻龙·如何寻龙看地（引撼龙经）', sourceVerification: 'verified_original', keywords: ['行龙有真', '星峰磊落', '撼龙经', '龙气大小'], school: 'luantou',
  },
  {
    id: 'FSLX_007', text: '吉龙气势雄伟、生气发越，枝干活泼秀实，枝脚行度均匀，过峡如蜂腰鹤膝，开帐脉正分明，左右山峰环抱护卫有情，束气悠扬不绝。', source, chapter: '寻龙·龙之吉凶', sourceVerification: 'paraphrased', keywords: ['吉龙', '生气发越', '护卫有情', '束气悠扬'], school: 'luantou',
  },
  {
    id: 'FSLX_008', text: '凶龙峦峰死板模糊、来势凶险，反弓逆趋散乱，枝脚不匀或无，峦峰瘦弱萧条，过峡崩毁，束气入首遭破坏凿断，或穴顶有建物压龙气，皆为龙之败象。', source, chapter: '寻龙·龙之吉凶', sourceVerification: 'paraphrased', keywords: ['凶龙', '反弓散乱', '过峡崩毁', '入首凿断'], school: 'luantou',
    rule: { dimension: 'dragon', condition: { type: 'feature_match', features: ['dragon_broken', 'ridge_cut'] }, effect: { scoreDelta: -4, confidence: 0.75, aspect: '龙脉败象', recommendation: '过峡崩毁、束气入首被凿断者龙气已伤，不可用' }, applicableTo: ['yin', 'yang'] },
  },
  // ── 富贵贫贱四龙诀 ──
  {
    id: 'FSLX_009', text: '贫龙何以知不美，蠢粗穴露木成水，砂飞水走无关栏，气散头风吹不已。', source, chapter: '寻龙·富贵贫贱四龙', sourceVerification: 'verified_original', keywords: ['贫龙', '蠢粗穴露', '砂飞水走', '无关栏'], school: 'luantou',
  },
  {
    id: 'FSLX_010', text: '欲识贱龙因何名，翻花劫煞反弓形，左右两边无缠护，峨眉纱帽假公卿。', source, chapter: '寻龙·富贵贫贱四龙', sourceVerification: 'verified_original', keywords: ['贱龙', '翻花劫煞', '反弓', '无缠护'], school: 'luantou',
    rule: { dimension: 'dragon', condition: { type: 'feature_match', features: ['reverse_bow_dragon', 'no_escort'] }, effect: { scoreDelta: -4, confidence: 0.75, aspect: '贱龙之象', recommendation: '翻花劫煞反弓且无缠护，纵有秀峰亦是假贵' }, applicableTo: ['yin'] },
  },
  {
    id: 'FSLX_011', text: '贵龙重重帐幕多，旗鼓文笔好纱罗，朝拜文案帘贞祖，峡中贵器迎送过。', source, chapter: '寻龙·富贵贫贱四龙', sourceVerification: 'verified_original', keywords: ['贵龙', '重重帐幕', '旗鼓文笔', '峡中贵器'], school: 'luantou',
    rule: { dimension: 'dragon', condition: { type: 'feature_match', features: ['multi_layer_screens', 'flag_drum_peaks'] }, effect: { scoreDelta: 4, confidence: 0.75, aspect: '贵龙之象', recommendation: '重重帐幕、旗鼓文笔随行、峡中有迎送贵器者主贵' }, applicableTo: ['yin'] },
  },
  {
    id: 'FSLX_012', text: '富龙肥满帐无多，仓相库柜随身过，收气藏风富敌国，金城水聚穴落窝。', source, chapter: '寻龙·富贵贫贱四龙', sourceVerification: 'verified_original', keywords: ['富龙', '肥满', '仓库随身', '金城水聚'], school: 'luantou',
    rule: { dimension: 'dragon', condition: { type: 'feature_match', features: ['plump_dragon', 'storehouse_hills', 'water_gathering'] }, effect: { scoreDelta: 4, confidence: 0.75, aspect: '富龙之象', recommendation: '龙身肥满、仓库砂随身、金城水聚穴落窝者主富' }, applicableTo: ['yin'] },
  },
  // ── 真假龙辨 ──
  {
    id: 'FSLX_013', text: '真龙必祖宗奇特、出身活动、星峰秀丽端庄，行度之间开帐穿心，有桡卓枝脚、起伏顿跌、剥换转变、束咽过峡。入首应星明显、穴情明白，下砂有力、水口关锁严密、明堂平缓端正，重重山水缠抱有情。', source, chapter: '寻龙·如何辨别龙的真假', sourceVerification: 'paraphrased', keywords: ['真龙', '开帐穿心', '束咽过峡', '水口关锁'], school: 'luantou',
    rule: { dimension: 'dragon', condition: { type: 'feature_match', features: ['dragon_undulating', 'water_gate_locked'] }, effect: { scoreDelta: 4, confidence: 0.75, aspect: '真龙之验', recommendation: '祖宗奇特、开帐穿心、起伏剥换、水口关锁为真龙' }, applicableTo: ['yin'] },
  },
  {
    id: 'FSLX_014', text: '假龙出脉不美，脉不穿心、无迎无送，秀峰孤削偏斜，枝脚一边长一边短，过峡风吹水劫无遮拦，入首应星模糊、穴场渺茫，下砂无拦、水口不关、明堂倾泻，龙虎反窜。', source, chapter: '寻龙·如何辨别龙的真假', sourceVerification: 'paraphrased', keywords: ['假龙', '脉不穿心', '水口不关', '明堂倾泻'], school: 'luantou',
    rule: { dimension: 'dragon', condition: { type: 'feature_match', features: ['no_escort', 'open_water_gate', 'tilted_mingtang'] }, effect: { scoreDelta: -4, confidence: 0.75, aspect: '假龙之辨', recommendation: '无迎无送、水口不关、明堂倾泻者为假龙，无穴可下' }, applicableTo: ['yin'] },
  },
  {
    id: 'FSLX_015', text: '真龙必有穴，假龙必无穴可点。真龙必重重缠护，假龙缠护甚少。真龙星峰秀丽、活泼喜人、山水有情；假龙山体粗陋、僵硬笨拙、山水反背。', source, chapter: '寻龙·如何辨别龙的真假', sourceVerification: 'paraphrased', keywords: ['真龙有穴', '缠护重重', '山水有情', '山水反背'], school: 'luantou',
  },
  {
    id: 'FSLX_016', text: '审龙之法以水源为定：大干龙以大江大河夹送，小干龙以大溪大涧夹送，大枝龙以小溪小涧夹送，小枝龙以田源沟渠夹送。察水源长短，即定枝干大小。', source, chapter: '寻龙·干龙与枝龙', sourceVerification: 'paraphrased', keywords: ['审龙以水', '干龙江河夹送', '枝龙沟渠', '水源定龙'], school: 'luantou',
  },
  {
    id: 'FSLX_017', text: '老龙抽出嫩枝柯，跌断不嫌多。老龙绝无生气，虽经剥换不变细嫩者称老亢，同样无穴可寻。龙有起伏顿跌、如老树新枝生机勃勃者为嫩龙，生气旺盛。', source, chapter: '寻龙·龙的老嫩', sourceVerification: 'verified_original', keywords: ['老龙', '嫩龙', '嫩枝柯', '跌断不嫌多'], school: 'luantou',
  },
  {
    id: 'FSLX_018', text: '来龙气势总不离高山峻岭、陵丘平岗、旷原平洋三势形态，各有其妙，宜活用细审。龙脉源起祖山，干支分出，顿跌起伏、过峡束气融结成穴，得缠护砂体拱卫而成真龙正穴。', source, chapter: '寻龙·来龙三势', sourceVerification: 'paraphrased', keywords: ['来龙三势', '高山峻岭', '陵丘平岗', '旷原平洋'], school: 'luantou',
  },
  // ── 枝脚·过峡·开帐·入首 ──
  {
    id: 'FSLX_019', text: '枝脚吉格有五：梧桐枝两边对节均匀，芍药枝左右互生停匀，杨柳枝虽偏而有情，蒹葭枝节节相生，卷帘殿试与仙带芦鞭皆贵格。枝脚偏枯、尖利逆杀、劫煞翻花者凶。', source, chapter: '寻龙·龙的枝脚', sourceVerification: 'paraphrased', keywords: ['枝脚五格', '梧桐枝', '芍药枝', '杨柳枝'], school: 'luantou',
  },
  {
    id: 'FSLX_020', text: '过峡是龙之真情发现处，宜短、宜细、宜狭，蜂腰鹤膝最贵；忌长、忌粗、忌风吹水劫。峡之两旁须有迎送扛夹之砂护卫，峡中一线之脉不可受伤。', source, chapter: '寻龙·龙的过峡', sourceVerification: 'paraphrased', keywords: ['过峡', '蜂腰鹤膝', '迎送扛夹', '忌风吹'], school: 'luantou',
    rule: { dimension: 'dragon', condition: { type: 'feature_match', features: ['narrow_pass', 'pass_protected'] }, effect: { scoreDelta: 4, confidence: 0.75, aspect: '过峡束气', recommendation: '过峡短细如蜂腰鹤膝且有迎送护卫为真龙束气之验' }, applicableTo: ['yin'] },
  },
  {
    id: 'FSLX_021', text: '龙不开帐不贵，脉不穿心不尊。开帐如贵人张幕，两翼分张、中脉穿出者力量最大。帐愈多愈贵，重重帐幕为极贵之龙。', source, chapter: '寻龙·龙的开帐', sourceVerification: 'verified_original', keywords: ['开帐', '穿心', '帐幕', '两翼分张'], school: 'luantou',
    rule: { dimension: 'dragon', condition: { type: 'feature_match', features: ['screen_piercing_center'] }, effect: { scoreDelta: 4, confidence: 0.75, aspect: '开帐穿心', recommendation: '开帐穿心出脉、重重帐幕者为极贵之龙' }, applicableTo: ['yin'] },
  },
  {
    id: 'FSLX_022', text: '龙之入首有五格：直龙入首撞背而来顶对来脉，发福极快；横龙入首从侧落穴，须鬼乐撑托；回龙入首翻身顾祖；飞龙入首上聚仰高而结；潜龙入首落于平洋。入首一节最关祸福。', source, chapter: '寻龙·龙的入首', sourceVerification: 'paraphrased', keywords: ['入首五格', '直横回飞潜', '入首关祸福', '翻身顾祖'], school: 'luantou',
    rule: { dimension: 'dragon', condition: { type: 'feature_match', features: ['ruhsou_clear'] }, effect: { scoreDelta: 4, confidence: 0.75, aspect: '入首格局', recommendation: '入首一节束气清真最关祸福，直撞背者发福快，横落者须鬼乐撑托' }, applicableTo: ['yin'] },
  },
  {
    id: 'FSLX_023', text: '无官不贵，无鬼不富，无禽不积，无曜不荣。官星生于朝案之后，鬼星撑于穴山之背，禽星镇于水口，曜星发于龙虎肘外。四者皆真龙余气之发露。', source, chapter: '寻龙·论官鬼禽曜', sourceVerification: 'verified_original', keywords: ['官鬼禽曜', '无官不贵', '无鬼不富', '余气发露'], school: 'luantou',
    rule: { dimension: 'sand', condition: { type: 'feature_match', features: ['guan_gui_qin_yao'] }, effect: { scoreDelta: 4, confidence: 0.75, aspect: '官鬼禽曜', recommendation: '官鬼禽曜俱全为真龙余气发露，主贵富积荣' }, applicableTo: ['yin'] },
  },
  {
    id: 'FSLX_024', text: '峡与穴相应：峡偏则穴偏，峡正则穴正；峡中左砂短则穴左砂亦短；峡中土色如何，穴中土色亦如之。观峡可以预知穴情。', source, chapter: '寻龙·龙的过峡', sourceVerification: 'paraphrased', keywords: ['峡穴同应', '峡偏穴偏', '峡土应穴土', '观峡知穴'], school: 'luantou',
  },
  {
    id: 'FSLX_025', text: '昆仑山为天下万山之主山。中国有三大干龙：长江以南为南龙，长江黄河之间为中龙，黄河以北为北龙，皆发脉于昆仑。', source, chapter: '寻龙·地球上的龙脉', sourceVerification: 'paraphrased', keywords: ['昆仑祖山', '三大干龙', '南龙', '北龙'], school: 'luantou',
  },
  // ── 点穴 ──
  {
    id: 'FSLX_026', text: '三年寻龙，十年点穴。寻龙易而点穴难，穴场不过数尺之间，高低左右稍有偏差，吉凶迥异，所谓毫厘之差、祸福千里。', source, chapter: '点穴·穴法之阴阳', sourceVerification: 'verified_original', keywords: ['三年寻龙', '十年点穴', '毫厘千里', '点穴难'], school: 'luantou',
  },
  {
    id: 'FSLX_027', text: '十个富穴九个窝，恰似金盆载宝坨，穴土肥厚水土聚，藏风聚气富敌国。', source, chapter: '点穴·富贵贫贱穴法', sourceVerification: 'verified_original', keywords: ['富穴', '九个窝', '金盆载宝', '藏风聚气'], school: 'luantou',
    rule: { dimension: 'xue', condition: { type: 'feature_match', features: ['wo_xue', 'wind_sheltered'] }, effect: { scoreDelta: 4, confidence: 0.75, aspect: '富穴窝形', recommendation: '窝形穴如金盆载宝、藏风聚气者主富' }, applicableTo: ['yin'] },
  },
  {
    id: 'FSLX_028', text: '十个贵穴九个高，端正秀丽出官僚，前有秀峰后有靠，旗鼓贵器两边朝。', source, chapter: '点穴·富贵贫贱穴法', sourceVerification: 'verified_original', keywords: ['贵穴', '九个高', '端正秀丽', '旗鼓贵器'], school: 'luantou',
    rule: { dimension: 'xue', condition: { type: 'feature_match', features: ['high_upright_xue', 'noble_peaks_facing'] }, effect: { scoreDelta: 4, confidence: 0.75, aspect: '贵穴高结', recommendation: '穴场高而端正、前秀峰后靠山、旗鼓两朝者主贵' }, applicableTo: ['yin'] },
  },
  {
    id: 'FSLX_029', text: '十个贫穴九无关，砂飞水走两分张，明堂倾泻无收拾，下后儿孙走异乡。', source, chapter: '点穴·富贵贫贱穴法', sourceVerification: 'verified_original', keywords: ['贫穴', '九无关', '砂飞水走', '明堂倾泻'], school: 'luantou',
    rule: { dimension: 'xue', condition: { type: 'feature_match', features: ['no_water_lock', 'tilted_mingtang'] }, effect: { scoreDelta: -4, confidence: 0.75, aspect: '贫穴无关', recommendation: '穴前无关拦、砂飞水走、明堂倾泻者主贫、人丁离散' }, applicableTo: ['yin'] },
  },
  {
    id: 'FSLX_030', text: '十个贱穴九反弓，桃花射胁直相冲，子午卯酉风吹动，男为盗贼女淫风。', source, chapter: '点穴·富贵贫贱穴法', sourceVerification: 'verified_original', keywords: ['贱穴', '九反弓', '桃花射胁', '风吹'], school: 'luantou',
    rule: { dimension: 'xue', condition: { type: 'feature_match', features: ['reverse_bow_water', 'wind_exposed'] }, effect: { scoreDelta: -4, confidence: 0.75, aspect: '贱穴反弓', recommendation: '水城反弓、直水射胁、穴场风吹者主贱' }, applicableTo: ['yin'] },
  },
  {
    id: 'FSLX_031', text: '天心十字定穴法：以前后左右四山登对，取其正中。前后有山则以两山之顶相对为经，左右有山则以两山相对为纬，十字交处即天心正穴。脉急则穴宜前移，脉缓则穴宜后就。', source, chapter: '点穴·天心十字定穴秘法', sourceVerification: 'paraphrased', keywords: ['天心十字', '四山登对', '脉急前移', '脉缓后就'], school: 'luantou',
    rule: { dimension: 'xue', condition: { type: 'feature_match', features: ['four_hills_aligned'] }, effect: { scoreDelta: 4, confidence: 0.75, aspect: '天心定穴', recommendation: '前后左右四应登对、十字天心处为定穴之准' }, applicableTo: ['yin'] },
  },
  // ── 十种证穴法 ──
  {
    id: 'FSLX_032', text: '明堂证穴：真穴必有正明堂，明堂端正平缓、水聚天心，则穴居其上。朝案证穴：真穴必有近案有情，案山端正则穴对其中，案山偏侧则穴亦随之。', source, chapter: '点穴·古传十种证穴方法', sourceVerification: 'paraphrased', keywords: ['明堂证穴', '朝案证穴', '水聚天心', '近案有情'], school: 'luantou',
    rule: { dimension: 'xue', condition: { type: 'feature_match', features: ['mingtang_regular', 'table_hill_close'] }, effect: { scoreDelta: 4, confidence: 0.75, aspect: '堂案证穴', recommendation: '明堂端正、近案有情为穴之左证' }, applicableTo: ['yin'] },
  },
  {
    id: 'FSLX_033', text: '水势证穴：山随水转，水势环抱有情之处即穴之所在；水聚处穴亦聚，水走处穴亦假。乐山证穴：横龙结穴必要乐山贴背撑托，乐山在左穴居左，乐山在右穴居右，乐山居中穴居中。', source, chapter: '点穴·古传十种证穴方法', sourceVerification: 'paraphrased', keywords: ['水势证穴', '乐山证穴', '水抱有情', '乐山撑托'], school: 'luantou',
  },
  {
    id: 'FSLX_034', text: '乐山有特乐、借乐、虚乐三格：特乐远山特来贴穴最吉，借乐横障贴穴亦吉，虚乐低陷远旷不能遮护则凶。横龙结穴，无乐山、无鬼星则不结。', source, chapter: '点穴·乐山证穴法', sourceVerification: 'paraphrased', keywords: ['特乐', '借乐', '虚乐', '横龙无乐不结'], school: 'luantou',
    rule: { dimension: 'xue', condition: { type: 'feature_match', features: ['horizontal_dragon_no_support'] }, effect: { scoreDelta: -4, confidence: 0.75, aspect: '横龙乐托', recommendation: '横龙之穴后无乐山鬼星撑托者为虚穴不结' }, applicableTo: ['yin'] },
  },
  {
    id: 'FSLX_035', text: '龙虎证穴：龙强从龙，虎强从虎；龙虎低则穴亦低，龙虎高则穴亦高。缠护证穴：缠护之砂不肯离穴，如卫护贵人，缠护周密处即穴场所在。', source, chapter: '点穴·古传十种证穴方法', sourceVerification: 'paraphrased', keywords: ['龙虎证穴', '缠护证穴', '龙强从龙', '缠护周密'], school: 'luantou',
  },
  {
    id: 'FSLX_036', text: '毡唇证穴：真穴之下必有毡唇，如大毡小唇，乃穴之余气发露。有毡有唇方为真结，无毡唇者非真穴。分合证穴：上有分水、下有合水，分合分明则穴居其中；有分无合、有合无分皆非真穴。', source, chapter: '点穴·古传十种证穴方法', sourceVerification: 'paraphrased', keywords: ['毡唇证穴', '分合证穴', '余气发露', '上分下合'], school: 'luantou',
    rule: { dimension: 'xue', condition: { type: 'feature_match', features: ['lip_present', 'water_divide_join'] }, effect: { scoreDelta: 4, confidence: 0.75, aspect: '毡唇分合', recommendation: '穴下有毡唇余气、上分下合分明为真结之证' }, applicableTo: ['yin'] },
  },
  // ── 点穴总结要诀 ──
  {
    id: 'FSLX_037', text: '点穴要诀：前山压则往后点，后山压则往前点，左山压则往右点，右山压则往左点；四山平和则取中点。高山点窝，平洋点突。', source, chapter: '点穴·寻龙点穴总结秘法', sourceVerification: 'paraphrased', keywords: ['点穴要诀', '压则避让', '高山点窝', '平洋点突'], school: 'luantou',
    rule: { dimension: 'xue', condition: { type: 'feature_match', features: ['oppressive_hill_nearby'] }, effect: { scoreDelta: -4, confidence: 0.7, aspect: '避压趋和', recommendation: '一方山势压穴则向对方避让取穴，四应平和取中' }, applicableTo: ['yin'] },
  },
  {
    id: 'FSLX_038', text: '粗中求秀、动中求静：山势粗恶处寻其秀嫩之结，众山皆动处寻其静定之场。反弓之地对面寻穴，两峰相对则穴对空，三峰并列则穴对中峰。', source, chapter: '点穴·寻龙点穴总结秘法', sourceVerification: 'paraphrased', keywords: ['粗中求秀', '动中求静', '两峰对空', '三峰对中'], school: 'luantou',
  },
  {
    id: 'FSLX_039', text: '水聚天心者吉，水破天心者凶。明堂之内水聚处为融聚之贵，水直穿堂而过者为破，主财散人离。', source, chapter: '点穴·寻龙点穴总结秘法', sourceVerification: 'paraphrased', keywords: ['水聚天心', '水破天心', '融聚', '财散'], school: 'luantou',
    rule: { dimension: 'water', condition: { type: 'feature_match', features: ['water_piercing_heart'] }, effect: { scoreDelta: -4, confidence: 0.75, aspect: '水破天心', recommendation: '水直穿明堂而过为破天心，主财散人离' }, applicableTo: ['yin', 'yang'] },
  },
  // ── 砂法 ──
  {
    id: 'FSLX_040', text: '天门宜开，地户宜闭。水来之方为天门，宜宽阔通畅以纳气；水去之方为地户，宜重叠关锁以聚财。天门闭则财源不入，地户开则财帛难聚。', source, chapter: '砂法·天门地户之论法', sourceVerification: 'paraphrased', keywords: ['天门宜开', '地户宜闭', '来水纳气', '去水关锁'], school: 'luantou',
    rule: { dimension: 'water', condition: { type: 'feature_match', features: ['open_outlet'] }, effect: { scoreDelta: -4, confidence: 0.75, aspect: '地户不闭', recommendation: '去水方无关锁重叠，主财帛难聚' }, applicableTo: ['yin', 'yang'] },
  },
  {
    id: 'FSLX_041', text: '兄弟分房砂法：龙砂（左）应长房、四房、七房，案朝之砂应二房、五房、八房，虎砂（右）应三房、六房、九房。何方砂秀何房兴，何方砂破何房败。', source, chapter: '砂法·兄弟分房砂法', sourceVerification: 'paraphrased', keywords: ['分房砂法', '左砂长房', '右砂三房', '砂应房分'], school: 'luantou',
  },
  {
    id: 'FSLX_042', text: '五星之形：金星圆而不尖，木星直而耸秀，水星曲而活动，火星尖而锐利，土星方而端厚。金喜圆净忌破碎，木喜挺秀忌臃肿，水喜活动忌荡散，火喜文笔忌燥烈迫穴，土喜方正忌崩缺。', source, chapter: '砂法·五星之形及穴法', sourceVerification: 'paraphrased', keywords: ['五星形体', '金圆木直', '水曲火尖', '土方端厚'], school: 'luantou',
  },
  {
    id: 'FSLX_043', text: '砂之吉凶在有情无情：环抱拱卫、面穴俯伏者为有情吉砂；反背走窜、尖射破碎者为无情凶砂。砂形肥圆主富，尖秀主贵，破碎歪斜主贫贱。', source, chapter: '砂法·砂之吉凶区别', sourceVerification: 'paraphrased', keywords: ['砂有情无情', '环抱拱卫', '反背走窜', '肥圆尖秀'], school: 'luantou',
    rule: { dimension: 'sand', condition: { type: 'feature_match', features: ['sand_embracing'] }, effect: { scoreDelta: 4, confidence: 0.75, aspect: '砂情向背', recommendation: '砂环抱面穴为有情主吉，反背尖射为无情主凶' }, applicableTo: ['yin', 'yang'] },
  },
  // ── 水法：吉水格 ──
  {
    id: 'FSLX_044', text: '朝怀水当面朝来入怀，最为吉水，主骤发财禄；卫身水绕穴环卫，主贵而绵远；聚面水诸水融聚于穴前，为水法中之上格，所谓水聚天心，主巨富显贵。', source, chapter: '水法·诸水形势之吉格', sourceVerification: 'paraphrased', keywords: ['朝怀水', '卫身水', '聚面水', '水聚天心'], school: 'luantou',
    rule: { dimension: 'water', condition: { type: 'feature_match', features: ['water_facing_embrace', 'water_gathering'] }, effect: { scoreDelta: 4, confidence: 0.75, aspect: '朝怀聚面', recommendation: '水当面朝来入怀或融聚穴前为水法上格' }, applicableTo: ['yin', 'yang'] },
  },
  {
    id: 'FSLX_045', text: '腰带水如金城环抱缠腰，主贵；仓板水田源之水平铺穴前如仓板，主富足；融潴水深聚不流如注诸池沼，主厚禄巨富。', source, chapter: '水法·诸水形势之吉格', sourceVerification: 'paraphrased', keywords: ['腰带水', '金城环抱', '仓板水', '融潴水'], school: 'luantou',
    rule: { dimension: 'water', condition: { type: 'feature_match', features: ['belt_water_embrace'] }, effect: { scoreDelta: 4, confidence: 0.75, aspect: '金城腰带', recommendation: '水如腰带金城环抱者主贵' }, applicableTo: ['yin', 'yang'] },
  },
  {
    id: 'FSLX_046', text: '九曲水屈曲盘桓而至，又名御街水，最吉。诀云：九曲入明堂，当朝出宰相。', source, chapter: '水法·诸水形势之吉格', sourceVerification: 'verified_original', keywords: ['九曲水', '御街水', '九曲入明堂', '当朝宰相'], school: 'luantou',
    rule: { dimension: 'water', condition: { type: 'feature_match', features: ['winding_water_approach'] }, effect: { scoreDelta: 4, confidence: 0.75, aspect: '九曲御街', recommendation: '水屈曲九转入明堂为御街水，主极贵' }, applicableTo: ['yin', 'yang'] },
  },
  {
    id: 'FSLX_047', text: '暗拱水在案外或砂外环抱，不见其形而得其力，所谓明朝不如暗拱。回流水去而复回顾穴，主发福悠久；入口水到堂入局有情，主进财。', source, chapter: '水法·诸水形势之吉格', sourceVerification: 'paraphrased', keywords: ['暗拱水', '明朝不如暗拱', '回流水', '入口水'], school: 'luantou',
  },
  // ── 水法：凶水格 ──
  {
    id: 'FSLX_048', text: '冲心水直急冲入穴心，主败家伤丁；射胁水直射穴之两胁，主刑伤横祸；瀑面水大水汪洋当穴迫压，欺主凌穴，反不为吉。', source, chapter: '水法·诸水形势之凶格', sourceVerification: 'paraphrased', keywords: ['冲心水', '射胁水', '瀑面水', '水冲刑伤'], school: 'luantou',
    rule: { dimension: 'water', condition: { type: 'feature_match', features: ['water_rushing_straight'] }, effect: { scoreDelta: -4, confidence: 0.75, aspect: '冲心射胁', recommendation: '直水冲心射胁为大凶水，主败家刑伤' }, applicableTo: ['yin', 'yang'] },
  },
  {
    id: 'FSLX_049', text: '反身水背穴反弓而去，主退败离乡；反挑水穴前反跳斜撇，主忤逆破财；卷帘水穴前层层低泻而去如卷帘，主家业退散、子孙飘零。', source, chapter: '水法·诸水形势之凶格', sourceVerification: 'paraphrased', keywords: ['反身水', '反挑水', '卷帘水', '退败离乡'], school: 'luantou',
    rule: { dimension: 'water', condition: { type: 'feature_match', features: ['reverse_bow_water'] }, effect: { scoreDelta: -4, confidence: 0.75, aspect: '反弓卷帘', recommendation: '水反弓背穴或层层低泻如卷帘者主退败' }, applicableTo: ['yin', 'yang'] },
  },
  {
    id: 'FSLX_050', text: '淋头水水从穴顶淋下，主损丁绝嗣；割脚水贴穴脚割扫而过，主贫寒无依；裹头水紧逼穴前裹束，主困顿不发；漏腮水穴旁渗漏，主家财暗耗。', source, chapter: '水法·诸水形势之凶格', sourceVerification: 'paraphrased', keywords: ['淋头水', '割脚水', '裹头水', '漏腮水'], school: 'luantou',
    rule: { dimension: 'water', condition: { type: 'feature_match', features: ['water_dripping_head', 'water_cutting_foot'] }, effect: { scoreDelta: -4, confidence: 0.75, aspect: '淋头割脚', recommendation: '水淋穴顶或割扫穴脚皆主损丁贫寒' }, applicableTo: ['yin'] },
  },
  {
    id: 'FSLX_051', text: '牵鼻水穴前直牵而去如牵鼻，主贫败；穿臂水穿凿龙虎之臂而过，主刑伤；交剑水二水直交如剑于穴前，主凶祸；漏槽水穴下漏槽直倾，主家业败散、贫苦无依。', source, chapter: '水法·诸水形势之凶格', sourceVerification: 'paraphrased', keywords: ['牵鼻水', '穿臂水', '交剑水', '漏槽水'], school: 'luantou',
  },
  {
    id: 'FSLX_052', text: '斜撇水斜飞不顾穴，分流水穴前八字分流，飞流水急湍飞泻，皆主人财两散、离乡退败之凶。', source, chapter: '水法·诸水形势之凶格', sourceVerification: 'paraphrased', keywords: ['斜撇水', '分流水', '飞流水', '人财两散'], school: 'luantou',
    rule: { dimension: 'water', condition: { type: 'feature_match', features: ['water_splitting_away'] }, effect: { scoreDelta: -4, confidence: 0.75, aspect: '分流斜撇', recommendation: '穴前水八字分流或斜飞不顾穴者主人财两散' }, applicableTo: ['yin', 'yang'] },
  },
  // ── 五大水局 ──
  {
    id: 'FSLX_053', text: '水局有五：朝水局逆水朝堂发福最速，顺水局须下关有力方免退败，横水局水横过穴前贵在环抱，聚水局诸水融聚天心最为上格，旱龙局无真水则以低田掌心窝为水论。', source, chapter: '水法·五大水局', sourceVerification: 'paraphrased', keywords: ['五大水局', '朝水局', '聚水局', '旱龙局'], school: 'luantou',
    rule: { dimension: 'water', condition: { type: 'feature_match', features: ['downstream_no_lock'] }, effect: { scoreDelta: -4, confidence: 0.75, aspect: '顺水无关', recommendation: '顺水之局下关无力则主退败，须下砂逆关' }, applicableTo: ['yin', 'yang'] },
  },
  {
    id: 'FSLX_054', text: '水法吉凶总论：水贵屈曲有情、环抱缠绕、悠扬深聚；忌直急冲射、反弓无情、倾泻散荡。来水宜之玄屈曲，去水宜盘桓关锁。水深处民多富，水浅处民多贫；水聚处民多稠，水散处民多离。', source, chapter: '水法·水法吉凶总论', sourceVerification: 'paraphrased', keywords: ['水贵屈曲', '忌直急反弓', '水深民富', '水聚民稠'], school: 'luantou',
    rule: { dimension: 'water', condition: { type: 'always' }, effect: { scoreDelta: 0, confidence: 0.75, aspect: '水法总纲', recommendation: '观水以屈曲环抱深聚为吉，直冲反弓倾泻为凶' }, applicableTo: ['yin', 'yang'] },
  },
  // ── 明堂 ──
  {
    id: 'FSLX_055', text: '明堂有内外之分：内明堂宜团聚紧凑以聚气，外明堂宜宽阔平正以容万马。所谓内宜团聚、外宜宽畅，内堂聚则气不散，外堂宽则局可容。', source, chapter: '明堂·内外明堂之辨', sourceVerification: 'paraphrased', keywords: ['内明堂', '外明堂', '内宜团聚', '外宜宽畅'], school: 'luantou',
  },
  {
    id: 'FSLX_056', text: '明堂如掌心，家富斗量金。明堂吉格有八：交锁明堂两砂交牙关锁最吉，远抱、融聚、平坦、朝进、广聚、宽畅、大会诸格皆吉，主财禄丰盈。', source, chapter: '明堂·明堂之吉格', sourceVerification: 'verified_original', keywords: ['明堂如掌心', '交锁明堂', '融聚', '八吉格'], school: 'luantou',
    rule: { dimension: 'overall', condition: { type: 'feature_match', features: ['mingtang_locked', 'mingtang_gathering'] }, effect: { scoreDelta: 4, confidence: 0.75, aspect: '明堂吉格', recommendation: '明堂如掌心、两砂交锁融聚者主富' }, applicableTo: ['yin', 'yang'] },
  },
  {
    id: 'FSLX_057', text: '明堂倾倒，休夸穴好。明堂凶格有九：劫杀（尖砂顺水直窜）、倾倒、逼窄、反背、窒塞、破碎、偏侧、陡泻、旷野，皆主财散人离、诸事不遂。', source, chapter: '明堂·明堂之凶格', sourceVerification: 'verified_original', keywords: ['明堂倾倒', '九凶格', '逼窄反背', '破碎陡泻'], school: 'luantou',
    rule: { dimension: 'overall', condition: { type: 'feature_match', features: ['mingtang_tilted', 'mingtang_broken'] }, effect: { scoreDelta: -4, confidence: 0.75, aspect: '明堂凶格', recommendation: '明堂倾倒破碎逼窄反背者，纵穴好亦不可夸' }, applicableTo: ['yin', 'yang'] },
  },
  // ── 十二倒杖法 ──
  {
    id: 'FSLX_058', text: '顺杖：脉缓而穴正，顺其来势顶脉立穴，用于龙势懒缓者。逆杖：脉急气雄，倒杖逆接其气，挫其锐而受其余，用于势雄脉急者。', source, chapter: '倒杖·十二倒杖法', sourceVerification: 'paraphrased', keywords: ['顺杖', '逆杖', '脉缓顶脉', '脉急逆接'], school: 'luantou',
  },
  {
    id: 'FSLX_059', text: '缩杖：脉气壅急，缩杖凑上聚气之处立穴，即百会穴之意。缀杖：脉急气直，穴缀于脉尽之下，脱杀而接其余气。', source, chapter: '倒杖·十二倒杖法', sourceVerification: 'paraphrased', keywords: ['缩杖', '缀杖', '凑上聚气', '脱杀接余'], school: 'luantou',
  },
  {
    id: 'FSLX_060', text: '开杖：脉直而杀急，分开两旁避杀立穴，如骑龙之分踪。穿杖：脉从侧来，腰受穿脉而接气，斜来正受之法。', source, chapter: '倒杖·十二倒杖法', sourceVerification: 'paraphrased', keywords: ['开杖', '穿杖', '分开避杀', '斜来正受'], school: 'luantou',
  },
  {
    id: 'FSLX_061', text: '离杖：脉雄气猛，离脉数尺之外脱杀纳气作穴，所谓脱龙就局。没杖：阴脉强急，没杖深取窝中之气，开金取水之法。', source, chapter: '倒杖·十二倒杖法', sourceVerification: 'paraphrased', keywords: ['离杖', '没杖', '脱龙就局', '开金取水'], school: 'luantou',
  },
  {
    id: 'FSLX_062', text: '对杖：上刚下柔，就中对脉立穴，阴阳交会之中。截杖：脉直余气去而不止，于脉尽处截其过气立穴，所谓斩关截气。', source, chapter: '倒杖·十二倒杖法', sourceVerification: 'paraphrased', keywords: ['对杖', '截杖', '阴阳交会', '斩关截气'], school: 'luantou',
  },
  {
    id: 'FSLX_063', text: '犯杖：形急气壅，犯其脉而凿之，须龙真气旺方可用。顿杖：气脉不清，顿起客土堆培成穴以聚气，即培土立穴之法。十二倒杖随脉之缓急强弱而变，皆杨公乘气立穴之要诀。', source, chapter: '倒杖·十二倒杖法', sourceVerification: 'paraphrased', keywords: ['犯杖', '顿杖', '培土立穴', '乘气立穴'], school: 'luantou',
    rule: { dimension: 'xue', condition: { type: 'always' }, effect: { scoreDelta: 0, confidence: 0.75, aspect: '倒杖立穴', recommendation: '立穴须视脉之缓急强弱选用倒杖之法：缓则顺急则逆，雄则离猛则缀' }, applicableTo: ['yin'] },
  },
];
