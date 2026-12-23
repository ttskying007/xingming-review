/**
 * 神煞全量库 — 301 神煞 DSL 定义
 * ---------------------------------------------------------------
 * 分类：正统吉神 56 / 中性 38 / 大凶灾煞 92 / 婚恋 26 / 小儿关煞 89
 *
 * method DSL 规则（由 shensha_calc.ts 解析执行）：
 *   offset:<n>:<base>            以 base(年支/月支)顺数 n 位命中（n∈[0,11]）
 *   ganmap:<key>:<base>          天干查支表（key: tianyi|taiji|lu|suide|suidehe|yangren|yinren|wenchang|wenqu|jinyu|guoyin|hongyan|tiangui|yugui，base: daygan|yeargan）
 *   sanhe:<key>:<base>           三合局查表（key: yima|taohua|huagai|jiangxing|jiesha|zaisha|wangshen|ziwei，base: year，命中查年支与日支）
 *   monthgan:<key>               月支查干/支表（key: tiande|tiandehe|yuede|yuedehe|tianshe|bujiang|tiancang|wufu|tianwu|tianchu|wangwang|xueji|yueyan|yuesha|yueen|dexiu_de|dexiu_xiu），值可为 string|string[]，命中柱天干或柱地支
 *   changsheng:<stage>           十二长生（stage 中文：长生/沐浴/冠带/临官/帝旺/衰/病/死/墓/绝/胎/养）
 *   kongwang:<base>              空亡（以 base 定旬，柱支落入即命中）
 *   clash:<base> / liuhe:<base>  与 base 相冲 / 六合
 *   xing:<base> / hai:<base>     与 base 三刑 / 六害
 *   hongluan:<base> / tianxi:<base>  红鸾 (15-yIdx)%12 / 天喜 (21-yIdx)%12
 *   sanqi:<type>                 三奇（tianshang/dixia/renzhong）
 *   custom:fuxinggui / liuxia    B268 岁干查支（福星贵人双源歌诀 / 流霞神峰单源不计分）
 *   custom:xuetang / ciguan      B268 年命纳音查干支组合（长生学堂 / 临官词馆）
 *   children:<key>               小儿关煞四则（yanwang/jiangjun/sizhu/bairi）
 *   tianshe                      天赦（春戊寅/夏甲午/秋戊申/冬甲子）
 *   custom:<name>                特殊规则（shensha_calc.ts 内独立实现）
 *   alias:<name>                 复用同名神煞的规则（不重复计分，仅展示）
 *   combo:<A>:<B>                同时命中 A 与 B 才触发
 *   na                           仅释义展示，暂不参与计算（歌诀已补全）
 *
 * scope：natal 命盘 / dayun 大运 / liunian 流年 / xiaoyun 小运 / all 全维度
 */

export type ShenshaCategory = 'ji' | 'neutral' | 'xiong' | 'marriage' | 'children';
export type ShenshaScope = 'natal' | 'dayun' | 'liunian' | 'xiaoyun' | 'all';

export interface ShenshaDef {
  /** 唯一编号：j-吉神 / n-中性 / x-灾煞 / m-婚恋 / c-关煞 */
  id: string;
  /** 神煞名称 */
  name: string;
  /** 吉凶分类 */
  category: ShenshaCategory;
  /** 作用维度 */
  scope: ShenshaScope;
  /** 基准（如 日干 / 年支 / 月支） */
  base?: string;
  /** 计算规则 DSL */
  method: string;
  /** 含义解说 */
  meaning: string;
  /** 吉凶分数（-10 ~ 10） */
  score?: number;
}

