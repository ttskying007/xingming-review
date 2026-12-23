/**
 * seed_cases.ts — 命例库内置示范案例（C3）
 *
 * 来源标注（P2 修正）：book-qianli-XXX 41 条案例全部为「构造示范」——依据《千里命稿》十干月令断语
 *       （src/engine/bazi/bazi_readings.ts L561-643）的月令条件提炼命局特征，
 *       出生日时在民国纪年（1922-1934，干支不变）内回填与断语月令相符的真实日期（与服务端
 *       server/data/case_library.json 同名行字段一致），并非原书真实命例，provenance='constructed' 如实标注。
 * G7.2 扩展：star-XXX 42 条为「现代名人真实命例」——公开可考的出生日期（公历），
 *       出生时辰多数未见公开资料 → birthHour=0（子时）占位并在 notes 注明，
 *       provenance='original'（生日确凿；时辰占位仅供学习参考，排盘结果置信度见 notes）。
 * P2 需求8 扩展：book-shenshu-001..005 为「三大神数关键条文示范」——条文摘自交付包真表，
 *       出生数据为占位构造，用于案例对比验证时展示神数条文命中链路。
 *       与服务端 server/data/case_library.json 同名行保持字段一致（同步不抖动）。
 *
 * 写入策略（配合 engine/case_library.ts ensureSeedCases）：
 *   - 仅首次初始化写入本地命例库（xmsy_case_seed_v2 标记；v1 老库幂等回填 provenance）
 *   - 用户删除后不再复活（本地物理删除 + 同步基线推进双保险）
 *   - 不进入服务端 seed 流程：随首次同步上传，与用户案例同轨管理
 */

import type { BirthCase } from "../engine/case_library.ts";

/** Seed 命例输入：id 固定 book-qianli-XXX / book-shenshu-XXX / star-XXX；starCode/createdAt/updatedAt 由 ensureSeedCases 补全 */
export type SeedCaseInput = Omit<BirthCase, "createdAt" | "updatedAt" | "starCode">;

interface SeedDef {
  id: string;
  name: string;
  gender: "male" | "female";
  birthYear: number;
  birthMonth: number;
  /** 构造示范按断语月令回填的真实日期；名人命例给真实出生日 */
  birthDay?: number;
  /** 构造示范统一 4 时（辰时）；名人命例未见公开时辰 → 0（子时）占位 */
  birthHour?: number;
  /** 出生地（市一级，公开资料） */
  locationName?: string;
  /** 断语出处篇目（构造示范）/ 数据出处（名人命例） */
  chapter: string;
  /** 断语全文（取自 bazi_readings.ts 千里命稿断语表） */
  verdict: string;
  /** 名人命例/神数条文示范专用备注（与服务端 case_library.json 同行一致）；缺省走构造示范模板 */
  notesOverride?: string;
  /** 名人命例/神数条文示范专用标签；缺省 ["千里命稿", "示范案例"] */
  tagsOverride?: string[];
  /** 来源属性：original=原书真实命例 / constructed=按断语月令构造的示范命例（P2 如实标注） */
  provenance: "original" | "constructed";
}

