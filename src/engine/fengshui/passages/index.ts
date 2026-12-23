/**
 * 风水古籍条文数据库 — 统一导出
 *
 * 收录五十余部具名风水经典古籍的核心条文（另含批量生成规则库，实时总量以 coverage_audit 为准），
 * 涵盖形势派、理气派、阳宅派与三合派。
 */

export type { FengshuiPassage } from './types';

import { zangshuPassages } from './zangshu';
import { hanlongjingPassages } from './hanlongjing';
import { yilongjingPassages } from './yilongjing';
import { zangfaDaozhangSupplementPassages } from './zangfa_daozhang_supplement';
import { qingnangjingPassages } from './qingnangjing';
import { tianyuJingPassages } from './tianyu_jing';
import { diliWujuePassages } from './dili_wujue';
import { yangzhaiSanyaoPassages } from './yangzhai_sanyao';
import { shenshiXuankongPassages } from './shenshi_xuankong';
import { bzhaiMingjingPassages } from './bzhai_mingjing';
import { xuankongMizhiPassages } from './xuankong_mizhi';
import { zibaiJuePassages } from './zibai_jue';
import { qingnangAoyuPassages } from './qingnang_aoyu';
import { qingnangAoyuSupplement } from './qingnang_aoyu_supp_b1834'; // B1834：青囊奥语补录 QNA_026~030
import { qingnangAoyuSupplement2 } from './qingnang_aoyu_supp2_b1834'; // B1834：青囊奥语补录 QNA_031~038
import { tianyuWaizhuanPassages } from './tianyu_waizhuan';
import { doutianBaozhaoPassages } from './doutian_baozhao';
import { diliBianzhengPassages } from './dili_bianzheng';
import { renziXuzhiPassages } from './renzi_xuzhi';
import { renziXuzhiSuppB2179 } from './renzi_xuzhi_supp_b2179'; // B2179 穴法域补充 12 条（形星证忌/四象总纲）
// P1级新增（11部）
import { xuexinFuPassages } from './xuexin_fu';
import { faweiLunPassages } from './fawei_lun';
import { yuchiJingPassages } from './yuchi_jing';
import { rudiyuanPassages } from './rudiyuan';
// B1418：《宅法举隅》（清·朱耀）阳宅三元派实操经典
import { zhaifaJuyuPassages } from './zhaifa_juyu';
// B1420：《二十四山罗经》二十四山兼向分金断（罗经分金层语证）
import { ershisishanLuojingPassages } from './ershisishan_luojing';
// B1423：《红囊经》天机贯旨红囊经（李三素，七十二龙坐穴消水法，理气宗语证）
import { hongnangJingPassages } from './hongnang_jing';
import { qingnangXuPassages } from './qingnang_xu'; // B1430：青囊序逐字接通
import { jianggongZizijinPassages } from './jianggong_zizijin'; // B1438：蒋公字字金逐字接通
// B1441：《阳宅指南》（蒋大鸿）阳宅三元派开山歌诀 + 天元歌·第四论阳宅
import { yangzhaiZhinanPassages } from './yangzhai_zhinan';
import { qingwuJingSuppPassages } from './qingwu_jing_supp'; // B1431：青乌经殆知阁底本补遗
// B1433：《平砂玉尺经》元刘秉忠撰+刘基注解（殆知阁底本 153 段，与'玉尺经'四库本并存）
import { pingshaYuchiPassages } from './pingsha_yuchi';
// B1442：《平沙玉尺辨伪总括歌》（姜垚，蒋大鸿弟子批驳玉尺伪法四十章）
import { pingshaBianweiPassages } from './pingsha_bianwei';
// B1434：地理辨惑（清·马泰清，问答体 97 段）+ 地理古镜歌（蒋大鸿纂，题识+10 节）殆知阁底本
import { diliBianhuoPassages } from './dili_bianhuo';
import { diliGujingPassages } from './dili_gujing';
import { diliXingxinluPassages } from './dili_xingxinlu';
import { hanlongJingPassages } from './hanlong_jing';
import { diliDanzhePassages } from './dili_danzhe';
import { yangzhaiJichengPassages } from './yangzhai_jicheng';
import { yangzhaiShishuPassages } from './yangzhai_shishu';
import { luojingToujiePassages } from './luojing_toujie';
import { diliZhengzongPassages } from './dili_zhengzong';
import { zangjingYiPassages } from './zangjing_yi';
import { cuiguanPianPassages } from './cuiguan_pian';
// P2级新增
import { feixingFuPassages } from './feixing_fu';
import { zangfaDaozhangPassages } from './zangfa_daozhang';
import { shierZhangfaPassages } from './shier_zhangfa';
import { yuhanJingPassages } from './yuhan_jing';
import { tianjiFuPassages } from './tianji_fu';
import { lingchengJingyiPassages } from './lingcheng_jingyi';
import { pigandoudanPassages } from './pigandoudan';
import { xueqingBaojianPassages } from './xueqing_baojian';
import { xinsaneHePassages } from './xinsane_he';
// P2级新增（续）
import { shanyangZhimiPassages } from './shanyang_zhimi';
import { shuilongJingPassages } from './shuilong_jing';
import { kanyuManxingPassages } from './kanyu_manxing';
// P3级整合：已编写但此前未接线的独有条文（117条，经0冲突+0文本重复校验）
import { cuiguanXuPassages } from './cuiguan_xu_passages';
import { dilizhengPassages } from './dilizheng_passages';
import { xueqingBuyiPassages } from './xueqing_buyi_passages';
import { xueqingPassages } from './xueqing_passages';
import { pingyangLongPassages } from './pingyang_long_passages';
// P4级扩展：大规模规则编码扩展
import { dragonMethodExpandedPassages } from './dragon_method_expanded';
import { sandMethodExpandedPassages } from './sand_method_expanded';
// P6级校稿新增：OCR古籍全量校对入库（2026-07）
import { kanyuDaozhangJuePassages } from './kanyu_daozhang_jue';
import { xiaoshaDiliJueyaoPassages } from './xiaosha_dili_jueyao';
import { luojingJiedingPassages } from './luojing_jieding';
import { hezhiJingPassages } from './hezhi_jing';
import { yangzhaiShijiquanPassages } from './yangzhai_shijiquan';
import { sishenKeshuPassages } from './sishen_keshu';
import { yangzhaiZhenjuePassages } from './yangzhai_zhenjue';
import { liaoyuZangfaPassages } from './liaoyu_zangfa';
import { huangdiZhaijingPassages } from './huangdi_zhaijing';
import { qingwuZangjingPassages } from './qingwu_zangjing';
import { qingnangHaijiaoPassages } from './qingnang_haijiao';
import { guanshiZhimengPassages } from './guanshi_zhimeng';
import { luantouZhimiPassages } from './luantou_zhimi';
import { fengshuiLongxuePassages } from './fengshui_longxue';
import { kanyuShuoyuanPassages } from './kanyu_shuoyuan';
import { kanyuJingPassages } from './kanyu_jing';
import { yangzhaiAizhongPassages } from './yangzhai_aizhong';
import { yangzhaiZhenchuanPassages } from './yangzhai_zhenchuan';
// P5级：批量生成规则库（5500+条）
import { allGeneratedPassages } from './generated';
import type { FengshuiPassage } from './types';