// ── 正统吉神 56 ────
const SHENSHA_JI: ShenshaDef[] = [
  // 贵人 / 德神（j001-j007）
  { id: 'j001', name: '天乙贵人', category: 'ji', scope: 'all', base: '年干·日干', method: 'ganmap:tianyi:both', meaning: '最吉之神，逢凶化吉，贵人扶持', score: 8 },
  { id: 'j002', name: '太极贵人', category: 'ji', scope: 'all', base: '日干', method: 'ganmap:taiji:daygan', meaning: '主聪明好学，有钻研精神，逢凶化吉', score: 6 },
  { id: 'j003', name: '天德', category: 'ji', scope: 'all', base: '月支', method: 'monthgan:tiande', meaning: '天地德合，主慈善温和，解一切凶煞', score: 7 },
  { id: 'j004', name: '月德', category: 'ji', scope: 'all', base: '月支', method: 'monthgan:yuede', meaning: '月之德神，主福德深厚，化凶为吉', score: 7 },
  { id: 'j005', name: '天德合', category: 'ji', scope: 'all', base: '月支', method: 'monthgan:tiandehe', meaning: '天德之合，福气加倍', score: 5 },
  { id: 'j006', name: '月德合', category: 'ji', scope: 'all', base: '月支', method: 'monthgan:yuedehe', meaning: '月德之合，化煞助吉', score: 5 },
  // B1735 德秀贵人：《三命通会·论德秀贵人》通行版，月支三合定德/秀干；神峰通考 L3019
  // 「临德秀之方」候选实装。未做「无破冲克压」复验（简化，见台账二百八十九）。
  { id: 'j072', name: '德秀贵人（德）', category: 'ji', scope: 'all', base: '月支', method: 'monthgan:dexiu_de', meaning: '德者本月旺干，主性温厚慈祥、逢凶化吉', score: 6 },
  { id: 'j073', name: '德秀贵人（秀）', category: 'ji', scope: 'all', base: '月支', method: 'monthgan:dexiu_xiu', meaning: '秀者合月旺干，主聪明俊秀、文才出众', score: 6 },
  // B3017 旌德/旌钺（《三命通会》论天月德段 L595-596 季节三合系吉煞；经云「一神主旌德
  // 五世不贫穷，内有旌钺煞将相及三公，德钺相会不贵即富」）
  { id: 'j074', name: '旌德煞', category: 'ji', scope: 'all', base: '月支三合组→日/时柱', method: 'custom:jingde', meaning: '一神主旌德五世不贫穷（通会 L595：寅午戌月丙日时、亥卯未月甲日时、申子辰月壬日时、巳酉丑月庚日时——月支三合组见专干于日/时柱）', score: 3 },
  { id: 'j075', name: '旌钺煞', category: 'ji', scope: 'all', base: '月支三合组→时柱', method: 'custom:jingyue', meaning: '内有旌钺煞将相及三公，德钺相会不贵即富（通会 L596 两式：A 式寅午戌寅时、亥卯未亥时、申子辰申时、巳酉丑巳时=月支三合组四生支时柱；B 式寅午戌见辛亥、亥卯未见己、申子辰见丁、巳酉丑见乙=专干见日/时柱；机判 A 式主口径+B 式辅口径，德钺相会语义注记）', score: 4 },
  // B3018 魁星（《三命通会》论学堂词馆·魁星科名附 L724 剥标签行号；诗诀 L5885-5886）
  { id: 'j076', name: '魁星', category: 'ji', scope: 'all', base: '日柱·时柱', method: 'custom:kuixing', meaning: '甲辰一旬（甲辰至癸丑十位）俱在日时上无不及第，两三位者必中前名；又云丁亥辛卯庚戌为魁星，日时遇者多占解省殿魁（通会 L724 两说并取=超集机判；真魁星=甲辰丁未庚戌癸丑四位，逐方旺气加于辰戌丑未之上——子集强化词面为语义注记不另计分；诗诀「魁星若也逢官位定是神童腹隐贵」逢官星=组合语义注记；「四柱内两见干合谓之岁首星」「命建之月谓之岁窠主词学」判据歧义诚实登记不机判；原文「十二位」与甲辰至癸丑十位枚举矛盾，从枚举；L724 尾第三式=年支寅申巳亥四生支本年五虎遁起四位干支（癸巳年甲寅/丁巳/庚申/癸亥、丁卯年壬寅/乙巳/戊申/辛亥）日时遇之亦为魁星——三式并取超集机判）', score: 4 },
  // B3020 天喜神（四时系）（《三命通会》L705「此外又有天喜神春戌夏丑秋辰冬未遇者主欢欣」）
  { id: 'j077', name: '天喜神', category: 'ji', scope: 'all', base: '四柱支', method: 'custom:tianxishen', meaning: '此外又有天喜神，春戌夏丑秋辰冬未，遇者主欢欣（通会 L705；与 j022 天喜（红鸾系年支婚恋义）撞名另义分条——本条=季节喜神，月支三会方定季节：寅卯辰春→戌、巳午未夏→丑、申酉戌秋→辰、亥子丑冬→未，四柱任一支命中（「遇者」通行解，柱位原文未明言=诚实注记）；主欢欣=喜乐语义非婚恋）', score: 2 },
  { id: 'j007', name: '天赦', category: 'ji', scope: 'all', base: '季节·月支', method: 'tianshe', meaning: '逢凶化吉之赦星，主免灾解厄', score: 8 },
  // 文星 / 禄神（j008-j020）
  { id: 'j008', name: '文昌', category: 'ji', scope: 'all', base: '年干·日干', method: 'ganmap:wenchang:both', meaning: '聪明文秀，学业功名之吉神。通会 L711 另传异文系口诀「甲人蛇口乙猪头丙狗丁龙戊向猴己午庚寅辛未六壬卯位癸逢牛」（甲巳乙亥丙戌丁辰戊申己午庚寅辛未壬卯癸丑）与本条主口径（巳午申酉申酉亥子寅卯）判据不同——异文系诚实注记不覆盖主口径（B3021 对拍定谳）', score: 6 },
  { id: 'j009', name: '文曲', category: 'ji', scope: 'all', base: '日干', method: 'ganmap:wenqu:daygan', meaning: '才艺文笔，口才表达出众', score: 5 },
  { id: 'j010', name: '禄神', category: 'ji', scope: 'all', base: '日干', method: 'ganmap:lu:daygan', meaning: '财禄之基，衣食丰足', score: 7 },
  { id: 'j011', name: '禄勋', category: 'ji', scope: 'all', base: '日干', method: 'alias:禄神', meaning: '禄神之勋，同禄神之义', score: 5 },
  { id: 'j012', name: '驿马', category: 'ji', scope: 'all', base: '年支·日支', method: 'sanhe:yima:year', meaning: '迁移变动之星，主奔波走动、升迁之机', score: 4 },
  { id: 'j013', name: '天马', category: 'ji', scope: 'all', base: '年支·日支', method: 'alias:驿马', meaning: '马星之别名，主远行发展', score: 3 },
  { id: 'j014', name: '将星', category: 'ji', scope: 'all', base: '年支·日支', method: 'sanhe:jiangxing:year', meaning: '领导统御之才，掌权柄之象', score: 5 },
  { id: 'j015', name: '华盖', category: 'ji', scope: 'all', base: '年支·日支', method: 'sanhe:huagai:year', meaning: '聪明孤高，艺术宗教缘分', score: 3 },
  { id: 'j016', name: '金舆', category: 'ji', scope: 'all', base: '日干', method: 'ganmap:jinyu:daygan', meaning: '富贵之车舆，主得贵财', score: 5 },
  // B946 补建：攀鞍（柱层已显示但计分库无条目 → 显示有·评分无）。语料《三命通会》L525
  // 「驿马【后一辰为攀鞍喻人乘马须加鞍也故论马要攀鞍】」+ 珞琭子「攀鞍践禄者佩印乘轩」。
  // 分值 +3：同类吉星保守档（华盖/天医 +3，驿马 +4，将星 +5）——属开发者标定，非古籍数值（红线 5 诚实标注）。
  { id: 'j060', name: '攀鞍', category: 'ji', scope: 'all', base: '年支·日支', method: 'sanhe:panao:year', meaning: '驿马后一辰，喻人乘马须加鞍，主少年得志、近贵乘轩', score: 3 },
  // B975 补建：《协纪辨方书·历例》「母仓者春亥子、夏寅卯、秋辰戌丑未、冬申酉」+曹震圭生我者例
  //   （B251 勘误：旧冬组巳午为误；「土王后巳午」系日家用事日段变体，bazi 月支口径不采，
  //   简化同 B244 三丘先例）。分值 +2 属开发者标定（同类吉神保守档）。
  { id: 'j061', name: '母仓', category: 'ji', scope: 'all', base: '月支', method: 'custom:mucang', meaning: '母仓积藏（生我者为母、积藏为仓；协纪·历例四季支组），主衣食丰足、仓廪充实', score: 2 },
  // B976 补建（宫层均有实现与裁定，原缺目录条目）：
  { id: 'j062', name: '五合', category: 'ji', scope: 'all', base: '支位', method: 'custom:wuhe', meaning: '五合（协纪·考原「五合者寅卯日也」；日支系三之一），主和合顺遂', score: 2 },
  { id: 'j063', name: '斗标', category: 'ji', scope: 'all', base: '月支·时支', method: 'custom:doubiao', meaning: '斗标（斗标宫＝月建宫+(时支−戌)；张果「斗杓之地安身立命为富贵之良」），主富贵', score: 2 },
  // B977 补建（宫层均有实现与出处裁定）：
  { id: 'j064', name: '卦气', category: 'ji', scope: 'all', base: '年干', method: 'custom:guaqi', meaning: '卦气（张果星宗「卦气是天禄之余…以年干为主」：甲壬亥/乙癸申/丙寅/丁酉/戊子/己午/庚卯/辛巳；B262）', score: 3 },
  { id: 'j065', name: '注受', category: 'ji', scope: 'all', base: '月支', method: 'custom:zhushou', meaning: '注受（张果星宗·月建吉凶星例表注受行：子亥戌酉戌亥子丑寅卯寅丑；B256）', score: 2 },
  { id: 'x130', name: '阑干', category: 'xiong', scope: 'all', base: '年支', method: 'custom:langan', meaning: '阑干（岁破同位：年支+6），主阻滞不顺', score: -3 },
  { id: 'x131', name: '披头', category: 'xiong', scope: 'all', base: '年支', method: 'custom:pitou', meaning: '披头（辰起子年逆数；星学大成「披头以子年加辰逆数」+张果流年表，B239）', score: -2 },
  { id: 'x132', name: '月虚', category: 'xiong', scope: 'all', base: '月支', method: 'custom:yuexu', meaning: '月虚（协纪·历例「月虚者正月起丑逆行四季」；与岁煞四组同构，B246）', score: -2 },
  // B978 补建（宫层已实现者对齐；四忌系宫层死规则清理后实装）：
  { id: 'x133', name: '卷舌', category: 'xiong', scope: 'all', base: '年支', method: 'custom:juanshe', meaning: '卷舌（驾前位十，与天德同位）；主口舌是非', score: -2 },
  { id: 'x134', name: '大时', category: 'xiong', scope: 'all', base: '月支', method: 'custom:dashi', meaning: '大时（月支表：寅卯卯子辰酉…）主凶动', score: -2 },
  { id: 'x135', name: '天耗', category: 'xiong', scope: 'all', base: '月支', method: 'custom:tianhao', meaning: '天耗（月支表，宫层表口径）主耗散', score: -2 },
  { id: 'x136', name: '天雄', category: 'xiong', scope: 'all', base: '年支', method: 'custom:tianxiong', meaning: '天雄（驾前九位＝白虎同位；驾前神杀歌「九是白虎即天雄」，B257）主刚暴', score: -3 },
  { id: 'x137', name: '归忌', category: 'xiong', scope: 'all', base: '月支', method: 'custom:guiji', meaning: '归忌（月支表）主归途有阻', score: -2 },
  { id: 'x138', name: '触水龙', category: 'xiong', scope: 'all', base: '日干·柱支', method: 'custom:chushuilong', meaning: '触水龙（水日逢土支或土日逢水支，水土相战）主险厄', score: -2 },
  { id: 'x139', name: '天空', category: 'xiong', scope: 'all', base: '年支', method: 'custom:tiankong', meaning: '天空（驾前位二）主虚耗落空', score: -2 },
  { id: 'x140', name: '四忌', category: 'xiong', scope: 'all', base: '月支·日干', method: 'custom:siji', meaning: '四忌（四季对应忌日天干：春甲乙/夏丙丁/秋庚辛/冬壬癸，比日干；宫层旧内联干组比支永假死代码已废置，B978）', score: -3 },
  // B980 补建（宫层均有实现与出处裁定）：
  { id: 'x141', name: '吞陷', category: 'xiong', scope: 'all', base: '年支', method: 'custom:tunxian', meaning: '吞陷煞（三命/神峰/精纪三源歌诀：猪犬羊逢虎、马牛遇虎、鼠见犬来、猴逢犬难、龙来龙上）；**有限实现**：蛇猴相会/兔赶蛇/牛到牛宫三句歧义不臆造（红线 4）', score: -3 },
  { id: 'x142', name: '天吏', category: 'xiong', scope: 'all', base: '月支', method: 'custom:tianli', meaning: '天吏（协纪·历例「天吏者正月起酉逆行四仲」+曹震圭三合死气例，B246）主官讼疾病', score: -3 },
  { id: 'x143', name: '月廉', category: 'xiong', scope: 'all', base: '月支', method: 'custom:yuelian', meaning: '月廉（张果星宗·月廉歌「月廉正月起于申顺数至本生」+月建吉凶星例表，B256）主廉察之凶', score: -3 },
  // B998 补建（跨系对拍发现之缺口）：八字驾前十二神序列（B232 注记）中唯龙德缺失；
  //   紫微《全书》岁前十二神亦列龙德且同位（年支+7）⇒ 两系同序互证。
  { id: 'j071', name: '龙德', category: 'ji', scope: 'all', base: '年支', method: 'custom:longde', meaning: '龙德（驾前第八位＝年支+7；八字驾前序列与紫微《全书》岁前十二神同序互证，B232/B998），主逢凶化吉、贵人提携', score: 3 },
  // B983 新裁落表（《协纪辨方书》历例明文）：
  { id: 'j066', name: '王日', category: 'ji', scope: 'all', base: '月支', method: 'custom:wangri', meaning: '王日（坛经「王官相民守日者皆月内视事之吉辰」；历例「王日者春寅夏巳秋申冬亥」）主临政亲民', score: 3 },
  { id: 'j067', name: '官日', category: 'ji', scope: 'all', base: '月支', method: 'custom:guanri', meaning: '官日（历例「官日者春卯夏午秋酉冬子」）主上官赴任', score: 3 },
  { id: 'j068', name: '相日', category: 'ji', scope: 'all', base: '月支', method: 'custom:xiangri', meaning: '相日（历例「相日者春巳夏申秋亥冬寅」）主辅政行事', score: 2 },
  { id: 'j069', name: '守日', category: 'ji', scope: 'all', base: '月支', method: 'custom:shouri', meaning: '守日（历例「守日者春酉夏子秋卯冬午」）主守成安业', score: 2 },
  { id: 'x127', name: '五离', category: 'xiong', scope: 'all', base: '支位', method: 'custom:wuli', meaning: '五离（协纪·历例「五离者申酉日是也」，与五合寅卯反此），主离散', score: -2 },
  { id: 'x128', name: '贯索', category: 'xiong', scope: 'all', base: '年支', method: 'custom:guansuo', meaning: '贯索（驾前四位＝勾神同位；张果例「壬申生人…贯索在亥」），主牢狱牵连', score: -3 },
  { id: 'x129', name: '地耗', category: 'xiong', scope: 'all', base: '月支', method: 'custom:dihao', meaning: '地耗（月建起例月支表：寅酉卯亥辰丑…），主耗散', score: -2 },
  { id: 'j017', name: '国印', category: 'ji', scope: 'all', base: '年干·日干', method: 'ganmap:guoyin:both', meaning: '掌权掌印之象，主官职权威', score: 4 },
  { id: 'j018', name: '天厨', category: 'ji', scope: 'all', base: '年干·日干', method: 'custom:tianchu', meaning: '食禄之库，主衣食无忧（通会/星学大成十干表 甲巳乙午丙子丁巳戊午己申庚寅辛午壬酉癸亥；取年干或日干禄位，B263 口径）', score: 4 },

  { id: 'j019', name: '天贵', category: 'ji', scope: 'all', base: '日干', method: 'ganmap:tiangui:daygan', meaning: '天降贵气，贵人提携', score: 5 },
  { id: 'j020', name: '玉贵', category: 'ji', scope: 'all', base: '日干', method: 'ganmap:yugui:daygan', meaning: '玉堂贵人，主清贵显达', score: 4 },
  // 喜庆 / 辅助吉神（j021-j030）
  // 天医：B259 同步 B246——协纪·歴例「天医者正月起戌顺行十二辰」+曹震圭三合后辰例
  // （寅月戌=月建+10）；旧 offset:2（寅→辰）无锚残留废置（引擎柱/宫层已勘）
  // B947 复核：offset:11（月支后一位，寅月丑）系 B453 三源裁定之**八字系**口径，保持不动；
  // 柱层显示面原用协纪择日系「正月起戌顺行」（寅月戌）→ B947 改为与 lib 同表（同名异系不混装，
  // 择日系表归 date_selection 域，B628/B453 在案）。
  { id: 'j021', name: '天医', category: 'ji', scope: 'all', base: '月支', method: 'offset:11:month', meaning: '医道之缘，主健康与医术（月支后一辰：正月生见丑，B453 三源裁定）', score: 3 },
  { id: 'j022', name: '天喜', category: 'ji', scope: 'all', base: '年支', method: 'tianxi:year', meaning: '喜庆临门，主婚恋添丁之喜', score: 6 },
  { id: 'j023', name: '红鸾', category: 'ji', scope: 'all', base: '年支', method: 'hongluan:year', meaning: '婚姻喜事之星，主桃花姻缘', score: 6 },
  { id: 'j024', name: '紫微', category: 'ji', scope: 'all', base: '年支', method: 'sanhe:ziwei:year', meaning: '帝星临照，主尊贵权威', score: 6 },
  // 福德：B259 勘误——协纪·总要历「福德者月中福德之神」+历例「福德常居月建前二辰」
  // +曹震圭「建前二辰者是月所生之子」（正月寅火生辰土例）；旧 offset:4 无锚废置
  { id: 'j025', name: '福德', category: 'ji', scope: 'all', base: '月支', method: 'offset:2:month', meaning: '月中福德之神，处事顺遂', score: 5 },
  { id: 'j026', name: '岁德', category: 'ji', scope: 'all', base: '年干', method: 'ganmap:suide:yeargan', meaning: '岁君之德，主全年顺遂', score: 5 },
  { id: 'j027', name: '岁德合', category: 'ji', scope: 'all', base: '年干', method: 'ganmap:suidehe:yeargan', meaning: '岁德之合，福气双至', score: 4 },
  { id: 'j028', name: '岁驾', category: 'ji', scope: 'all', base: '年支', method: 'offset:0:year', meaning: '岁君之驾，主出入平安（B920 勘误：旧 offset:1 无锚且与宫层/B636 跨系锁 20「太岁≡岁驾」矛盾；《星学大成·论岁驾》「子年生子宫便是驾」——岁驾=年支）', score: 3 },
  { id: 'j029', name: '岁殿', category: 'ji', scope: 'all', base: '年支·年干', method: 'custom:suidian', meaning: '岁君之殿，主安居乐业（B920 勘误：旧 offset:11 无锚；《星学大成·论岁殿》「丙辰生人从辰上起甲数至午见丙便是岁殿」=年支+年干序号）', score: 3 },
  { id: 'j030', name: '月空', category: 'ji', scope: 'all', base: '月支三合组→干', method: 'custom:yuekong', meaning: '月之空灵，主虚惊化解（《三命通会》：寅午戌月壬亥卯未月庚申子辰月丙巳酉丑月甲）', score: 2 },
  // 合 / 旺 / 财库（j031-j038）
  { id: 'j031', name: '三合', category: 'ji', scope: 'all', base: '年支', method: 'sanhegroup:year', meaning: '三合局成，主合作顺遂、人缘佳', score: 4 },
  { id: 'j032', name: '六合', category: 'ji', scope: 'all', base: '年支', method: 'liuhe:year', meaning: '六合贵人，主和合喜庆', score: 4 },
  { id: 'j033', name: '天仓', category: 'ji', scope: 'all', base: '月支', method: 'monthgan:tiancang', meaning: '天仓积谷，主仓储财富', score: 4 },
  { id: 'j034', name: '五富', category: 'ji', scope: 'all', base: '月支', method: 'monthgan:wufu', meaning: '五方之富，主财源广进', score: 4 },
  { id: 'j035', name: '天巫', category: 'ji', scope: 'all', base: '月支', method: 'monthgan:tianwu', meaning: '通灵感应，主神佛之缘', score: 2 },
  { id: 'j036', name: '不将', category: 'ji', scope: 'all', base: '月支·日柱', method: 'custom:bujiang', meaning: '阴阳不将（协纪·天宝历「厌前干配厌后枝者为阴阳不将」+历例逐月干支日表；与柱层共用 BUJIANG_DAY_TABLE 单一来源，B988）', score: 3 }, // B265 stub——协纪天宝历阴阳不将=逐月干支组合日系（厌前干配厌后枝），DSL monthgan 无法表达日柱干支组合，由引擎柱层承载；旧 monthgan:bujiang「正月丙丁二月甲乙…」四步干循环无锚废置

  // 时德：B259 残留 stub 化——B249 勘误后时德=四时天德（春午夏辰秋子冬寅）季节系，
  // 引擎柱/宫层已正确实装；旧 offset:3:month 无锚，DSL 无季节上下文不可表达
  { id: 'j037', name: '时德', category: 'ji', scope: 'all', base: '月支', method: 'custom:shide', meaning: '四时天德，主行事合宜（总要历「春午夏辰秋子冬寅」，四相取干时德取支；B249 裁定）', score: 2 },
  // 月恩：B259 复活勘误——协纪·歴例「月恩者阳建所生之干」逐月干表（正丙二丁三庚
  // 四己五戊六辛七壬八癸九庚十乙冬甲腊辛）+历神原始「寅木生丙火…子水生甲木」+
  // 考原「各从其类」三证；原文「四月巳」系己形讹（巳月阴生己土，同午月阳生戊土例自洽）；
  // 旧 offset:3:month 无锚废置
  { id: 'j038', name: '月恩', category: 'ji', scope: 'all', base: '月支', method: 'monthgan:yueen', meaning: '月建所生之干，子母相从主得助力', score: 3 },
  // 【B259 混植移除】原 j039-j044 黄道六吉（青龙/明堂/金匮/天德（黄道）/玉堂/司命，
  // offset:year 年支化）系择日月日系黄黑道十二神被年支化的无锚混植——B243 已裁定
  // 整块移除（引擎层已清，此处为 DSL 活库残留，曾经评分键青龙/明堂/司命/金匮继续产分），补清

  { id: 'j045', name: '四相', category: 'ji', scope: 'all', base: '月支·日干', method: 'custom:sixiang', meaning: '四时旺相，百事皆宜（协纪·历例「春丙丁夏戊己秋壬癸冬甲乙」比日干；B249 裁定）', score: 2 },
  { id: 'j046', name: '民日', category: 'ji', scope: 'all', base: '月支', method: 'custom:minri', meaning: '民日吉庆，营谋遂意（协纪·历例：春午夏酉秋子冬卯，B252 裁定）', score: 1 },
  { id: 'j047', name: '临日', category: 'ji', scope: 'all', base: '月支', method: 'custom:linri', meaning: '临日主事，谋为称心（对齐宫层，B248）', score: 1 },
  { id: 'j048', name: '六仪', category: 'ji', scope: 'all', base: '月支', method: 'custom:liuyi', meaning: '六仪具足，进退有仪（对齐宫层，神枢经）', score: 2 },
  { id: 'j049', name: '续世', category: 'ji', scope: 'all', base: '月支', method: 'custom:xushi', meaning: '续世绵长，香火不绝（对齐宫层，B246）', score: 2 },
  { id: 'j050', name: '圣心', category: 'ji', scope: 'all', base: '月支', method: 'custom:shengxin', meaning: '圣心照临，感而遂通（对齐宫层，B246）', score: 2 },
  { id: 'j051', name: '天后', category: 'ji', scope: 'all', base: '月支', method: 'custom:tianhou', meaning: '天后庇佑，阴德护身（对齐宫层，协纪）', score: 2 },
  { id: 'j052', name: '要安', category: 'ji', scope: 'all', base: '月支', method: 'custom:yaoan', meaning: '要安之日，举措安吉（对齐宫层，B253）', score: 1 },
  { id: 'j053', name: '鸣吠', category: 'ji', scope: 'all', base: '日柱', method: 'custom:mingfei', meaning: '鸣吠（一行经「鸣吠日者庚午壬申癸酉壬午甲申乙酉庚寅丙申丁酉壬寅丙午己酉庚申辛酉也」，五性安葬之辰，得金鸡鸣玉犬吠；B1262 勘正：B975 旧「月支顺行二位」无古籍锚，与 date_selection/mingfei.ts 单一来源互锁）大葬吉日', score: 2 },
  { id: 'j054', name: '鸣吠对', category: 'ji', scope: 'all', base: '日柱', method: 'custom:mingfeidui', meaning: '鸣吠对（一行经「鸣吠对日者丙寅丁卯丙子辛卯甲午庚子癸卯壬子甲寅乙卯也」用之破土斩草；考原勘甲午疑应作甲子——异说登记正文为准；B1262 落表，与 date_selection/mingfei.ts 互锁）小葬吉日', score: 1 },
  { id: 'j055', name: '天恩', category: 'ji', scope: 'all', base: '六十甲子日', method: 'custom:tianen', meaning: '天恩施德宽下（协纪·历例：甲子至戊辰、己卯至癸未、己酉至癸丑凡十五日），主施恩布政、宴乐吉庆', score: 3 },
  { id: 'j056', name: '天愿', category: 'ji', scope: 'all', base: '月支·日干', method: 'custom:tianyuan', meaning: '天愿从心，所求皆应（协纪·历例逐月干支组合，B249 裁定；异文表不并表）', score: 2 },
];

