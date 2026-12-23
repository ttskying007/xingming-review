/**
 * 《黄帝宅经》— 托名黄帝，唐以前古本（阳宅祖书）
 *
 * 阳宅理论之祖：阴阳二宅界定、二十四路、福德刑祸修方、
 * 五虚五实、宅墓互参、人宅相扶。
 * 原文来源：1994 重庆出版社《中国神秘文化典籍类编·堪舆集成》排印本
 * （OCR：补充资料_提取/类编_03堪舆集成1，汇考一 p53-77，排印清晰）。
 * 直录段经校通行本讹字后标 verified_original。
 */
import { FengshuiPassage } from './types';

const source = '黄帝宅经';

export const huangdiZhaijingPassages: FengshuiPassage[] = [
  // ── 序·宅为人本 ──
  {
    id: 'HDZJ_001', text: '夫宅者，乃是阴阳之枢纽，人伦之轨模。凡人所居，无不在宅，虽只大小不等，阴阳有殊，纵然客居一室之中，亦有善恶。大者大说，小者小论，犯者有灾，镇而祸止，犹药病之效也。', source, chapter: '堪舆集成·汇考一·序', sourceVerification: 'verified_original', keywords: ['阴阳枢纽', '人伦轨模', '宅法', '犯者有灾'], school: '阳宅派',
    rule: { dimension: 'overall', condition: { type: 'always' }, effect: { scoreDelta: 0, confidence: 0.85, aspect: '宅为阴阳枢纽', recommendation: '宅无论大小皆有善恶吉凶，犯者有灾、镇而祸止，评估阳宅须逐项勘察' }, applicableTo: ['yang'] },
  },
  {
    id: 'HDZJ_002', text: '故宅者人之本，人以宅为家居，若安即家代吉昌，若不安即门族衰微。坟墓川冈并同兹说：上之军国，次及州郡县邑，下之村坊署栅，乃至山居，但人所处皆其例焉。', source, chapter: '堪舆集成·汇考一·序', sourceVerification: 'verified_original', keywords: ['宅者人之本', '家代吉昌', '门族衰微'], school: '阳宅派',
  },
  // ── 总论·阴阳二宅 ──
  {
    id: 'HDZJ_003', text: '二十四路者，随宅大小，中院分四面，作二十四路：十干、十二支、乾艮坤巽，共为二十四路是也。乾坎艮震悉属于阳位，坤巽离兑悉属于阴位。是以阳不独王，以阴为得；阴不独王，以阳为得。如冬以温暖为德，夏以凉冷为德。', source, chapter: '堪舆集成·汇考一·总论', sourceVerification: 'verified_original', keywords: ['二十四路', '阳位阴位', '阴阳相得'], school: '阳宅派',
  },
  {
    id: 'HDZJ_004', text: '易诀云：阴得阳，如暑得凉，五姓咸和，百事俱昌。所以德位高壮蔼密即吉，重阴重阳则凶。阳宅更招东方北方，阴宅更招西方南方为凶也。', source, chapter: '堪舆集成·汇考一·总论', sourceVerification: 'verified_original', keywords: ['阴得阳如暑得凉', '重阴重阳则凶', '五姓咸和'], school: '阳宅派',
  },
  {
    id: 'HDZJ_005', text: '凡阳宅即有阳气抱阴，阴宅即有阴气抱阳。阴阳之宅者，即龙也。阳宅龙头在亥，尾在巳；阴宅龙头在巳，尾在亥。各有命坐，切忌犯也。', source, chapter: '堪舆集成·汇考一·总论', sourceVerification: 'verified_original', keywords: ['阳气抱阴', '宅龙', '龙头龙尾', '命坐'], school: '阳宅派',
  },
  // ── 福德刑祸修方 ──
  {
    id: 'HDZJ_006', text: '福德之方，勤依天道、天德、月德、生气到其位，即修令清洁阔厚，即一家获安，荣华富贵。刑祸之方缺复缺，犹恐灾殃枉相逐；福德之方拓复拓，子子孙孙受荣乐。', source, chapter: '堪舆集成·汇考一·总论', sourceVerification: 'verified_original', keywords: ['福德之方', '刑祸之方', '天德月德', '修方'], school: '阳宅派',
    rule: { dimension: 'overall', condition: { type: 'score_range', dimension: 'overall', min: 60 }, effect: { scoreDelta: 2, confidence: 0.75, aspect: '福德方修拓', recommendation: '宅局吉者宜再修拓福德之方使清洁阔厚，刑祸之方勿再扩建' }, applicableTo: ['yang'] },
  },
  {
    id: 'HDZJ_007', text: '凡修次第法：先修刑祸，后修福德，即吉；先修福德，后修刑祸，即凶。阴宅从巳起功逆转，阳宅从亥起功顺转。刑祸方用一百工，福德方用二百工压之，即吉。', source, chapter: '堪舆集成·汇考一·凡修次第法', sourceVerification: 'verified_original', keywords: ['修造次第', '先刑祸后福德', '工数镇压'], school: '阳宅派',
  },
  // ── 五虚五实 ──
  {
    id: 'HDZJ_008', text: '宅有五虚，令人贫耗；五实，令人富贵。宅大人少一虚，宅门大内小二虚，墙院不完三虚，井灶不处四虚，宅地多屋少庭院广五虚。宅小人多一实，宅大门小二实，墙院完全三实，宅小六畜多四实，宅水沟东南流五实。', source, chapter: '堪舆集成·汇考一·总论', sourceVerification: 'verified_original', keywords: ['五虚', '五实', '宅大人少', '水沟东南流'], school: '阳宅派',
    // 无规则：宅大人少/门大内小等特征引擎不产出（token 未登记，避免死规则），与 YZSS_021 五虚条同口径。
  },
  {
    id: 'HDZJ_009', text: '宅乃渐昌，勿弃宫堂。不衰莫移，故为受殃。舍居就广，未必有欢；计口半造，必得寿考。其田虽良，薅锄乃芳；其宅虽善，修移乃昌。', source, chapter: '堪舆集成·汇考一·总论', sourceVerification: 'verified_original', keywords: ['计口半造', '不衰莫移', '修移乃昌'], school: '阳宅派',
  },
  // ── 宅墓互参 ──
  {
    id: 'HDZJ_010', text: '宅统云：墓凶宅吉，子孙官禄；墓吉宅凶，子孙衣食不足；墓宅俱吉，子孙荣华；墓宅俱凶，子孙移乡绝种。得地得墓，龙骧虎步，物业滋川，财集仓库，子孙忠孝，天神佑助。', source, chapter: '堪舆集成·汇考一·总论', sourceVerification: 'verified_original', keywords: ['宅墓互参', '墓凶宅吉', '墓宅俱吉', '得地得墓'], school: '阳宅派',
    rule: { dimension: 'overall', condition: { type: 'always' }, effect: { scoreDelta: 0, confidence: 0.8, aspect: '阴阳二宅互参', recommendation: '阴宅阳宅吉凶互相消长，评断家运须墓宅并观，俱吉方许荣华' }, applicableTo: ['yin', 'yang'] },
  },
  {
    id: 'HDZJ_011', text: '子夏云：人因宅而立，宅因人得存，人宅相扶，感通天地，故不可独信命也。', source, chapter: '堪舆集成·汇考一·总论', sourceVerification: 'verified_original', keywords: ['人宅相扶', '感通天地', '不可独信命'], school: '阳宅派',
  },
  // ── 宅体喻象 ──
  {
    id: 'HDZJ_012', text: '宅以形势为身体，以泉水为血脉，以土地为皮肉，以草木为毛发，以舍屋为衣服，以门户为冠带。若得如斯，是事俨雅，乃为上吉。', source, chapter: '堪舆集成·汇考一·总论', sourceVerification: 'verified_original', keywords: ['宅体喻象', '形势身体', '泉水血脉', '门户冠带'], school: '阳宅派',
    rule: { dimension: 'overall', condition: { type: 'score_range', dimension: 'overall', min: 70 }, effect: { scoreDelta: 3, confidence: 0.8, aspect: '宅体俨雅', recommendation: '形势、水泉、土地、草木、舍屋、门户六者俱整俨雅，为上吉之宅' }, applicableTo: ['yang'] },
  },
  {
    id: 'HDZJ_013', text: '三元经云：地善即苗茂，宅吉即人荣。人之福者，喻如美貌之人；宅之吉者，如丑陋之子得好衣裳，神彩尤添一半。若命薄宅恶，即如丑人更又衣弊。故人之居宅，大须慎择。', source, chapter: '堪舆集成·汇考一·总论', sourceVerification: 'verified_original', keywords: ['地善苗茂', '宅吉人荣', '慎择居宅'], school: '阳宅派',
  },
  {
    id: 'HDZJ_014', text: '修来路即无不吉，犯抵路未尝安。假如近从东来入此宅住，后更修拓西方名抵路，却修拓东方名来路。凡人婚嫁买田、六畜致市、上官求利等，悉宜向宅福德方往来，久久吉庆；若刑祸方往来，久久不利。', source, chapter: '堪舆集成·汇考一·总论', sourceVerification: 'verified_original', keywords: ['来路抵路', '福德方往来', '修拓方位'], school: '阳宅派',
  },
];