// Re-export individual passage arrays
export {
  zangshuPassages,
  hanlongjingPassages,
  yilongjingPassages,
  zangfaDaozhangSupplementPassages,
  qingnangjingPassages,
  tianyuJingPassages,
  diliWujuePassages,
  yangzhaiSanyaoPassages,
  shenshiXuankongPassages,
  bzhaiMingjingPassages,
  xuankongMizhiPassages,
  zibaiJuePassages,
  qingnangAoyuPassages,
  tianyuWaizhuanPassages,
  doutianBaozhaoPassages,
  diliBianzhengPassages,
  renziXuzhiPassages,
  // P1级新增
  xuexinFuPassages,
  faweiLunPassages,
  yuchiJingPassages,
  rudiyuanPassages,
  zhaifaJuyuPassages,
  ershisishanLuojingPassages,
  hongnangJingPassages,
  qingnangXuPassages,
  jianggongZizijinPassages, // B1438
  yangzhaiZhinanPassages, // B1441
  qingwuJingSuppPassages,
  hanlongJingPassages,
  diliDanzhePassages,
  yangzhaiJichengPassages,
  yangzhaiShishuPassages,
  luojingToujiePassages,
  diliZhengzongPassages,
  zangjingYiPassages,
  cuiguanPianPassages,
  // P2级新增
  feixingFuPassages,
  zangfaDaozhangPassages,
  shierZhangfaPassages,
  yuhanJingPassages,
  tianjiFuPassages,
  lingchengJingyiPassages,
  pigandoudanPassages,
  xueqingBaojianPassages,
  xinsaneHePassages,
  // P2级新增（续）
  shanyangZhimiPassages,
  shuilongJingPassages,
  kanyuManxingPassages,
  // P3级整合
  cuiguanXuPassages,
  dilizhengPassages,
  xueqingBuyiPassages,
  xueqingPassages,
  pingyangLongPassages,
  // P4级扩展
  dragonMethodExpandedPassages,
  // P6级校稿新增
  kanyuDaozhangJuePassages,
  xiaoshaDiliJueyaoPassages,
  luojingJiedingPassages,
  hezhiJingPassages,
  yangzhaiShijiquanPassages,
  sishenKeshuPassages,
  yangzhaiZhenjuePassages,
  liaoyuZangfaPassages,
  huangdiZhaijingPassages,
  qingwuZangjingPassages,
  qingnangHaijiaoPassages,
  guanshiZhimengPassages,
  luantouZhimiPassages,
  fengshuiLongxuePassages,
  kanyuShuoyuanPassages,
  kanyuJingPassages,
  yangzhaiAizhongPassages,
  yangzhaiZhenchuanPassages,
  // P5级：批量生成
  allGeneratedPassages,
};