// ── 中性 38 ────
const SHENSHA_NEUTRAL: ShenshaDef[] = [
  // 桃花 / 十二长生（n001-n014）
  { id: 'n001', name: '桃花', category: 'neutral', scope: 'all', base: '年支·日支', method: 'sanhe:taohua:year', meaning: '异性缘旺，才艺风流', score: 1 },
  { id: 'n002', name: '墙外桃花', category: 'neutral', scope: 'all', base: '年支·日支', method: 'custom:qiangwai', meaning: '桃花外露，感情多波折', score: -1 },
  { id: 'n003', name: '长生', category: 'neutral', scope: 'all', base: '日干', method: 'changsheng:长生', meaning: '生机勃勃，如日初升', score: 1 },
  { id: 'n004', name: '沐浴', category: 'neutral', scope: 'all', base: '日干', method: 'changsheng:沐浴', meaning: '形骸沐浴，欲望萌动', score: 0 },
  { id: 'n005', name: '冠带', category: 'neutral', scope: 'all', base: '日干', method: 'changsheng:冠带', meaning: '衣冠齐整，渐入佳境', score: 1 },
  { id: 'n006', name: '临官', category: 'neutral', scope: 'all', base: '日干', method: 'changsheng:临官', meaning: '建禄临官，事业有成', score: 1 },
  { id: 'n007', name: '帝旺', category: 'neutral', scope: 'all', base: '日干', method: 'changsheng:帝旺', meaning: '旺气极盛，盛极须防', score: 1 },
  { id: 'n008', name: '衰', category: 'neutral', scope: 'all', base: '日干', method: 'changsheng:衰', meaning: '气机转衰，宜守不宜攻', score: -1 },
  { id: 'n009', name: '病', category: 'neutral', scope: 'all', base: '日干', method: 'changsheng:病', meaning: '气病体弱，多劳少成', score: -1 },
  { id: 'n010', name: '死', category: 'neutral', scope: 'all', base: '日干', method: 'changsheng:死', meaning: '气绝如死，静待生机', score: -2 },
  { id: 'n011', name: '墓', category: 'neutral', scope: 'all', base: '日干', method: 'changsheng:墓', meaning: '入库归藏，积蓄待发', score: 0 },
  { id: 'n012', name: '绝', category: 'neutral', scope: 'all', base: '日干', method: 'changsheng:绝', meaning: '气断如绝，否极泰来', score: -2 },
  { id: 'n013', name: '胎', category: 'neutral', scope: 'all', base: '日干', method: 'changsheng:胎', meaning: '受胎成形，酝酿新生', score: 0 },
  { id: 'n014', name: '养', category: 'neutral', scope: 'all', base: '日干', method: 'changsheng:养', meaning: '养育成长，渐有依靠', score: 0 },
  // 反复 / 空墓 / 特殊日柱（n015-n024）
  { id: 'n015', name: '伏吟', category: 'neutral', scope: 'all', base: '日柱', method: 'custom:fuyin', meaning: '干支相同，主反复拖延', score: -2 },
  { id: 'n016', name: '反吟', category: 'neutral', scope: 'all', base: '日柱', method: 'custom:fanyin', meaning: '干支相冲，主变动反复', score: -2 },
  { id: 'n017', name: '三奇', category: 'neutral', scope: 'all', base: '日柱', method: 'sanqi:tianshang', meaning: '天地人三奇，主才华特异。通会论三奇（L585-586）：三奇要顺布不欲倒乱；太岁（年干）不带而月日时带者孤独；带天乙贵勲业超群，带天月二德防灾不犯，带三合入局国家柱石，值元辰咸池冲破天罗地网者无用（B3016 对拍补注，吉凶叠加属报告层语义面）', score: 2 },
  // B270 补挂：地下/人中三奇（sanqiHit 三型引擎早已支持，lib 仅 n017 挂天上型为缺口；珞琭子律：甲戊庚=贵人同临丑未，辛壬癸=联珠相生；三书冠名互倒不影响干组判定，详见 shensha_calc sanqiHit 注记 B268）
  { id: 'n039', name: '地下三奇', category: 'neutral', scope: 'all', base: '日柱', method: 'sanqi:dixia', meaning: '甲戊庚顺排，贵人同临丑未之德。通会论三奇（L585-586）：三奇要顺布不欲倒乱；太岁（年干）不带而月日时带者孤独；带天乙贵勲业超群，带天月二德防灾不犯，带三合入局国家柱石，值元辰咸池冲破天罗地网者无用（B3016 对拍补注，吉凶叠加属报告层语义面）', score: 2 },
  { id: 'n040', name: '人中三奇', category: 'neutral', scope: 'all', base: '日柱', method: 'sanqi:renzhong', meaning: '辛壬癸顺排，联珠相生之德。通会论三奇（L585-586）：三奇要顺布不欲倒乱；太岁（年干）不带而月日时带者孤独；带天乙贵勲业超群，带天月二德防灾不犯，带三合入局国家柱石，值元辰咸池冲破天罗地网者无用（B3016 对拍补注，吉凶叠加属报告层语义面）', score: 2 },
  { id: 'n018', name: '天罗', category: 'neutral', scope: 'all', base: '年支·日支', method: 'custom:tianluo', meaning: '天罗网罩（戌亥），困顿束缚', score: -2 },
  { id: 'n019', name: '地网', category: 'neutral', scope: 'all', base: '年支·日支', method: 'custom:diwang', meaning: '地网缠身（辰巳），进退维谷', score: -2 },
  { id: 'n020', name: '四废', category: 'neutral', scope: 'all', base: '季节·日柱', method: 'custom:sifei', meaning: '四季废日，百事无成', score: -2 },
  // B269 补建：天地转煞（三车一览=三命通会同表+探源引渊海三源；通会「命值此日生于四季更本命又到此旺成功不退物过则损主夭折」，玄微赋「韩信被诛只伤天地转煞」；探源明文如有制伏不作此论，引擎不判断制伏保持歌诀原表）
  { id: 'n041', name: '天转', category: 'neutral', scope: 'all', base: '季节·日柱', method: 'custom:tianzhuan', meaning: '旺连干日（春乙卯夏丙午秋辛酉冬壬子），功成不退主夭折', score: -3 },
  { id: 'n042', name: '地转', category: 'neutral', scope: 'all', base: '季节·日柱', method: 'custom:dizhuan', meaning: '旺连纳音日（春辛卯夏戊午秋癸酉冬丙子），功成不退主夭折', score: -3 },
  // B271 补建：天刑/天伤（《五行精纪》引《广录》单源，只安放不计分 B236 先例）
  { id: 'n043', name: '天刑', category: 'neutral', scope: 'all', base: '时柱', method: 'custom:qiantianxing', meaning: '时前一辰为天刑，主克害宗族', score: 0 },
  { id: 'n044', name: '天伤', category: 'neutral', scope: 'all', base: '时柱', method: 'custom:houtianshang', meaning: '时后二辰为天伤，主疾病折伤', score: 0 },
  { id: 'n021', name: '进神', category: 'neutral', scope: 'all', base: '日柱', method: 'custom:jinshen', meaning: '甲子甲午己卯己酉，主进取', score: 1 },
  { id: 'n022', name: '退神', category: 'neutral', scope: 'all', base: '日柱', method: 'custom:tuishen', meaning: '丁丑丁未壬辰壬戌，主退缩', score: -1 },
  { id: 'n023', name: '十恶', category: 'neutral', scope: 'all', base: '日柱', method: 'custom:shie', meaning: '十恶大败日，主破耗无成', score: -3 },
  { id: 'n024', name: '八专', category: 'neutral', scope: 'all', base: '日柱', method: 'custom:bazhuan', meaning: '八专淫欲日，主情欲偏盛', score: -1 },
  // 余中性（n025-n038）
  { id: 'n025', name: '孤虚', category: 'neutral', scope: 'all', base: '年支', method: 'custom:guxu', meaning: '孤辰虚位，情缘淡薄（旬空之冲；对齐宫层 getGanzhiEmpty 对冲口径，B987）', score: -1 },
  // 拱禄/拱贵：几何夹为通行口径；《三命通会》@194812 古法五日五时清单存档——拱禄：癸亥日癸丑时/癸丑日癸亥时拱子、丁巳日丁未时/己巳日己未时拱午、戊辰日戊午时拱巳；拱贵：甲申日甲戌时拱酉/乙未日乙酉时拱申/甲寅日甲子时拱丑/戊申日戊午时拱未/辛丑日辛卯时拱寅（官贵兼天乙贵）。忌填实/空亡/刑冲/羊刃七煞（批次43 版本口径登记，维持几何夹不擅改）
  { id: 'n026', name: '拱禄', category: 'neutral', scope: 'all', base: '日柱', method: 'custom:gonglu', meaning: '拱禄相扶，福泽暗藏', score: 2 },
  { id: 'n027', name: '拱贵', category: 'neutral', scope: 'all', base: '日柱', method: 'custom:gonggui', meaning: '拱贵入格，贵人暗扶', score: 2 },
  { id: 'n028', name: '暗禄', category: 'neutral', scope: 'all', base: '日干', method: 'custom:anlu', meaning: '暗禄（沈芝「暗禄谓合禄也」：甲禄寅而见亥之类，即禄之六合），主暗中得禄', score: 1 },
  { id: 'n029', name: '夹禄', category: 'neutral', scope: 'all', base: '日柱', method: 'custom:jialu', meaning: '夹禄成形，财禄丰盈', score: 1 },
  { id: 'n030', name: '五墓', category: 'neutral', scope: 'all', base: '月支', method: 'custom:wumu', meaning: '五墓藏气，静守为安（B919：神峰通考「欲知五墓对宫是」——三丘对冲；与柱/宫层显示面同派）', score: -1 },
  { id: 'n031', name: '三丘', category: 'neutral', scope: 'all', base: '月支', method: 'custom:sanqiuwumu', meaning: '三丘五墓，收藏敛气（B919：神峰通考·三丘五墓歌「春丑夏龙秋即未，三冬逢犬是三丘」月建季节系；与柱层 B244/宫层同派，B640 一致性）', score: -1 },
  { id: 'n032', name: '勾绞', category: 'neutral', scope: 'all', base: '年支', method: 'na', meaning: '勾绞相缠，事多反复', score: -1 },
  { id: 'n033', name: '交神', category: 'neutral', scope: 'all', base: '日柱', method: 'custom:jiaoshenri', meaning: '交神日（丙子/辛丑/丙午/辛酉，《五行精纪》释六十甲子吉凶例引金书命诀系，与进退神同表；犯则减贵「定须官高清职，若无德更值空亡交退伏神五行无气至老不贵」，B1260 勘正 B991 旧裁定）', score: -1 },
  { id: 'n034', name: '伏神', category: 'neutral', scope: 'all', base: '日柱', method: 'custom:fushen', meaning: '伏神日（戊辰/癸酉/戊寅/癸未/戊子/戊午，精纪释六十甲子吉凶例金书命诀系逐日校录；「生时值交退伏神一生沉滞」，B1260 勘正 B991 旧裁定）', score: -1 },
  { id: 'n035', name: '阴煞', category: 'neutral', scope: 'all', base: '日柱', method: 'na', meaning: '阴煞暗临，防小人是非', score: -2 },
  // B1259 去重裁定：n036 大败＝n023 十恶（十恶大败日同物）——n023 已以 custom:shie 实装（同一十无禄
  //   日表，日柱口径「以日主见者为是」）；n036 改 alias:十恶 复用主条规则不重复计分（B914 五墓→三丘
  //   同式先例）。双源语证：《命理探源》引《渊海子平》歌诀 + 星平会海·诸凶星类同诀（OCR 讹字：
  //   千申→壬申、乙且→己丑经探源校正）；三命通会「此煞入命，未必皆凶」、协纪「天德月德并者不忌」。
  //   B1260 第三源：《五行精纪》释六十甲子吉凶例日例表亦列大败（壬申/庚辰/辛巳/己丑/丙申/丁酉/
  //   甲辰/乙巳/戊戌/己亥/癸亥凡 11 日，与子平十无禄重叠 9 日；多丁酉/己亥、缺丁亥——异表登记不并表）
  { id: 'n036', name: '大败', category: 'neutral', scope: 'all', base: '日柱', method: 'alias:十恶', meaning: '大败＝十恶大败日别名（n023 主条）：仓库金银化作尘，谋事难全【B1259 双源去重登记：渊海子平歌（探源引）＋星平会海卷五】', score: -2 },
  // B966 落表（对齐宫层 B240 既有裁定，B640 三面一致）：天解=**戌起子年逆数**（星学大成
  //   流年诸煞歌「血刃浮沉及解神，戌上分明牢掣肘」+张果星宗表双源，紫微年解同式互证）；
  //   地解=六双支位（子丑未/寅卯申/辰巳酉/午未戌/申酉亥/戌亥午）。base 由 '日柱' 勘正为
  //   '年支'（起例以年支；旧 '日柱' 从未触发属未验证字段）。
  //   异文登记（B628，不并表）：《星学大成·论解神》另立台历吉神系「天解从辰上起子年顺轮」
  //   （寅支戌位）/「地解子丑在未…」——**宫层 B240 已明确不采该变体**（体系独立注记），
  //   故本库随宫层取流年神煞歌系，异说照录备查。
  { id: 'n037', name: '天解', category: 'neutral', scope: 'all', base: '年支', method: 'custom:tianjie', meaning: '天解化厄，凶中得救（戌起子年逆数；《星学大成》流年诸煞歌+张果表双源）', score: 1 },
  { id: 'n038', name: '地解', category: 'neutral', scope: 'all', base: '年支', method: 'custom:dijie', meaning: '地解消灾，灾散祸解（六阴之地不到阳宫；子丑未/寅卯申/辰巳酉/午未戌/申酉亥/戌亥午）', score: 1 },
  // B268 补建：福星贵人/学堂/词馆（吉神；id 顺延 j057-j059，j039-j044 已在 B259 移除不复用）
  { id: 'j057', name: '福星贵人', category: 'ji', scope: 'all', base: '岁干', method: 'custom:fuxinggui', meaning: '福星贵人众所钦命中最喜值此神，主福禄安享', score: 5 },
  { id: 'j058', name: '学堂', category: 'ji', scope: 'all', base: '年命纳音', method: 'custom:xuetang', meaning: '五行长生学堂正位，学业精专主聪智', score: 4 },
  { id: 'j059', name: '词馆', category: 'ji', scope: 'all', base: '年命纳音', method: 'custom:ciguan', meaning: '五行临官词馆正位，文章出类主翰林', score: 4 },
];