const DEFS: SeedDef[] = [
  { id: "book-qianli-001", name: "甲日寅月丙火透干", gender: "male", birthYear: 1926, birthMonth: 2, birthDay: 14, birthHour: 4, chapter: "春木篇", verdict: "甲日寅月，丙火透干，木火通明，文采斐然，宜从事文化教育，主科甲出身", provenance: "constructed" },
  { id: "book-qianli-002", name: "甲日卯月庚金透干", gender: "female", birthYear: 1924, birthMonth: 3, birthDay: 16, birthHour: 4, chapter: "春木篇", verdict: "甲日卯月，庚金透干，阳刃架杀，英雄独压万人，主武职贵显", provenance: "constructed" },
  { id: "book-qianli-003", name: "甲日辰月庚丁两透", gender: "male", birthYear: 1934, birthMonth: 4, birthDay: 13, birthHour: 4, chapter: "春木篇", verdict: "甲日辰月，庚丁两透，劈甲引丁，主大富贵，功名显赫", provenance: "constructed" },
  { id: "book-qianli-004", name: "甲日午月无癸", gender: "female", birthYear: 1926, birthMonth: 6, birthDay: 14, birthHour: 4, chapter: "夏木篇", verdict: "甲日午月，无癸水救，木焦枯槁，纵有才华亦难施展，主贫困潦倒", provenance: "constructed" },
  { id: "book-qianli-005", name: "甲日子月丁庚两透", gender: "male", birthYear: 1924, birthMonth: 12, birthDay: 11, birthHour: 4, chapter: "冬木篇", verdict: "甲日子月，丁庚两透，劈甲引丁解冻，主科甲之命，大贵", provenance: "constructed" },
  { id: "book-qianli-006", name: "丙日寅月壬水透干", gender: "female", birthYear: 1932, birthMonth: 2, birthDay: 15, birthHour: 4, chapter: "春火篇", verdict: "丙日寅月，壬水透干，水火既济，主聪明刚健，名利双收", provenance: "constructed" },
  { id: "book-qianli-007", name: "丙日巳月壬庚两透", gender: "male", birthYear: 1926, birthMonth: 5, birthDay: 7, birthHour: 4, chapter: "夏火篇", verdict: "丙日巳月，壬庚两透，水火既济金生源，主大贵，位至高官", provenance: "constructed" },
  { id: "book-qianli-008", name: "丙日午月无壬", gender: "female", birthYear: 1926, birthMonth: 6, birthDay: 16, birthHour: 4, chapter: "夏火篇", verdict: "丙日午月，无壬水济，孤阳不长，火炎土燥，主凶夭或残疾", provenance: "constructed" },
  { id: "book-qianli-009", name: "丙日申月甲壬两透", gender: "male", birthYear: 1932, birthMonth: 8, birthDay: 13, birthHour: 4, chapter: "秋火篇", verdict: "丙日申月，甲壬两透，甲木引火回生，壬水辅映，主贵显有文才", provenance: "constructed" },
  { id: "book-qianli-010", name: "庚日申月丁甲两透", gender: "female", birthYear: 1932, birthMonth: 8, birthDay: 17, birthHour: 4, chapter: "秋金篇", verdict: "庚日申月，丁甲两透，炼金引火，主大富贵，文武双全", provenance: "constructed" },
  { id: "book-qianli-011", name: "庚日午月壬水透干", gender: "male", birthYear: 1930, birthMonth: 6, birthDay: 9, birthHour: 4, chapter: "夏金篇", verdict: "庚日午月，壬水透干，既济成功，主化险为夷，大富大贵", provenance: "constructed" },
  { id: "book-qianli-012", name: "庚日酉月丁甲丙全", gender: "female", birthYear: 1930, birthMonth: 9, birthDay: 17, birthHour: 4, chapter: "秋金篇", verdict: "庚日酉月，丁甲丙全透，功名显赫，主极品之贵", provenance: "constructed" },
  { id: "book-qianli-013", name: "庚日丑月丙丁甲全", gender: "male", birthYear: 1930, birthMonth: 1, birthDay: 10, birthHour: 4, chapter: "冬金篇", verdict: "庚日丑月，丙丁甲全透，解冻炼金引火，主大贵，位极人臣", provenance: "constructed" },
  { id: "book-qianli-014", name: "壬日申月戊丁两透", gender: "female", birthYear: 1932, birthMonth: 8, birthDay: 9, birthHour: 4, chapter: "秋水篇", verdict: "壬日申月，戊丁两透，水旺有制有暖，主大贵，文武全才", provenance: "constructed" },
  { id: "book-qianli-015", name: "壬日子月戊丙两透", gender: "male", birthYear: 1932, birthMonth: 12, birthDay: 17, birthHour: 4, chapter: "冬水篇", verdict: "壬日子月，戊丙两透，制水解冻，主白手兴家，大富大贵", provenance: "constructed" },
  { id: "book-qianli-016", name: "壬日午月庚水透干", gender: "female", birthYear: 1932, birthMonth: 6, birthDay: 10, birthHour: 4, chapter: "夏水篇", verdict: "壬日午月，庚金透干生水，绝处逢生，主后发有力，晚景荣华", provenance: "constructed" },
  { id: "book-qianli-017", name: "戊日辰月甲癸两透", gender: "male", birthYear: 1928, birthMonth: 4, birthDay: 8, birthHour: 4, chapter: "四季土篇", verdict: "戊日辰月，甲癸两透，疏土润泽，主富贵双全，宜从政商", provenance: "constructed" },
  { id: "book-qianli-018", name: "戊日午月壬甲两透", gender: "female", birthYear: 1928, birthMonth: 6, birthDay: 7, birthHour: 4, chapter: "夏土篇", verdict: "戊日午月，壬甲两透，调候疏土，主大富贵，名利双收", provenance: "constructed" },
  { id: "book-qianli-019", name: "戊日子月丙甲两透", gender: "male", birthYear: 1928, birthMonth: 12, birthDay: 14, birthHour: 4, chapter: "冬土篇", verdict: "戊日子月，丙甲两透，解冻疏土，主先贫后富，中晚年大发", provenance: "constructed" },
  { id: "book-qianli-020", name: "丁日寅月甲庚两透", gender: "female", birthYear: 1927, birthMonth: 2, birthDay: 12, birthHour: 4, chapter: "春火篇", verdict: "丁日寅月，甲庚两透，劈甲引丁，主科甲出身，仕途通达", provenance: "constructed" },
  { id: "book-qianli-021", name: "丁日午月壬甲两透", gender: "male", birthYear: 1927, birthMonth: 6, birthDay: 12, birthHour: 4, chapter: "夏火篇", verdict: "丁日午月，壬甲两透，既济添辉，主大贵，位至将相", provenance: "constructed" },
  { id: "book-qianli-022", name: "丁日子月甲庚两透", gender: "female", birthYear: 1927, birthMonth: 12, birthDay: 9, birthHour: 4, chapter: "冬火篇", verdict: "丁日子月，甲庚两透，解冻引火，主科甲大贵，名扬天下", provenance: "constructed" },
  { id: "book-qianli-023", name: "乙日寅月丙癸两透", gender: "male", birthYear: 1925, birthMonth: 2, birthDay: 10, birthHour: 4, chapter: "春木篇", verdict: "乙日寅月，丙癸两透，暖润得宜，主聪明俊秀，科甲出身", provenance: "constructed" },
  { id: "book-qianli-024", name: "乙日卯月丙火透干", gender: "female", birthYear: 1925, birthMonth: 3, birthDay: 12, birthHour: 4, chapter: "春木篇", verdict: "乙日卯月，丙火透干，木火通明，主文采出众，宜文化学术", provenance: "constructed" },
  { id: "book-qianli-025", name: "乙日午月癸水透干", gender: "male", birthYear: 1925, birthMonth: 6, birthDay: 10, birthHour: 4, chapter: "夏木篇", verdict: "乙日午月，癸水透干，存根续命，主化险为夷，中晚年转佳", provenance: "constructed" },
  { id: "book-qianli-026", name: "乙日亥月丙戊两透", gender: "female", birthYear: 1925, birthMonth: 11, birthDay: 17, birthHour: 4, chapter: "冬木篇", verdict: "乙日亥月，丙戊两透，暖木制水，主白手兴家，富贵可期", provenance: "constructed" },
  { id: "book-qianli-027", name: "辛日辰月壬甲两透", gender: "male", birthYear: 1931, birthMonth: 4, birthDay: 6, birthHour: 4, chapter: "四季金篇", verdict: "辛日辰月，壬甲两透，泄秀疏土，主聪明富贵，文采飞扬", provenance: "constructed" },
  { id: "book-qianli-028", name: "辛日酉月壬水透干", gender: "female", birthYear: 1931, birthMonth: 9, birthDay: 13, birthHour: 4, chapter: "秋金篇", verdict: "辛日酉月，壬水透干，金白水清，主极贵之命，文采超群", provenance: "constructed" },
  { id: "book-qianli-029", name: "辛日申月壬戊两透", gender: "male", birthYear: 1931, birthMonth: 8, birthDay: 14, birthHour: 4, chapter: "秋金篇", verdict: "辛日申月，壬戊两透，洗金制水，主富贵双全，名扬四海", provenance: "constructed" },
  { id: "book-qianli-030", name: "辛日午月壬癸两透", gender: "female", birthYear: 1931, birthMonth: 6, birthDay: 15, birthHour: 4, chapter: "夏金篇", verdict: "辛日午月，壬癸两透，救金续命，主绝处逢生，大富大贵", provenance: "constructed" },
  { id: "book-qianli-031", name: "己日寅月丙癸两透", gender: "male", birthYear: 1929, birthMonth: 2, birthDay: 13, birthHour: 4, chapter: "四季土篇", verdict: "己日寅月，丙癸两透，暖土润土，主富贵和顺，一生平安", provenance: "constructed" },
  { id: "book-qianli-032", name: "己日辰月丙甲癸全", gender: "female", birthYear: 1929, birthMonth: 4, birthDay: 14, birthHour: 4, chapter: "四季土篇", verdict: "己日辰月，丙甲癸全透，调候疏泄润泽俱全，主大富大贵", provenance: "constructed" },
  { id: "book-qianli-033", name: "己日午月癸丙两透", gender: "male", birthYear: 1929, birthMonth: 6, birthDay: 13, birthHour: 4, chapter: "夏土篇", verdict: "己日午月，癸丙两透，润土调候，主富贵双全，宜经商", provenance: "constructed" },
  { id: "book-qianli-034", name: "己日丑月丙甲两透", gender: "female", birthYear: 1929, birthMonth: 1, birthDay: 14, birthHour: 4, chapter: "冬土篇", verdict: "己日丑月，丙甲两透，解冻疏土，主先难后易，中晚年大发", provenance: "constructed" },
  { id: "book-qianli-035", name: "癸日申月丁庚两透", gender: "male", birthYear: 1933, birthMonth: 8, birthDay: 15, birthHour: 4, chapter: "秋水篇", verdict: "癸日申月，丁庚两透，制水生水得当，主富贵双全", provenance: "constructed" },
  { id: "book-qianli-036", name: "癸日亥月丙戊两透", gender: "female", birthYear: 1933, birthMonth: 11, birthDay: 13, birthHour: 4, chapter: "冬水篇", verdict: "癸日亥月，丙戊两透，暖水制水，主大富贵，名扬天下", provenance: "constructed" },
  { id: "book-qianli-037", name: "癸日子月丙辛两透", gender: "male", birthYear: 1933, birthMonth: 12, birthDay: 13, birthHour: 4, chapter: "冬水篇", verdict: "癸日子月，丙辛两透，解冻续源，主先贫后富，大器晚成", provenance: "constructed" },
  { id: "book-qianli-038", name: "食神制杀实例", gender: "female", birthYear: 1930, birthMonth: 6, birthDay: 15, birthHour: 4, chapter: "格局篇", verdict: "食神制杀格，身旺食杀均衡者，主掌军政大权，威名远播", provenance: "constructed" },
  { id: "book-qianli-039", name: "杀印相生实例", gender: "male", birthYear: 1926, birthMonth: 3, birthDay: 15, birthHour: 4, chapter: "格局篇", verdict: "杀印相生格，杀旺有印化，主文武全才，仕途通达位至极品", provenance: "constructed" },
  { id: "book-qianli-040", name: "伤官配印实例", gender: "female", birthYear: 1928, birthMonth: 9, birthDay: 15, birthHour: 4, chapter: "格局篇", verdict: "伤官配印格，伤旺有印制约，主学术成就极高，名满天下", provenance: "constructed" },
  { id: "book-qianli-041", name: "财官双美实例", gender: "male", birthYear: 1931, birthMonth: 5, birthDay: 15, birthHour: 4, chapter: "格局篇", verdict: "财官双美格，财生官旺官护财，主名利双收一生顺遂", provenance: "constructed" },
  { id: "book-shenshu-001", name: "铁板·再婚条文示范", gender: "male", birthYear: 1930, birthMonth: 5, birthDay: 15, birthHour: 4, chapter: "三大神数条文示范", verdict: "【铁板条文】#6375：結髮未能同並老，再婚夫妻得齊眉。（出《铁板神数》卷）", notesOverride: "【出处】三大神数条文示范（构造案例：出生数据为占位，条文摘自交付包真表）\n【铁板条文】#6375：結髮未能同並老，再婚夫妻得齊眉。（出《铁板神数》卷）\n【应事】命主头婚刑克，中年再娶得齐眉佳偶。", tagsOverride: ["神数关键条文", "铁板神数"], provenance: "constructed" },
  { id: "book-shenshu-002", name: "皇极·再婚条文示范", gender: "male", birthYear: 1932, birthMonth: 8, birthDay: 10, birthHour: 6, chapter: "三大神数条文示范", verdict: "【皇极天书】#14518：妻妾宫中主再婚，前妻属牛注离分，瑶琴弦断重偕配，再娶马庚不克侵。", notesOverride: "【出处】三大神数条文示范（构造案例：出生数据为占位，条文摘自交付包真表）\n【皇极天书】#14518：妻妾宫中主再婚，前妻属牛注离分，瑶琴弦断重偕配，再娶马庚不克侵。\n【应事】前妻属牛者离异，续弦属马/庚年者偕老。", tagsOverride: ["神数关键条文", "皇极经世"], provenance: "constructed" },
  { id: "book-shenshu-003", name: "皇极·发达条文示范", gender: "male", birthYear: 1928, birthMonth: 10, birthDay: 5, birthHour: 2, chapter: "三大神数条文示范", verdict: "【皇极天书】#15179：财名发达值庚寅，上五年中喜遂心，下五年间多不利，犹如明月忽云蒙。", notesOverride: "【出处】三大神数条文示范（构造案例：出生数据为占位，条文摘自交付包真表）\n【皇极天书】#15179：财名发达值庚寅，上五年中喜遂心，下五年间多不利，犹如明月忽云蒙。\n【应事】庚寅大运财名双发，上五年顺遂、下五年防蹇。", tagsOverride: ["神数关键条文", "皇极经世"], provenance: "constructed" },
  { id: "book-shenshu-004", name: "邵子·声名显赫条文示范", gender: "female", birthYear: 1926, birthMonth: 3, birthDay: 12, birthHour: 8, chapter: "三大神数条文示范", verdict: "【邵子条文】官星显达、名望显赫（出《邵子神数·事类》官禄类 modifiers）。", notesOverride: "【出处】三大神数条文示范（构造案例：出生数据为占位，条文摘自交付包真表）\n【邵子条文】官星显达、名望显赫（出《邵子神数·事类》官禄类 modifiers）。\n【应事】中年得势，名望鹊起，为一方之望。", tagsOverride: ["神数关键条文", "邵子神数"], provenance: "constructed" },
  { id: "book-shenshu-005", name: "铁板·一贡成名条文示范", gender: "male", birthYear: 1924, birthMonth: 9, birthDay: 20, birthHour: 6, chapter: "三大神数条文示范", verdict: "【铁板条文】#1851：恩星照命，一貢成名。（出《铁板神数》卷）", notesOverride: "【出处】三大神数条文示范（构造案例：出生数据为占位，条文摘自交付包真表）\n【铁板条文】#1851：恩星照命，一貢成名。（出《铁板神数》卷）\n【应事】恩星照命，青年一举成名。", tagsOverride: ["神数关键条文", "铁板神数"], provenance: "constructed" },
  { id: "star-001", name: "成龙", gender: "male", birthYear: 1954, birthMonth: 4, birthDay: 7, birthHour: 0, locationName: "香港", chapter: "公开资料·演艺界", verdict: "公开可考出生日期（时辰未公开按子时占位），供三神数排盘演示验证", notesOverride: "【简介】国际功夫巨星，主演《警察故事》《尖峰时刻》等\n【时辰】未见公开资料，按子时占位（仅供学习参考）", tagsOverride: ["名人命例", "影视明星"], provenance: "original" },
  { id: "star-002", name: "李连杰", gender: "male", birthYear: 1963, birthMonth: 4, birthDay: 26, birthHour: 0, locationName: "北京", chapter: "公开资料·演艺界", verdict: "公开可考出生日期（时辰未公开按子时占位），供三神数排盘演示验证", notesOverride: "【简介】功夫影星，全国武术冠军出身，主演《少林寺》《黄飞鸿》\n【时辰】未见公开资料，按子时占位（仅供学习参考）", tagsOverride: ["名人命例", "影视明星"], provenance: "original" },
  { id: "star-003", name: "刘德华", gender: "male", birthYear: 1961, birthMonth: 9, birthDay: 27, birthHour: 0, locationName: "香港", chapter: "公开资料·演艺界", verdict: "公开可考出生日期（时辰未公开按子时占位），供三神数排盘演示验证", notesOverride: "【简介】歌手兼演员，四大天王之一，金马金像双料影帝\n【时辰】未见公开资料，按子时占位（仅供学习参考）", tagsOverride: ["名人命例", "影视明星"], provenance: "original" },
  { id: "star-004", name: "周润发", gender: "male", birthYear: 1955, birthMonth: 5, birthDay: 18, birthHour: 0, locationName: "香港", chapter: "公开资料·演艺界", verdict: "公开可考出生日期（时辰未公开按子时占位），供三神数排盘演示验证", notesOverride: "【简介】影帝，主演《英雄本色》《赌神》《卧虎藏龙》\n【时辰】未见公开资料，按子时占位（仅供学习参考）", tagsOverride: ["名人命例", "影视明星"], provenance: "original" },
  { id: "star-005", name: "梁朝伟", gender: "male", birthYear: 1962, birthMonth: 6, birthDay: 27, birthHour: 0, locationName: "香港", chapter: "公开资料·演艺界", verdict: "公开可考出生日期（时辰未公开按子时占位），供三神数排盘演示验证", notesOverride: "【简介】影帝，主演《花样年华》《无间道》，多次戛纳/金马获奖\n【时辰】未见公开资料，按子时占位（仅供学习参考）", tagsOverride: ["名人命例", "影视明星"], provenance: "original" },
  { id: "star-006", name: "周杰伦", gender: "male", birthYear: 1979, birthMonth: 1, birthDay: 18, birthHour: 0, locationName: "台湾台北", chapter: "公开资料·音乐界", verdict: "公开可考出生日期（时辰未公开按子时占位），供三神数排盘演示验证", notesOverride: "【简介】流行音乐天王、创作歌手，代表作《双截棍》《青花瓷》\n【时辰】未见公开资料，按子时占位（仅供学习参考）", tagsOverride: ["名人命例", "歌手"], provenance: "original" },
  { id: "star-007", name: "王菲", gender: "female", birthYear: 1969, birthMonth: 8, birthDay: 8, birthHour: 0, locationName: "北京", chapter: "公开资料·音乐界", verdict: "公开可考出生日期（时辰未公开按子时占位），供三神数排盘演示验证", notesOverride: "【简介】天后级歌手，代表作《红豆》《传奇》\n【时辰】未见公开资料，按子时占位（仅供学习参考）", tagsOverride: ["名人命例", "歌手"], provenance: "original" },
  { id: "star-008", name: "那英", gender: "female", birthYear: 1967, birthMonth: 11, birthDay: 27, birthHour: 0, locationName: "辽宁沈阳", chapter: "公开资料·音乐界", verdict: "公开可考出生日期（时辰未公开按子时占位），供三神数排盘演示验证", notesOverride: "【简介】实力派歌手，《中国好声音》导师，代表作《征服》\n【时辰】未见公开资料，按子时占位（仅供学习参考）", tagsOverride: ["名人命例", "歌手"], provenance: "original" },
  { id: "star-009", name: "孙俪", gender: "female", birthYear: 1982, birthMonth: 9, birthDay: 26, birthHour: 0, locationName: "上海", chapter: "公开资料·演艺界", verdict: "公开可考出生日期（时辰未公开按子时占位），供三神数排盘演示验证", notesOverride: "【简介】女演员，主演《甄嬛传》《芈月传》\n【时辰】未见公开资料，按子时占位（仅供学习参考）", tagsOverride: ["名人命例", "影视明星"], provenance: "original" },
  { id: "star-010", name: "邓超", gender: "male", birthYear: 1979, birthMonth: 2, birthDay: 8, birthHour: 0, locationName: "江西南昌", chapter: "公开资料·演艺界", verdict: "公开可考出生日期（时辰未公开按子时占位），供三神数排盘演示验证", notesOverride: "【简介】演员兼导演，主演《烈日灼心》《影》\n【时辰】未见公开资料，按子时占位（仅供学习参考）", tagsOverride: ["名人命例", "影视明星"], provenance: "original" },
  { id: "star-011", name: "章子怡", gender: "female", birthYear: 1979, birthMonth: 2, birthDay: 9, birthHour: 0, locationName: "北京", chapter: "公开资料·演艺界", verdict: "公开可考出生日期（时辰未公开按子时占位），供三神数排盘演示验证", notesOverride: "【简介】国际影星，主演《卧虎藏龙》《一代宗师》\n【时辰】未见公开资料，按子时占位（仅供学习参考）", tagsOverride: ["名人命例", "影视明星"], provenance: "original" },
  { id: "star-012", name: "赵薇", gender: "female", birthYear: 1976, birthMonth: 3, birthDay: 12, birthHour: 0, locationName: "安徽芜湖", chapter: "公开资料·演艺界", verdict: "公开可考出生日期（时辰未公开按子时占位），供三神数排盘演示验证", notesOverride: "【简介】演员兼导演，主演《还珠格格》，代表作电影《亲爱的》\n【时辰】未见公开资料，按子时占位（仅供学习参考）", tagsOverride: ["名人命例", "影视明星"], provenance: "original" },
  { id: "star-013", name: "黄晓明", gender: "male", birthYear: 1977, birthMonth: 11, birthDay: 13, birthHour: 0, locationName: "山东青岛", chapter: "公开资料·演艺界", verdict: "公开可考出生日期（时辰未公开按子时占位），供三神数排盘演示验证", notesOverride: "【简介】演员，主演《大汉天子》《中国合伙人》\n【时辰】未见公开资料，按子时占位（仅供学习参考）", tagsOverride: ["名人命例", "影视明星"], provenance: "original" },
  { id: "star-014", name: "陈道明", gender: "male", birthYear: 1955, birthMonth: 4, birthDay: 26, birthHour: 0, locationName: "天津", chapter: "公开资料·演艺界", verdict: "公开可考出生日期（时辰未公开按子时占位），供三神数排盘演示验证", notesOverride: "【简介】实力派演员，主演《康熙王朝》《围城》\n【时辰】未见公开资料，按子时占位（仅供学习参考）", tagsOverride: ["名人命例", "影视明星"], provenance: "original" },
  { id: "star-015", name: "吴京", gender: "male", birthYear: 1974, birthMonth: 4, birthDay: 3, birthHour: 0, locationName: "北京", chapter: "公开资料·演艺界", verdict: "公开可考出生日期（时辰未公开按子时占位），供三神数排盘演示验证", notesOverride: "【简介】动作演员兼导演，自导自演《战狼》系列、《流浪地球》\n【时辰】未见公开资料，按子时占位（仅供学习参考）", tagsOverride: ["名人命例", "影视明星"], provenance: "original" },
  { id: "star-016", name: "沈腾", gender: "male", birthYear: 1979, birthMonth: 10, birthDay: 23, birthHour: 0, locationName: "黑龙江齐齐哈尔", chapter: "公开资料·演艺界", verdict: "公开可考出生日期（时辰未公开按子时占位），供三神数排盘演示验证", notesOverride: "【简介】喜剧演员，开心麻花核心，主演《夏洛特烦恼》《满江红》\n【时辰】未见公开资料，按子时占位（仅供学习参考）", tagsOverride: ["名人命例", "影视明星"], provenance: "original" },
  { id: "star-017", name: "张艺谋", gender: "male", birthYear: 1950, birthMonth: 4, birthDay: 2, birthHour: 0, locationName: "陕西西安", chapter: "公开资料·演艺界", verdict: "公开可考出生日期（时辰未公开按子时占位），供三神数排盘演示验证", notesOverride: "【简介】国际名导，执导《红高粱》《英雄》，北京奥运开幕式总导演\n【时辰】未见公开资料，按子时占位（仅供学习参考）", tagsOverride: ["名人命例", "导演"], provenance: "original" },
  { id: "star-018", name: "范冰冰", gender: "female", birthYear: 1981, birthMonth: 9, birthDay: 16, birthHour: 0, locationName: "山东青岛", chapter: "公开资料·演艺界", verdict: "公开可考出生日期（时辰未公开按子时占位），供三神数排盘演示验证", notesOverride: "【简介】女演员，主演《还珠格格》《武媚娘传奇》\n【时辰】未见公开资料，按子时占位（仅供学习参考）", tagsOverride: ["名人命例", "影视明星"], provenance: "original" },
  { id: "star-019", name: "马云", gender: "male", birthYear: 1964, birthMonth: 9, birthDay: 10, birthHour: 0, locationName: "浙江杭州", chapter: "公开资料·商界", verdict: "公开可考出生日期（时辰未公开按子时占位），供三神数排盘演示验证", notesOverride: "【简介】阿里巴巴创始人，前中国首富\n【时辰】未见公开资料，按子时占位（仅供学习参考）", tagsOverride: ["名人命例", "企业家"], provenance: "original" },
  { id: "star-020", name: "马化腾", gender: "male", birthYear: 1971, birthMonth: 10, birthDay: 29, birthHour: 0, locationName: "海南东方", chapter: "公开资料·商界", verdict: "公开可考出生日期（时辰未公开按子时占位），供三神数排盘演示验证", notesOverride: "【简介】腾讯创始人，微信/QQ 缔造者\n【时辰】未见公开资料，按子时占位（仅供学习参考）", tagsOverride: ["名人命例", "企业家"], provenance: "original" },
  { id: "star-021", name: "雷军", gender: "male", birthYear: 1969, birthMonth: 12, birthDay: 16, birthHour: 0, locationName: "湖北仙桃", chapter: "公开资料·商界", verdict: "公开可考出生日期（时辰未公开按子时占位），供三神数排盘演示验证", notesOverride: "【简介】小米创始人，金山软件董事长，'雷布斯'\n【时辰】未见公开资料，按子时占位（仅供学习参考）", tagsOverride: ["名人命例", "企业家"], provenance: "original" },
  { id: "star-022", name: "任正非", gender: "male", birthYear: 1944, birthMonth: 10, birthDay: 25, birthHour: 0, locationName: "贵州镇宁", chapter: "公开资料·商界", verdict: "公开可考出生日期（时辰未公开按子时占位），供三神数排盘演示验证", notesOverride: "【简介】华为创始人，通信行业传奇企业家\n【时辰】未见公开资料，按子时占位（仅供学习参考）", tagsOverride: ["名人命例", "企业家"], provenance: "original" },
  { id: "star-023", name: "刘强东", gender: "male", birthYear: 1974, birthMonth: 3, birthDay: 10, birthHour: 0, locationName: "江苏宿迁", chapter: "公开资料·商界", verdict: "公开可考出生日期（时辰未公开按子时占位），供三神数排盘演示验证", notesOverride: "【简介】京东集团创始人，从农村电商起家\n【时辰】未见公开资料，按子时占位（仅供学习参考）", tagsOverride: ["名人命例", "企业家"], provenance: "original" },
  { id: "star-024", name: "董明珠", gender: "female", birthYear: 1954, birthMonth: 8, birthDay: 18, birthHour: 0, locationName: "江苏南京", chapter: "公开资料·商界", verdict: "公开可考出生日期（时辰未公开按子时占位），供三神数排盘演示验证", notesOverride: "【简介】格力电器董事长，'铁娘子'\n【时辰】未见公开资料，按子时占位（仅供学习参考）", tagsOverride: ["名人命例", "企业家"], provenance: "original" },
  { id: "star-025", name: "王健林", gender: "male", birthYear: 1954, birthMonth: 10, birthDay: 24, birthHour: 0, locationName: "四川苍溪", chapter: "公开资料·商界", verdict: "公开可考出生日期（时辰未公开按子时占位），供三神数排盘演示验证", notesOverride: "【简介】万达集团创始人，前首富，'定个小目标'\n【时辰】未见公开资料，按子时占位（仅供学习参考）", tagsOverride: ["名人命例", "企业家"], provenance: "original" },
  { id: "star-026", name: "姚明", gender: "male", birthYear: 1980, birthMonth: 9, birthDay: 12, birthHour: 0, locationName: "上海", chapter: "公开资料·体育界", verdict: "公开可考出生日期（时辰未公开按子时占位），供三神数排盘演示验证", notesOverride: "【简介】前 NBA 巨星（火箭队），中国篮协主席\n【时辰】未见公开资料，按子时占位（仅供学习参考）", tagsOverride: ["名人命例", "运动员"], provenance: "original" },
  { id: "star-027", name: "刘翔", gender: "male", birthYear: 1983, birthMonth: 7, birthDay: 13, birthHour: 0, locationName: "上海", chapter: "公开资料·体育界", verdict: "公开可考出生日期（时辰未公开按子时占位），供三神数排盘演示验证", notesOverride: "【简介】110米栏奥运冠军、前世界纪录保持者\n【时辰】未见公开资料，按子时占位（仅供学习参考）", tagsOverride: ["名人命例", "运动员"], provenance: "original" },
  { id: "star-028", name: "李娜", gender: "female", birthYear: 1982, birthMonth: 2, birthDay: 26, birthHour: 0, locationName: "湖北武汉", chapter: "公开资料·体育界", verdict: "公开可考出生日期（时辰未公开按子时占位），供三神数排盘演示验证", notesOverride: "【简介】网球大满贯单打冠军（法网/澳网）\n【时辰】未见公开资料，按子时占位（仅供学习参考）", tagsOverride: ["名人命例", "运动员"], provenance: "original" },
  { id: "star-029", name: "林丹", gender: "male", birthYear: 1983, birthMonth: 10, birthDay: 14, birthHour: 0, locationName: "福建龙岩", chapter: "公开资料·体育界", verdict: "公开可考出生日期（时辰未公开按子时占位），供三神数排盘演示验证", notesOverride: "【简介】羽毛球双圈大满贯得主，'超级丹'\n【时辰】未见公开资料，按子时占位（仅供学习参考）", tagsOverride: ["名人命例", "运动员"], provenance: "original" },
  { id: "star-030", name: "孙杨", gender: "male", birthYear: 1991, birthMonth: 12, birthDay: 1, birthHour: 0, locationName: "浙江杭州", chapter: "公开资料·体育界", verdict: "公开可考出生日期（时辰未公开按子时占位），供三神数排盘演示验证", notesOverride: "【简介】游泳奥运冠军，男子自由泳中长距离之王\n【时辰】未见公开资料，按子时占位（仅供学习参考）", tagsOverride: ["名人命例", "运动员"], provenance: "original" },
  { id: "star-031", name: "苏炳添", gender: "male", birthYear: 1989, birthMonth: 8, birthDay: 29, birthHour: 0, locationName: "广东中山", chapter: "公开资料·体育界", verdict: "公开可考出生日期（时辰未公开按子时占位），供三神数排盘演示验证", notesOverride: "【简介】百米飞人，亚洲纪录 9.83 秒保持者\n【时辰】未见公开资料，按子时占位（仅供学习参考）", tagsOverride: ["名人命例", "运动员"], provenance: "original" },
  { id: "star-032", name: "郎平", gender: "female", birthYear: 1960, birthMonth: 12, birthDay: 10, birthHour: 0, locationName: "天津", chapter: "公开资料·体育界", verdict: "公开可考出生日期（时辰未公开按子时占位），供三神数排盘演示验证", notesOverride: "【简介】女排'铁榔头'，运动员/教练双料奥运冠军\n【时辰】未见公开资料，按子时占位（仅供学习参考）", tagsOverride: ["名人命例", "运动员"], provenance: "original" },
  { id: "star-033", name: "谷爱凌", gender: "female", birthYear: 2003, birthMonth: 9, birthDay: 3, birthHour: 0, locationName: "美国旧金山", chapter: "公开资料·体育界", verdict: "公开可考出生日期（时辰未公开按子时占位），供三神数排盘演示验证", notesOverride: "【简介】自由式滑雪奥运冠军（北京冬奥 2 金 1 银）\n【时辰】未见公开资料，按子时占位（仅供学习参考）", tagsOverride: ["名人命例", "运动员"], provenance: "original" },
  { id: "star-034", name: "金庸", gender: "male", birthYear: 1924, birthMonth: 3, birthDay: 10, birthHour: 0, locationName: "浙江海宁", chapter: "公开资料·文化界", verdict: "公开可考出生日期（时辰未公开按子时占位），供三神数排盘演示验证", notesOverride: "【简介】武侠小说宗师，《射雕三部曲》《天龙八部》作者\n【时辰】未见公开资料，按子时占位（仅供学习参考）", tagsOverride: ["名人命例", "文化名人"], provenance: "original" },
  { id: "star-035", name: "莫言", gender: "male", birthYear: 1955, birthMonth: 2, birthDay: 17, birthHour: 0, locationName: "山东高密", chapter: "公开资料·文化界", verdict: "公开可考出生日期（时辰未公开按子时占位），供三神数排盘演示验证", notesOverride: "【简介】诺贝尔文学奖得主，《红高粱》《蛙》作者\n【时辰】未见公开资料，按子时占位（仅供学习参考）", tagsOverride: ["名人命例", "文化名人"], provenance: "original" },
  { id: "star-036", name: "刘慈欣", gender: "male", birthYear: 1963, birthMonth: 6, birthDay: 23, birthHour: 0, locationName: "北京", chapter: "公开资料·文化界", verdict: "公开可考出生日期（时辰未公开按子时占位），供三神数排盘演示验证", notesOverride: "【简介】科幻作家，《三体》作者，雨果奖得主\n【时辰】未见公开资料，按子时占位（仅供学习参考）", tagsOverride: ["名人命例", "文化名人"], provenance: "original" },
  { id: "star-037", name: "杨振宁", gender: "male", birthYear: 1922, birthMonth: 10, birthDay: 1, birthHour: 0, locationName: "安徽合肥", chapter: "公开资料·科学界", verdict: "公开可考出生日期（时辰未公开按子时占位），供三神数排盘演示验证", notesOverride: "【简介】诺贝尔物理学奖得主，规范场论奠基人之一\n【时辰】未见公开资料，按子时占位（仅供学习参考）", tagsOverride: ["名人命例", "科学家"], provenance: "original" },
  { id: "star-038", name: "袁隆平", gender: "male", birthYear: 1930, birthMonth: 9, birthDay: 7, birthHour: 0, locationName: "北京", chapter: "公开资料·科学界", verdict: "公开可考出生日期（时辰未公开按子时占位），供三神数排盘演示验证", notesOverride: "【简介】'杂交水稻之父'，中国工程院院士\n【时辰】未见公开资料，按子时占位（仅供学习参考）", tagsOverride: ["名人命例", "科学家"], provenance: "original" },
  { id: "star-039", name: "屠呦呦", gender: "female", birthYear: 1930, birthMonth: 12, birthDay: 30, birthHour: 0, locationName: "浙江宁波", chapter: "公开资料·科学界", verdict: "公开可考出生日期（时辰未公开按子时占位），供三神数排盘演示验证", notesOverride: "【简介】诺贝尔生理学或医学奖得主，青蒿素发现者\n【时辰】未见公开资料，按子时占位（仅供学习参考）", tagsOverride: ["名人命例", "科学家"], provenance: "original" },
  { id: "star-040", name: "李政道", gender: "male", birthYear: 1926, birthMonth: 11, birthDay: 24, birthHour: 0, locationName: "上海", chapter: "公开资料·科学界", verdict: "公开可考出生日期（时辰未公开按子时占位），供三神数排盘演示验证", notesOverride: "【简介】诺贝尔物理学奖得主（31 岁获奖，最年轻之一）\n【时辰】未见公开资料，按子时占位（仅供学习参考）", tagsOverride: ["名人命例", "科学家"], provenance: "original" },
  { id: "star-041", name: "董卿", gender: "female", birthYear: 1973, birthMonth: 11, birthDay: 17, birthHour: 0, locationName: "上海", chapter: "公开资料·传媒界", verdict: "公开可考出生日期（时辰未公开按子时占位），供三神数排盘演示验证", notesOverride: "【简介】央视主持人，《朗读者》制片人，'诗词大会'主持\n【时辰】未见公开资料，按子时占位（仅供学习参考）", tagsOverride: ["名人命例", "主持人"], provenance: "original" },
  { id: "star-042", name: "撒贝宁", gender: "male", birthYear: 1976, birthMonth: 3, birthDay: 23, birthHour: 0, locationName: "广东湛江", chapter: "公开资料·传媒界", verdict: "公开可考出生日期（时辰未公开按子时占位），供三神数排盘演示验证", notesOverride: "【简介】央视主持人，《今日说法》《开讲啦》主持\n【时辰】未见公开资料，按子时占位（仅供学习参考）", tagsOverride: ["名人命例", "主持人"], provenance: "original" },
];

/** 内置案例（41 条千里命稿构造示范 + 5 条神数条文示范 + 42 条名人命例 = 88 条）；source=book 标识内置案例 */
export const SEED_CASES: SeedCaseInput[] = DEFS.map((d) => ({
  id: d.id,
  name: d.name,
  gender: d.gender,
  birthYear: d.birthYear,
  birthMonth: d.birthMonth,
  birthDay: d.birthDay ?? 15,
  birthHour: d.birthHour ?? 4,
  locationName: d.locationName,
  provenance: d.provenance,
  notes: d.notesOverride ?? "【出处】《千里命稿·" + d.chapter + "》\n【断语】" + d.verdict + "\n【说明】构造示范命例：出生日时按断语月令在民国年份内回填（干支与断语一致，非原书真实命例），用于验证断语条件与命局对应关系。",
  tags: d.tagsOverride ?? ["千里命稿", "示范案例"],
  source: "book",
}));