/** 所有风水古籍条文合集 */
export const allFengshuiPassages: FengshuiPassage[] = [
  ...zangshuPassages,
  ...hanlongjingPassages,
  ...yilongjingPassages,
  ...zangfaDaozhangSupplementPassages,
  ...qingnangjingPassages,
  ...tianyuJingPassages,
  ...diliWujuePassages,
  ...yangzhaiSanyaoPassages,
  ...shenshiXuankongPassages,
  ...bzhaiMingjingPassages,
  ...xuankongMizhiPassages,
  ...zibaiJuePassages,
  ...qingnangAoyuPassages,
  ...qingnangAoyuSupplement, // B1834
  ...qingnangAoyuSupplement2, // B1834
  ...tianyuWaizhuanPassages,
  ...doutianBaozhaoPassages,
  ...diliBianzhengPassages,
  ...renziXuzhiPassages,
  ...renziXuzhiSuppB2179,
  // P1级新增
  ...xuexinFuPassages,
  ...faweiLunPassages,
  ...yuchiJingPassages,
  ...pingshaYuchiPassages, // B1433（平砂玉尺经殆知阁底本）
  ...pingshaBianweiPassages, // B1442（平沙玉尺辨伪总括歌）
  ...diliBianhuoPassages, // B1434（地理辨惑）
  ...diliGujingPassages, // B1434（地理古镜歌）
  ...diliXingxinluPassages, // B1435（地理醒心录·节选，仅存龙虎诀一节）
  ...rudiyuanPassages,
  ...zhaifaJuyuPassages,
  ...ershisishanLuojingPassages,
  ...hongnangJingPassages,
  ...qingnangXuPassages, // B1430
  ...jianggongZizijinPassages, // B1438
  ...yangzhaiZhinanPassages, // B1441
  ...qingwuJingSuppPassages, // B1431
  ...hanlongJingPassages,
  ...diliDanzhePassages,
  ...yangzhaiJichengPassages,
  ...yangzhaiShishuPassages,
  ...luojingToujiePassages,
  ...diliZhengzongPassages,
  ...zangjingYiPassages,
  ...cuiguanPianPassages,
  // P2级新增
  ...feixingFuPassages,
  ...zangfaDaozhangPassages,
  ...shierZhangfaPassages,
  ...yuhanJingPassages,
  ...tianjiFuPassages,
  ...lingchengJingyiPassages,
  ...pigandoudanPassages,
  ...xueqingBaojianPassages,
  ...xinsaneHePassages,
  // P2级新增（续）
  ...shanyangZhimiPassages,
  ...shuilongJingPassages,
  ...kanyuManxingPassages,
  // P3级整合
  ...cuiguanXuPassages,
  ...dilizhengPassages,
  ...xueqingBuyiPassages,
  ...xueqingPassages,
  ...pingyangLongPassages,
  // P4级扩展
  ...dragonMethodExpandedPassages,
  ...sandMethodExpandedPassages,
  // P6级校稿新增：OCR古籍全量校对入库
  ...kanyuDaozhangJuePassages,
  ...xiaoshaDiliJueyaoPassages,
  ...luojingJiedingPassages,
  ...hezhiJingPassages,
  ...yangzhaiShijiquanPassages,
  ...sishenKeshuPassages,
  ...yangzhaiZhenjuePassages,
  ...liaoyuZangfaPassages,
  ...huangdiZhaijingPassages,
  ...qingwuZangjingPassages,
  ...qingnangHaijiaoPassages,
  ...guanshiZhimengPassages,
  ...luantouZhimiPassages,
  ...fengshuiLongxuePassages,
  ...kanyuShuoyuanPassages,
  ...kanyuJingPassages,
  ...yangzhaiAizhongPassages,
  ...yangzhaiZhenchuanPassages,
  // P5级：批量生成规则库（5500+条）
  ...allGeneratedPassages,
];