// ── 大凶灾煞 92 ────
const SHENSHA_XIONG: ShenshaDef[] = [
  // 年神煞十二（x001-x012，年支顺数 offset）
  { id: 'x001', name: '太岁', category: 'xiong', scope: 'all', base: '年支', method: 'offset:0:year', meaning: '岁君临位，动土冲撞大凶', score: -6 },
  { id: 'x002', name: '太阳', category: 'xiong', scope: 'all', base: '年支', method: 'offset:1:year', meaning: '太阳高照，虽有吉亦有克制', score: -2 },
  { id: 'x003', name: '丧门', category: 'xiong', scope: 'all', base: '年支', method: 'offset:2:year', meaning: '丧门临宫，主孝服哭泣', score: -5 },
  { id: 'x004', name: '太阴', category: 'xiong', scope: 'all', base: '年支', method: 'offset:3:year', meaning: '太阴当位，主暗昧迟滞', score: -2 },
  { id: 'x005', name: '官符', category: 'xiong', scope: 'all', base: '年支', method: 'offset:4:year', meaning: '官符缠身，主官非口舌', score: -4 },
  { id: 'x006', name: '小耗', category: 'xiong', scope: 'all', base: '年支', method: 'offset:5:year', meaning: '小耗损财，主零星破费', score: -3 },
  { id: 'x007', name: '大耗', category: 'xiong', scope: 'all', base: '年支', method: 'offset:6:year', meaning: '大耗破财，主大额损耗', score: -5 },
  { id: 'x008', name: '朱雀', category: 'xiong', scope: 'all', base: '年支', method: 'offset:7:year', meaning: '朱雀主口舌是非', score: -3 },
  { id: 'x009', name: '白虎', category: 'xiong', scope: 'all', base: '年支', method: 'offset:8:year', meaning: '白虎主血光刑伤', score: -6 },
  { id: 'x010', name: '贵神', category: 'xiong', scope: 'all', base: '年支', method: 'offset:9:year', meaning: '岁中贵神，反主虚惊', score: -1 },
  { id: 'x011', name: '吊客', category: 'xiong', scope: 'all', base: '年支', method: 'offset:10:year', meaning: '吊客临门，主吊丧哀泣', score: -5 },
  { id: 'x012', name: '病符', category: 'xiong', scope: 'all', base: '年支', method: 'offset:11:year', meaning: '病符入命，主疾病缠绵', score: -4 },
  // 【B259 混植移除】原 x013-x018 黑道六（天刑/朱雀（黑道）/白虎（黑道）/天牢/玄武/勾陈，
  // offset:year 年支化）——同上 B243 判决 DSL 残留，整块补清

  // 刃 四（x019-x022）
  { id: 'x019', name: '羊刃', category: 'xiong', scope: 'all', base: '日干', method: 'ganmap:yangren:daygan', meaning: '羊刃劫财，性烈易伤', score: -5 },
  { id: 'x020', name: '阳刃', category: 'xiong', scope: 'all', base: '日干', method: 'alias:羊刃', meaning: '阳干之刃，同羊刃之义', score: -5 },
  { id: 'x021', name: '阴刃', category: 'xiong', scope: 'all', base: '年干·日干', method: 'ganmap:yinren:both', meaning: '阴干之刃，阴狠内伤', score: -4 },
  { id: 'x022', name: '飞刃', category: 'xiong', scope: 'all', base: '日干', method: 'custom:feiren', meaning: '刃星飞动，主飞来横祸', score: -4 },
  // 三合煞 五（x023-x027）
  { id: 'x023', name: '劫煞', category: 'xiong', scope: 'all', base: '年支·日支', method: 'sanhe:jiesha:year', meaning: '劫煞夺财，主劫掠破耗', score: -5 },
  { id: 'x024', name: '灾煞', category: 'xiong', scope: 'all', base: '年支·日支', method: 'sanhe:zaisha:year', meaning: '灾煞横祸，主水火刑伤', score: -5 },
  { id: 'x025', name: '亡神', category: 'xiong', scope: 'all', base: '年支·日支', method: 'sanhe:wangshen:year', meaning: '亡神失魂，主是非官讼', score: -4 },
  { id: 'x026', name: '的煞', category: 'xiong', scope: 'all', base: '年支·日支', method: 'custom:disha', meaning: '的煞破禄，主耗财败家', score: -4 },
  { id: 'x027', name: '月煞', category: 'xiong', scope: 'all', base: '月支', method: 'monthgan:yuesha', meaning: '月煞当令，主横灾血光', score: -4 },
  // B272 补建：劫煞家族四煞（通会 @91151 明文起例+大成 @12930 歌诀双源；
  // 「俱主有权，不尅身不为灾，尅身则为灾重」——权星属性凶性条件化，较劫煞/灾煞 -5 轻一档）
  { id: 'x096', name: '天煞', category: 'xiong', scope: 'all', base: '年支·日支', method: 'sanhe:tiansha', meaning: '天煞劫前二辰，难招父命缠绵宿疾；加临冠带乡变权', score: -4 },
  { id: 'x097', name: '地煞', category: 'xiong', scope: 'all', base: '年支·日支', method: 'sanhe:disha', meaning: '地煞劫前五辰，难招母命；贵禄乡则主文章营运', score: -4 },
  { id: 'x098', name: '岁煞', category: 'xiong', scope: 'all', base: '年支·日支', method: 'sanhe:suisui', meaning: '岁煞劫前三辰（本局长生位），不尅身不为灾，尅身灾重', score: -3 },
  { id: 'x099', name: '刑煞', category: 'xiong', scope: 'all', base: '年支·日支', method: 'sanhe:xingsha', meaning: '刑煞劫前七辰与将星同位，主有权', score: -3 },
  // B274 补建：破煞（六破）+暴败杀
  { id: 'x100', name: '破煞', category: 'xiong', scope: 'all', base: '年支', method: 'custom:posha', meaning: '六破相破，主少年灾滞财产耗散折伤；寅申巳亥合故无破', score: -3 },
  { id: 'x101', name: '暴败杀', category: 'xiong', scope: 'all', base: '年支', method: 'custom:baibaisha', meaning: '未上起子逆行，暴败之地，损克六亲；与驾前第八位暴败同名异系', score: 0 },
  // B275 补建：白虎杀（纳音胎位双源）+天屠杀（日时隔二位双源）
  { id: 'x102', name: '白虎杀', category: 'xiong', scope: 'all', base: '年支·日支', method: 'custom:baihusha', meaning: '年命纳音胎位（旺处对宫），主血光横死', score: -4 },
  { id: 'x103', name: '天屠杀', category: 'xiong', scope: 'all', base: '日柱', method: 'custom:tiantusha', meaning: '日时支相隔二位（除子午），主异疾肠风脚气折损肢体', score: -3 },
  // B276 补建：挂剑杀/天火杀（双源）+天刑煞（八字版单源）
  { id: 'x104', name: '挂剑杀', category: 'xiong', scope: 'all', base: '四柱', method: 'custom:guajiansha', meaning: '巳酉丑申四支纯全，主凶暴杀人或反为人害', score: -4 },
  { id: 'x105', name: '天火杀', category: 'xiong', scope: 'all', base: '四柱', method: 'custom:tianhuosha', meaning: '寅午戌全干见丙丁全盘无水，火气生旺运防火灾（胎元维度缺简化注记）', score: -3 },
  { id: 'x106', name: '天刑煞', category: 'xiong', scope: 'all', base: '年支·时柱', method: 'custom:tianxingsha8', meaning: '年支组查时干时刑本命，主遭刑有疾；与七政天刑同名异系', score: 0 },
  // B277 补建：自缢杀（双源）+点头杀/无形鬼/破外杀（精纪单源）
  { id: 'x107', name: '自缢杀', category: 'xiong', scope: 'all', base: '年支', method: 'custom:zizhisha', meaning: '五行反击处十二支对，大忌相克天元是墓，最凶神', score: -4 },
  { id: 'x108', name: '点头杀', category: 'xiong', scope: 'all', base: '日柱·时柱', method: 'custom:diantousha', meaning: '六组日时干支，主血疾徒配损妻损子；带元辰加重（精纪单源）', score: 0 },
  { id: 'x109', name: '无形鬼', category: 'xiong', scope: 'all', base: '四柱', method: 'custom:wuxinggui', meaning: '八组干支重迭出现（如甲午见甲午），主横发横死（精纪单源）', score: 0 },
  { id: 'x110', name: '破外杀', category: 'xiong', scope: 'all', base: '年支·日柱·时柱', method: 'custom:poiwasha', meaning: '年支三会方之冲位见日时，主外家破散人财（精纪单源）', score: 0 },
  // B291 补建：无成杀/阴杀/阳杀/真亡杀（均精纪单源不计分）
  { id: 'x111', name: '无成杀', category: 'xiong', scope: 'all', base: '年支', method: 'custom:wuchengsha', meaning: '年支三合组杀位，原文未系断语，主谋事无成（精纪单源）', score: 0 },
  { id: 'x112', name: '阴杀', category: 'xiong', scope: 'all', base: '年支', method: 'custom:yinsha', meaning: '君子掌刑杀之任，小人性多淫密好行阴谋宜为僧道；与通会四阴煞变注同名异义（精纪单源）', score: 0 },
  { id: 'x113', name: '阳杀', category: 'xiong', scope: 'all', base: '年支', method: 'custom:yangsha', meaning: '君子主钱谷重任，小人多陷刑狱（精纪单源）', score: 0 },
  { id: 'x114', name: '真亡杀', category: 'xiong', scope: 'all', base: '年支·四柱干支', method: 'custom:zhenwangsha', meaning: '亡劫位克局干支四组八柱，主真亡（精纪单源，葵已系癸巳形讹）', score: 0 },
  // B294 补建：头戴杀/离祖杀/戟锋杀/伏尸杀两式（均精纪单源不计分）
  { id: 'x115', name: '头戴杀', category: 'xiong', scope: 'all', base: '年支·日柱·时柱', method: 'custom:touzaisha', meaning: '三合局五行冠带位生日生时犯之，损妻破业（精纪引玉门关集单源；戍为戌形讹）', score: 0 },
  { id: 'x116', name: '离祖杀', category: 'xiong', scope: 'all', base: '年干·时柱', method: 'custom:lizusha', meaning: '禄后一辰时遇，定离祖业自营家；元辰寡宿相併加重（精纪引紫虚单源）', score: 0 },
  { id: 'x117', name: '戟锋杀', category: 'xiong', scope: 'all', base: '月支·四柱干', method: 'custom:jifengsha', meaning: '月支查干组四柱干见之，甲日时两重更遇悬针主决配伤残（精纪引沉芝源髓单源；三月/九月戊甲存疑照录）', score: 0 },
  { id: 'x118', name: '伏尸杀', category: 'xiong', scope: 'all', base: '年柱·四柱干支', method: 'custom:fushisha', meaning: '年柱庚戌他柱见甲戌，主不善终（精纪引广录单源）', score: 0 },
  { id: 'x119', name: '又伏尸杀', category: 'xiong', scope: 'all', base: '日柱·时柱', method: 'custom:fushisha2', meaning: '甲辰日午时甲午日酉时惟此二命有之（精纪引理愚歌单源）', score: 0 },
  // B298 补建：血光煞（三源互证计分）+又血光杀/劫头杀/劫头鬼（均精纪单源不计分）
  { id: 'x120', name: '血光煞', category: 'xiong', scope: 'all', base: '日柱·时柱', method: 'custom:xueguangsha', meaning: '日时隔二位（丑卯辰午未酉戌子）君子痈疽致命庶人血光致死，日时损克妻子胎年克父母（精纪引广信集/通会/神峰三源互证）', score: -4 },
  { id: 'x121', name: '又血光杀', category: 'xiong', scope: 'all', base: '年支·日柱·时柱', method: 'custom:xueguangsha2', meaning: '年支与日/时支环形相距二位，平生多血灾（精纪单源）', score: 0 },
  { id: 'x122', name: '劫头杀', category: 'xiong', scope: 'all', base: '年支·年干·四柱', method: 'custom:jietousha', meaning: '劫杀位上见年干正财干，主蓄积大富吞倂渗毒害物，遇再重者反有害（精纪引广信集单源）', score: 0 },
  { id: 'x123', name: '劫头鬼', category: 'xiong', scope: 'all', base: '年支·年干·四柱', method: 'custom:jietougui', meaning: '劫杀位上见年干正官干，主无官纵有事罢，庶人多被劫平生聚散（精纪引广信集单源）', score: 0 },
  { id: 'x124', name: '颠倒杀', category: 'xiong', scope: 'all', base: '日柱·时柱', method: 'custom:diandaosha', meaning: '寅日丑时巳日辰时申日未时亥日戌时，又名惆怅杀，君子主玷责庶人徒刑主咨嗟不足虽富贵亦然（精纪引广信集+通会双源；明文仅四组无之类推广语不扩展）', score: -3 },
  { id: 'x125', name: '隔宿杀', category: 'xiong', scope: 'all', base: '年支·日柱·时柱', method: 'custom:gesusha', meaning: '子人见亥亥人见子戌人见丑丑人见戌各两位依次数之（反射映射 i↔11-i），日时遇主孤独少失六亲年时犯若不过房必克父母（精纪引沉芝源髓+通会沈芝双源；精纪戍人兑丑形讹照录）', score: -2 },
  // B3009 补建：返本煞（精纪+通会双源计分）+阴阳煞（通会单源不计分）——id 顺延 x144/x145（x126-x143 已被协纪/占验等系占用）
  { id: 'x144', name: '返本煞', category: 'xiong', scope: 'all', base: '年柱·日柱·时柱', method: 'custom:fanbensha', meaning: '日时纳音克年柱纳音（下克上为返），主定无官贵；胎月日时多带寅巳加重主孤立克伤父母尊长（精纪歌诀「五行死绝并来时有格如闲福不随更忌日时克年主定无官贵」+通会同文散文例「甲子金命得戊午日」双源；死绝半句仅 caution 注记不判定）', score: -2 },
  { id: 'x145', name: '阴阳煞', category: 'marriage', scope: 'all', base: '日柱·性别', method: 'custom:yinyangsha', meaning: '男得丙子（旺水正阴）女得戊午（旺火正阳）日上遇之，阴阳和畅主得美妻美夫多异性相诱；大忌元辰咸池同宫（通会单源不计分）', score: 0 },
  { id: 'x146', name: '横关煞', category: 'xiong', scope: 'all', base: '年支·月支·日支·时柱', method: 'custom:hengguan', meaning: '丧吊一名横关：日时支临命前二辰（丧门位）或命后二辰（吊客位）而月支值日干羊刃来佐，防煞临时则横关，纵有吉星重叠至不遭刑戮也倾危（通会 L718 丧吊煞条「一名横关煞」+精纪 L3138 横关杀歌诀「横关一杀少人知月禄凶神又及时纵有吉神重叠至不遭刑戮也倾危」双源；机判两路径：月支=日干羊刃（月有羊刃来佐）或年干羊刃自坐（精纪判例丙午年乙未月戊申日丙辰时=丙刃自坐+日支申丧门位+时支辰吊客位）；丧门吊客羊刃各自已有扣分，本条为齐临加重形态另计）', score: -2 },
  // B3017 三公煞/旌钺凶式（《三命通会》L597-598 诛戮系凶煞；L598「乃坐四方专气来克生年
  // 为五行毒气，庶人犯之主非横恶死」）
  { id: 'x147', name: '三公煞', category: 'xiong', scope: 'all', base: '年支三合组→日/时柱', method: 'custom:sangong', meaning: '三公煞坐四方专气来克生年为五行毒气，庶人犯之主非横恶死（通会 L598：寅午戌人壬子、巳酉丑人丙午、申子辰人乙卯、亥卯未人辛酉——年支三合组见固定干支对于日/时柱；「专气克生年」解法分歧为语义注记不机判；若旌钺更与三公煞会同一位主殊贵=吉凶对冲注记）', score: -4 },
  { id: 'x148', name: '旌钺煞（诛戮式）', category: 'xiong', scope: 'all', base: '年支三会方→日/时柱', method: 'custom:jingyue_xiong', meaning: '又有一种旌钺煞，乃四时专主诛戮之神，庶人主徒配，克本命主恶死（通会 L597：寅卯辰人见癸酉、巳午未人见癸卯、申酉戌人见戊子、亥子丑人见戊午——年支三会方见固定干支对于日/时柱；与吉式旌钺 j075 同名异义，撞名分条诚实登记）', score: -3 },
  // B3023 补建：真亡劫+旌旗/英雄煞（通会 L779/L782，论劫煞亡神段尾）
  { id: 'x149', name: '真亡劫', category: 'xiong', scope: 'all', base: '年支三合局→亡/劫干支对', method: 'custom:zhenwangjie', meaning: '有真亡劫：寅午戌人见癸巳（真亡）癸亥（真劫）、巳酉丑人见丙申丙寅、申子辰人见丁亥丁巳、亥卯未人见壬寅壬申，独者主凶（通会 L779——亡神位/劫煞位加特定干癸丙丁壬成真，单见即凶）', score: -4 },
  { id: 'x150', name: '旌旗煞', category: 'xiong', scope: 'all', base: '年柱寅申→日柱干合', method: 'custom:jingqi', meaning: '劫煞相合在日上谓之旌旗煞主武（通会 L782：甲寅值己亥、丙寅值辛亥、戊寅值癸亥、庚寅值乙亥、壬寅值丁亥、甲申值己巳、丙申值辛巳、戊申值癸巳、庚申值乙巳、壬申值丁巳——年干合干×寅申劫位，见日柱）', score: -3 },
  { id: 'x151', name: '英雄煞', category: 'xiong', scope: 'all', base: '年柱寅申→时柱干合', method: 'custom:yingxiong', meaning: '劫煞相合在时上谓之英雄煞主武（通会 L782 同上十位干合对，见时柱；与旌旗煞同源异位）', score: -3 },
  { id: 'x152', name: '隔角煞', category: 'xiong', scope: 'all', base: '日支→时支隔一位', method: 'custom:gejiao', meaning: '隔角煞：日时支隔一位（神峰通考·卷五·凶星类解曰「以日时上起，日与时隔一字，即为隔角。如丑日卯时，辰日午时，未日酉时，戌日子时之类」+《心镜赋》隔角相逢犯岁君徒流定分明；星平会海·卷五·凶星篇「隔角煞取辰巳未申戌亥丑寅是也，主克父母夫妻不睦」双源；通会 L693 珞琭子「骨肉中道分离孤寡犹嫌于隔角」+L767「劫孤二煞怕同辰隔角双来便见迍」三源）。主式取四库日支（丑辰未戌）→时支=日支+2（隔寅巳申亥角）；星平八支集（含巳亥申寅）异文注记不扩判；通会退隔式（寅日丑时等）名惆怅煞、互换式名血光煞（L694）均注记不另立', score: -3 },
  // 冲刑害空 六（x028-x033）
  { id: 'x028', name: '岁破', category: 'xiong', scope: 'all', base: '年支', method: 'clash:year', meaning: '岁破冲岁，主动荡破财', score: -5 },
  { id: 'x029', name: '冲太岁', category: 'xiong', scope: 'liunian', base: '流年·年支', method: 'clash:year', meaning: '流年冲太岁，主变动不顺', score: -5 },
  { id: 'x030', name: '三刑', category: 'xiong', scope: 'all', base: '年支·日支', method: 'xing:day', meaning: '三刑互伤，主刑克官非', score: -5 },
  { id: 'x031', name: '六害', category: 'xiong', scope: 'all', base: '年支·日支', method: 'hai:day', meaning: '六害相穿，主暗伤损耗', score: -4 },
  { id: 'x032', name: '自刑', category: 'xiong', scope: 'all', base: '日支', method: 'custom:zixing', meaning: '自刑自罚，主自我折磨', score: -4 },
  { id: 'x033', name: '空亡', category: 'xiong', scope: 'all', base: '日柱', method: 'kongwang:day', meaning: '空亡落空，主诸事虚浮', score: -3 },
  // 杂煞可算 五（x034-x038）
  { id: 'x034', name: '披麻', category: 'xiong', scope: 'all', base: '年支', method: 'custom:pima', meaning: '披麻戴孝，主孝服之事', score: -4 },
  { id: 'x035', name: '往亡', category: 'xiong', scope: 'all', base: '月支', method: 'monthgan:wangwang', meaning: '往亡主出行不利', score: -4 },
  { id: 'x036', name: '血忌', category: 'xiong', scope: 'all', base: '月支', method: 'monthgan:xueji', meaning: '血忌主血光手术', score: -4 },
  { id: 'x037', name: '月厌', category: 'xiong', scope: 'all', base: '月支', method: 'monthgan:yueyan', meaning: '月厌主厌秽不吉', score: -3 },
  { id: 'x038', name: '咸池', category: 'xiong', scope: 'all', base: '年支·日支', method: 'alias:桃花', meaning: '咸池桃花煞，主淫逸败德', score: -3 },
  // 杂煞 41（x039-x079）
  { id: 'x039', name: '勾煞', category: 'xiong', scope: 'all', base: '年支', method: 'custom:gousha', meaning: '勾煞牵缠，事多阻绊', score: -2 },
  { id: 'x040', name: '绞煞', category: 'xiong', scope: 'all', base: '年支', method: 'custom:jiaosha', meaning: '绞煞束缚，动辄得咎', score: -2 },
  { id: 'x041', name: '元辰', category: 'xiong', scope: 'all', base: '年支·性别', method: 'custom:yuanchen', meaning: '元辰大耗，破败多忧（B915：阳男阴女取年支冲前一位、阴男阳女取冲后一位；精纪【论元辰】烛神经/阎东叟/三命钤/常术口诀+通会同规则）', score: -3 },
  // B989 裁定：红纱＝择日系「小红沙」（董公择日/建除系；本仓语料 donggong_zeji.txt「建巳日：小红沙日，不利出行…」），
  //   **属 date_selection 域**（月建/建除系统）→ 不入八字神煞（B628 同名异系不混装），维持 na。
  { id: 'x042', name: '红纱', category: 'xiong', scope: 'all', base: '年支', method: 'na', meaning: '【B989 域外登记】红纱罩命，血光刑伤', score: -3 },
  { id: 'x043', name: '黄幡', category: 'xiong', scope: 'all', base: '年支', method: 'custom:huangfan', meaning: '黄幡晦暗，门庭滞塞', score: -2 },
  { id: 'x044', name: '豹尾', category: 'xiong', scope: 'all', base: '年支', method: 'custom:baowei', meaning: '豹尾凶尾，临宫生殃', score: -2 },
  { id: 'x045', name: '天哭', category: 'xiong', scope: 'all', base: '年支', method: 'custom:tianku', meaning: '天哭临命，悲泣哀伤（午上起子年逆数；星学大成流年诸煞歌）', score: -3 },
  { id: 'x046', name: '天狗', category: 'xiong', scope: 'all', base: '年支', method: 'custom:tiangou', meaning: '天狗食子，防儿有伤（太岁后二辰）', score: -3 },
  { id: 'x047', name: '死符', category: 'xiong', scope: 'all', base: '年支', method: 'custom:sifu', meaning: '死符入宫，灾晦不绝（驾前神杀歌位六+协纪「岁前五辰」，与小耗同位；B257/B614 裁定）', score: -3 },
  { id: 'x048', name: '死气', category: 'xiong', scope: 'all', base: '月支', method: 'custom:siqi', meaning: '死气（神枢经「无气之辰，忌战斗征伐疗病求医安置产室经营栽植」+李鼎祚「常居月建前四辰」+曹震圭临官前死位例，协纪义例；B1261 落表）主气衰事阻', score: -2 },
  { id: 'x049', name: '天贼', category: 'xiong', scope: 'all', base: '月支', method: 'custom:tianzei', meaning: '天贼侵财，谨防盗失（月建逆行一位：寅月丑、卯月子…丑月寅；对齐宫层表）', score: -2 },
  { id: 'x050', name: '地贼', category: 'xiong', scope: 'all', base: '年支', method: 'na', meaning: '地贼暗损，财物难守', score: -2 },
  { id: 'x051', name: '地火', category: 'xiong', scope: 'all', base: '月支', method: 'custom:dihuo', meaning: '地火焚烧，谨防火殃（月支表：寅戌卯酉辰申…）', score: -3 },
  { id: 'x052', name: '雷霆', category: 'xiong', scope: 'all', base: '年支', method: 'na', meaning: '雷霆震怒，横事防身', score: -2 },
  // B989 裁定：破碎＝**的煞别名**（《星学大成》「论的煞一名破碎煞」；与 x026 的煞同表），不另实装。
  { id: 'x053', name: '破碎', category: 'xiong', scope: 'all', base: '年支', method: 'na', meaning: '【B989 别名登记】破碎临宫，器物难全；【B1257 双源锚】《星平会海·卷五·诸凶星类》：「人命犯此，主破财刑并。行年运限逢之，官事连绵。即同的杀。」——第二独立源证实＝的煞别名，维持 na 不另实装（语料 docs/gj/txt/xingping_huihai_j5_xiongxing.txt）', score: -3 },
  { id: 'x054', name: '六厄', category: 'xiong', scope: 'all', base: '年支', method: 'custom:liue', meaning: '六厄困顿，谋望难成', score: -2 },
  { id: 'x055', name: '勾神', category: 'xiong', scope: 'all', base: '年支', method: 'custom:goushen', meaning: '勾神勾连，是非缠身（阳男阴女命前三辰/阴男阳女命后三辰）', score: -2 },
  { id: 'x056', name: '绞神', category: 'xiong', scope: 'all', base: '年支', method: 'custom:jiaoshen', meaning: '绞神绞束，进退维谷（阳男阴女命后三辰/阴男阳女命前三辰）', score: -2 },
  { id: 'x057', name: '月符', category: 'xiong', scope: 'all', base: '月支', method: 'custom:yuefu', meaning: '月符官讼，口舌有惊（协纪「月符即月官符，以午起为首顺数轮宫走遇住生月」）', score: -2 },
  { id: 'x058', name: '天符', category: 'xiong', scope: 'all', base: '年支', method: 'na', meaning: '天符灾咎，合局堪忧', score: -2 },
  { id: 'x059', name: '地符', category: 'xiong', scope: 'all', base: '年支', method: 'na', meaning: '地符土煞，动土防殃', score: -2 },
  { id: 'x060', name: '丧车', category: 'xiong', scope: 'all', base: '年支', method: 'na', meaning: '丧车临命，孝服之忧', score: -3 },
  { id: 'x061', name: '飞廉', category: 'xiong', scope: 'all', base: '年支', method: 'custom:feilian', meaning: '飞廉血光，疾厄之殃（B918：协纪·广圣历岁系飞廉表=果老大煞歌同表「大煞即飞廉」；宫层旧无锚+4 已同批勘误）', score: -2 },
  { id: 'x062', name: '大杀', category: 'xiong', scope: 'all', base: '年支', method: 'custom:dasha', meaning: '大杀凶横，难求宁日（B918：协纪三合旺位系=将星位，申子辰→子/巳酉丑→酉/寅午戌→午/亥卯未→卯；与果老系大煞同名异源）', score: -3 },
  { id: 'x063', name: '小杀', category: 'xiong', scope: 'all', base: '年支', method: 'na', meaning: '小杀微殃，偶有小厄', score: -2 },
  { id: 'x064', name: '耗星', category: 'xiong', scope: 'all', base: '年支', method: 'na', meaning: '耗星损财，破耗难聚', score: -2 },
  // B1259 登记破军：星平会海·诸凶星类「亡神煞…一名破军，一名七煞」——亡神别名（亡神 x025 已实装），
  //   不重复实装（同 B989 破碎先例），维持 na
  { id: 'x065', name: '破军', category: 'xiong', scope: 'all', base: '年支', method: 'na', meaning: '破军主破，家业难安【B1259 登记＝亡神别名：星平会海「亡神煞一名破军，一名七煞」，亡神已实装不重复】', score: -3 },
  { id: 'x066', name: '天讼', category: 'xiong', scope: 'all', base: '年支', method: 'na', meaning: '天讼官非，口舌临门', score: -2 },
  { id: 'x067', name: '地讼', category: 'xiong', scope: 'all', base: '年支', method: 'na', meaning: '地讼争田，纠纷不已', score: -2 },
  { id: 'x068', name: '五虚', category: 'xiong', scope: 'all', base: '月支', method: 'custom:wuxu', meaning: '五虚财空，虚而不实（协纪·历例「春巳酉丑夏申子辰秋亥卯未冬寅午戌」；B246 勘误）', score: -2 },
  { id: 'x069', name: '八座', category: 'xiong', scope: 'all', base: '年支', method: 'na', meaning: '八座临宫，贵而不久', score: -2 },
  { id: 'x070', name: '九空', category: 'xiong', scope: 'all', base: '月支', method: 'custom:jiukong', meaning: '九空（广圣历「月内杀神，忌修造仓库出入货财」+历例「正月在辰逆行四季」辰丑戌未轮+曹震圭墓库破散说，协纪义例；B1261 落表）财散求空', score: -2 },
  { id: 'x071', name: '血支', category: 'xiong', scope: 'all', base: '月支', method: 'custom:xuezhi', meaning: '血支血光，见血之伤（月建后一辰）', score: -3 },
  { id: 'x072', name: '血刃', category: 'xiong', scope: 'all', base: '年支', method: 'custom:xueren', meaning: '血刃刑伤，防刀兵厄（戌起子年逆数，与天解同位；B240 双源）', score: -3 },
  { id: 'x073', name: '天鸡', category: 'xiong', scope: 'all', base: '年支', method: 'na', meaning: '天鸡惊扰，夜不成眠', score: -1 },
  { id: 'x074', name: '地鸡', category: 'xiong', scope: 'all', base: '年支', method: 'na', meaning: '地鸡鸣乱，家宅不宁', score: -1 },
  { id: 'x075', name: '阴刃星', category: 'xiong', scope: 'all', base: '日支', method: 'na', meaning: '阴刃暗伤，女命尤忌', score: -2 },
  { id: 'x076', name: '阳刃星', category: 'xiong', scope: 'all', base: '日支', method: 'na', meaning: '阳刃暴烈，刚强招祸', score: -2 },
  { id: 'x077', name: '灾煞星', category: 'xiong', scope: 'all', base: '年支', method: 'na', meaning: '灾煞星临，血光灾殃', score: -2 },
  { id: 'x078', name: '劫煞星', category: 'xiong', scope: 'all', base: '年支', method: 'na', meaning: '劫煞星夺，破财失物', score: -2 },
  { id: 'x079', name: '亡神星', category: 'xiong', scope: 'all', base: '年支', method: 'na', meaning: '亡神暗损，神耗精亏', score: -2 },
  // 干支组合煞 七（x080-x086）
  { id: 'x080', name: '截路空亡', category: 'xiong', scope: 'all', base: '日干', method: 'custom:jielu', meaning: '截路空亡，主出行阻滞', score: -3 },
  { id: 'x081', name: '月破', category: 'xiong', scope: 'all', base: '月支', method: 'clash:month', meaning: '月破冲月，主破败难成', score: -4 },
  { id: 'x082', name: '魁罡', category: 'xiong', scope: 'all', base: '日柱', method: 'custom:kuigang', meaning: '魁罡刚烈，性暴好胜', score: -3 },
  { id: 'x083', name: '阴差阳错', category: 'xiong', scope: 'all', base: '日柱', method: 'custom:yinchayangcuo', meaning: '阴差阳错，主婚配不顺', score: -3 },
  { id: 'x084', name: '金神', category: 'xiong', scope: 'all', base: '日柱', method: 'custom:jinshenx', meaning: '金神破败，主刚猛难制', score: -3 },
  { id: 'x085', name: '天火', category: 'xiong', scope: 'all', base: '月支', method: 'custom:tianhuo', meaning: '天火（玉帐经「月中凶神，忌苫盖筑垒垣墙振旅兴师会亲娶妇」+历例「正月在子顺行四仲」子卯午酉轮，协纪按语疑应逆行——异说登记；B1260 通会五运六气语境裁定由 B1261 择日义例勘正落表）主火烛之忧', score: -3 },
  { id: 'x086', name: '剑锋', category: 'xiong', scope: 'all', base: '日干', method: 'alias:羊刃', meaning: '剑锋主刀剑刑伤', score: -4 },
  // B969 补建：《协纪辨方书·历例》L841「地囊者正月庚子庚午，二月癸未癸丑，三月甲子甲寅，
  //   四月己卯己丑，五月戊辰戊午，六月癸未癸巳，七月丙寅丙申，八月丁卯丁巳，九月戊辰戊子，
  //   十月庚戌庚子，十一月辛未辛酉，十二月乙酉乙未」（曹震圭纳甲说+按语）；系**干支日组合**
  //   星（同天赦/不将系），故按柱之**干支**判（非支位）。分值 -2 属开发者标定（同类忌日档）。
  { id: 'x126', name: '地囊', category: 'xiong', scope: 'all', base: '月支·日柱', method: 'custom:dinang', meaning: '地囊忌日（协纪·历例逐月干支组合，曹震圭纳甲说），主兴造动土不利', score: -2 },
  // 余凶 六（x087-x092）
  { id: 'x087', name: '罗睺', category: 'xiong', scope: 'all', base: '年支', method: 'na', meaning: '罗睺蚀光，障难时临', score: -3 },
  { id: 'x088', name: '浮沉', category: 'xiong', scope: 'all', base: '年支', method: 'custom:fuchen', meaning: '浮沉不定，起伏难安（B916：戌起子年逆数；通会「浮沉煞【血刃同】从戌上起子逆行至本生年」+星学大成「血刃浮沉及解神戌上分明」双源，与宫层 B239 同规则）', score: -2 },
  // B1259 登记游奕：星平会海「左为擧天，男忌；右为游奕，女忌」——星命小限宫位体系，
  //   非四柱年支起例（体系错位裁定），维持 na
  { id: 'x089', name: '游奕', category: 'xiong', scope: 'all', base: '年支', method: 'na', meaning: '游奕飘荡，居无定所【B1259 登记：星平会海系小限宫煞（右宫女忌），非四柱体系，维持 na】', score: -2 },
  { id: 'x090', name: '天狱', category: 'xiong', scope: 'all', base: '月支', method: 'custom:tianyu', meaning: '天狱（神枢经「月中禁神，忌献封章兴词讼赴任征讨」；曹震圭勘「天狱即月灾煞应逆行四仲」子酉午卯轮，协纪采其说；B1261 落表）主官讼牢狱', score: -3 },
  { id: 'x091', name: '天厄', category: 'xiong', scope: 'all', base: '年支', method: 'custom:tiane', meaning: '天厄灾厄，命运多舛（年支+7）', score: -3 },
  { id: 'x092', name: '陀罗', category: 'xiong', scope: 'all', base: '年支', method: 'na', meaning: '陀罗迟滞，行运受阻', score: -2 },
  // B268 补建：流霞（神峰通考凶神类单源，只安放不计分 B236 先例）
  { id: 'x093', name: '流霞', category: 'xiong', scope: 'all', base: '岁干', method: 'custom:liuxia', meaning: '男主他乡死女主产后亡，血光之厄', score: 0 },
];

