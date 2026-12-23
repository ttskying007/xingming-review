/**
 * 《管氏地理指蒙》— 旧题三国魏·管辂撰
 *
 * 形法派早期系统巨著，百篇十卷：论明堂、远势近形、应案、择向、
 * 复向定穴、四势三形、释水势、望气寻龙等，"来势为本、住形为末"
 * 与"山者龙之骨肉、水者龙之气血"为后世形法纲领。
 * 原文来源：1994 重庆出版社《中国神秘文化典籍类编·堪舆集成》排印本
 * （OCR：补充资料_提取/类编_03堪舆集成1，汇考六~十五 p165-434）。
 * 直录段经校 OCR 讹字后标 verified_original（锅→釜/整骤→崎岖/儿微→几微等）。
 */
import { FengshuiPassage } from './types';

const source = '管氏地理指蒙';

export const guanshiZhimengPassages: FengshuiPassage[] = [
  // ── 开明堂第十一 ──
  {
    id: 'GSZM_001', text: '明堂者，居中处正之名。发日月之精华，虚而聚气；限江山之支脉，积以施生。其形欲舒，其势欲迎。', source, chapter: '开明堂第十一', sourceVerification: 'verified_original', keywords: ['明堂', '虚而聚气', '形舒势迎'], school: 'luantou',
    rule: { dimension: 'xue', condition: { type: 'feature_match', features: ['mingtang_present'] }, effect: { scoreDelta: 3, confidence: 0.85, aspect: '明堂聚气', recommendation: '明堂虚而聚气、形舒势迎者，内气凝而外朝集' }, applicableTo: ['yin'] },
  },
  {
    id: 'GSZM_002', text: '其广如箕，其环如带，其横如舟，其圆如釜，轮乎其弓，急乎其弦，此所以分向背也。屈曲交牙，不倾不露，二宅无二致也。', source, chapter: '开明堂第十一', sourceVerification: 'verified_original', keywords: ['明堂形', '如箕如带', '不倾不露', '分向背'], school: 'luantou',
  },
  // ── 远势近形第十八 ──
  {
    id: 'GSZM_003', text: '来势为本，住形为末。知本知末者，则可以知龙之发将。如织之幅，如植之根。植不根则枯，织不幅则紊，火不薪则灭，水不脉则干。', source, chapter: '远势近形第十八', sourceVerification: 'verified_original', keywords: ['来势为本', '住形为末', '发将', '知本知末'], school: 'luantou',
  },
  {
    id: 'GSZM_004', text: '小水夹左右，大水横其前。是以山者龙之骨肉，水者龙之气血。气血调宁而荣卫敷畅，骨肉强壮而精神发越。寻龙至此而能事毕矣。', source, chapter: '远势近形第十八', sourceVerification: 'verified_original', keywords: ['山骨肉', '水气血', '荣卫敷畅', '精神发越'], school: 'luantou',
  },
  // ── 应案第二十 ──
  {
    id: 'GSZM_005', text: '应案之势，其实则一；应案之形，其说有二。如主客逢迎，情意酬酢；如男女配耦，阴阳倡和。穴之与应，如主之与客；穴之与案，如男之与女。', source, chapter: '应案第二十', sourceVerification: 'verified_original', keywords: ['应案', '主客逢迎', '男女配耦'], school: 'luantou',
    rule: { dimension: 'sand', condition: { type: 'feature_match', features: ['desk_mountain_present'] }, effect: { scoreDelta: 2, confidence: 0.8, aspect: '应案有情', recommendation: '案如男女配耦、应如主客逢迎，内案外应情意相通则穴气固' }, applicableTo: ['yin'] },
  },
  {
    id: 'GSZM_006', text: '崎岖中不难于案应，而难于端巧；夷易中不易有案应，有案应者便为真贵之应。真龙正穴与应案相合者，十之七八。盖真龙正穴，未作穴先作朝，宁有不合者。', source, chapter: '应案第二十', sourceVerification: 'verified_original', keywords: ['夷易案应', '真贵之应', '未作穴先作朝'], school: 'luantou',
  },
  // ── 得穴第二十二 ──
  {
    id: 'GSZM_007', text: '势若是而形非，形若全而势阙；势若往而形奔，形若到而势绝；势若顺而形背，形若连而势泄；势若续而形孤，形若居而势越；势若聚而形分，形若安而势兀。', source, chapter: '得穴第二十二', sourceVerification: 'verified_original', keywords: ['形势十病', '势往形奔', '形全势阙'], school: 'luantou',
  },
  // ── 择向第二十三 ──
  {
    id: 'GSZM_008', text: '择向之法，乘其应也。取日月照临之象，得方诸致感之神。后来兮为主，前来兮为宾。奇峰特发，固可直中而取的；群峦密联，则均里以平分。单峰取其中，两峰取其坳。', source, chapter: '择向第二十三', sourceVerification: 'verified_original', keywords: ['择向乘应', '主宾', '单峰取中', '两峰取坳'], school: 'luantou',
  },
  {
    id: 'GSZM_009', text: '穴不欲露水，水不欲露坟，深居潭潭之府，乃为堂堂之贵人。其为不露，是以为珍。抱龙则贵，反龙为屯。抱龙为龙荡，反龙为龙奔。', source, chapter: '择向第二十三', sourceVerification: 'verified_original', keywords: ['不露为珍', '抱龙则贵', '反龙为屯'], school: 'luantou',
    rule: { dimension: 'water', condition: { type: 'feature_match', features: ['water_embrace'] }, effect: { scoreDelta: 3, confidence: 0.85, aspect: '水抱龙贵', recommendation: '水抱穴场深居潭潭之府为贵，水反则龙气奔散为屯' }, applicableTo: ['yin'] },
  },
  // ── 复向定穴第二十四 ──
  {
    id: 'GSZM_010', text: '立穴之法，复向以决。复向之自，见穴始出。顺势逆形，随形探骨，拟穴指向，复向定窟。', source, chapter: '复向定穴第二十四', sourceVerification: 'verified_original', keywords: ['复向定穴', '顺势逆形', '随形探骨'], school: 'luantou',
  },
  {
    id: 'GSZM_011', text: '窟必有的，的则不突；窟必有容，容则不亢；窟必应水，水则不脱；窟必应向，向则不越；窟必应于四辅，四辅成列；窟必应于三形，三形众纬；窟必有唇，唇不吐舌；窟必有额，额不散阔；窟必有颔，颔不尖喙；窟必有脐，脐非腹拙。', source, chapter: '复向定穴第二十四', sourceVerification: 'verified_original', keywords: ['窟诀', '有的有容', '有唇有脐', '应水应向'], school: 'luantou',
  },
  {
    id: 'GSZM_012', text: '窟如仰掌，掌心盛物；窟如覆握，握口撮溢；窟如献掌，非犁辟之峭立。仰掌穴在低坪，阳水聚于其中；覆握结在垂坡。', source, chapter: '复向定穴第二十四', sourceVerification: 'verified_original', keywords: ['仰掌', '覆握', '献掌', '掌心盛物'], school: 'luantou',
  },
  // ── 四势三形第八十五 ──
  {
    id: 'GSZM_013', text: '来山为势，结穴为形。形真则势住，势住则形成。形成欲应特，应特欲流平。流应相合，形势相登，则为昌炽之佳城。', source, chapter: '四势三形第八十五', sourceVerification: 'verified_original', keywords: ['来山为势', '结穴为形', '形势相登', '佳城'], school: 'luantou',
  },
  {
    id: 'GSZM_014', text: '左右前后兮，谓之四势；山水应案兮，谓之三形。来龙为发迹势，向首为趣集势，左右为拱辅势，明堂为含蓄势。', source, chapter: '四势三形第八十五', sourceVerification: 'verified_original', keywords: ['四势', '三形', '拱辅势', '含蓄势'], school: 'luantou',
  },
  {
    id: 'GSZM_015', text: '如乱衣投算，如枯株老蘖，为淫蛊势；如鸟喙姜芽，如开拳伸指，为分擘势；如盆倾斗泻，如流槎倒竿，为脱败势；如锋芒匕首，如犁镵枪刃，为刑伤势。', source, chapter: '四势三形第八十五', sourceVerification: 'verified_original', keywords: ['四凶势', '淫蛊', '分擘', '脱败', '刑伤'], school: 'luantou',
  },
  {
    id: 'GSZM_016', text: '如悬钟覆釜，为端净势；如掌心握口，为融结势；点点如贯珠，节节如琫带，为连续势；翼翼如卫从，如子弟，为夹从势；内活如钱，外圆如月，为停聚势。', source, chapter: '四势三形第八十五', sourceVerification: 'verified_original', keywords: ['吉势', '端净', '融结', '连续', '停聚'], school: 'luantou',
  },
  // ── 释水势第九十五 ──
  {
    id: 'GSZM_017', text: '先观山形，后观水势。山有行止，水分向背。乘其所聚，从其所会。敛其方中，巡其圜外。', source, chapter: '释水势第九十五', sourceVerification: 'verified_original', keywords: ['先山后水', '山行止', '水向背', '乘聚从会'], school: 'luantou',
    rule: { dimension: 'water', condition: { type: 'feature_match', features: ['water_gathering'] }, effect: { scoreDelta: 2, confidence: 0.8, aspect: '乘其所聚', recommendation: '水以聚会为吉，乘其所聚从其所会，向水立穴气所归附' }, applicableTo: ['yin'] },
  },
  {
    id: 'GSZM_018', text: '似生蛇出穴，蜿蜒而环绕；抱如玉带围腰，悠扬而停憩。水之妙无过此二者。', source, chapter: '释水势第九十五', sourceVerification: 'verified_original', keywords: ['生蛇出穴', '玉带围腰', '蜿蜒环绕'], school: 'luantou',
    rule: { dimension: 'water', condition: { type: 'feature_match', features: ['water_curved_incoming', 'water_embrace'] }, effect: { scoreDelta: 4, confidence: 0.9, aspect: '玉带环腰', recommendation: '水如生蛇蜿蜒、玉带围腰环抱悠扬者，为水法之最妙' }, applicableTo: ['yin'] },
  },
  {
    id: 'GSZM_019', text: '交锁翻盆，有兴有废；合荣分派，有祥有渗。来不欲冲，行不欲脱，去而复留，潴而复泄。如摆练铺帘，如缺环半月。无倾泻瀑溅，无云奔砍射。', source, chapter: '释水势第九十五', sourceVerification: 'verified_original', keywords: ['交锁主兴', '翻盆主废', '来不欲冲', '去而复留'], school: 'luantou',
    rule: { dimension: 'water', condition: { type: 'feature_match', features: ['water_straight_incoming'] }, effect: { scoreDelta: -3, confidence: 0.85, aspect: '冲射之水', recommendation: '水来直冲如云奔砍射者凶，须有拦截使去而复留' }, applicableTo: ['yin'] },
  },
  {
    id: 'GSZM_020', text: '掷面冲心，颈经隔涉；内荡无城，明堂破裂。忌其溜筑长槽，忌其偏枪斡割，忌其摇旌反弓，忌其崩唇夹胁。', source, chapter: '释水势第九十五', sourceVerification: 'verified_original', keywords: ['掷面冲心', '摇旌反弓', '明堂破裂'], school: 'luantou',
    rule: { dimension: 'water', condition: { type: 'feature_match', features: ['reverse_bow_water'] }, effect: { scoreDelta: -4, confidence: 0.9, aspect: '反弓之忌', recommendation: '水势摇旌反弓、掷面冲心者大忌，主明堂破裂气散' }, applicableTo: ['yin'] },
  },
  {
    id: 'GSZM_021', text: '乾流源竭者，殡残之家；襟江带湖者，将相之穴。亦有穴结于此而水潴于彼者，穴上虽不见水，暗拱之势为力更大。', source, chapter: '释水势第九十五', sourceVerification: 'verified_original', keywords: ['乾流源竭', '襟江带湖', '暗拱之势'], school: 'luantou',
  },
  // ── 望气寻龙第一○○ ──
  {
    id: 'GSZM_022', text: '形非势不生，势非形不结。大地无形，非无形也，形在乎几微之内，非若精神之发见乎外。能于无势无形之内而索之，则地理之能事思过半矣。', source, chapter: '望气寻龙第一○○', sourceVerification: 'verified_original', keywords: ['形势相生', '大地无形', '几微之内'], school: 'luantou',
  },
];