/** 按古籍名称分组的条文映射 */
export const fengshuiPassagesBySource: Record<string, FengshuiPassage[]> = {
  '葬书': zangshuPassages,
  '撼龙经': [...hanlongjingPassages, ...hanlongJingPassages], // B1427 缠护重数补则（HNL_*）并入既有 HLJ 池
  '疑龙经': [...yilongjingPassages, ...zangfaDaozhangSupplementPassages.filter(p => p.source === '疑龙经')],
  '青囊经': qingnangjingPassages,
  '天玉经': tianyuJingPassages,
  '地理五诀': diliWujuePassages,
  '阳宅三要': yangzhaiSanyaoPassages,
  '沈氏玄空学': shenshiXuankongPassages,
  '八宅明镜': bzhaiMingjingPassages,
  '玄空秘旨': xuankongMizhiPassages,
  '紫白诀': zibaiJuePassages,
  '青囊奥语': [...qingnangAoyuPassages, ...qingnangAoyuSupplement, ...qingnangAoyuSupplement2],
  '天玉经外传': tianyuWaizhuanPassages,
  '都天宝照经': doutianBaozhaoPassages,
  '地理辨正': diliBianzhengPassages,
  '地理人子须知': renziXuzhiPassages,
  '地理人子须知·穴法补': renziXuzhiSuppB2179,
  // P1级新增
  '雪心赋': xuexinFuPassages,
  '发微论': faweiLunPassages,
  '玉尺经': yuchiJingPassages,
  '入地眼全书': rudiyuanPassages,
  '宅法举隅': zhaifaJuyuPassages,
  '二十四山罗经': ershisishanLuojingPassages,
  '红囊经': hongnangJingPassages,
  '青囊序': qingnangXuPassages, // B1430
  '蒋公字字金': jianggongZizijinPassages, // B1438
  '阳宅指南': yangzhaiZhinanPassages, // B1441
  '青乌经': qingwuJingSuppPassages, // B1431（补遗段；主体见'青乌先生葬经'）
  '平砂玉尺经': pingshaYuchiPassages, // B1433（殆知阁底本含刘基注解；四库节选见'玉尺经'）
  '平沙玉尺辨伪': pingshaBianweiPassages, // B1442
  '地理辨惑': diliBianhuoPassages, // B1434
  '地理古镜歌': diliGujingPassages, // B1434
  '地理醒心录': diliXingxinluPassages, // B1435（节选）
  '地理啖蔗录': diliDanzhePassages,
  '阳宅集成': yangzhaiJichengPassages,
  '阳宅十书': yangzhaiShishuPassages,
  '罗经透解': luojingToujiePassages,
  '地理正宗': diliZhengzongPassages,
  '葬经翼': zangjingYiPassages,
  '催官篇': cuiguanPianPassages,
  // P2级新增
  '飞星赋': feixingFuPassages,
  '葬法倒杖': [...zangfaDaozhangPassages, ...zangfaDaozhangSupplementPassages.filter(p => p.source === '葬法倒杖')],
  '十二杖法': shierZhangfaPassages,
  '玉函经': yuhanJingPassages,
  '天机赋': tianjiFuPassages,
  '灵城精义': lingchengJingyiPassages,
  '披肝露胆经': pigandoudanPassages,
  '穴情宝鉴': xueqingBaojianPassages,
  '新三合派要诀': xinsaneHePassages,
  // P2级新增（续）
  '山洋指迷': shanyangZhimiPassages,
  '地理水龙经': shuilongJingPassages,
  '堪舆漫兴': kanyuManxingPassages,
  // P3级整合
  '催官篇续': cuiguanXuPassages,
  '雪心赋补遗': xueqingBuyiPassages,
  '平洋龙法': pingyangLongPassages,
  '地理正宗（补编）': dilizhengPassages,
  '雪心赋（形势篇）': xueqingPassages,
  // P4级扩展
  '龙法综合扩展': dragonMethodExpandedPassages,
  '砂法综合扩展': sandMethodExpandedPassages,
  // P6级校稿新增
  '堪舆倒杖诀': kanyuDaozhangJuePassages,
  '消砂经·地理诀要': xiaoshaDiliJueyaoPassages,
  '罗经解定': luojingJiedingPassages,
  '何知经': hezhiJingPassages,
  '阳宅十书十集全': yangzhaiShijiquanPassages,
  '秘传四神课书': sishenKeshuPassages,
  '阳宅真诀': yangzhaiZhenjuePassages,
  '堪舆集成2': liaoyuZangfaPassages,
  '黄帝宅经': huangdiZhaijingPassages,
  '青乌先生葬经': qingwuZangjingPassages,
  '青囊海角经': qingnangHaijiaoPassages,
  '管氏地理指蒙': guanshiZhimengPassages,
  '峦头指迷': luantouZhimiPassages,
  '风水龙穴': fengshuiLongxuePassages,
  '堪舆说原': kanyuShuoyuanPassages,
  '堪舆经': kanyuJingPassages,
  '阳宅爱众篇': yangzhaiAizhongPassages,
  '阳宅真传秘诀': yangzhaiZhenchuanPassages,
};