// ── 婚恋 26 ────
const SHENSHA_MARRIAGE: ShenshaDef[] = [
  // 可算 16（m001-m016）
  { id: 'm001', name: '红艳煞', category: 'marriage', scope: 'all', base: '日干', method: 'ganmap:hongyan:daygan', meaning: '红艳主风流多情，男女情缘', score: -2 },
  { id: 'm002', name: '墙外桃花煞', category: 'marriage', scope: 'all', base: '年支·日支', method: 'custom:qiangwai', meaning: '墙外桃花，主婚外情缘', score: -3 },
  { id: 'm003', name: '咸池桃花', category: 'marriage', scope: 'all', base: '年支·日支', method: 'sanhe:taohua:year', meaning: '咸池入命，主桃花缠身', score: -2 },
  { id: 'm004', name: '孤鸾煞', category: 'marriage', scope: 'all', base: '日柱', method: 'custom:guluan', meaning: '孤鸾日生，主婚姻迟晚', score: -3 },
  { id: 'm005', name: '八专淫欲', category: 'marriage', scope: 'all', base: '日柱', method: 'custom:bazhuan', meaning: '八专日主，情欲偏盛易乱', score: -3 },
  // B946：base 声明本为「年支·日支」但 custom:guchen/guasu 原实现仅取年支（声明/实现不符）
  // → 修为双基准，与柱层显示面（getGuchenGuasu(年支)/(日支)）一致（B640）。
  { id: 'm006', name: '寡宿入命', category: 'marriage', scope: 'all', base: '年支·日支', method: 'custom:guasu', meaning: '寡宿孤寡，主婚姻难谐（年支或日支查，B946 基准对齐）', score: -3 },
  { id: 'm007', name: '孤辰入命', category: 'marriage', scope: 'all', base: '年支·日支', method: 'custom:guchen', meaning: '孤辰孤独，主缘份淡薄（年支或日支查，B946 基准对齐）', score: -3 },
  { id: 'm008', name: '红鸾星动', category: 'marriage', scope: 'liunian', base: '流年·年支', method: 'hongluan:year', meaning: '流年红鸾，主婚恋喜事', score: 6 },
  { id: 'm009', name: '天喜临门', category: 'marriage', scope: 'liunian', base: '流年·年支', method: 'tianxi:year', meaning: '流年天喜，主添丁之喜', score: 6 },
  { id: 'm010', name: '魁罡婚煞', category: 'marriage', scope: 'all', base: '日柱', method: 'custom:kuigang', meaning: '魁罡入婚，主婚姻强势', score: -2 },
  { id: 'm011', name: '夫妻相冲', category: 'marriage', scope: 'all', base: '日支', method: 'clash:day', meaning: '日支相冲，主夫妻不和', score: -4 },
  { id: 'm012', name: '夫妻相合', category: 'marriage', scope: 'all', base: '日支', method: 'liuhe:day', meaning: '日支相合，主夫妻恩爱', score: 4 },
  { id: 'm013', name: '桃花淫乱', category: 'marriage', scope: 'liunian', base: '桃花·红艳', method: 'combo:n001:m001', meaning: '桃花红艳同现，主淫乱之象', score: -5 },
  { id: 'm014', name: '阴煞桃花', category: 'marriage', scope: 'all', base: '日柱', method: 'na', meaning: '阴煞暗袭，桃花带刃', score: -3 },
  { id: 'm015', name: '桃花重逢', category: 'marriage', scope: 'all', base: '年支·日支', method: 'custom:taohuachongfeng', meaning: '桃花重逢，主情缘泛滥', score: -3 },
  { id: 'm016', name: '阴阳差错婚', category: 'marriage', scope: 'all', base: '日柱', method: 'custom:yinchayangcuo', meaning: '阴差阳错日，主婚配失宜', score: -3 },
  // 婚恋杂煞 10（m017-m026）
  { id: 'm017', name: '桃花劫', category: 'marriage', scope: 'all', base: '年支·月支·时支', method: 'custom:taohuajie', meaning: '桃花劫（语料「凡女命犯桃花劫者：寅午戌生人在冬三月亥时；巳酉丑春三月寅时；申子辰夏三月巳时；亥卯未秋三月申时」；女命星，性别未提供不判）', score: -3 },
  { id: 'm018', name: '官符桃花', category: 'marriage', scope: 'all', base: '年支', method: 'na', meaning: '官符桃花，因色生讼', score: -3 },
  { id: 'm019', name: '桃花犯主', category: 'marriage', scope: 'all', base: '日支', method: 'na', meaning: '桃花犯主，妻宫受侵', score: -3 },
  { id: 'm020', name: '妻星被合', category: 'marriage', scope: 'all', base: '日柱', method: 'na', meaning: '妻星被合，配偶他牵', score: -2 },
  { id: 'm021', name: '夫星被合', category: 'marriage', scope: 'all', base: '日柱', method: 'na', meaning: '夫星被合，夫缘旁移', score: -2 },
  { id: 'm022', name: '男女淫乱', category: 'marriage', scope: 'all', base: '日柱', method: 'na', meaning: '淫乱之象，情欲失度', score: -3 },
  { id: 'm023', name: '婚姻早合', category: 'marriage', scope: 'all', base: '日柱', method: 'na', meaning: '婚姻早合，情缘早定', score: 1 },
  { id: 'm024', name: '婚期迟延', category: 'marriage', scope: 'all', base: '日柱', method: 'na', meaning: '婚期迟延，好事多磨', score: -2 },
  { id: 'm025', name: '二婚之象', category: 'marriage', scope: 'all', base: '日柱', method: 'na', meaning: '二婚之象，再续前缘', score: -3 },
  { id: 'm026', name: '比肩夺妻', category: 'marriage', scope: 'all', base: '日柱', method: 'na', meaning: '比肩夺妻，情敌相争', score: -2 },
  { id: 'm027', name: '寡鹄煞', category: 'marriage', scope: 'all', base: '日柱', method: 'alias:孤鸾煞', meaning: '寡鹄即孤鸾（通会 L2176「日临寡鹄…寡鹄即孤鸾」；L729 孤鸾寡鹄煞同条乙巳丁巳辛亥戊申甲寅丙午戊午壬子日男尅妻女尅夫），复用孤鸾煞规则不重复计分', score: -3 },];

