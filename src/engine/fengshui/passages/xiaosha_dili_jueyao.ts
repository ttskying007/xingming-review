/**
 * 《消砂经·地理诀要》（秘传地理龙经诀法）
 *
 * 出自明万历三十年（1602）余氏怡庆堂刊《重订校正魁板句解消砂经节图地理诀要雪心赋》卷五，
 * 内容为杨公一脉口诀歌体：寻龙点穴总诀、寻龙砂法论、五星砂法论、
 * 水城十诀、进退神砂法、杨公十三怕、消砂断法。
 * 本地扫描 OCR 后逐条校对（补充资料_提取/重订校正魁板句解消砂经节图地理诀要雪心赋*.ocr.txt 第98~119页）。
 * 石印木刻 OCR 讹字较多，校对稿以 paraphrased 为主，通行歌诀互证者标 verified_original。
 */
import { FengshuiPassage } from './types';

const source = '消砂经·地理诀要';

export const xiaoshaDiliJueyaoPassages: FengshuiPassage[] = [
  // ── 寻龙点穴总诀 ──
  {
    id: 'XSJ_001', text: '高山行龙从起伏认势，平地寻龙草蛇灰线。第一点穴不拘多少，取脉如何；砂水皆朝聚，便可其中取。', source, chapter: '龙经诀法', sourceVerification: 'paraphrased', keywords: ['起伏认势', '草蛇灰线', '砂水朝聚'], school: 'luantou',
    rule: { dimension: 'xue', condition: { type: 'always' }, effect: { scoreDelta: 0, confidence: 0.85, aspect: '点穴总诀', recommendation: '高山龙看起伏，平地龙寻草蛇灰线，砂水皆朝聚处便可取穴' }, applicableTo: ['yin'] },
  },
  {
    id: 'XSJ_002', text: '来龙出身好，两畔要生爪护送，三枝出中心为贵。龙行分八字，左右须回顾，上分下合。', source, chapter: '龙经诀法', sourceVerification: 'paraphrased', keywords: ['爪护送', '中出为贵', '分八字', '上分下合'], school: 'luantou',
  },
  {
    id: 'XSJ_003', text: '登山寻水口，入穴看明堂。水口明堂聚方美。', source, chapter: '龙经诀法', sourceVerification: 'verified_original', keywords: ['登山看水口', '入穴看明堂'], school: 'luantou',
  }, // B1559：总诀型 always+0 分伪 rule 撤除（幽灵收尾，删 rule 留条文）
  {
    id: 'XSJ_004', text: '前后有尖峰，定出状元公。四畔高，贵足田禾；明堂容万马，声价传天下。', source, chapter: '龙经诀法', sourceVerification: 'paraphrased', keywords: ['尖峰', '状元', '明堂容万马'], school: 'luantou',
  },
  {
    id: 'XSJ_005', text: '龙脉屈曲似生蛇，便是富豪家。葬后无顺恼，山水定相就。', source, chapter: '龙经诀法', sourceVerification: 'paraphrased', keywords: ['屈曲生蛇', '富豪家'], school: 'luantou',
    rule: { dimension: 'dragon', condition: { type: 'feature_match', features: ['dragon_undulating'] }, effect: { scoreDelta: 5, confidence: 0.8, aspect: '龙脉屈曲', recommendation: '龙脉屈曲如生蛇行为吉，僵直无动为凶' }, applicableTo: ['yin'] },
  },
  {
    id: 'XSJ_006', text: '要明倒杖盖粘倚撞，砂水两宜好。棺脉两相就，剥花如接木。正龙要平原，横龙要截腰。', source, chapter: '龙经诀法', sourceVerification: 'paraphrased', keywords: ['盖粘倚撞', '棺脉相就', '横龙截腰'], school: 'luantou',
  },
  {
    id: 'XSJ_007', text: '砂要缠了缠，水要回了回，四脉要不离，稳棺要不离脉，风水牢。', source, chapter: '龙经诀法', sourceVerification: 'paraphrased', keywords: ['砂缠水回', '不离脉'], school: 'luantou',
  },
  {
    id: 'XSJ_008', text: '水口捍门高，石骨河江浮，名为镇水口，神镇水口开魅而避。水城三五曲，家富牛田足；更喜有罗星、田塔并水砌。', source, chapter: '龙经诀法', sourceVerification: 'paraphrased', keywords: ['捍门', '镇水口', '水城三五曲', '罗星田塔'], school: 'luantou',
    rule: { dimension: 'water', condition: { type: 'score_range', dimension: 'water', min: 70 }, effect: { scoreDelta: 3, confidence: 0.8, aspect: '水城屈曲', recommendation: '水城三五曲环绕、水口有捍门罗星镇锁，主家富绵远' }, applicableTo: ['yin', 'yang'] },
  },
  {
    id: 'XSJ_009', text: '龙虎转弯抱，田地遍乡村；左右如瓜瓠，明堂聚气高富。莫教龙欺虎，莫教虎欺龙。', source, chapter: '龙经诀法', sourceVerification: 'paraphrased', keywords: ['龙虎转弯', '龙虎相欺'], school: 'luantou',
  },
  {
    id: 'XSJ_010', text: '突高要不当风，低要不失脉。急龙扦缓处，缓龙扦急处；明堂聚处要圆，龙要来了来，穴要止了止。', source, chapter: '龙经诀法', sourceVerification: 'paraphrased', keywords: ['不当风', '不失脉', '急缓相济'], school: 'luantou',
  },
  // ── 明堂水口三看 ──
  {
    id: 'XSJ_011', text: '第一看龙法，全凭水抱身；第二看明堂，全凭水口砂；第三看四顾，须用护送周。', source, chapter: '寻龙砂法论', sourceVerification: 'paraphrased', keywords: ['三看', '水抱身', '水口砂', '护送'], school: 'luantou',
  },
  {
    id: 'XSJ_012', text: '明堂返向外，子息离乡奔；来去水如箭，即便见灾殃。当面射穴，子孙定离乡。龙虎似推车，田地不留些。', source, chapter: '寻龙砂法论', sourceVerification: 'paraphrased', keywords: ['明堂返向外', '水如箭', '龙虎推车'], school: 'luantou',
    rule: { dimension: 'sand', condition: { type: 'feature_match', features: ['sand_flying_away'] }, effect: { scoreDelta: -5, confidence: 0.8, aspect: '龙虎推车', recommendation: '龙虎砂顺水直去如推车，明堂返向外，主退败离乡' }, applicableTo: ['yin', 'yang'] },
  },
  {
    id: 'XSJ_013', text: '好地恰似羊见犬，回头顾；好地恰如公抱孙，常在怀里暖。左右山形如茅茨，儿孙遭迍邅。', source, chapter: '寻龙砂法论', sourceVerification: 'paraphrased', keywords: ['羊见犬回头', '公抱孙', '有情环顾'], school: 'luantou',
  },
  {
    id: 'XSJ_014', text: '寻龙从源头看到源尾，砂形横弄气形逼不成穴。看山望势好，寻龙踏穴看山格。', source, chapter: '寻龙砂法论', sourceVerification: 'paraphrased', keywords: ['源头源尾', '望势踏穴'], school: 'luantou',
  },
  // ── 水城十诀 ──
  {
    id: 'XSJ_015', text: '第一水城怕割脚，下后刀镰研；第二水城怕返弓，返走主孤寡；第三水城怕直射，军贼伤离；第四水城怕穿中，穴人丁不敦。', source, chapter: '水城十诀', sourceVerification: 'paraphrased', keywords: ['割脚', '返弓', '直射', '穿中'], school: 'luantou',
    rule: { dimension: 'water', condition: { type: 'feature_match', features: ['river_back_bow'] }, effect: { scoreDelta: -6, confidence: 0.85, aspect: '水城返弓', recommendation: '水城割脚、返弓、直射、穿中皆为凶格，主伤丁破财' }, applicableTo: ['yin', 'yang'] },
  },
  {
    id: 'XSJ_016', text: '第五水城怕申长，换妻妾；第六水城无关抱，下了终不好；第七水城去超七，下了绝根苗。', source, chapter: '水城十诀', sourceVerification: 'paraphrased', keywords: ['无关抱', '水去无收'], school: 'luantou',
  },
  {
    id: 'XSJ_017', text: '第八水城手掌法，退尽血财牛；第九水城怕冲脚，下了田庄落；第十水冲玄武背，公事遭徒配。', source, chapter: '水城十诀', sourceVerification: 'paraphrased', keywords: ['冲脚', '冲玄武背'], school: 'luantou',
  },
  {
    id: 'XSJ_018', text: '两边合来停仔细看：左边返射长男死，右边返射少男凶；两边冲来为大杀，直射中子受灾殃。箭归左畔长男死，箭归右边少男凶。', source, chapter: '水城十诀', sourceVerification: 'paraphrased', keywords: ['返射', '箭水', '房分应凶'], school: 'luantou',
  },
  // ── 进退神砂法 ──
  {
    id: 'XSJ_019', text: '进神山上接层层，管富贵出英雄；进神之山连仓库，进粮又进谷。退神入明堂，子孙渐败乡；退神顺水去，家业渐消磨。', source, chapter: '进退神砂法', sourceVerification: 'paraphrased', keywords: ['进神', '退神', '仓库'], school: 'luantou',
  },
  {
    id: 'XSJ_020', text: '进田笔逆水生，踏着笔头财便发；退田笔顺水出，家财田地俱卖了。笔山要看长短：长者是刀山，短者是笔山。', source, chapter: '进退神砂法', sourceVerification: 'paraphrased', keywords: ['进田笔', '退田笔', '逆水顺水'], school: 'luantou',
  },
  // ── 杨公十三怕 ──
  {
    id: 'XSJ_021', text: '其中却有十三怕：一怕空匾，二怕散，三怕脚飞，四怕反，五怕泄气，六怕水牵，七怕明堂水不合，八怕凹风，九怕逼，十怕面前头直，十一孤单，十二怕麓，十三怕更覆头。', source, chapter: '杨公十三怕', sourceVerification: 'paraphrased', keywords: ['十三怕', '凹风', '孤单', '泄气'], school: 'luantou',
    rule: { dimension: 'xue', condition: { type: 'score_range', dimension: 'xue', max: 45 }, effect: { scoreDelta: -3, confidence: 0.75, aspect: '犯十三怕', recommendation: '穴场犯空匾、脚飞、泄气、凹风、逼窄、孤单等十三怕者不可下' }, applicableTo: ['yin'] },
  },
  {
    id: 'XSJ_022', text: '第一要识龙祖宗，贪狼之星并巨武；第二要识穴中玄，上分下合尖与圆；第三要识砂形样，吉凶在其上；第四要识水金城，弯环抱似眠弓。', source, chapter: '杨公十要', sourceVerification: 'paraphrased', keywords: ['识龙祖宗', '上分下合', '水金城眠弓'], school: 'luantou',
  },
  {
    id: 'XSJ_023', text: '第五要识明堂法，左右金鱼要交接；第六要识龙与虎，五星金木水火土；第七要识面前朝，贵人笔架耸云霄；第八要识面前案，高大方圆要平正。', source, chapter: '杨公十要', sourceVerification: 'paraphrased', keywords: ['金鱼交接', '面前朝案'], school: 'luantou',
  },
  // ── 裁龙点穴法 ──
  {
    id: 'XSJ_024', text: '龙旋左来穴居右，龙旋右来穴居左。斜脉取正，直脉取曲，急脉取缓，缓脉取急，高山取窟，平地取突。', source, chapter: '裁龙诀', sourceVerification: 'verified_original', keywords: ['左旋右旋', '急缓窝突', '裁龙'], school: 'luantou',
    rule: { dimension: 'xue', condition: { type: 'always' }, effect: { scoreDelta: 0, confidence: 0.85, aspect: '裁穴对法', recommendation: '斜取正、直取曲、急取缓、缓取急，高山取窟、平地取突' }, applicableTo: ['yin'] },
  },
  {
    id: 'XSJ_025', text: '俯者为阴，仰者为阳；动者为生，静者为死。强弱顺逆要取旺处，葬其所聚；八风要藏，金鱼要合。', source, chapter: '裁龙诀', sourceVerification: 'paraphrased', keywords: ['俯仰阴阳', '动生静死', '藏八风'], school: 'luantou',
  },
  {
    id: 'XSJ_026', text: '高不露胸，低不脱脉，龙穴分明何劳心力。似有似无，藏踪闪迹，草蛇灰线仔细寻。仰掌平坡铺毡展席，头等形模。', source, chapter: '裁龙诀', sourceVerification: 'paraphrased', keywords: ['高不露胸', '低不脱脉', '铺毡展席'], school: 'luantou',
  },
  {
    id: 'XSJ_027', text: '平洋高一寸便是山根基，微茫水更要就水认泥痕。万里平如掌，二十四山都设向，中间相水便安坟。', source, chapter: '裁龙诀', sourceVerification: 'verified_original', keywords: ['高一寸为山', '平洋相水', '微茫水'], school: 'luantou',
    rule: { dimension: 'xue', condition: { type: 'feature_match', features: ['plain_micro_relief'] }, effect: { scoreDelta: 5, confidence: 0.85, aspect: '平洋寸高', recommendation: '平洋以寸高为山根基，以微茫界水定穴' }, applicableTo: ['yin'] },
  },
  {
    id: 'XSJ_028', text: '山厚人肥，山瘦人饥；山清人贵，山浊人迷；山宁人聚，山走人离；山雄人勇，山缩人低；山顺人孝，山逆人乖。', source, chapter: '裁龙诀', sourceVerification: 'verified_original', keywords: ['山厚人肥', '山清人贵', '山走人离'], school: 'luantou',
  },
  {
    id: 'XSJ_029', text: '有龙无穴官司减，有穴无龙家无老翁。龙穴端正，富贵自定；左右直长，退败堪伤。', source, chapter: '裁龙诀', sourceVerification: 'paraphrased', keywords: ['有龙无穴', '龙穴端正'], school: 'luantou',
  },
  // ── 消砂断法 ──
  {
    id: 'XSJ_030', text: '不会消砂，凶祸如麻。砂水斜流何足为奇，前后弯弓富贵无亏；左右斜飞，千万莫下。水怕直流牵动，倾泻退败凶也。', source, chapter: '消砂断法', sourceVerification: 'paraphrased', keywords: ['消砂', '斜飞', '直流牵动'], school: 'luantou',
    rule: { dimension: 'sand', condition: { type: 'feature_match', features: ['sand_flying_away'] }, effect: { scoreDelta: -4, confidence: 0.8, aspect: '砂斜飞', recommendation: '左右砂斜飞、水直流牵动皆主退败，须弯抱有情' }, applicableTo: ['yin'] },
  },
  {
    id: 'XSJ_031', text: '松山朝水聚，财宝如山；山飞水走，山斜财散人离。无送无朝，定是孤寒之地。', source, chapter: '消砂断法', sourceVerification: 'paraphrased', keywords: ['山飞水走', '无送无朝', '孤寒'], school: 'luantou',
  },
  {
    id: 'XSJ_032', text: '龙来长定断，穴凶龙吉先贫后富，居官穴吉龙凶先富后贫。龙穴砂水四畔要美，得此口诀知吉知凶。', source, chapter: '消砂断法', sourceVerification: 'paraphrased', keywords: ['龙吉穴凶', '四畔要美'], school: 'luantou',
  },
  {
    id: 'XSJ_033', text: '其水有交腮来者为之蟹眼，有弯抱者为之金鱼。直去直来木星最恶，斜侧尖峰火速无疑，屈曲之玄水星贵格，为世上之难求。', source, chapter: '消砂断法', sourceVerification: 'verified_original', keywords: ['蟹眼金鱼', '之玄水星', '直木斜火'], school: 'luantou',
    rule: { dimension: 'water', condition: { type: 'score_range', dimension: 'water', min: 70 }, effect: { scoreDelta: 3, confidence: 0.8, aspect: '之玄贵格', recommendation: '水屈曲之玄为水星贵格，直去直来如木星最恶' }, applicableTo: ['yin', 'yang'] },
  },
  {
    id: 'XSJ_034', text: '前面若有返砂，官不久留富不长。真龙不怕恶水，好砂自无逆情；龙穴分明，砂水自然相应。', source, chapter: '消砂断法', sourceVerification: 'paraphrased', keywords: ['返砂', '真龙恶水'], school: 'luantou',
  },
  {
    id: 'XSJ_035', text: '朱雀若无横案遮，逃散破除家；左右无遮水口空，富贵终不久。四畔罗城似铁瓮，家富结缔隆。', source, chapter: '消砂断法', sourceVerification: 'paraphrased', keywords: ['横案遮', '罗城铁瓮', '水口空'], school: 'luantou',
    rule: { dimension: 'sand', condition: { type: 'feature_match', features: ['no_front_table'] }, effect: { scoreDelta: -4, confidence: 0.75, aspect: '朱雀无案', recommendation: '穴前无横案遮拦则堂气逃散，主家业破退' }, applicableTo: ['yin', 'yang'] },
  },
  {
    id: 'XSJ_036', text: '独山无从脉孤单，只作僧堂及社坛；孤龙此山只好为僧道，或作神坛。劈脉分枝伤龙败脉，蚕蛾自入网。', source, chapter: '消砂断法', sourceVerification: 'paraphrased', keywords: ['独山孤单', '僧堂社坛', '劈脉分枝'], school: 'luantou',
  },
];
