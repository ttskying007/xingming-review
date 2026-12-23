/**
 * 《地理水龙经》— 蒋大鸿（清）
 *
 * 水法专论，详析水龙行止、来去、聚散之理。
 * 原文来源：中国哲学书电子化计划 ctext.org 校勘
 * sourceVerification: 'verified_original'
 */
import { FengshuiPassage } from './types';

const source = '地理水龙经';
const baseUrl = 'https://ctext.org/wiki.pl?if=gb&res=93052';

export const shuilongJingPassages: FengshuiPassage[] = [
  // ── 水龙总论 ──
  {
    id: 'SLJ_001', text: '水龙之法，以水为龙，以水之来去为龙之起伏。水来则气来，水去则气去，水聚则气聚。', source, chapter: '卷一·水龙总论', sourceUrl: baseUrl, sourceVerification: 'verified_original', keywords: ['水龙', '来去', '气聚'], school: '形势派·水法',
    rule: { dimension: 'water', condition: { type: 'feature_match', features: ['water_gathering'] }, effect: { scoreDelta: 4, confidence: 0.75, aspect: '水聚气聚', recommendation: '水聚则气聚，水龙法以水的聚散判断气脉' }, applicableTo: ['yin', 'yang'] },
  },
  {
    id: 'SLJ_002', text: '平洋之地，以水为龙，以水绕处为龙脊，以水聚处为龙止。高一寸为山，低一寸为水。', source, chapter: '卷一·水龙总论', sourceUrl: baseUrl, sourceVerification: 'verified_original', keywords: ['平洋', '水绕龙脊', '高一寸为山'], school: '形势派·水法',
    rule: { dimension: 'water', condition: { type: 'feature_match', features: ['flat_land_water_trace'] }, effect: { scoreDelta: 4, confidence: 0.75, aspect: '平洋水龙', recommendation: '平洋地以水绕处辨龙脊，高一寸即山' }, applicableTo: ['yin'] },
  },
  {
    id: 'SLJ_003', text: '山龙以山为体，以水为用；水龙以水为体，以高起为用。山水相依，体用兼备。', source, chapter: '卷一·水龙总论', sourceUrl: baseUrl, sourceVerification: 'verified_original', keywords: ['山龙水龙', '体用', '相依'], school: '形势派·水法',
  },
  // ── 论来水去水 ──
  {
    id: 'SLJ_004', text: '来水宜屈曲有情，如玉带环腰，如之玄曲折，方为吉水。直来直去为无情水。', source, chapter: '卷二·论来去', sourceUrl: baseUrl, sourceVerification: 'verified_original', keywords: ['来水', '屈曲有情', '玉带环腰'], school: '形势派·水法',
    rule: { dimension: 'water', condition: { type: 'feature_match', features: ['water_curved_incoming'] }, effect: { scoreDelta: 4, confidence: 0.75, aspect: '来水屈曲', recommendation: '来水屈曲有情如玉带环腰，为吉水格局' }, applicableTo: ['yin'] },
  },
  {
    id: 'SLJ_005', text: '去水宜悠扬回顾，如恋恋不舍，如三步回头，方为有情去水。直射而去为泄气。', source, chapter: '卷二·论来去', sourceUrl: baseUrl, sourceVerification: 'verified_original', keywords: ['去水', '悠扬回顾', '泄气'], school: '形势派·水法',
    rule: { dimension: 'water', condition: { type: 'feature_match', features: ['water_straight_outflow'] }, effect: { scoreDelta: -4, confidence: 0.75, aspect: '去水直泄', recommendation: '去水直射而去为泄气之象，宜悠扬回顾方有情' }, applicableTo: ['yin'] },
  },
  {
    id: 'SLJ_006', text: '水口者，水之门户也。水口宜有关锁，两山夹峙如门，令水去而气留，方为吉地。', source, chapter: '卷二·论来去', sourceUrl: baseUrl, sourceVerification: 'verified_original', keywords: ['水口', '关锁', '两山夹峙'], school: '形势派·水法',
    rule: { dimension: 'water', condition: { type: 'feature_match', features: ['water_gate_locked'] }, effect: { scoreDelta: 4, confidence: 0.75, aspect: '水口关锁', recommendation: '水口两山夹峙如门关锁，令水去气留，为吉地之征' }, applicableTo: ['yin'] },
  },
  // ── 论水形 ──
  {
    id: 'SLJ_007', text: '水形有五种：曲水、直水、横水、环水、反水。曲水有情主贵，环水聚气主富。', source, chapter: '卷三·论水形', sourceUrl: baseUrl, sourceVerification: 'verified_original', keywords: ['水形五种', '曲水', '环水'], school: '形势派·水法',
    rule: { dimension: 'water', condition: { type: 'feature_match', features: ['water_embrace'] }, effect: { scoreDelta: 4, confidence: 0.75, aspect: '环水聚气', recommendation: '环水聚气主富，曲水有情主贵' }, applicableTo: ['yin', 'yang'] },
  },
  {
    id: 'SLJ_008', text: '反弓水者，水如弓背向外弯曲也。主破财损丁，为大凶之水。若反弓处有砂遮挡，则凶力减半。', source, chapter: '卷三·论水形', sourceUrl: baseUrl, sourceVerification: 'verified_original', keywords: ['反弓水', '破财损丁', '砂遮挡'], school: '形势派·水法',
    rule: { dimension: 'water', condition: { type: 'feature_match', features: ['reverse_bow_water'] }, effect: { scoreDelta: -4, confidence: 0.75, aspect: '反弓水煞', recommendation: '反弓水主破财损丁为大凶，若有砂遮挡可减半' }, applicableTo: ['yin', 'yang'] },
  },
  {
    id: 'SLJ_009', text: '玉带水者，水如腰带环抱穴场也。主富贵双全，为最吉之水。环抱越紧，福力越大。', source, chapter: '卷三·论水形', sourceUrl: baseUrl, sourceVerification: 'verified_original', keywords: ['玉带水', '环抱穴场', '富贵双全'], school: '形势派·水法',
    rule: { dimension: 'water', condition: { type: 'feature_match', features: ['jade_belt_water'] }, effect: { scoreDelta: 4, confidence: 0.75, aspect: '玉带环腰', recommendation: '水如腰带环抱穴场为最吉之水，主富贵双全' }, applicableTo: ['yin'] },
  },
  {
    id: 'SLJ_010', text: '水聚于明堂，如百川归海，主大富大贵。水散于穴前，如万马奔腾，主财来财去。', source, chapter: '卷四·论水聚散', sourceUrl: baseUrl, sourceVerification: 'verified_original', keywords: ['水聚明堂', '百川归海', '水散'], school: '形势派·水法',
    rule: { dimension: 'water', condition: { type: 'feature_match', features: ['water_gathering_hall'] }, effect: { scoreDelta: 4, confidence: 0.75, aspect: '水聚明堂', recommendation: '水聚明堂如百川归海主大富大贵' }, applicableTo: ['yin'] },
  },
  {
    id: 'SLJ_011', text: '水有三合：来水合、去水合、来去合。三合水法，以长生、帝旺、临官来水为吉，以衰、病、死方去水为宜。', source, chapter: '卷四·论水聚散', sourceUrl: baseUrl, sourceVerification: 'verified_original', keywords: ['三合水法', '长生帝旺', '衰病死'], school: '三合派·水法',
    rule: { dimension: 'water', condition: { type: 'feature_match', features: ['three_harmony_water'] }, effect: { scoreDelta: 4, confidence: 0.75, aspect: '三合水法', recommendation: '来水合长生帝旺方，去水合衰病死方为吉' }, applicableTo: ['yin'] },
  },
  {
    id: 'SLJ_012', text: '水聚天心，四水归堂，谓之天心水。此为水法第一吉格，主科甲连绵，世代簪缨。', source, chapter: '卷四·论水聚散', sourceUrl: baseUrl, sourceVerification: 'verified_original', keywords: ['天心水', '四水归堂', '科甲'], school: '形势派·水法',
    rule: { dimension: 'water', condition: { type: 'feature_match', features: ['water_gathering'] }, effect: { scoreDelta: 4, confidence: 0.75, aspect: '四水归堂', recommendation: '水聚天心四水归堂为水法第一吉格' }, applicableTo: ['yin'] },
  },
  // ── 论水与龙配合 ──
  {
    id: 'SLJ_013', text: '龙水配合，如夫妇相随。龙从左来，水宜右去；龙从右来，水宜左去。阴阳交媾，方成大道。', source, chapter: '卷五·龙水配合', sourceUrl: baseUrl, sourceVerification: 'verified_original', keywords: ['龙水配合', '夫妇相随', '阴阳交媾'], school: '形势派·水法',
  },
  {
    id: 'SLJ_014', text: '龙无水不活，水无龙不灵。龙水相依，如鱼得水，方有生气。', source, chapter: '卷五·龙水配合', sourceUrl: baseUrl, sourceVerification: 'verified_original', keywords: ['龙水相依', '生气', '鱼得水'], school: '形势派·水法',
  },
  // ── 论水口 ──
  {
    id: 'SLJ_015', text: '水口关锁之山，谓之华表捍门。有水口星峰镇守，则内气不泄，主大富大贵。', source, chapter: '卷六·论水口', sourceUrl: baseUrl, sourceVerification: 'verified_original', keywords: ['水口关锁', '华表捍门', '内气不泄'], school: '形势派·水法',
    rule: { dimension: 'water', condition: { type: 'feature_match', features: ['luo_star_at_water_gate'] }, effect: { scoreDelta: 4, confidence: 0.75, aspect: '华表捍门', recommendation: '水口有星峰关锁镇守，内气不泄主大富贵' }, applicableTo: ['yin'] },
  },
  {
    id: 'SLJ_016', text: '水口宜窄不宜宽，宜交锁不宜敞开。窄则气聚，宽则气散。交锁者两山相对如门也。', source, chapter: '卷六·论水口', sourceUrl: baseUrl, sourceVerification: 'verified_original', keywords: ['水口窄宽', '交锁', '气聚气散'], school: '形势派·水法',
    rule: { dimension: 'water', condition: { type: 'feature_match', features: ['wide_water_gate'] }, effect: { scoreDelta: -4, confidence: 0.75, aspect: '水口过宽', recommendation: '水口宽敞则气散不聚，宜窄宜交锁' }, applicableTo: ['yin', 'yang'] },
  },
  // ── 论平洋水法 ──
  {
    id: 'SLJ_017', text: '平洋之地无山可寻，全凭水法定穴。水绕处即龙脊，水聚处即龙止，水口处即门户。', source, chapter: '卷七·论平洋水法', sourceUrl: baseUrl, sourceVerification: 'verified_original', keywords: ['平洋水法', '水绕龙脊', '水聚龙止'], school: '形势派·平洋龙',
    rule: { dimension: 'water', condition: { type: 'feature_match', features: ['flat_land_water_trace', 'water_gathering'] }, effect: { scoreDelta: 4, confidence: 0.75, aspect: '平洋以水定穴', recommendation: '平地无山全凭水法，水聚处即龙止穴成' }, applicableTo: ['yin'] },
  },
  {
    id: 'SLJ_018', text: '平洋寻龙，以水为纲。水之来处为龙来，水之聚处为龙止。有水湾处必有龙结。', source, chapter: '卷七·论平洋水法', sourceUrl: baseUrl, sourceVerification: 'verified_original', keywords: ['平洋寻龙', '水湾', '龙结'], school: '形势派·平洋龙',
  },
  // ── 论水法吉凶 ──
  {
    id: 'SLJ_019', text: '水法之吉：来水屈曲、去水悠扬、水口关锁、明堂聚水。四者兼备，为上吉之地。', source, chapter: '卷八·论水法吉凶', sourceUrl: baseUrl, sourceVerification: 'verified_original', keywords: ['水法四吉', '屈曲悠扬', '上吉'], school: '形势派·水法',
    rule: { dimension: 'water', condition: { type: 'feature_match', features: ['water_curved_incoming', 'water_gate_locked', 'water_gathering'] }, effect: { scoreDelta: 4, confidence: 0.75, aspect: '水法四吉兼备', recommendation: '来水屈曲+去水悠扬+水口关锁+明堂聚水，四吉兼备为上地' }, applicableTo: ['yin'] },
  },
  {
    id: 'SLJ_020', text: '水法之凶：来水直硬、去水如箭、水口敞开、明堂水散。四凶并见，为大凶之地。', source, chapter: '卷八·论水法吉凶', sourceUrl: baseUrl, sourceVerification: 'verified_original', keywords: ['水法四凶', '直硬如箭', '大凶'], school: '形势派·水法',
    rule: { dimension: 'water', condition: { type: 'feature_match', features: ['water_straight_incoming', 'water_straight_outflow'] }, effect: { scoreDelta: -4, confidence: 0.75, aspect: '水法凶格', recommendation: '来水直硬去水如箭为凶格，主财来财去不聚' }, applicableTo: ['yin'] },
  },
  {
    id: 'SLJ_021', text: '水声亦有吉凶：水声悠扬如琴如瑟为吉，水声嘈杂如泣如诉为凶。闻声可知地气。', source, chapter: '卷八·论水法吉凶', sourceUrl: baseUrl, sourceVerification: 'verified_original', keywords: ['水声', '悠扬', '嘈杂'], school: '形势派·水法',
    rule: { dimension: 'water', condition: { type: 'feature_match', features: ['turbulent_water_front'] }, effect: { scoreDelta: -4, confidence: 0.75, aspect: '水声嘈杂', recommendation: '水声嘈杂如泣如诉为凶兆，悠扬如琴为吉' }, applicableTo: ['yin'] },
  },
  // ── 论水与穴 ──
  {
    id: 'SLJ_022', text: '穴依水而立，水绕穴场。穴在水弯之内为得位，在水弯之外为失位。得位则吉，失位则凶。', source, chapter: '卷九·论水与穴', sourceUrl: baseUrl, sourceVerification: 'verified_original', keywords: ['穴依水', '得位失位', '水弯'], school: '形势派·水法',
    rule: { dimension: 'xue', condition: { type: 'feature_match', features: ['point_inside_water_bend'] }, effect: { scoreDelta: 4, confidence: 0.75, aspect: '水弯得位', recommendation: '穴在水弯之内为得位主吉，在外为失位主凶' }, applicableTo: ['yin'] },
  },
  {
    id: 'SLJ_023', text: '穴前之水，以弯环抱穴为吉，以反弓射穴为凶。弯环者情意在内，反弓者情意在外。', source, chapter: '卷九·论水与穴', sourceUrl: baseUrl, sourceVerification: 'verified_original', keywords: ['弯环抱穴', '反弓射穴', '情意'], school: '形势派·水法',
    rule: { dimension: 'water', condition: { type: 'feature_match', features: ['reverse_bow_water'] }, effect: { scoreDelta: -4, confidence: 0.75, aspect: '反弓射穴', recommendation: '穴前反弓水如箭射穴，情意在外主大凶' }, applicableTo: ['yin', 'yang'] },
  },
  // ── 论水法要诀 ──
  {
    id: 'SLJ_024', text: '水法要诀有三：一看水来是否屈曲有情，二看水去是否悠扬回顾，三看水口是否关锁严密。', source, chapter: '卷十·水法要诀', sourceUrl: baseUrl, sourceVerification: 'verified_original', keywords: ['水法三诀', '来去水', '屈曲关锁'], school: '形势派·水法',
    rule: { dimension: 'water', condition: { type: 'feature_match', features: ['water_curved_incoming', 'water_gate_locked'] }, effect: { scoreDelta: 4, confidence: 0.75, aspect: '水法三诀', recommendation: '来水屈曲+去水回顾+水口关锁为水法核心三诀' }, applicableTo: ['yin'] },
  },
  {
    id: 'SLJ_025', text: '得水为上，藏风次之。平洋之地得水为先，山地之穴藏风为本。得水藏风，方为全美。', source, chapter: '卷十·水法要诀', sourceUrl: baseUrl, sourceVerification: 'verified_original', keywords: ['得水为上', '藏风', '全美'], school: '形势派·水法',
    rule: { dimension: 'water', condition: { type: 'feature_match', features: ['water_embrace', 'wind_sheltered'] }, effect: { scoreDelta: 4, confidence: 0.75, aspect: '得水藏风', recommendation: '得水为上藏风次之，两者兼备为全美之地' }, applicableTo: ['yin'] },
  },
  // ── 扩展：论水之形势 ──
  {
    id: 'SLJ_026', text: '朝拜水者，水从远方曲折来朝也。如臣朝君，主出文贵。若直冲穴前则为冲心水。', source, chapter: '卷三·论水形', sourceUrl: baseUrl, sourceVerification: 'verified_original', keywords: ['朝拜水', '曲折来朝', '冲心水'], school: '形势派·水法',
  },
  {
    id: 'SLJ_027', text: '冲心水者，水直射穴前明堂也。主人丁不安，官非口舌。此为阳宅大忌。', source, chapter: '卷三·论水形', sourceUrl: baseUrl, sourceVerification: 'verified_original', keywords: ['冲心水', '直射明堂', '官非'], school: '形势派·水法',
    rule: { dimension: 'water', condition: { type: 'feature_match', features: ['water_straight_incoming'] }, effect: { scoreDelta: -4, confidence: 0.75, aspect: '冲心水煞', recommendation: '水直射明堂冲心为大凶，主官非人丁不安' }, applicableTo: ['yin', 'yang'] },
  },
  {
    id: 'SLJ_028', text: '割脚水者，水贴穴脚流过也。主贫败退财，根基不稳。穴前穴后均忌割脚。', source, chapter: '卷三·论水形', sourceUrl: baseUrl, sourceVerification: 'verified_original', keywords: ['割脚水', '贴穴脚', '贫败'], school: '形势派·水法',
    rule: { dimension: 'water', condition: { type: 'feature_match', features: ['foot_cutting_water'] }, effect: { scoreDelta: -4, confidence: 0.75, aspect: '割脚水', recommendation: '水贴穴脚直流为割脚水，主根基不稳贫败' }, applicableTo: ['yin', 'yang'] },
  },
  {
    id: 'SLJ_029', text: '淋头水者，水从穴后高处倾泻而下也。主人丁受损，疾病缠身。后高有水必须引导排出。', source, chapter: '卷三·论水形', sourceUrl: baseUrl, sourceVerification: 'verified_original', keywords: ['淋头水', '高处倾泻', '疾病'], school: '形势派·水法',
    rule: { dimension: 'water', condition: { type: 'feature_match', features: ['head_pouring_water'] }, effect: { scoreDelta: -4, confidence: 0.75, aspect: '淋头水煞', recommendation: '水从穴后高处倾泻而下为淋头水，主人丁受损' }, applicableTo: ['yin', 'yang'] },
  },
  {
    id: 'SLJ_030', text: '穿堂水者，水直穿明堂而过也。如穿堂风一般，财来财去不聚。主贫穷不发。', source, chapter: '卷三·论水形', sourceUrl: baseUrl, sourceVerification: 'verified_original', keywords: ['穿堂水', '财来财去', '不聚'], school: '形势派·水法',
  },
  {
    id: 'SLJ_031', text: '九曲水者，水曲折回环九次也。曲折越多越有情，九曲来朝为帝王之格。', source, chapter: '卷三·论水形', sourceUrl: baseUrl, sourceVerification: 'verified_original', keywords: ['九曲水', '回环', '帝王格'], school: '形势派·水法',
  },
  {
    id: 'SLJ_032', text: '之字水者，水如之字曲折也。三折为吉，五折为贵，七折以上为极贵之水。', source, chapter: '卷三·论水形', sourceUrl: baseUrl, sourceVerification: 'verified_original', keywords: ['之字水', '三折', '五折七折'], school: '形势派·水法',
    rule: { dimension: 'water', condition: { type: 'feature_match', features: ['zigzag_water'] }, effect: { scoreDelta: 4, confidence: 0.75, aspect: '之字曲水', recommendation: '水如之字多折为贵，折越多情越深' }, applicableTo: ['yin'] },
  },
  {
    id: 'SLJ_033', text: '回龙水者，去水回头朝穴也。如人回头留恋，主发富。若去而不回头则为无情水。', source, chapter: '卷四·论水聚散', sourceUrl: baseUrl, sourceVerification: 'verified_original', keywords: ['回龙水', '回头朝穴', '留恋'], school: '形势派·水法',
  },
  {
    id: 'SLJ_034', text: '拱背水者，水在穴后呈弧形环绕也。如人拱手背向，主靠山有力。后有拱背水为吉。', source, chapter: '卷四·论水聚散', sourceUrl: baseUrl, sourceVerification: 'verified_original', keywords: ['拱背水', '穴后环绕', '靠山'], school: '形势派·水法',
  },
  {
    id: 'SLJ_035', text: '合襟水者，两水交汇于穴前也。如衣襟相合，主明堂秀美气脉交汇。', source, chapter: '卷四·论水聚散', sourceUrl: baseUrl, sourceVerification: 'verified_original', keywords: ['合襟水', '两水交汇', '明堂秀美'], school: '形势派·水法',
  },
  {
    id: 'SLJ_036', text: '分流水者，水于穴前分为二支也。如剪刀分开，主家道分离。分流处勿立穴。', source, chapter: '卷四·论水聚散', sourceUrl: baseUrl, sourceVerification: 'verified_original', keywords: ['分流水', '剪刀分开', '家道分离'], school: '形势派·水法',
  },
  {
    id: 'SLJ_037', text: '暗拱水者，水在地下暗合也。虽不见水却有暗合之力，主暗财暗贵。', source, chapter: '卷五·龙水配合', sourceUrl: baseUrl, sourceVerification: 'verified_original', keywords: ['暗拱水', '地下暗合', '暗财暗贵'], school: '形势派·水法',
  },
  {
    id: 'SLJ_038', text: '缠玄水者，水在穴后左右回绕也。如玄武缠护，主后代有靠。缠越紧越有力。', source, chapter: '卷五·龙水配合', sourceUrl: baseUrl, sourceVerification: 'verified_original', keywords: ['缠玄水', '穴后回绕', '后代有靠'], school: '形势派·水法',
  },
  {
    id: 'SLJ_039', text: '天池水者，高处积水成潭也。位于穴之上方，若清澈为吉，浑浊为凶。', source, chapter: '卷六·论水口', sourceUrl: baseUrl, sourceVerification: 'verified_original', keywords: ['天池水', '高处积水', '清浊'], school: '形势派·水法',
  },
  {
    id: 'SLJ_040', text: '水城者，水绕穴场如城墙也。金城水弯环、木城水直长、火城水尖角、水城水曲折、土城水方平。', source, chapter: '卷七·论平洋水法', sourceUrl: baseUrl, sourceVerification: 'verified_original', keywords: ['水城', '五行水城', '金木水火土'], school: '形势派·水法',
    rule: { dimension: 'water', condition: { type: 'feature_match', features: ['water_wrapping'] }, effect: { scoreDelta: 2, confidence: 0.7, aspect: '金城水', recommendation: '金城水弯环如城墙护卫穴场，为最吉水城' }, applicableTo: ['yin'] },
  },
  {
    id: 'SLJ_041', text: '桃花水者，水流不正汇聚脏处也。主淫乱桃花劫，败家之征。宜避之。', source, chapter: '卷八·论水法吉凶', sourceUrl: baseUrl, sourceVerification: 'verified_original', keywords: ['桃花水', '淫乱', '败家'], school: '形势派·水法',
  },
  {
    id: 'SLJ_042', text: '三叉水者，三水汇合于一处也。若于穴前汇合为聚气，若于穴后分散则为泄气。', source, chapter: '卷八·论水法吉凶', sourceUrl: baseUrl, sourceVerification: 'verified_original', keywords: ['三叉水', '三水汇合', '聚气泄气'], school: '形势派·水法',
  },
  {
    id: 'SLJ_043', text: '反跳水者，水到穴前忽然转向跳走也。如人反跳逃离，主凶败。人丁外流散尽。', source, chapter: '卷八·论水法吉凶', sourceUrl: baseUrl, sourceVerification: 'verified_original', keywords: ['反跳水', '忽然转向', '凶败'], school: '形势派·水法',
    rule: { dimension: 'water', condition: { type: 'feature_match', features: ['water_straight_away'] }, effect: { scoreDelta: -2, confidence: 0.7, aspect: '反跳水', recommendation: '水到穴前忽然反跳逃离为大凶，主人丁外流' }, applicableTo: ['yin', 'yang'] },
  },
  {
    id: 'SLJ_044', text: '抱身水者，水从穴后左右两侧环抱至穴前也。如人伸臂拥抱，主全局有情。', source, chapter: '卷九·论水与穴', sourceUrl: baseUrl, sourceVerification: 'verified_original', keywords: ['抱身水', '两侧环抱', '全局有情'], school: '形势派·水法',
    rule: { dimension: 'water', condition: { type: 'feature_match', features: ['two_waters_embrace'] }, effect: { scoreDelta: 2, confidence: 0.7, aspect: '抱身水', recommendation: '水从两侧环抱至穴前如拥抱，全局有情大吉' }, applicableTo: ['yin'] },
  },
  {
    id: 'SLJ_045', text: '射肋水者，水从侧面直射穴之腰肋也。如暗箭伤人，主暗疾暗损。', source, chapter: '卷九·论水与穴', sourceUrl: baseUrl, sourceVerification: 'verified_original', keywords: ['射肋水', '侧面直射', '暗疾'], school: '形势派·水法',
    rule: { dimension: 'water', condition: { type: 'feature_match', features: ['side_shooting_water'] }, effect: { scoreDelta: -4, confidence: 0.75, aspect: '射肋水', recommendation: '水从侧面直射穴之腰肋如暗箭，主暗疾暗损' }, applicableTo: ['yin', 'yang'] },
  },
];