// ── 小儿关煞 89 ────
const SHENSHA_CHILDREN: ShenshaDef[] = [
  // 可算 4（c001-c004）
  // ═══ B991 中性/婚恋组裁定登记 ═══
  // 已落表：n028 暗禄（＝禄之六合，沈芝明文）、m017 桃花劫（三合组×季节×时支，女命星）。
  // 维持 na（理由登记）：
  //   · n035 阴煞 / n036 大败：大败已于 B1259 勘正（alias:十恶）；阴煞维持 na 待取证。
  //   · n033 交神 / n034 伏神：**B1260 勘正 B991 旧裁定**——精纪【释六十甲子吉凶例】有完整日柱起例
  //     （金书命诀系，与进神/退神同表同源），已实装 custom:jiaoshenri（键避让 B764 绞神 jiaoshen）/ custom:fushen。
  //   · m019 桃花犯主：**紫微斗数**系（《紫微斗数全书·太微赋》「辅弼夹帝为上品，桃花犯主为至淫」）
  //     ⇒ 跨系同名，不入八字神煞。
  //   · m014 阴煞桃花 / m018 官符桃花 / m020 妻星被合 / m021 夫星被合 / m022 男女淫乱 /
  //     m023 婚姻早合 / m024 婚期迟延 / m025 二婚之象 / m026 比肩夺妻：
  //     **组合判语系**（需关系判定规则与判语安全边界，非单一支位起例）⇒ 封档待专项评估。
  // ═══ B990 凶煞组封档登记（C 类逐条精读语料后的裁定）═══
  // 下列条目经逐条精读本仓语料，**未见八字神煞起例**，或命中落在其它域，故维持 na 并登记理由：
  //   · x089 游奕：语料仅有 xingxue_dacheng「论擎天游奕…数以六十花甲隔节布于十宫起于子终于卯
  //     而丑寅不与未申飞变」——与 **擎天同源**，该起例因分组脱文已被 **B260 废置**（「无完整律可校」）
  //     ⇒ 遵先例**不重建**（红线 4）。
  //   · x065 破军：紫微斗数**主星名**（跨系同名），非八字神煞。
  //   · x066 天讼 / x073 天鸡 / x074 地鸡：天文**星官名**（《南官候》「舆鬼一名天鈇锧、一名天讼」、
  //     「天狱」为星官），非命理神煞。
  //   · x069 八座：语料为**官位语**（珞琭子「禄马同乡，不三台而八座」），非独立神煞。
  //   · x042 红纱（B989 已登记为择日系小红沙）。
  //   · x050 地贼 / x052 雷霆 / x058 天符 / x059 地符 / x060 丧车 / x063 小杀 /
  //     x064 耗星 / x067 地讼：
  //   B1261 勘正：x048 死气 / x070 九空 / x085 天火 / x090 天狱——协纪辨方书义例引《历例》
  //     有完整月支起例（死气月建前四辰；九空正月辰逆行四季；天火正月子顺行四仲；天狱即月灾煞
  //     逆行四仲），base 由旧「年支」勘正为「月支」落表（先例 x142 天吏 B246）。天符在协纪＝黄道
  //     别名（体系错位）、天鸡/地鸡仅见星官步天歌、雷霆仅见俗术讥语——维持 na。
  //     语料命中均为**无关语境**（日蚀占候、陈抟神数条文、地理辨正散文、协纪义例索引）——
  //     无起例 ⇒ **封档待取证**（若日后取得《百中经》《历例》完整起例再评估）。
  // ═══ B987 na 余量归类登记（非小儿关 47 条 → 已落表 1 / 待取证 46）═══
  // 已落表：n025 孤虚（旬空之冲，对齐宫层）。待取证 46 条分三类：
  //   A **别名/异写（用字差异，应视为既有星异名，不另实装）**：
  //     x075 阴刃星 / x076 阳刃星 / x077 灾煞星 / x078 劫煞星 / x079 亡神星（＝阴刃/阳刃/灾煞/劫煞/亡神
  //     加「星」后缀异写）；n032 勾绞（＝勾神/绞杀组合系，二者已实装）
  //   B **跨系同名（非八字神煞，属七政/紫微星名）**：x087 罗睺 / x092 陀罗 / x089 游奕
  //   C **待取证（本仓语料未见起例，遵红线 4 不臆造）**：n028 暗祿 n035 阴煞（n033 交神 n034 伏神 B1260 落表、
  //     n036 大败 B1259 勘正；j036 不将已由 B988 协纪历例逐月全表落表——B1262 对拍十二个月逐日全合，
  //     八月「癸己」刻本讹字 B265 校勘记成立；j054 鸣吠对与 j053 鸣吠勘正＝一行经干支日表，B1262 落表）、
  //     x042 红纱 x050 地贼 x052 雷霆 x053 破碎 x058 天符 x059 地符 x060 丧车
  //     x063 小杀 x064 耗星 x065 破军 x066 天讼 x067 地讼 x069 八座 x073 天鸡
  //     x074 地鸡（x048 死气 x070 九空 x085 天火 x090 天狱 B1261 落表）；m014–m026 婚恋组合系 11 条（需判语规则与安全边界，另批评估）。
  // ═══ B984 小儿关煞封档登记 ═══
  // 本目录 children 类共 89 条，其中**已实装 4 条**（c001 阎王关 / c002 将军箭 / c003 四柱关 /
  //   c004 百日关，依据可考者，见各自 method）。其余 85 条**保持 na（不实装）**，依据：
  //   《三命通会》明言「其说见百中经可考，**然多不验故不录**」（本仓语料 sanming_tonghui.txt）
  //   ——古籍层面对该组关煞整体采取**不录**态度；
  //   《五行精纪》虽载「鬼门关」歌诀，但仅覆盖 子丑寅卯未辰戌 六/七支且「亥问凶」句歧义，
  //   起例不全 ⇒ 依红线 4（无据不臆造）**不补全**。
  //   如需实装，须先取得完整且可校勘的关煞起例（如《百中经》全文）。
  { id: 'c001', name: '阎王关', category: 'children', scope: 'all', base: '年支·月支', method: 'children:yanwang', meaning: '阎王关大凶，主夭折之虞，三合局墓支查月支', score: -6 },
  { id: 'c002', name: '将军箭', category: 'children', scope: 'all', base: '月支·时支', method: 'children:jiangjun', meaning: '将军箭主刀箭刑伤，月支四季查时支（B1293 依《命海全编》卷一起例修正：春忌酉戌辰时/夏忌未卯子/秋忌午寅丑/冬忌亥申巳；《三命通会》@2295 载「其说见百中经可考然多不验故不录」，故命海全编为唯一明文古籍源）', score: -5 },
  { id: 'c003', name: '四柱关', category: 'children', scope: 'all', base: '年支·时支', method: 'children:sizhu', meaning: '四柱关主夭折，年支组与时支组互配', score: -5 },
  { id: 'c004', name: '百日关', category: 'children', scope: 'all', base: '月支·年支', method: 'children:bairi', meaning: '百日关主百日之灾，月支冲年支', score: -5 },
  // 关煞 32（c005-c036）
  { id: 'c005', name: '千日关', category: 'children', scope: 'all', base: '年干·时支', method: 'children:qiannri', meaning: '千日关主千日之内水火之厄，年干查时支（B1294 依《命海全编》卷首袁天罡小儿关煞类例实装：甲乙忌午辰/丙丁忌申/戊己忌巳/庚辛忌寅/壬癸忌丑亥，「壬癸丑亥時須忌」明文时支；柱位基准依卷末总纲「小兒之命當論時辰爲主」结构性推断）', score: -4 },
  { id: 'c006', name: '断桥关', category: 'children', scope: 'all', base: '月支·时支', method: 'children:duanqiao', meaning: '断桥关主桥边水险，月支序查时支全 12 支表（B1296 依命海全编：正月寅/二月卯/三月申/四月丑/五月戌/六月酉/七月辰/八月巳/九月午/十月未/十一月子月亥/腊月丑月子；柱位基准同 B1294 总纲口径）', score: -4 },
  { id: 'c007', name: '鸡飞关', category: 'children', scope: 'all', base: '年月日时', method: 'na', meaning: '鸡飞关煞，防走失惊', score: -3 },
  { id: 'c008', name: '落井关', category: 'children', scope: 'all', base: '年干五合·时支', method: 'children:luojing', meaning: '落井关主水厄，年干五合组查时支（B1294 依命海全编：甲己忌巳/乙庚忌子/丙辛忌申/丁壬忌戌/戊癸忌卯；「甲巳」=「甲己」OCR 讹字照录）', score: -4 },
  { id: 'c009', name: '冲天关', category: 'children', scope: 'all', base: '年月日时', method: 'na', meaning: '冲天关煞，高处防坠', score: -3 },
  { id: 'c010', name: '深水关', category: 'children', scope: 'all', base: '月支·时支', method: 'children:shenshui', meaning: '深水关主溺水之厄，月支季节查时支（B1294 依命海全编：春忌寅申/夏忌未/秋忌酉/冬忌丑，「十個孩兒九個亡」）', score: -3 },
  { id: 'c011', name: '鬼门关', category: 'children', scope: 'all', base: '年支·时支', method: 'children:guimen', meaning: '鬼门关主阴邪惊恐、命限不可远行，年支查时支（B1294 依命海全编：子忌酉/午忌丑/寅忌申/未忌卯/亥忌辰/戌忌巳；「寅未申卯」按寅→申未→卯切分）', score: -4 },
  { id: 'c012', name: '夜啼关', category: 'children', scope: 'all', base: '月支·时支', method: 'children:yeti', meaning: '夜啼关主连宵啼哭，月支季节查时支（B1294 依命海全编季读：「春馬夏雞秋怕子，冬兔三周半夜啼。論依季者」原文明示依季；年支组读并存异读登记未并装）', score: -3 },
  { id: 'c013', name: '汤火关', category: 'children', scope: 'all', base: '年支·时支', method: 'children:tanghuo', meaning: '汤火关主汤火之厄，年支组查时支（B1294 依命海全编汤火煞：子午卯酉忌午/寅申巳亥忌寅/辰戌丑未忌未，「常犯湯火厄相侵」）', score: -3 },
  { id: 'c014', name: '直难关', category: 'children', scope: 'all', base: '年月日时', method: 'na', meaning: '直难关煞，直冲多险（B1296 归档：命海+三命通会论小儿段明文均须「看命宫在何宫」判犯，八字神煞层无命宫源，待跨体系接线后议）', score: -3 },
  { id: 'c015', name: '短命关', category: 'children', scope: 'all', base: '年支三合·时支', method: 'children:duanming', meaning: '短命关主幼年难养，年支三合组查时支（B1294 依命海全编：寅午戌忌辰/巳酉丑忌寅/申子辰忌巳/亥卯未忌未；歌后干支组段 OCR 混排待核，仅装第一层）', score: -5 },
  { id: 'c016', name: '白虎关', category: 'children', scope: 'all', base: '年月日时', method: 'na', meaning: '白虎关煞，血光之灾', score: -4 },
  { id: 'c017', name: '铁蛇关', category: 'children', scope: 'all', base: '年命纳音·月支·时支', method: 'children:tieshe', meaning: '铁蛇关主蛇虫铁器之伤，双层判据（B1295 依命海全编：①年命纳音金忌戌/火忌未申/木忌辰/水土忌丑寅；②季节夏忌辰戌/秋忌子午/冬忌寅卯，春句 OCR 混排缺载照录不装；任一层命中即犯）', score: -4 },
  { id: 'c018', name: '五鬼关', category: 'children', scope: 'all', base: '年支·时支', method: 'children:wugui', meaning: '五鬼关主阴祟惊吓，年支查时支=年支顺数四位（B1294 依命海全编：子忌辰/丑忌巳/寅忌午/卯忌未/辰忌申/巳忌酉/午忌戌/未忌亥/申忌子/酉忌丑/戌忌寅/亥忌卯，全表一致+4）', score: -3 },
  { id: 'c019', name: '天狗关', category: 'children', scope: 'all', base: '年支·时支', method: 'children:tiangou', meaning: '天狗关主犬伤面破，年支查时支（B1294 依命海全编：子丑忌亥/寅忌子/卯忌丑/辰忌寅/巳忌卯/午忌辰/未忌巳/申忌午/酉忌未/戌忌申/亥忌酉）', score: -3 },
  { id: 'c020', name: '鬼哭关', category: 'children', scope: 'all', base: '年月日时', method: 'na', meaning: '鬼哭关煞，夜啼惊悸', score: -3 },
  { id: 'c021', name: '和尚关', category: 'children', scope: 'all', base: '年月日时', method: 'na', meaning: '和尚关煞，缘化难养', score: -2 },
  { id: 'c022', name: '孤辰关', category: 'children', scope: 'all', base: '年月日时', method: 'na', meaning: '孤辰入关，性情孤僻', score: -3 },
  { id: 'c023', name: '寡宿关', category: 'children', scope: 'all', base: '年月日时', method: 'na', meaning: '寡宿入关，婚缘迟滞', score: -3 },
  { id: 'c024', name: '咸池关', category: 'children', scope: 'all', base: '年月日时', method: 'na', meaning: '咸池入关，早熟情动', score: -3 },
  { id: 'c025', name: '血光关', category: 'children', scope: 'all', base: '年月日时', method: 'na', meaning: '血光入关，防刀剪伤', score: -4 },
  { id: 'c026', name: '取命关', category: 'children', scope: 'all', base: '年干·时支', method: 'children:quming', meaning: '取命关主幼年凶险难养，年干组查时支三合组（B1295 依命海全编：甲乙丙丁忌申子辰/戊己庚忌亥卯未/辛壬癸忌寅午戌，「生孩切慮不成人」）', score: -5 },
  { id: 'c027', name: '急脚关', category: 'children', scope: 'all', base: '月支·时支', method: 'children:jijiao', meaning: '急脚关主行止跌扑，月支季节查时支（B1294 依命海全编：春忌亥子/夏忌卯未/秋忌寅戌/冬忌丑辰）', score: -3 },
  { id: 'c028', name: '浴盆关', category: 'children', scope: 'all', base: '月支·时支', method: 'children:yupen', meaning: '浴盆关主水盆之厄，月支季节查时支（B1295 依命海全编：春忌巳/夏忌未/秋忌戌/冬忌丑；春句「春巳龍兮」两读——巳单支或巳+龙=辰，照录两支并注记歧义）', score: -4 },
  { id: 'c029', name: '白虎门关', category: 'children', scope: 'all', base: '年月日时', method: 'na', meaning: '白虎临门，门中见血', score: -4 },
  { id: 'c030', name: '童限关', category: 'children', scope: 'all', base: '年月日时', method: 'na', meaning: '童限关煞，幼年多病', score: -3 },
  { id: 'c031', name: '劫煞关', category: 'children', scope: 'all', base: '年月日时', method: 'na', meaning: '劫煞入关，防劫防失', score: -4 },
  { id: 'c032', name: '雷公关', category: 'children', scope: 'all', base: '年干·时支', method: 'children:leigong', meaning: '雷公关主雷惊之厄，年干查时支（B1294 依命海全编：甲忌丑/乙忌午/丙丁忌子/戊己忌戌/庚辛忌寅/壬忌酉/癸忌亥）', score: -3 },
  { id: 'c033', name: '天吊关', category: 'children', scope: 'all', base: '年支三合·时支', method: 'children:tiandiao', meaning: '天吊关主悬吊之险，年支三合组查时支（B1294 依命海全编：「申子辰生巳午時」明文时支——申子辰忌巳午/寅午戌忌辰午/亥卯未忌申午/巳酉丑忌卯子）', score: -3 },
  { id: 'c034', name: '撞命关', category: 'children', scope: 'all', base: '年月日时', method: 'na', meaning: '撞命关煞，冲撞之厄', score: -3 },
  { id: 'c035', name: '断肠关', category: 'children', scope: 'all', base: '年干·时支', method: 'children:duanchang', meaning: '断肠关主骨肉哀痛，年干查时支（B1294 依命海全编：甲乙忌午未/丙丁忌辰巳/庚辛忌寅/壬癸忌丑；戊己二干原文缺载照录不补）', score: -3 },
  { id: 'c036', name: '金锁关', category: 'children', scope: 'all', base: '四柱轮转·性别', method: 'children:jinsuo', meaning: '金锁关主关锁难开，戌上起子顺年→月→日→时四轮累加序数，终落支男忌辰戌/女忌丑未（B1296 依命海全编：「戍上起子不通關，順年順月仍循環，順日順時輪此煞。男逄𫝕戍便爲關，女逄丑未輪爲害」；四轮累加为轮转语义通行解法，归纳注记；需性别参数）', score: -3 },
  // 扩展关煞 53（c037-c089）
  { id: 'c037', name: '银锁关', category: 'children', scope: 'all', base: '年月日时', method: 'na', meaning: '银锁缠身，忧闷难解', score: -2 },
  { id: 'c038', name: '鬼锁关', category: 'children', scope: 'all', base: '年月日时', method: 'na', meaning: '鬼锁阴缠，夜多梦魇', score: -3 },
  { id: 'c039', name: '金蛇关', category: 'children', scope: 'all', base: '年月日时', method: 'na', meaning: '金蛇盘绕，蛇毒防伤', score: -3 },
  { id: 'c040', name: '人棺关', category: 'children', scope: 'all', base: '年月日时', method: 'na', meaning: '人棺关煞，凶服之厄', score: -4 },
  { id: 'c041', name: '落坑关', category: 'children', scope: 'all', base: '年月日时', method: 'na', meaning: '落坑关煞，坑陷勿近', score: -3 },
  { id: 'c042', name: '时辰关', category: 'children', scope: 'all', base: '年月日时', method: 'na', meaning: '时辰关煞，时运冲克', score: -3 },
  { id: 'c043', name: '天刑关', category: 'children', scope: 'all', base: '年月日时', method: 'na', meaning: '天刑入关，刑伤之厄', score: -3 },
  { id: 'c044', name: '无头关', category: 'children', scope: 'all', base: '年月日时', method: 'na', meaning: '无头关煞，惊吓之厄', score: -4 },
  { id: 'c045', name: '追魂关', category: 'children', scope: 'all', base: '年月日时', method: 'na', meaning: '追魂入关，魂惊魄散', score: -4 },
  { id: 'c046', name: '夺命关', category: 'children', scope: 'all', base: '年月日时', method: 'na', meaning: '夺命关煞，命悬一线', score: -5 },
  { id: 'c047', name: '埋儿关', category: 'children', scope: 'all', base: '年月日时', method: 'na', meaning: '埋儿关煞，幼子难存', score: -5 },
  { id: 'c048', name: '绝命关', category: 'children', scope: 'all', base: '年月日时', method: 'na', meaning: '绝命关煞，凶厄之极', score: -4 },
  { id: 'c049', name: '勾绞关', category: 'children', scope: 'all', base: '年月日时', method: 'na', meaning: '勾绞入关，事多缠绕', score: -3 },
  { id: 'c050', name: '木马关', category: 'children', scope: 'all', base: '年月日时', method: 'na', meaning: '木马关煞，木器之伤', score: -3 },
  { id: 'c051', name: '玉关', category: 'children', scope: 'all', base: '年月日时', method: 'na', meaning: '玉关微厄，小有阻挠', score: -2 },
  { id: 'c052', name: '铁关', category: 'children', scope: 'all', base: '年月日时', method: 'na', meaning: '铁关坚硬，刚强招损', score: -2 },
  { id: 'c053', name: '铜关', category: 'children', scope: 'all', base: '年月日时', method: 'na', meaning: '铜关阻滞，行运难通', score: -2 },
  { id: 'c054', name: '石关', category: 'children', scope: 'all', base: '年月日时', method: 'na', meaning: '石关压厄，沉重之殃', score: -2 },
  { id: 'c055', name: '狗关', category: 'children', scope: 'all', base: '年月日时', method: 'na', meaning: '狗关之煞，防犬咬伤', score: -2 },
  { id: 'c056', name: '猪关', category: 'children', scope: 'all', base: '年月日时', method: 'na', meaning: '猪关之煞，防豕冲撞', score: -2 },
  { id: 'c057', name: '牛关', category: 'children', scope: 'all', base: '年月日时', method: 'na', meaning: '牛关之煞，防角触伤', score: -2 },
  { id: 'c058', name: '马关', category: 'children', scope: 'all', base: '年月日时', method: 'na', meaning: '马关之煞，防马踏伤', score: -2 },
  { id: 'c059', name: '羊关', category: 'children', scope: 'all', base: '年月日时', method: 'na', meaning: '羊关之煞，防羊角抵', score: -2 },
  { id: 'c060', name: '猴关', category: 'children', scope: 'all', base: '年月日时', method: 'na', meaning: '猴关之煞，防猴抓挠', score: -2 },
  { id: 'c061', name: '鸡关', category: 'children', scope: 'all', base: '年月日时', method: 'na', meaning: '鸡关之煞，防鸡啄伤', score: -2 },
  { id: 'c062', name: '龙关', category: 'children', scope: 'all', base: '年月日时', method: 'na', meaning: '龙关之煞，防惊恐悸', score: -2 },
  { id: 'c063', name: '蛇关', category: 'children', scope: 'all', base: '年月日时', method: 'na', meaning: '蛇关之煞，防蛇咬伤', score: -2 },
  { id: 'c064', name: '虎关', category: 'children', scope: 'all', base: '年月日时', method: 'na', meaning: '虎关之煞，防兽伤身', score: -3 },
  { id: 'c065', name: '兔关', category: 'children', scope: 'all', base: '年月日时', method: 'na', meaning: '兔关之煞，防兔惊扰', score: -2 },
  { id: 'c066', name: '鼠关', category: 'children', scope: 'all', base: '年月日时', method: 'na', meaning: '鼠关之煞，防鼠啮咬', score: -2 },
  { id: 'c067', name: '牛头关', category: 'children', scope: 'all', base: '年月日时', method: 'na', meaning: '牛头之煞，阴司之厄', score: -3 },
  { id: 'c068', name: '马面关', category: 'children', scope: 'all', base: '年月日时', method: 'na', meaning: '马面之煞，阴司之厄', score: -3 },
  { id: 'c069', name: '水火关', category: 'children', scope: 'all', base: '月支·时支', method: 'children:shuihuo', meaning: '水火关主水火之厄，月支季节查时支（B1307 依命海全编：「春月生戍未，夏月見丑辰，秋月生丑戍，冬月見未辰」明文时支）', score: -3 },
  { id: 'c070', name: '水关', category: 'children', scope: 'all', base: '年月日时', method: 'na', meaning: '水关之厄，防溺水灾', score: -3 },
  { id: 'c071', name: '火关', category: 'children', scope: 'all', base: '年月日时', method: 'na', meaning: '火关之厄，防火燹灾', score: -3 },
  { id: 'c072', name: '金关', category: 'children', scope: 'all', base: '年月日时', method: 'na', meaning: '金关之厄，防金刃伤', score: -3 },
  { id: 'c073', name: '木关', category: 'children', scope: 'all', base: '年月日时', method: 'na', meaning: '木关之厄，防木压伤', score: -2 },
  { id: 'c074', name: '土关', category: 'children', scope: 'all', base: '年月日时', method: 'na', meaning: '土关之厄，防土掩灾', score: -3 },
  { id: 'c075', name: '五行关', category: 'children', scope: 'all', base: '年月日时', method: 'na', meaning: '五行相克，关煞难养', score: -3 },
  { id: 'c076', name: '三刑关', category: 'children', scope: 'all', base: '年月日时', method: 'na', meaning: '三刑入关，刑伤多病', score: -3 },
  { id: 'c077', name: '六害关', category: 'children', scope: 'all', base: '年月日时', method: 'na', meaning: '六害暗伤，家宅不和', score: -3 },
  { id: 'c078', name: '空亡关', category: 'children', scope: 'all', base: '年月日时', method: 'na', meaning: '空亡入关，虚耗多忧', score: -2 },
  { id: 'c079', name: '天罗关', category: 'children', scope: 'all', base: '年月日时', method: 'na', meaning: '天罗之厄，困守难脱', score: -3 },
  { id: 'c080', name: '地网关', category: 'children', scope: 'all', base: '年月日时', method: 'na', meaning: '地网之厄，缠身难解', score: -3 },
  { id: 'c081', name: '岁破关', category: 'children', scope: 'all', base: '年月日时', method: 'na', meaning: '岁破冲煞，年运不利', score: -3 },
  { id: 'c082', name: '月破关', category: 'children', scope: 'all', base: '年月日时', method: 'na', meaning: '月破败厄，月内多忧', score: -3 },
  { id: 'c083', name: '天厄关', category: 'children', scope: 'all', base: '年月日时', method: 'na', meaning: '天厄临关，灾殃时至', score: -3 },
  { id: 'c084', name: '天狱关', category: 'children', scope: 'all', base: '年月日时', method: 'na', meaning: '天狱临关，官讼之忧', score: -3 },
  { id: 'c085', name: '勾煞关', category: 'children', scope: 'all', base: '年月日时', method: 'na', meaning: '勾煞缠关，是非不断', score: -2 },
  { id: 'c086', name: '绞煞关', category: 'children', scope: 'all', base: '年月日时', method: 'na', meaning: '绞煞束关，动辄有阻', score: -2 },
  { id: 'c087', name: '桃花关', category: 'children', scope: 'all', base: '年月日时', method: 'na', meaning: '桃花入关，早熟情动', score: -2 },
  { id: 'c088', name: '病符关', category: 'children', scope: 'all', base: '年月日时', method: 'na', meaning: '病符入关，体弱多病', score: -3 },
  { id: 'c089', name: '寿关', category: 'children', scope: 'all', base: '年月日时', method: 'na', meaning: '寿关之厄，寿元有忧', score: -3 },
  // B1307 补录（命海卷一小兒關煞类例原文有载而 lib 89 条未收者）
  { id: 'c090', name: '下情关', category: 'children', scope: 'all', base: '月支·时支', method: 'children:xiaqing', meaning: '下情关主难养之厄，月支季节查时支（B1307 依命海全编：「春生寅酉子，夏生戍亥巳，秋生申丑亡，冬生子午推」明文时支；柱位基准同卷末总纲「小兒之命當論時辰爲主」）', score: -3 },
  { id: 'c091', name: '金锁匙关', category: 'children', scope: 'all', base: '月支·时支', method: 'children:jinsuoshi', meaning: '金锁匙主锁钥难开之厄，月支序组查时支（B1307 依命海全编：「正七逢申人必死，二八雞奇命必危。三九生兒尋犬吠，四十逢猪是鎖匙。五十一逢子必死，六十二與丑非奇」——正七月申/二八月酉/三九月戌/四十月亥/五十一月子/六十二月丑）', score: -3 },
];

// ── 全量导出 ────
export const SHENSHA_LIB: ShenshaDef[] = [
  ...SHENSHA_JI,
  ...SHENSHA_NEUTRAL,
  ...SHENSHA_XIONG,
  ...SHENSHA_MARRIAGE,
  ...SHENSHA_CHILDREN,
];

/** 神煞名称全集（用于查重与展示） */
export const SHENSHA_NAMES: Set<string> = new Set(SHENSHA_LIB.map((s) => s.name));

/** 名称 → 吉凶分类（供流年详批/事件引动按库分类，避免静态表漏判 301 库新名称） */
export const SHENSHA_CATEGORY_BY_NAME: Readonly<Record<string, ShenshaCategory>> =
  Object.fromEntries(SHENSHA_LIB.map((s) => [s.name, s.category]));

/** 名称 → 一句话含义（301 库释义兜底，供流年详批标注应事说明） */
export const SHENSHA_MEANING_BY_NAME: Readonly<Record<string, string>> =
  Object.fromEntries(SHENSHA_LIB.map((s) => [s.name, s.meaning]));

// ═══ B988 不将表已迁 src/engine/common/bujiang_table.ts（B3098 架构迁移）═══
// 迁移动因：择日域（date-selection chunk）接线阴阳不将吉日需值引本表，而本模块归
// engine-bazi 大 chunk（2932KB）——直接跨引会把择日面板静态闭包拉入全 bazi+tieban 链
// （违 B3004「date-selection 外向边全单向轻边」决策）。表体迁至 engine-common 轻组，
// 本处 re-export 维持 B988「柱层与计分库共用单一来源」契约与既有消费者零改动。
export { BUJIANG_DAY_TABLE } from '../common/bujiang_table';
