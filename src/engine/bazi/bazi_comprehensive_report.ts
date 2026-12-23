/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * 八字综合分析报告引擎 (Comprehensive Bazi Report Engine)
 *
 * 整合已有引擎数据，生成结构化八字综合分析报告：
 *   一、日元分析（性格、人物画像、纳音）
 *   二、用神喜忌（五行生克/调候/刑冲合害/格局）
 *   三、人生八维度分析（家庭/性格/学业/工作/事业/姻缘/财富/健康）
 *   四、大运阶段分析
 *
 * 依赖引擎：bazi_engine / bazi_scoring / bazi_patterns / bazi_yongshen /
 *           bazi_qiongtong / bazi_hehua / bazi_bingyao / bazi_nayin /
 *           bazi_readings / bazi_dayun_detail
 */

import {
  type BaziChart,
  getTenGod,
  ZHI_CANG_GAN,
} from './bazi_engine.ts';
import { assessJuan7Shiduan } from './bazi_minghai_juan7_shiduan.ts'; // B2199 卷七格诗
import { assessShangguanBibi, assessYangrenShi } from './bazi_minghai_juan7_shiduan.ts'; // B2201 卷七伤官/羊刃诗
import { assessQiXiQibian } from './bazi_qixi_qibian.ts'; // B2197 起息/起变
import { assessDayunXingdi, assessJiaoshangShengsi } from "./bazi_dayun_xingdi.ts"; // B2195 运行得数/反背 + B3211 交伤生死诀
import { assessSijiXiji } from "./bazi_siji_xiji.ts"; // B3213 四季喜忌歌+冲坐死败+断劫运
import { assessXianyunBayin } from "./bazi_xianyun_bage.ts"; // B3271 五行精纪卷卅三八限+灾位限（鬼谷遗文）
import { assessDitiansuiGanxing } from "./bazi_ditiansui_ganxing.ts"; // B3238 滴天髓十干性论
import { assessDitiansuiDizhi } from "./bazi_ditiansui_dizhi.ts"; // B3239 滴天髓地支章（生方怕动/败地逢冲）
import { assessDitiansuiSixiang } from "./bazi_ditiansui_sixiang.ts"; // B3240 滴天髓君臣母子四象
import { assessDitiansuiXingqing } from "./bazi_ditiansui_xingqing.ts"; // B3241 滴天髓性情章党势激化
import { assessDitiansuiHannuan } from "./bazi_ditiansui_hannuan.ts"; // B3243 滴天髓寒暖燥湿章
import { assessDitiansuiFanju } from "./bazi_ditiansui_fanju.ts"; // B3248 滴天髓反局章
import { assessWuheXingqing } from './bazi_wuhe_xingqing.ts'; // B1739 五合性情
import { assessHuaqiSpecial } from './bazi_huaqi_special.ts'; // B1741 化气特格
// B4833：合化对用神的影响（注记级，接入原零引用的 evaluateHehuaEffectOnYongshen）
import { analyzeAllHehua, evaluateHehuaEffectOnYongshen } from './bazi_hehua.ts';
import { assessSilingFenye } from './bazi_siling_fenye.ts'; // B3214 人元司令分野（命海卷六）
import { assessHejuXingqing } from './bazi_heju_xingqing.ts'; // B1742 六合三合入命总断
import { assessSanxingZhuke } from './bazi_sanxing_zhuke.ts'; // B1744 三刑主客刑入
import { assessLuVariants } from './bazi_lu_variants.ts'; // B1745 十干禄变体
import { assessLuGe } from './bazi_lu_ge.ts'; // B1746 禄格系列
import { assessMaVariants, assessGanzhiHeMa } from './bazi_ma_variants.ts'; // B1748 驿马变体
import { assessTianguixi } from './bazi_tianguixi_ge.ts'; // B1749 天乙贵人细分格
import { assessSanqi } from './bazi_sanqi_ren.ts'; // B1750 三奇组合条件论
import { assessJingyue } from './bazi_jingyue_sha.ts'; // B1751 月空+旌德+旌钺
import { assessWengui } from './bazi_wengui_xing.ts'; // B1752 文星贵+天印贵
import { assessXuetangVariants } from './bazi_xuetang_variants.ts'; // B1753 学堂会食+官星学堂+真魁星
import { assessZhengyinVariants } from './bazi_zhengyin_variants.ts'; // B1754 贵人夹印+文章印
import { assessDexiuChongya } from './bazi_dexiu_chongya.ts'; // B1755 德秀破冲克压复验
import { assessJieshaGe } from './bazi_jiesha_ge.ts'; // B1756 劫煞三格
import { assessWangshenGe } from './bazi_wangshen_ge.ts'; // B1758 亡神选格+劫头财鬼+旌旗英雄
import { assessYangrenGe } from './bazi_yangren_ge.ts'; // B1759
import { assessKongwangVariants } from './bazi_kongwang_variants.ts'; // B1761
import { assessAnjinSha } from './bazi_anjin_sha.ts'; // B1763
import { assessLongsheZhuquan } from './bazi_longshe_zhuquan.ts'; // B1765
import { assessShieDabai } from './bazi_shie_dabai.ts'; // B1767
import { assessZafanXing } from './bazi_zafan_xing.ts'; // B1769
import { assessShuiniSha } from './bazi_shuini_sha.ts'; // B1771
import { assessZhaiMuSha } from './bazi_zhaimu_sha.ts'; // B1773
import { assessDaochaTaohua } from './bazi_daocha_taohua.ts'; // B1785 倒插桃花
import { assessHuitouPohsui, assessShuangChenSha } from './bazi_huitou_shuangchen.ts'; // B1787 回头破碎/双辰煞
import { assessYinCuoYangCha } from './bazi_yincuo_yangcha.ts'; // B1789 阴错阳差煞 刃头财鬼+连珠刃
import { assessLiuriShiju } from './bazi_liuri_shiju.ts'; // B1793 六日诗诀·十干日柱坐支贵时表
import { assessYueGan } from './bazi_yuegan_jixiong.ts'; // B1797 论十二月支得日干吉凶（子丑寅卯辰）
import { assessMuShidi, assessHuoShidi, assessTuShidi, assessJinShidi, assessShuiShidi, assessJiaYiSiji, assessBingDingSiji, assessWuJiSiji, assessGengXinSiji, assessRenGuiSiji, type PillarLite } from './bazi_wuxing_shidi.ts';
import { matchMiaoxuanGeju } from './bazi_miaoxuan_geju.ts'; // B2271 兰台妙选格库最小接线 // B1801/B1803/B1805 五行时地分野 + B1807/B1809/B1811/B1813/B1815 十干四季用神
import { assessGengRishiduan, assessXinRishiduan, assessJiRishiduan, assessRenRishiduan, assessGuiRishiduan, assessJiaRishiduan, assessYiRishiduan, assessBingRishiduan, assessDingRishiduan, assessWuRishiduan } from './bazi_liushi_rishiduan.ts'; // B1817 六庚 + B1819 六辛 + B1821 六壬 + B1823 六癸 + B1825 六甲
import { assessLiuShenPian } from './bazi_liushen_pian.ts'; // B1951 六神篇
import { assessZengAiFu } from './bazi_zengai_fu.ts'; // B1957 憎爱赋
import { assessZengAiXingqing } from './bazi_zengai_xingqing.ts'; // B1959 憎爱赋性情篇
import { assessZengAiGepo } from './bazi_zengai_gepo.ts'; // B1961 憎爱赋格破篇
import { assessZengAiZuHe } from './bazi_zengai_zuhe.ts'; // B1963 憎爱赋组合篇
import { assessZengAiYunxian } from './bazi_zengai_yunxian.ts'; // B1965 憎爱赋运限篇
import { assessZengAiTongzhi } from './bazi_zengai_tongzhi.ts'; // B1967 憎爱赋通滞篇
import { assessXiaoXiGenyuan } from './bazi_xiaoxi_genyuan.ts'; // B1969 消息赋根源批
import { assessXiaoXiGuidi } from './bazi_xiaoxi_guidi.ts'; // B1971 消息赋贵地批
import { assessXiaoXiWuxingGui } from './bazi_xiaoxi_wuxinggui.ts'; // B1973 消息赋十干贵地批
import { assessXiaoXiGugua } from './bazi_xiaoxi_gugua.ts'; // B1975 消息赋孤寡批
import { assessMingTongKaipian } from './bazi_mingtong_kaipian.ts'; // B1977 明通赋开篇批
import { assessMingTongDizhiJu } from './bazi_mingtong_dizhiju.ts'; // B1979 明通赋地支局批
import { assessMingTongChaoYuan } from './bazi_mingtong_chaoyuan.ts'; // B1981 明通赋得局朝元批
import { assessMingTongGeJu } from './bazi_mingtong_geju.ts'; // B1983 明通赋格局篇批
import { assessMingTongGeJu2 } from './bazi_mingtong_geju2.ts'; // B1985 明通赋格局二篇批
import { assessMingTongGeJu3 } from './bazi_mingtong_geju3.ts'; // B1987 明通赋格局三篇批
import { assessMingTongGeJu4 } from './bazi_mingtong_geju4.ts'; // B1989 明通赋格局四篇批
import { assessMingTongGeJu5 } from './bazi_mingtong_geju5.ts'; // B1991 明通赋格局五篇批
import { assessMingTongGeJu6 } from './bazi_mingtong_geju6.ts'; // B1993 明通赋格局六篇批
import { assessMingTongGeJu7 } from './bazi_mingtong_geju7.ts'; // B1995 明通赋格局七篇批
import { assessMingTongGeJu8 } from './bazi_mingtong_geju8.ts'; // B1997 明通赋格局八篇批
import { assessMingTongGeJu9 } from './bazi_mingtong_geju9.ts'; // B1999 明通赋格局九篇批
import { assessMingTongGeJu10 } from './bazi_mingtong_geju10.ts'; // B2001 明通赋格局十篇批
import { assessMingTongGeJu11 } from './bazi_mingtong_geju11.ts'; // B2003 明通赋格局十一篇批
import { assessMingTongGeJu12 } from './bazi_mingtong_geju12.ts'; // B2005 明通赋格局十二篇批
import { assessMingTongGeJu13 } from './bazi_mingtong_geju13.ts'; // B2007 明通赋格局十三篇批
import { assessMingTongGeJu14 } from './bazi_mingtong_geju14.ts'; // B2009 明通赋格局十四篇批
import { assessMingTongGeJu15 } from './bazi_mingtong_geju15.ts'; // B2011 明通赋格局十五篇批
import { assessMingTongXiongSha } from './bazi_mingtong_xiongsha.ts'; // B2013 明通赋凶煞诸忌篇批
import { assessJishanPian1 } from './bazi_jishan_pian1.ts'; // B2015 继善篇批一
import { assessJishanPian2 } from './bazi_jishan_pian2.ts'; // B2017 继善篇批二
import { assessJishanPian3 } from './bazi_jishan_pian3.ts'; // B2019 继善篇批三
import { assessJishanPian4 } from './bazi_jishan_pian4.ts'; // B2021 继善篇批四
import { assessJishanPian5 } from './bazi_jishan_pian5.ts'; // B2023 继善篇批五
import { assessYuanliFu1 } from './bazi_yuanli_fu1.ts'; // B2025 元理赋批一
import { assessYuanliFu2 } from './bazi_yuanli_fu2.ts'; // B2027 元理赋批二
import { assessYuanliFu3 } from './bazi_yuanli_fu3.ts'; // B2029 元理赋批三
import { assessYuanliFu4 } from './bazi_yuanli_fu4.ts'; // B2031 元理赋批四
import { assessYuanliFu5 } from './bazi_yuanli_fu5.ts'; // B2033 元理赋批五
import { assessYuanliFu6 } from './bazi_yuanli_fu6.ts'; // B2035 元理赋批六
import { assessYuanliFu7 } from './bazi_yuanli_fu7.ts'; // B2037 元理赋批七
import { assessYuanliFu8 } from './bazi_yuanli_fu8.ts'; // B2039 元理赋批八
import { assessYuanliFu9 } from './bazi_yuanli_fu9.ts'; // B2041 元理赋批九
import { assessZhenbao1 } from './bazi_zhenbao_1.ts'; // B2043 真宝赋批一
import { assessZhenbao2 } from './bazi_zhenbao_2.ts'; // B2045 真宝赋批二
import { assessZhenbao3 } from './bazi_zhenbao_3.ts'; // B2047 真宝赋批三
import { assessZhenbao4 } from './bazi_zhenbao_4.ts'; // B2049 真宝赋批四
import { assessZhenbao5 } from './bazi_zhenbao_5.ts'; // B2051 真宝赋批五
import { assessZhenbao6 } from './bazi_zhenbao_6.ts'; // B2053 真宝赋批六
import { assessZhenbao7 } from './bazi_zhenbao_7.ts'; // B2055 真宝赋批七
import { assessZhenbao8 } from './bazi_zhenbao_8.ts'; // B2057 真宝赋批八
import { assessZhenbao9 } from './bazi_zhenbao_9.ts'; // B2059 真宝赋批九
import { assessJinsheng1 } from './bazi_jinsheng_1.ts'; // B2061 金声玉振赋批一
import { assessJinsheng2 } from './bazi_jinsheng_2.ts'; // B2063 金声玉振赋批二
import { assessJinsheng3 } from './bazi_jinsheng_3.ts'; // B2065 金声玉振赋批三
import { assessJinsheng4 } from './bazi_jinsheng_4.ts'; // B2067 金声玉振赋批四
import { assessJinsheng5 } from './bazi_jinsheng_5.ts'; // B2069 金声玉振赋批五
import { assessJinsheng6 } from './bazi_jinsheng_6.ts'; // B3065 金声玉振赋批六（挂账清偿收官）
import { assessJinding1 } from './bazi_jinding_1.ts'; // B2071 金鼎神秘赋批一
import { assessJinding2 } from './bazi_jinding_2.ts'; // B2073 金鼎神秘赋批二
import { assessJinding3 } from './bazi_jinding_3.ts'; // B2075 金鼎神秘赋批三
import { assessJinding4 } from './bazi_jinding_4.ts'; // B2077 金鼎神秘赋批四
import { assessJinding5 } from './bazi_jinding_5.ts'; // B2079 金鼎神秘赋批五
import { assessJinding6 } from './bazi_jinding_6.ts'; // B2081 金鼎神秘赋批六
import { assessJinding7 } from './bazi_jinding_7.ts'; // B2083 金鼎神秘赋批七
import { assessJinding8 } from './bazi_jinding_8.ts'; // B2085 金鼎神秘赋批八
import { assessJinding9 } from './bazi_jinding_9.ts'; // B2087 金鼎神秘赋批九
import { assessJinding10 } from './bazi_jinding_10.ts'; // B2089 金鼎神秘赋批十
import { assessJinding11 } from './bazi_jinding_11.ts'; // B2091 金鼎神秘赋批十一
import { assessJinding12 } from './bazi_jinding_12.ts'; // B2093 金鼎神秘赋批十二
import { assessJinding13 } from './bazi_jinding_13.ts'; // B2095 金鼎神秘赋批十三
import { assessJinding14 } from './bazi_jinding_14.ts'; // B2097 金鼎神秘赋批十四
import { assessJinding15 } from './bazi_jinding_15.ts'; // B2099 金鼎神秘赋批十五
import { assessJinding16 } from './bazi_jinding_16.ts'; // B2101 金鼎神秘赋批十六
import { assessJinding17 } from './bazi_jinding_17.ts'; // B2103 金鼎神秘赋批十七
import { assessJinding18 } from './bazi_jinding_18.ts'; // B2105 金鼎神秘赋批十八
import { assessJinding19 } from './bazi_jinding_19.ts'; // B2107 金鼎神秘赋批十九
import { assessJinding20 } from './bazi_jinding_20.ts'; // B2109 金鼎神秘赋批二十
import { assessJinding21 } from './bazi_jinding_21.ts'; // B2111 金鼎神秘赋批二十一
import { assessJinding22 } from './bazi_jinding_22.ts'; // B2113 金鼎神秘赋批二十二
import { assessJinding23 } from './bazi_jinding_23.ts'; // B2115 金鼎神秘赋批二十三
import { assessYuanji1 } from './bazi_yuanji_1.ts'; // B2117 元机赋批一
import { assessYuanji2 } from './bazi_yuanji_2.ts'; // B2119 元机赋批二
import { assessYuanji3 } from './bazi_yuanji_3.ts'; // B3066 元机赋批三（真缺口收官）
import { assessLuoyi1 } from './bazi_luoyi_1.ts'; // B2121 络绎赋批一
import { assessLuoyi2 } from './bazi_luoyi_2.ts'; // B2123 络绎赋批二
import { assessJinyu1 } from './bazi_jinyu_1.ts'; // B2125 金玉赋批一
import { assessJinyu2 } from './bazi_jinyu_2.ts'; // B2127 金玉赋批二
import { assessJinyu3 } from './bazi_jinyu_3.ts'; // B2129 金玉赋批三
import { assessJinyu4 } from './bazi_jinyu_4.ts'; // B2131 金玉赋批四
import { assessJinyu5 } from './bazi_jinyu_5.ts'; // B2133 金玉赋批五收官
import { assessJinyu6 } from './bazi_jinyu_6.ts'; // B3069 金玉赋批六（收官后补遗）
import { assessXinjing1 } from './bazi_xinjing_1.ts'; // B2135 心镜五七赋批一
import { assessXinjing2 } from './bazi_xinjing_2.ts'; // B2137 心镜五七赋批二收官
import { assessXinjing3 } from './bazi_xinjing_3.ts'; // B3070 心镜五七赋批三（补遗）
import { assessZaohua2 } from './bazi_zaohua_2.ts'; // B3071 造化论批二+人鉴论批二（补遗）
import { assessZaohua1 } from './bazi_zaohua_1.ts'; // B2139 造化论批一
import { assessRenjian1 } from './bazi_renjian_1.ts'; // B2141 人鉴论批一
import { assessYuanmiao1 } from './bazi_yuanmiao_3.ts'; // B2143 元妙论批一
import { assessYuanmiao2 } from './bazi_yuanmiao_4.ts'; // B2145
import { assessYuanmiao3 } from './bazi_yuanmiao_5.ts'; // B2147
import { assessYuanmiao4 } from './bazi_yuanmiao_6.ts'; // B2149
import { assessYuanmiao5 } from './bazi_yuanmiao_7.ts'; // B3074 元妙论批五
import { assessJingfang1 } from './bazi_jingfang_1.ts'; // B2151 元妙论批二：正官佩印不如乘马/七煞用财岂宜得禄 等 14 条定性判据）
import { assessJingfang2 } from './bazi_jingfang_2.ts'; // B2153 精防论批二：禄冲财破/日居专禄/时日刑身 等 13 判据
import { assessJingfang3 } from './bazi_jingfang_3.ts'; // B3076 精防论批三+惊神论批三：财气长生/日德魁罡两态/亡神拱煞/劫煞魁罡 等 15 判据
import { assessJingshen1 } from './bazi_jingshen_1.ts'; // B2155 惊神论批一：隂神太重/纯阳有托/武将 等 8 判据
import { assessJingshen2 } from './bazi_jingshen_2.ts'; // B2157 惊神论批二：孤辰华盖/天乙长生/驿马临刑/日贵逢冲 4 判据
import { assessJingshen4 } from './bazi_jingshen_4.ts'; // B3125 惊神论批四：财多露显/财少暗藏/财旺生官/伤官咸池 4 判据
import { assessJingshen5 } from './bazi_jingshen_5.ts'; // B3126 惊神论批五：天德长生财净复合判
import { assessJingshen6 } from './bazi_jingshen_6.ts'; // B3127 惊神论批六：咸池华盖月时相犯
import { assessJingshen7 } from './bazi_jingshen_7.ts'; // B3128 惊神论批七：水多泛滥/土多愚浊/马多奔走/泄气伤身
import { assessSousuiTonghui } from './bazi_sousui_tonghui.ts'; // B3129 搜髓歌通会版对拍批一 4 判
import { assessSousuiTonghui2 } from './bazi_sousui_tonghui2.ts'; // B3130 搜髓歌对拍批二（女命域+美日列举）
import { assessGusuiTonghui } from './bazi_gusui_tonghui.ts'; // B3131 骨髓歌对拍批一 4 判
import { assessLiyuGe } from './bazi_liyu_ge.ts'; // B3134 理愚歌引用句对拍 4 判
import { assessChangshengGe } from './bazi_changsheng_ge.ts'; // B3210 命海卷六十二宫长生歌诀
import { assessLunyunCai } from './bazi_lunyun_cai.ts'; // B3138 论运篇·论财六财句对拍 4 判
import { assessGusuiGe1 } from './bazi_gusui_ge1.ts'; // B2159 骨髄歌批一：偏正财混/财来害印/印不逢财/官财保全 4 判据
import { assessSousuiGe1 } from './bazi_sousui_ge1.ts'; // B2161 搜髄歌批一：日时对冲/枭食重见/财坐驿马/财星入库 4 判据
import { assessSiyandu1 } from './bazi_siyandu1.ts'; // B2163 四言独歩批一：天元一气/先财后印先印后财/时上偏财怕兄弟/伤官用财无财 4 判据
import { assessSiyandu2 } from './bazi_siyandu2.ts'; // B2165 四言独歩批二：印绶比肩/印绶无比忌财/伤官七煞/八月官星忌卯丁/日德金神 5 判据
import { assessSiyandu3 } from './bazi_siyandu3.ts'; // B2167 四言独歩批三：壬寅壬戌阳土透/戊寅煞印/庚午见土见水/辛酉未时/丁酉忌比肩 5 判据
import { assessWuyandu1 } from './bazi_wuyandu1.ts'; // B2169 五言独歩批一：建禄喜财官透天/甲乙逢申煞印暗生/二不冲一/财官印绶全/六辛朝阳 5 判据
import { assessShenfengGe1 } from './bazi_shenfeng_ge1.ts'; // B2171 神峰通考格局段批一：阴土福德/阴水月临风/阴金合局/阴木六月/一气生成 5 判据
import { assessShenfengGe2 } from './bazi_shenfeng_ge2.ts'; // B2173 神峰通考格局段批二：辟谬日贵/辟谬日德/辟谬魁罡/拱禄/拱贵 5 判据
import { assessShenfengGe3 } from './bazi_shenfeng_ge3.ts'; // B2175 神峰通考格局段批三：聚福归禄/归禄忌刑冲/归禄忌倒食/冲天杀/紫暗星 5 判据
import { assessShenfengGe4 } from './bazi_shenfeng_ge4.ts'; // B2177 神峰通考格局段批四：杂气财官透干/杂气印绶透干/压伏忌/闭锢 4 判据
import { assessQintangBaisha } from './bazi_qintang_baisha.ts'; // B2183 琴堂百煞经四柱分域煞断
import { assessZhengGuan } from './bazi_zhengguan_lun.ts'; // B1837 论正官（三命通会卷五·主论+21 小格）
import { assessPianGuan } from './bazi_pianguan_lun.ts'; // B1839 论偏官（三命通会卷五·主论+13 小格）
import { assessJuan6Zage } from './bazi_juan6_zage.ts'; // B3105 三命通会卷六杂格补实装（虎午奔巳/羊击猪蛇/刑冲带合/飞财）
import { assessJuan6b } from './bazi_juan6_zage2.ts'; // B3106 三命通会卷六续片（闻喜不喜/当忧不忧）
import { assessZhengCai } from './bazi_zhengcai_lun.ts'; // B1841 论正财（三命通会卷五·主论+6 小格）
import { assessPianCai } from './bazi_piancai_lun.ts'; // B1843 论偏财（三命通会卷五·主论+5 小格）
import { assessShangGuan } from './bazi_shangguan_lun.ts'; // B1847 论伤官（
import { assessYinShou } from './bazi_yinshou_lun.ts'; // B1845 论印绶（三命通会卷五·主论+8 小格）
import { assessShiShen, assessNianZhuShiShen, assessDaoShiBenJia } from './bazi_shishen_lun.ts';
import { assessDaoshi } from './bazi_daoshi_lun.ts';
import { assessZaqiCaiguan } from './bazi_zaqi_caiguan.ts';
import { assessLunShaGuiGuan } from './bazi_lunsha_guiguan.ts';
import { getNayin, getNayinElement } from './bazi_nayin.ts';
import { assessJixingGuiren } from './bazi_jixing_guiren.ts';
import { assessLuHuhuan } from './bazi_lu_huhuan.ts'; // B2285 星平会海卷五禄互换系（飞腾/拱/交/夹/正夹/双夹禄） // B2283 星平会海卷五吉星（节度/文星/天厨贵人） // B2281 年命纳音五行
import { assessShenQuBaFa } from './bazi_shenqu_bafa.ts'; // B2289 渊海子平神趣八法（类/属/从/化/照/鬼/伏，返象诚实不装）
import { assessCunjinSousui } from './bazi_cunjin_sousui.ts'; // B2291 渊海子平寸金搜髓论（身旺财官十一判）
import { assessLiuqinJieyao } from './bazi_liuqin_jieyao.ts'; // B2293 渊海子平六亲捷要歌+论六亲（十六判）
import { assessXinyinKoujue } from './bazi_xinyin_koujue.ts'; // B2295 渊海子平心印口诀（十二判）
import { assessXinjingGe } from './bazi_xinjing_ge.ts'; // B2297 渊海子平心镜歌（十二判）
import { assessYaoxiangFu } from './bazi_yaoxiang_fu.ts'; // B2299 渊海子平妖祥赋（九判）
import { assessLuoyiFu3 } from './bazi_luoyi_fu3.ts'; // B2301 渊海子平络绎赋批三（十判）
import { assessXuanjiFu } from './bazi_xuanji_fu.ts'; // B2303 渊海子平玄机赋批一（十八判）
import { assessYouweiFu } from './bazi_youwei_fu.ts'; // B2305 渊海子平幽微赋批一（十九判·六亲坐基长生域）
import { assessYuanliXiaoxi } from './bazi_yuanli_xiaoxi.ts'; // B2307 渊海子平五行元理消息赋批一（二十判·体用/五行性情/刑破域）
import { assessGengxinSiji } from './bazi_gengxin_siji.ts'; // B2311 三命通会论庚辛（十三判·十干四季用神庚辛段）
import { assessShengKeZhihua } from './bazi_shengke_zhihua.ts'; // B2313 三命通会论生尅制化批一（十三判·格言域）
import { evaluateWangshuai4D } from './bazi_wangshuai_4d.ts';
import { assessXiongXingHuihai } from './bazi_xiongxing_huihai.ts'; // B2281 星平会海卷五凶星（埋儿/指背/冲夫/妨害/天雄地雌） // B2279 论煞（鬼化官/变官为鬼） // B2277 论杂气（库头鬼/库头财/库中有财/时墓） // B2275 论倒食专篇（制合柱对表17对+无制凶注） // B1849 论食神（主体+天厨禄/専食合禄/専印合禄外格）
import { assessYangrenZong, assessJianLu, assessLuJi } from './bazi_yangren_lun.ts'; // B1851 论阳刃总论+建禄格
import { assessLuXiangLu } from './bazi_lu_ge2.ts'; // B1873 论十干禄细目
import { assessLunQiSha } from './bazi_lun_qisha.ts'; // B2323 渊海子平论七杀
import { assessLunJieCai } from './bazi_lun_jiecai.ts'; // B2325 渊海子平论劫财
import { assessLunJiBing } from './bazi_lun_jibing.ts'; // B2327 渊海子平论疾病
import { assessLunXingQing } from './bazi_lun_xingqing.ts'; // B2329 渊海子平论性情
import { assessTiganTixing } from './bazi_tigan_tixing.ts'; // B3031 十干体性论+二行诗（通会卷四 L981-1021）
import { assessKanMingRuShi } from './bazi_kanming_rushi.ts'; // B2331 渊海子平看命入式
import { assessZaKouJue } from './bazi_zakou_jue.ts'; // B2333 渊海子平杂论口诀
import { assessQunXing } from './bazi_qunxing_lun.ts'; // B2335 渊海子平群兴论
import { assessBaofa } from './bazi_baofa_1.ts'; // B2337 渊海子平宝法
import { assessCunjinSousui2 } from './bazi_cunjin_sousui2.ts'; // B2339 寸金搜髓论后半补充
import { assessZiPingJuYao } from './bazi_ziping_juyao.ts'; // B2341 子平举要歌
import { assessXijiPianNotes } from './bazi_xiji_pian.ts'; // B2343 喜忌篇非外格（B3930 改名，避免与规则版同名）
import { assessXijiPian2 } from './bazi_xiji_pian2.ts'; // B2365 喜忌篇续批
import { assessShiShenWeiZhi } from './bazi_shishen_weizhi.ts'; // B2367 论食神位置关系
import { assessYuanhaiRiRen } from './bazi_yuanhai_riren.ts'; // B2369 渊海论日刃/怕冲阳刃
import { assessYuanhaiKgJs } from './bazi_yuanhai_kgjs.ts'; // B2371 渊海论魁罡/金神
import { assessYuanhaiRiGuiDe } from './bazi_yuanhai_riguide.ts'; // B2373 渊海论日贵/日德
import { assessYuanhaiHunZa } from './bazi_yuanhai_hunza.ts'; // B2375 渊海论官杀混杂
import { assessJinJiaoTuiFu } from './bazi_jinjiaotuifu.ts'; // B2496 三命通会论进交退伏
import { assessYuanhaiTiXiang } from './bazi_yuanhai_tixiang.ts'; // B2377 渊海干支体象
import { assessYuanhaiZhiTiXiang } from './bazi_yuanhai_zhitixiang.ts'; // B2379 渊海地支体象
import { assessYuanhaiLiuQin } from './bazi_yuanhai_liuqin.ts'; // B2381 渊海六亲总篇
import { assessYuanhaiLiuQin2 } from './bazi_yuanhai_liuqin2.ts'; // B2383 渊海六亲各节
import { assessShenfengChunZa } from './bazi_shenfeng_chunza.ts'; // B2385 神峰纯杂有制
import { assessZhenquanJiXiong, assessZhenquanChunZa, assessZhenquanShengkeXianhou, assessZhenquanGuanLiLi, assessZhenquanGuanQuyun, assessZhenquanGuanQuyunDayun, assessZhenquanShaQuyun, assessZhenquanLuJieQuyun, assessZhenquanShiShenQuyun, assessZhenquanZaGeQuyun, assessZhenquanCaiGeQuyun, assessZhenquanYinGeQuyun, assessZhenquanYangRenGe, assessZhenquanShangGuanGe, assessZhenquanLuJieZhengwen, assessZhenquanMuKuXingChong, assessZhenquanChengGeBianGe, assessZhenquanYinBaiDeCheng } from './bazi_zhenquan_jixiong_chunza.ts'; // B2891 四吉凶神+纯杂 / B2895 生克先后 / B2897 官格贵局命例域 / B2899 官格取运 / B2901 煞格取运 / B2903 禄劫取运 / B2905 食神取运 / B2907 杂格七格 / B2909 财格七局 / B2911 印格七局 / B2913 阳刃格 / B2915 伤官格 / B2916 建禄月劫正文 / B2928 墓库刑冲
import { assessYuanhaiGuanYin } from './bazi_yuanhai_guanyin.ts'; // B2387 渊海官星太过/印綬
import { assessYuanhaiDaoShui } from './bazi_yuanhai_daoshui.ts'; // B2389 渊海论倒食补判
import { assessYuanhaiYangren } from './bazi_yuanhai_yangren.ts'; // B2391 渊海论阳刃
import { assessYuanhaiKuiGang } from './bazi_yuanhai_kuigang.ts'; // B2393 渊海论魁罡
import { assessYuanhaiJinShen } from './bazi_yuanhai_jinshen.ts'; // B2395 渊海论金神
import { assessYuanhaiLunFu } from './bazi_yuanhai_lunfu.ts'; // B2397 渊海论父
import { assessYuanhaiLunMu } from './bazi_yuanhai_lunmu.ts'; // B2399 渊海论母
import { assessYuanhaiLunXiongDi } from './bazi_yuanhai_lunxiongdi.ts'; // B2401 渊海论兄弟姐妹
import { assessYuanhaiLunQiQie } from './bazi_yuanhai_lunqiqie.ts'; // B2403 渊海论妻妾
import { assessYuanhaiLunZixi } from './bazi_yuanhai_lunzixi.ts'; // B2405 渊海论子息
import { assessYuanhaiLunXiaoer } from './bazi_yuanhai_lunxiaoer.ts'; // B2407 渊海论小儿
import { assessYuanhaiGuLuan } from './bazi_yuanhai_guanluan.ts'; // B2409 渊海孤鸾煞/阴错阳差
import { assessYuanhaiNvGe } from './bazi_yuanhai_nvge.ts'; // B2411 渊海女命总断歌/滚浪桃花
import { assessYuanhaiQiShaTongze } from './bazi_yuanhai_qisha.ts'; // B2415 渊海弃命从杀论通则
import { assessXiangxinFu } from './bazi_xiangxin_fu.ts'; // B2417 渊海相心赋十神心性
import { assessZaoweiLun } from './bazi_zaowei_lun.ts'; // B2419 渊海造微论五行偏枯
import { assessAizengFu } from './bazi_aizeng_fu.ts'; // B2421 渊海爱憎赋
import { assessWajinFu } from './bazi_wajin_fu.ts'; // B2423 渊海万金赋
import { assessYuanyuanJishuo } from './bazi_yuanyuan_jishuo.ts'; // B2425 渊海渊源集说
import { assessCuoyaoFa } from './bazi_cuoyao_fa.ts'; // B2427 渊海撮要法+五行太过
import { assessMingXiFa } from './bazi_mingxi_fa.ts'; // B2429 渊海论命细法
import { assessRenjianLun } from './bazi_renjian_lun.ts'; // B2431 渊海人鑑论
import { assessSiyanduYuanhai } from './bazi_siyandu_yuanhai.ts'; // B2433 渊海四言独步时杀根气
import { assessShenruoBu } from './bazi_shenruo_bu.ts'; // B2435 渊海身弱论补装
import { assessWuxingShengke } from './bazi_wuxing_shengke_fu.ts'; // B2437 渊海五行生剋赋
import { assessKejiaGe } from './bazi_kejia_ge.ts'; // B2441 渊海子平百章论科甲歌
import { assessXiaoxiFu } from './bazi_xiaoxi_fu.ts'; // B2443 渊海珞琭子消息赋
import { assessJishanPian6 } from './bazi_jishan_pian6.ts'; // B2345 继善篇续编
import { assessJishanPian7 } from './bazi_jishan_pian7.ts'; // B3063 继善篇批七（后半段五判）
import { assessZalunKoujue } from './bazi_zalun_koujue.ts'; // B2347 杂论口诀
import { assessSousui3 } from './bazi_cunjin_sousui3.ts'; // B2353 寸金搜髓歌诀补漏 4 判
import { assessDingzhen } from './bazi_dingzhen_lun.ts'; // B2355 详解定真论 3 判
import { assessShenfengFu } from './bazi_shenfeng_fu.ts'; // B2357 神峰通考赋篇 4 判
import { assessBaofa2 } from './bazi_baofa_2.ts'; // B2351 杀藏官露
import { assessZalunKoujue2 } from './bazi_zalun_koujue2.ts'; // B2349 杂论口诀尾段
import { assessZaKouJue3 } from './bazi_zalun_koujue3.ts'; // B2361 杂论口诀余段 2 判
import { assessLuGe3 } from './bazi_lu_ge3.ts'; // B1883 论十干禄补线三
import { assessGanShenBianti, assessNayinYanshen } from './bazi_ganshen_bianti.ts'; // 
import { assessSanshouSishi } from './bazi_sanshou_sishi.ts'; // B3034 三兽四势格系+胎元受气系
import { assessLianzhuCuimei } from './bazi_lianzhu_cuimei.ts'; // B3266 五行精纪·连珠粹美格查表（广信集）
import { assessGanshenGe2 } from './bazi_ganshen_ge2.ts'; // B3267 五行精纪·三五连合/鬼合/干头相类三格（阎东叟书/广信集/壶中子）
import { assessGanshenGe3 } from './bazi_ganshen_ge3.ts'; // B3268 五行精纪·荣神格/五行纯阴阳格（神白经）
import { assessJingjiShas } from './bazi_jingji_shas.ts'; // B3269 五行精纪·墓杀/离鄕杀（杀族逐节审验后装机）
import { assessXiaoGeWei } from './bazi_xiaoge_wei.ts'; // B3035 卷六末小格批+化气辰字诗
import { assessYuanQingLiuZhuo } from './bazi_yuanqing_liuzhuo.ts'; // B3306 卷六源清流浊/源浊流清
import { assessFu12Fupian } from './bazi_fu12_fupian.ts'; // B3036 卷十二赋篇 7 格
import { assessWuXianCuoyao } from './bazi_wuxian_cuoyao.ts'; // B3040 巫咸撮要第一切片 4 组 8 判
import { assessLuYongHuTi } from './bazi_luyong_huti.ts'; // B1
import { assessDengDi } from './bazi_dengdi_wuji.ts'; // B1909 富贵高低五等第（喜忌总论）
import { assessShouYao } from './bazi_shouyao_wutiao.ts';
import { assessXijiHouduan } from './bazi_xiji_houduan.ts'; // B1911 贫贱寿延富贵年夭五条（喜忌总论）905 禄用互替+闲神窃本+妬争分夺（喜忌总论）B1901 干神变体·专重纳音取用（旬中禄/天禄贵神/禄堂/恶合/建向近合）补线（拱禄/禄头财鬼/进退真禄/真禄/生成禄/库禄）
import type { BaziScoring } from './bazi_scoring.ts';
import { YIN_YANG, NAYIN_MAP } from './ganzhi.ts';
import { getLixuzhongDingzhu } from './bazi_lixuzhong_dingzhu.ts';
import { SHENG_MAP, KE_MAP, getElement } from './bazi_wuxing_utils.ts';
import { analyzeYongShen } from './bazi_yongshen.ts';
import { detectBaziPatterns } from './bazi_patterns.ts';
import { getQiongtongYongShen } from './bazi_qiongtong.ts';
import { generatePatternDetailedAnalysis, analyzeTenGodChain } from './bazi_reading_enhancer.ts';
import {
  detectShiShiDeLing,
  detectChaoGongFuJia,
  detectShunNiWangShuai,
  detectQiangRuoWangShuaiBai,
} from './bazi_structural.ts';
import { analyzeGejuDayunImpact, type GejuDayunImpact } from './geju_dayun_interaction.ts';
import { generateAnnualReadings, type AnnualReadingResult } from './bazi_annual_reading.ts';

// ═══════════════════════════════════════════
// 类型声明
// ═══════════════════════════════════════════

export interface DimensionAnalysis {
  score: number;             // 0-100
  level: string;             // 优秀/良好/一般/较差
  analysis: string;          // 详细分析（200字+）
  keyFactors: string[];      // 关键影响因素
  favorableYears: number[];  // 有利年份
  unfavorableYears: number[];// 不利年份
}

export interface YearBreakdown {
  age: number;
  year: number;
  ganzhi: string;
  liunianGanZhi?: string;
  score: number;
  summary: string;
}

export interface DayunPhaseAnalysis {
  dayun: string;             // 大运干支
  ageRange: string;          // 年龄段
  score: number;
  analysis: string;          // 阶段分析（200字+）
  highlights: string[];      // 阶段亮点
  challenges: string[];      // 阶段挑战
  yearBreakdown: YearBreakdown[];
}

export interface WuxingAnalysis {
  dayMasterElement: string;
  elementStrengths: Record<string, number>;
  shengKeRelations: string[];
  summary: string;
}

export interface TiaohouAnalysis {
  monthZhi: string;
  season: string;
  need: string;
  primaryYongshen: string;
  description: string;
}

export interface XingchongAnalysis {
  clashes: string[];
  combinations: string[];
  harms: string[];
  punishments: string[];
  summary: string;
}

export interface GejuAnalysis {
  patternName: string;
  category: string;
  description: string;
  implications: string;
  confidence: number;
}

export interface DayMasterReport {
  stem: string;
  element: string;
  polarity: string;
  nayin: string;
  /** B544：李虚中命书卷上日柱逐柱断语（verbatim 古籍原文，无则缺省） */
  lixuzhong?: { alias: string; text: string };
  personality: string;
  portrait: string;
  strengths: string[];
  weaknesses: string[];
  /** B1741：化气特格（转角进化/退化+座下自化，《三命通会》论十干化气 L403-405），无则缺省 */
  huaqiNotes?: string[];
}

export interface YongshenReport {
  wuxing: WuxingAnalysis;
  tiaohou: TiaohouAnalysis;
  xingchong: XingchongAnalysis;
  geju: GejuAnalysis;
  yongshen: string;
  xishen: string;
  jishen: string;
  reasoning: string;
  /** B3306：《三命通会》卷六源清流浊/源浊流清（命局结构面；无命中则缺省） */
  yuanQingLiuZhuo?: string[];
}

export interface LifeAnalysis {
  family: DimensionAnalysis;
  character: DimensionAnalysis;
  education: DimensionAnalysis;
  work: DimensionAnalysis;
  career: DimensionAnalysis;
  marriage: DimensionAnalysis;
  wealth: DimensionAnalysis;
  health: DimensionAnalysis;
}

export interface BaziStructureJudgment {
  shiShiDeLing: string;
  shiShiDeLingLevel: '得令' | '得生' | '失令' | '无气';
  qiangRuoWangShuaiBai: string;
  chaoGongFuJia: string;
  shunNiWangShuai: string;
}

export interface ComprehensiveBaziReport {
  dayMaster: DayMasterReport;
  yongshenAnalysis: YongshenReport;
  lifeAnalysis: LifeAnalysis;
  dayunPhases: DayunPhaseAnalysis[];
  structureJudgment: BaziStructureJudgment;
  gejuDayunImpacts: GejuDayunImpact[];
  annualReadings: AnnualReadingResult[];
}

// ═══════════════════════════════════════════
// 辅助函数
// ═══════════════════════════════════════════

function getPolarity(char: string): string {
  return YIN_YANG[char as keyof typeof YIN_YANG] || '';
}

// B737：CLASH 收敛单源 constants.ts（B717 逐位一致证后收口）
import { CLASH_MAP as CLASH_MAP_ZHI } from '../constants.ts';
// B739：LIU_HAI 收敛单源 constants.ts（B737 同构延伸）
import { LIU_HAI as HARM_MAP } from '../constants.ts';

function scoreToLevel(score: number): string {
  if (score >= 80) return '优秀';
  if (score >= 60) return '良好';
  if (score >= 40) return '一般';
  return '较差';
}

// ═══════════════════════════════════════════
// 一、日元分析
// ═══════════════════════════════════════════

/** 日干性格描述表（10天干 × 基础性格 200字+） */
const DAYMASTER_PERSONALITY: Record<string, string> = {
  '甲': '甲木为阳木，如参天大树，顶天立地，正直刚毅。甲木日主之人，性格刚正不阿，有领导才能和远大志向。如春之生木，蓬勃向上，充满生机与活力。为人仁慈宽厚，心怀恻隐，乐于助人。做事有主见，不轻易妥协，一旦认定目标便坚定不移地向前推进。然有时过于固执倔强，不善变通，容易在人际交往中显得生硬。甲木喜春天生发，得水滋润则根深叶茂；若生于秋冬则需火暖金制方成栋梁。甲木之人适合从事管理、教育、法律等需要原则性和领导力的行业。',
  '乙': '乙木为阴木，如花草藤蔓，柔韧多姿，委婉含蓄。乙木日主之人，性格温柔细腻，善于察言观色，有很强的适应能力和生存智慧。如春日花草，虽不如甲木之高大，却自有其婀娜之美。为人心思细密，善解人意，富有艺术天赋和审美能力。做事灵活变通，能屈能伸，不会正面硬刚而是以柔克刚。然有时过于多愁善感，优柔寡断，容易在关键时刻犹豫不决。乙木喜丙火暖局、癸水滋润，得水土相培方能花繁叶茂。乙木之人适合从事文艺、设计、咨询、心理等需要细腻感知的行业。',
  '丙': '丙火为阳火，如太阳普照，光辉灿烂，热情奔放。丙火日主之人，性格开朗豪迈，光明磊落，有极强的表现欲和感染力。如夏日骄阳，温暖万物，令人不敢直视。为人慷慨大方，乐善好施，有强烈的正义感和社会责任感。做事雷厉风行，充满激情，善于鼓舞人心。然有时过于急躁冲动，好面子喜排场，做事容易虎头蛇尾。丙火喜壬水既济方成水火交融之美，忌过旺无制则成火炎土燥。丙火之人适合从事政治、演艺、公关、能源等需要热情和影响力的行业。',
  '丁': '丁火为阴火，如灯烛之光，温暖内敛，细腻柔和。丁火日主之人，性格温文尔雅，心思缜密，有深刻的洞察力和分析能力。如夜之烛火，虽不如丙火之耀眼，却有其独特的温馨与智慧。为人内秀含蓄，重情重义，善于思考和研究。做事专注认真，有恒心和毅力，尤其擅长深度思考的工作。然有时过于敏感多疑，心思过重，容易钻牛角尖。丁火喜甲木引火回生，得木火通明方显其光辉。丁火之人适合从事科研、文学、医学、玄学等需要深度思考的行业。',
  '戊': '戊土为阳土，如大地山川，厚重稳固，包容万物。戊土日主之人，性格稳重踏实，诚实守信，有极强的责任感和承载力。如大地承载万物，默默付出而不求回报。为人宽厚包容，重信守诺，有很强的安全感和可靠度。做事脚踏实地，步步为营，有长远的规划和耐心。然有时过于保守固执，不善表达感情，容易给人沉闷呆板之感。戊土喜丙火暖局、癸水润泽，火土相生方显其厚重之德。戊土之人适合从事地产、金融、管理、农业等需要稳重和信任的行业。',
  '己': '己土为阴土，如田园沃土，温润细腻，滋养万物。己土日主之人，性格温和谦逊，细心周到，有很强的服务意识和奉献精神。如田园之土，虽不如戊土之雄伟，却自有其滋养之功。为人温良恭俭，善于照顾他人，有很强的同理心。做事细致入微，注重细节，善于在平凡中创造价值。然有时过于优柔寡断，缺乏魄力，容易在竞争中退让。己土喜丙火暖局、癸水滋润，得温润调和方显其养育之德。己土之人适合从事教育、护理、餐饮、园艺等需要耐心和服务的行业。',
  '庚': '庚金为阳金，如刀剑之锋，刚毅果决，锋芒毕露。庚金日主之人，性格刚强果断，有正义感和决断力。如秋之肃杀，斩钉截铁，不容含糊。为人讲义气，重朋友，有侠义之风。做事干脆利落，效率极高，善于在压力下发挥实力。然有时过于刚硬霸道，不善妥协，容易在人际中产生摩擦。庚金喜丁火锻炼方成利器，得水洗涤则更加锋芒。庚金之人适合从事军警、法律、外科医生、技术等需要果断和精确的行业。',
  '辛': '辛金为阴金，如珠玉首饰，精致优雅，内涵丰富。辛金日主之人，性格细腻敏感，追求完美，有很强的审美能力和鉴赏力。如精雕细琢之玉器，温润而有光泽。为人聪慧灵巧，心思缜密，善于发现细节之美。做事精益求精，有匠人精神，注重品质和内涵。然有时过于挑剔苛刻，吹毛求疵，容易因追求完美而错失良机。辛金喜壬水洗涤方显其光彩，得土相生则更加温润。辛金之人适合从事珠宝、艺术、金融分析、编辑等需要精细和品味的行业。',
  '壬': '壬水为阳水，如江河大海，气势磅礴，智慧深远。壬水日主之人，性格聪慧豁达，思维敏捷，有极强的洞察力和判断力。如大江大河，奔腾不息，包容百川。为人机智灵活，善于变通，有很强的学习能力和适应能力。做事有大局观，善于谋划，能够从宏观角度把握事物发展方向。然有时过于精明算计，好高骛远，做事容易三心二意难以坚持。壬水喜戊土堤防方成江河之象，得金相生则源远流长。壬水之人适合从事商贸、投资、策划、航海等需要智慧和远见的行业。',
  '癸': '癸水为阴水，如雨露甘霖，润物无声，灵巧多变。癸水日主之人，性格内敛含蓄，心思细腻，有很强的直觉和感知力。如春雨润物，虽不如壬水之汹涌，却有其独到的渗透之力。为人聪明内秀，善于观察和思考，有敏锐的第六感。做事细心周全，善于从微小细节捕捉关键信息。然有时过于内向保守，多疑善变，容易在犹豫中错失良机。癸水喜辛金发水源、丙火暖局，得金水相生方显其灵动之妙。癸水之人适合从事研究、心理、占卜、文秘等需要细心和洞察的行业。',
};

/** 日干人物画像表（300字+） */
const DAYMASTER_PORTRAIT: Record<string, string> = {
  '甲': '甲木日主之人，宛如一棵参天大树，根深干直，枝繁叶茂。其人体格多偏高挑或骨架分明，面容方正，眉目间自带一股刚毅之气。行走间步伐稳健有力，坐姿端正，举手投足间透露出一股领袖风范。在事业上，甲木人志向远大，有开创精神和领导魄力，适合担当重任，在团队中往往是主心骨般的存在。在感情中，甲木人忠诚可靠但略显木讷，不太善于表达浪漫，但会用行动证明自己的爱意。在健康方面，甲木主肝胆，需注意肝气郁结和筋骨损伤。甲木人的一生，如同大树之生长，需要阳光雨露的滋养，也需要风霜雨雪的磨砺，方能成为栋梁之材。其人生轨迹往往呈稳步上升之势，中年以后渐入佳境，晚年根基深厚，德高望重。',
  '乙': '乙木日主之人，恰似一株灵动的藤蔓或一株娇艳的花卉，柔韧中带着无限生机。其人体态多偏纤细柔美，五官精致，眼神灵活而富有感情。举手投足间有一种天然的优雅和韵味。在事业上，乙木人善于借力使力，有极强的适应力和生存智慧，能在各种环境中找到自己的生存空间。在感情中，乙木人温柔多情，善解人意，是极好的伴侣，但有时会过于依赖和患得患失。在健康方面，乙木主肝胆和神经系统，需注意情绪波动引起的肝气不舒和神经衰弱。乙木人的一生，如花草之生长，虽经历风雨却依然向阳而生，有着顽强的生命力。其人生轨迹往往波折中带着美丽，中年后找到自己攀附的大树，方能绽放最美的花朵。',
  '丙': '丙火日主之人，犹如一轮烈日当空，光芒万丈，热力四射。其人多体格健壮或气质阳光，面容红润，双目有神且炯炯放光。无论走到哪里都能成为人群中的焦点，自带光环效应。在事业上，丙火人有远大的理想和抱负，有强烈的表现欲和影响力，适合从事需要引领和感召的工作。在感情中，丙火人热情奔放，追求轰轰烈烈的爱情，但有时过于强势和急躁。在健康方面，丙火主心脏和小肠，需注意心血管系统和眼部健康。丙火人的一生，如同太阳之运行，朝升暮落，有辉煌灿烂之时，也需防过旺则焚。其人生轨迹往往前半生光芒四射，中年达到巅峰，晚年需学会收敛沉淀，方得圆满。',
  '丁': '丁火日主之人，好比一盏明灯或一簇温暖的炉火，光芒虽不耀眼却温暖人心。其人体态多偏中等或纤细，面容清秀，眼神深邃而富有智慧。气质内敛沉稳，有一种书卷气和知性美。在事业上，丁火人有深刻的思考能力和研究精神，适合从事需要深度分析和创新的工作。在感情中，丁火人内心热烈但表面含蓄，重情重义，对爱情有细腻的感受和深刻的理解。在健康方面，丁火主心脏和精神系统，需注意心血不足和失眠焦虑。丁火人的一生，如灯烛之燃烧，需要持续的燃料补给，方能长久发光。其人生轨迹往往呈厚积薄发之势，中年后学术或技艺渐入化境，晚年德高望重，桃李满天下。',
  '戊': '戊土日主之人，犹如一座巍峨的山岳或一片广袤的大地，沉稳厚重，承载万物。其人多体格敦实或骨架宽大，面容方圆，给人一种踏实可靠的感觉。气质沉稳大气，不怒自威，有长者之风。在事业上，戊土人有极强的责任心和执行力，适合从事管理、金融、地产等需要稳健经营的行业。在感情中，戊土人忠诚稳重，是家庭的顶梁柱，但有时过于不善表达和浪漫。在健康方面，戊土主脾胃，需注意消化系统疾病和肥胖问题。戊土人的一生，如大山之矗立，根基深厚，任凭风吹雨打而岿然不动。其人生轨迹往往呈稳步积累之势，不追求暴富而求长久稳健，中年后事业渐成规模，晚年家业兴旺，子孙满堂。',
  '己': '己土日主之人，好似一方肥沃的田园或一片温润的湿地，滋养万物，默默奉献。其人体态多偏匀称或略丰，面容和善，笑容温暖。气质亲切随和，有一种邻家大姐/大哥的亲和力。在事业上，己土人有极强的服务意识和奉献精神，适合从事教育、医疗、服务业等需要耐心和细心的工作。在感情中，己土人温柔体贴，善于照顾人，是非常好的生活伴侣。在健康方面，己土主脾脏和肌肉，需注意脾胃虚寒和湿气过重。己土人的一生，如田园之四季，春耕夏耘秋收冬藏，在平凡的劳作中创造不平凡的价值。其人生轨迹虽无大起大落，但每一步都走得扎实有力，晚年收获满满，儿孙绕膝。',
  '庚': '庚金日主之人，好比一柄锋利的宝剑或一块坚硬的钢铁，锋芒毕露，削铁如泥。其人多体格健壮或骨架棱角分明，面容刚毅，目光如电。气质凛冽威严，有一股不怒自威的霸气。在事业上，庚金人有果断的决策力和强大的执行力，适合从事需要魄力和精确度的工作。在感情中，庚金人重义气讲原则，对感情忠诚但有时过于强势。在健康方面，庚金主肺和大肠，需注意呼吸系统疾病和筋骨损伤。庚金人的一生，如宝剑之锻造，需经千锤百炼方能成器。其人生轨迹往往波折起伏较大，但每次挫折都是淬炼和升华，中年后如利刃出鞘，锋芒不可阻挡。',
  '辛': '辛金日主之人，宛如一块精心雕琢的美玉或一串精致的珠宝，温润细腻，光华内敛。其人多体态秀雅或面容精致，五官端正而富有韵味。气质高贵优雅，有一种不染尘埃的脱俗感。在事业上，辛金人有精益求精的工匠精神和敏锐的分析能力，适合从事需要细致和品味的工作。在感情中，辛金人感情丰富但含蓄内敛，追求精神层面的共鸣。在健康方面，辛金主肺和皮肤，需注意呼吸系统过敏和皮肤病。辛金人的一生，如美玉之雕琢，需要时间和耐心方能展现其内在的光华。其人生轨迹往往呈精雕细琢之势，不求速成但求完美，中年后声名渐起，晚年如传世之宝，受人敬仰。',
  '壬': '壬水日主之人，犹如一条奔涌的大河或一片浩瀚的海洋，气势恢宏，深不可测。其人多体格高大或气质洒脱，面容开阔，目光深远。行走间有一种行云流水般的从容和大气。在事业上，壬水人有宏观的战略眼光和灵活的应变能力，适合从事需要智慧和远见的工作。在感情中，壬水人浪漫多情但有时难以安定，追求灵魂深处的共鸣。在健康方面，壬水主肾和膀胱，需注意泌尿系统和水液代谢问题。壬水人的一生，如江河之奔流，有源头活水则滔滔不绝，无堤防约束则泛滥成灾。其人生轨迹往往波澜壮阔，有大起大落之象，但每次转折都是新的起点，晚年如大海纳百川，胸襟开阔。',
  '癸': '癸水日主之人，好似清晨的露珠或绵绵的细雨，灵动多变，润物无声。其人多体态纤细或面容清秀，眼神灵动而富有神秘感。气质内敛含蓄，有一种若即若离的神秘魅力。在事业上，癸水人有敏锐的直觉和缜密的思维能力，适合从事需要洞察力和研究精神的工作。在感情中，癸水人内心丰富但表达含蓄，需要对方有足够的耐心去理解。在健康方面，癸水主肾和生殖系统，需注意肾气不足和妇科/泌尿问题。癸水人的一生，如细雨之润物，看似平淡却影响深远。其人生轨迹往往呈渐进式发展，不追求一时的辉煌而注重长久的积累，中年后智慧渐开，晚年如智者般通透豁达。',
};

/** 日干优点 */
const DAYMASTER_STRENGTHS: Record<string, string[]> = {
  '甲': ['正直刚毅', '有领导力', '志向远大', '仁慈宽厚', '坚定不移'],
  '乙': ['柔韧适应', '善解人意', '艺术天赋', '灵活变通', '细腻体贴'],
  '丙': ['热情开朗', '光明磊落', '慷慨大方', '感染力强', '正义感强'],
  '丁': ['温文尔雅', '思维深邃', '专注认真', '内秀含蓄', '洞察力强'],
  '戊': ['稳重踏实', '诚实守信', '责任心强', '包容大度', '耐心坚韧'],
  '己': ['温和谦逊', '细心周到', '服务意识', '奉献精神', '善于照顾'],
  '庚': ['果断刚强', '讲义气', '执行力强', '正义凛然', '效率高'],
  '辛': ['精益求精', '聪慧灵巧', '审美出众', '心思缜密', '追求完美'],
  '壬': ['聪慧豁达', '思维敏捷', '大局观强', '善于谋划', '包容百川'],
  '癸': ['内敛含蓄', '直觉敏锐', '心思细腻', '观察入微', '善于研究'],
};

/** 日干缺点 */
const DAYMASTER_WEAKNESSES: Record<string, string[]> = {
  '甲': ['固执倔强', '不善变通', '过于刚直', '缺乏柔情', '不懂妥协'],
  '乙': ['优柔寡断', '多愁善感', '过于依赖', '缺乏主见', '容易退缩'],
  '丙': ['急躁冲动', '虎头蛇尾', '好面子', '过于强势', '不够细心'],
  '丁': ['敏感多疑', '过于内敛', '钻牛角尖', '心思过重', '不善交际'],
  '戊': ['保守固执', '不善表达', '过于沉闷', '缺乏浪漫', '变通不足'],
  '己': ['优柔寡断', '缺乏魄力', '过于忍让', '不够果断', '容易委屈'],
  '庚': ['过于刚硬', '不善妥协', '锋芒太露', '容易伤人', '缺乏耐心'],
  '辛': ['挑剔苛刻', '吹毛求疵', '过于敏感', '不易满足', '犹豫不决'],
  '壬': ['好高骛远', '三心二意', '过于精明', '难以安定', '不够踏实'],
  '癸': ['内向保守', '多疑善变', '过于含蓄', '表达不足', '容易犹豫'],
};

function generateDayMasterReport(chart: BaziChart, birthData?: any): DayMasterReport {
  const dayStem = chart.day.gan;
  const element = getElement(dayStem);
  const polarity = getPolarity(dayStem);
  const nayin = chart.day.nayin || NAYIN_MAP[chart.day.ganzhi] || '未知';
  const lz = getLixuzhongDingzhu(chart.day.ganzhi);
  // B1739 五合性情（《三命通会》论十干合 L367-380）：日干与月干五合时附性情句；
  // 死绝带煞/女命分支登记不实装（bazi_wuhe_xingqing.ts registeredExclusions）。
  const wuheXq = assessWuheXingqing(chart);
  const wuheNote = wuheXq
    ? `；与月干${wuheXq.pair.split('').reverse().join('')}相合为${wuheXq.name}，《三命通会》：「${wuheXq.reading}」`
    : '';
  // B1741 化气特格（转角进化/退化+座下自化）
  const hq = assessHuaqiSpecial(chart);
  const huaqiNotes: string[] = [];
  // B3214 人元司令分野月支 30 日表（命海卷六·天地干支暗藏总诀；节气版/碎片段登记不装）
  const siling = assessSilingFenye(chart);
  if (siling) {
    huaqiNotes.push(
      `月令${siling.monthZhi}支司令分野：月内第${siling.dayIntoMonth}日，司令${siling.commandGan}干` +
      `（${siling.segmentNote}，${siling.citation}：「${siling.quote}」）` +
      (siling.ocrNotes.length ? `〔OCR定谳：${siling.ocrNotes.join('；')}〕` : ''),
    );
  }
  if (hq.zhuanjiao) huaqiNotes.push(`${hq.zhuanjiao.type}：${hq.zhuanjiao.reading}`);
  if (hq.zuoxia) huaqiNotes.push(`日柱${hq.zuoxia.pillar}，${hq.zuoxia.reading}`);
  // B1742 六合三合入命总断
  const hj = assessHejuXingqing(chart);
  if (hj) huaqiNotes.push(`${hj.detail}，《三命通会》：「${hj.reading}」${hj.bonus ? `；${hj.bonus}` : ''}`);
  // B1744 三刑主客刑入注记（年为主月日时为客）
  const sx = assessSanxingZhuke(
    chart.year.zhi,
    [chart.month.zhi, chart.day.zhi, chart.hour.zhi],
  );
  if (sx.hit) huaqiNotes.push(sx.detail);
  // B2199 命海卷八（卷之七）子平诸格集解诗断·格诗注记（注记级不评分）
  for (const jsd of assessJuan7Shiduan({
    dayGan: chart.day.gan, dayZhi: chart.day.zhi,
    monthZhi: chart.month.zhi, hourGZ: chart.hour.ganzhi,
    yearGan: chart.year.gan, monthGan: chart.month.gan, hourGan: chart.hour.gan,
  })) {
    huaqiNotes.push(`【${jsd.ge}格】${jsd.detail}，命海卷七：「${jsd.quote}」`);
  }
  const juan7Sgb = assessShangguanBibi({
    dayGan: chart.day.gan, monthZhi: chart.month.zhi,
    yearGan: chart.year.gan, monthGan: chart.month.gan, hourGan: chart.hour.gan,
    yearZhi: chart.year.zhi, dayZhi: chart.day.zhi, hourZhi: chart.hour.zhi,
  });
  if (juan7Sgb) huaqiNotes.push(`【${juan7Sgb.ge}格】${juan7Sgb.detail}，命海卷七：「${juan7Sgb.quote}」`);
  const juan7Yr = assessYangrenShi({
    dayGan: chart.day.gan,
    yearZhi: chart.year.zhi, monthZhi: chart.month.zhi, dayZhi: chart.day.zhi, hourZhi: chart.hour.zhi,
    yearGan: chart.year.gan, monthGan: chart.month.gan, hourGan: chart.hour.gan,
  });
  if (juan7Yr) huaqiNotes.push(`【${juan7Yr.ge}格】${juan7Yr.detail}，命海卷七：「${juan7Yr.quote}」`);
  // B2197 命海卷六「论起息法/论起变法」起息柱·起变柱注记（注记级不评分）
  for (const qxb of assessQiXiQibian(chart.day, chart.hour)) {
    huaqiNotes.push(`起${qxb.kind}柱${qxb.gz}（自${qxb.fromGZ}，命海全编卷六）`);
  }
  // B1745 十干禄逐干变体（禄支×柱干组合断语）
  for (const lv of assessLuVariants(dayStem, [
    chart.year, chart.month, chart.day, chart.hour,
  ])) {
    huaqiNotes.push(`${lv.pillar}（${lv.reading}）`);
  }
  // B1746 禄格系列（食神合禄/干支合禄/互换贵禄/朝元禄）
  for (const lg of assessLuGe([
    `${chart.year.gan}${chart.year.zhi}`, `${chart.month.gan}${chart.month.zhi}`,
    `${chart.day.gan}${chart.day.zhi}`, `${chart.hour.gan}${chart.hour.zhi}`,
  ])) {
    huaqiNotes.push(lg.detail);
  }
  // B1748 驿马逐干乘变体+干支合马
  const maPillars = [chart.year, chart.month, chart.day, chart.hour];
  for (const mv of assessMaVariants(chart.year.zhi, maPillars)) {
    huaqiNotes.push(`${mv.pillar}（${mv.reading}）`);
  }
  const gm = assessGanzhiHeMa(chart.year.zhi, maPillars);
  if (gm) huaqiNotes.push(gm);
  // B1749 天乙贵人细分格（干夹贵神/夹贵逢六合）
  for (const tg of assessTianguixi(dayStem, maPillars)) {
    huaqiNotes.push(tg.detail);
  }
  // B1750 三奇（重逢贵/空奇无贵/太岁不带孤独）
  const sq = assessSanqi(maPillars);
  if (sq.hit) huaqiNotes.push(sq.detail);
  // B1751 月空+旌德+旌钺
  const jy = assessJingyue(chart.year.zhi, chart.month.zhi, maPillars);
  if (jy.combined) huaqiNotes.push(jy.combined);
  // B1752 文星贵+天印贵
  const wg = assessWengui(dayStem, chart.year.gan, maPillars);
  if (wg.detail) huaqiNotes.push(wg.detail);
  // B1753 学堂会食+官星学堂+真魁星
  const xt = assessXuetangVariants(dayStem, maPillars);
  if (xt.detail) huaqiNotes.push(xt.detail);
  // B1754 贵人夹印+文章印
  const zy = assessZhengyinVariants(`${chart.year.gan}${chart.year.zhi}`, maPillars);
  if (zy.detail) huaqiNotes.push(zy.detail);
  // B1755 德秀破冲克压复验+学堂财官组合
  const dxc = assessDexiuChongya(chart.month.zhi, dayStem, maPillars);
  if (dxc.hit) huaqiNotes.push(dxc.detail);
  // B1756 劫煞三格（聚宝/奏号/呈瑞）
  const js = assessJieshaGe(chart.year.gan, chart.year.zhi, dayStem, maPillars);
  if (js.detail) huaqiNotes.push(js.detail);
  // B1758 亡神选格（富藏/珪玉）+劫头见财鬼+旌旗英雄煞
  const ws = assessWangshenGe(chart.year.gan, chart.year.zhi, dayStem, maPillars);
  if (ws.detail) huaqiNotes.push(ws.detail);
  // B1759 论羊刃选格（刃头财/销镕+刃头鬼/持刃+连珠刃）
  const yr = assessYangrenGe(chart.year.gan, chart.year.zhi, maPillars);
  if (yr.detail) huaqiNotes.push(yr.detail);
  // B1761 空亡变体四条目（四大/五鬼/克害/破祖空亡）
  const kwv = assessKongwangVariants(chart.day.gan, chart.day.zhi, chart.year.gan, maPillars);
  if (kwv.detail) huaqiNotes.push(kwv.detail);
  // B1763 暗金的煞（吟呻/破碎/白衣）
  const aj = assessAnjinSha(chart.year.zhi, maPillars);
  if (aj.detail) huaqiNotes.push(aj.detail);
  // B1765 龙蛇混杂/猪犬侵凌（年支定向交互，重/轻分级）
  const lszq = assessLongsheZhuquan(chart.year.zhi, maPillars);
  if (lszq.detail) huaqiNotes.push(lszq.detail);
  // B1767 十恶大败（日禄入旬空十日柱）
  const siedb = assessShieDabai(chart.day.gan + chart.day.zhi);
  if (siedb.detail) huaqiNotes.push(siedb.detail);
  // B1769 字形杂犯（平头/悬针/曲脚等，≥3 重，中性注记）
  const zfx = assessZafanXing(maPillars);
  if (zfx.detail) huaqiNotes.push(zfx.detail);
  // B1771 水溺煞（丙子癸未癸丑+咸池羊刃，防象注记）
  const sn = assessShuiniSha(chart.day.gan + chart.day.zhi, maPillars);
  if (sn.detail) huaqiNotes.push(sn.detail);
  // B1773 宅墓煞（宅位/墓位受柱内冲破，防象注记）
  const zm = assessZhaiMuSha(chart.year.zhi, maPillars.map((p) => p.zhi));
  if (zm.detail) huaqiNotes.push(zm.detail);
  // B1785 倒插桃花（月日时同局咸池反朝年支，婚恋域中性注记）
  const dct = assessDaochaTaohua(chart.year.zhi, chart.month.zhi, chart.day.zhi, chart.hour.zhi);
  if (dct.detail) huaqiNotes.push(dct.detail);
  // B1787 回头破碎（酉/丑命日时见原注支，保守实装）+ 双辰煞（干支两位重犯）
  const htp = assessHuitouPohsui(chart.year.zhi, chart.day.zhi, chart.hour.zhi);
  if (htp.detail) huaqiNotes.push(htp.detail);
  const scs = assessShuangChenSha(maPillars.map((p) => ({ gan: p.gan, zhi: p.zhi })));
  if (scs.detail) huaqiNotes.push(scs.detail);
  // B1789 阴错阳差煞（十二错差日表，婚恋域中性注记）
  const ycy = assessYinCuoYangCha([
    { label: 'year', gan: chart.year.gan, zhi: chart.year.zhi },
    { label: 'month', gan: chart.month.gan, zhi: chart.month.zhi },
    { label: 'day', gan: chart.day.gan, zhi: chart.day.zhi },
    { label: 'hour', gan: chart.hour.gan, zhi: chart.hour.zhi },
  ]);
  if (ycy.detail) huaqiNotes.push(ycy.detail);
  // B1793 六日诗诀（卷四十干日诗：日柱坐支断语+原文明示贵时，中性注记）
  const lrsh = assessLiuriShiju(chart.day.gan, chart.day.zhi, chart.hour.gan + chart.hour.zhi);
  if (lrsh) {
    const hourTag = lrsh.hourHit ? '，时逢原注贵时' : '';
    huaqiNotes.push(`六${lrsh.dayGan}日坐${lrsh.dayZhi}：${lrsh.verdict}${hourTag}（《三命通会》卷四诗诀）`);
  }
  // B1797 月支得日干吉凶（卷四十二月支篇前五月，格局定性+贵时命中注记）
  const ygx = assessYueGan(chart.month.zhi, chart.day.gan, chart.hour.gan, chart.hour.zhi);
  if (ygx) {
    const hTag = ygx.hourHit ? '，时逢原注贵时' : '';
    huaqiNotes.push(`${ygx.yueZhi}月${ygx.dayGan}日主：${ygx.geju}，喜${ygx.like}；忌${ygx.avoid}${hTag}（《三命通会》十二月支得日干吉凶》）`);
  }

  // B1801 论木·时地分野（卷四「论五行时地分野」木命按月支见他柱五行断语；九州/阴晴判据不实装）
  const shidiPillars: PillarLite[] = [chart.year, chart.month, chart.day, chart.hour].map(p => ({ gan: p.gan, zhi: p.zhi }));
  const msd = assessMuShidi(shidiPillars, chart.day.gan);
  if (msd) {
    huaqiNotes.push(`木命${msd.yueZhi}月：${msd.verdict}（${msd.quote}——《三命通会》论木时地分野》）`);
  }
  // B1803 论火·时地分野（同口径：纯干支季节子集；九州/阴晴判据不实装）
  const hsd = assessHuoShidi(shidiPillars, chart.day.gan);
  if (hsd) {
    huaqiNotes.push(`火命${hsd.yueZhi}月：${hsd.verdict}（${hsd.quote}——《三命通会》论火时地分野》）`);
  }
  // B1805 论土/论金/论水·时地分野（同口径：纯干支季节子集；九州/阴晴/昼夜判据不实装）
  const tsd = assessTuShidi(shidiPillars, chart.day.gan);
  if (tsd) {
    huaqiNotes.push(`土命${tsd.yueZhi}月：${tsd.verdict}（${tsd.quote}——《三命通会》论土时地分野》）`);
  }
  const jsd = assessJinShidi(shidiPillars, chart.day.gan);
  if (jsd) {
    huaqiNotes.push(`金命${jsd.yueZhi}月：${jsd.verdict}（${jsd.quote}——《三命通会》论金时地分野》）`);
  }
  const ssd = assessShuiShidi(shidiPillars, chart.day.gan);
  if (ssd) {
    huaqiNotes.push(`水命${ssd.yueZhi}月：${ssd.verdict}（${ssd.quote}——《三命通会》论水时地分野》）`);
  }
  // B1807 论甲乙·十干四季用神（同口径：纯干支季节子集；趋干/曲直类象/行运吉凶不实装）
  const jys = assessJiaYiSiji(shidiPillars, chart.day.gan);
  if (jys) {
    huaqiNotes.push(`${jys.stem}木${jys.yueZhi}月：${jys.verdict}（${jys.quote}——《三命通会》论甲乙》）`);
  }
  // B1809 论丙丁·十干四季用神
  const bds = assessBingDingSiji(shidiPillars, chart.day.gan);
  if (bds) {
    huaqiNotes.push(`${bds.stem}火${bds.yueZhi}月：${bds.verdict}（${bds.quote}——《三命通会》论丙丁》）`);
  }
  // B1811 论戊己·十干四季用神
  const wjs = assessWuJiSiji(shidiPillars, chart.day.gan);
  if (wjs) {
    huaqiNotes.push(`${wjs.stem}土${wjs.yueZhi}月：${wjs.verdict}（${wjs.quote}——《三命通会》论戊己》）`);
  }
  // B1813 论庚辛·十干四季用神
  const gxs = assessGengXinSiji(shidiPillars, chart.day.gan);
  if (gxs) {
    huaqiNotes.push(`${gxs.stem}金${gxs.yueZhi}月：${gxs.verdict}（${gxs.quote}——《三命通会》论庚辛》）`);
  }
  // B1815 论壬癸·十干四季用神
  const rgs = assessRenGuiSiji(shidiPillars, chart.day.gan);
  if (rgs) {
    huaqiNotes.push(`${rgs.stem}水${rgs.yueZhi}月：${rgs.verdict}（${rgs.quote}——《三命通会》论壬癸》）`);
  }
  // B2323 渊海子平·论七杀（喜忌总纲+贪合忘杀+时上七杀+七日主杀）
  const qsNotes = assessLunQiSha(shidiPillars, chart.day.gan);
  for (const qn of qsNotes) {
    huaqiNotes.push(`【渊海子平·论七杀·${qn.verse}】${qn.verdict}（古籍原文：${qn.quote}）`);
  }
  // B2325 渊海子平·论劫财（败财/劫财/夺财）
  const jcNotes = assessLunJieCai(shidiPillars, chart.day.gan);
  for (const jn of jcNotes) {
    huaqiNotes.push(`【渊海子平·论劫财·${jn.verse}】${jn.verdict}（古籍原文：${jn.quote}）`);
  }
  // B2327 渊海子平·论疾病（五行伤病五判）
  const jbNotes = assessLunJiBing(shidiPillars, chart.day.gan);
  for (const jbn of jbNotes) {
    huaqiNotes.push(`【渊海子平·论疾病·${jbn.verse}】${jbn.verdict}（古籍原文：${jbn.quote}）`);
  }
  // B2329 渊海子平·论性情（中和/太过/不及）
  const xqNotes = assessLunXingQing(shidiPillars, chart.day.gan);
  for (const xn of xqNotes) {
    huaqiNotes.push(`【渊海子平·论性情·${xn.verse}】${xn.verdict}（古籍原文：${xn.quote}）`);
  }
  // B3031 十干体性论+二行诗（通会卷四 L981-1021，纯注记级不评分）
  const ttx = assessTiganTixing(chart.day.gan);
  if (ttx) {
    huaqiNotes.push(`【三命通会·十干体性】${ttx.tixing.verdict}（古籍原文：${ttx.tixing.bodyQuote}）`);
    if (ttx.tixing.caution) huaqiNotes.push(`【三命通会·十干体性·忌注记】${ttx.tixing.caution}`);
    huaqiNotes.push(`【三命通会·${ttx.poem.gong}二行诗】${ttx.poem.lines.join('，')}（通会卷四论十干坐支行运诗）`);
  }
  // B2331 渊海子平·看命入式（宫位总纲/身衰财旺/身旺财多/次看印綬）
  const rsNotes = assessKanMingRuShi(shidiPillars, chart.day.gan);
  for (const rn of rsNotes) {
    huaqiNotes.push(`【渊海子平·看命入式·${rn.verse}】${rn.verdict}（古籍原文：${rn.quote}）`);
  }
  // B2333 渊海子平·杂论口诀排比四句（彼剋我贵/我剋彼富/彼生我/我生彼）
  const zkNotes = assessZaKouJue(shidiPillars, chart.day.gan);
  for (const zn of zkNotes) {
    huaqiNotes.push(`【渊海子平·杂论口诀·${zn.verse}】${zn.verdict}（古籍原文：${zn.quote}）`);
  }
  // B2335 渊海子平·群兴论静态二判（当兴/中兴静态）
  const qxNotes = assessQunXing(shidiPillars, chart.day.gan);
  for (const qn of qxNotes) {
    huaqiNotes.push(`【渊海子平·群兴论·${qn.verse}】${qn.verdict}（古籍原文：${qn.quote}）`);
  }
  // B2337 渊海子平·宝法一二三诀映射（逢官看财/逢杀看印/逢印看官）
  const bfNotes = assessBaofa(shidiPillars, chart.day.gan);
  for (const bn of bfNotes) {
    huaqiNotes.push(`【渊海子平·宝法】${bn.verdict}（古籍原文：${bn.quote}）`);
  }
  // B2339 渊海子平·寸金搜髓论后半补充（三丘重见/四马交驰/比劫伤官旺/官星时旺）
  const cj2Notes = assessCunjinSousui2({ dayGan: chart.day.gan, pillars: shidiPillars });
  for (const c2 of cj2Notes) {
    huaqiNotes.push(`【渊海子平·寸金搜髓论·${c2.verse}】${c2.verdict}（古籍原文：${c2.quote}）`);
  }
  // B2341 渊海子平·子平举要歌（露官藏杀/露杀藏官/杀官俱露/贪合忘官杀/年上伤官）
  const zjNotes = assessZiPingJuYao(shidiPillars, chart.day.gan);
  for (const zj of zjNotes) {
    huaqiNotes.push(`【渊海子平·子平举要歌·${zj.verse}】${zj.verdict}（古籍原文：${zj.quote}）`);
  }
  // B2343 渊海子平·喜忌篇非外格 4 判（建禄会杀/印生忌财/时逢阳刃/官旺身弱）
  const xjNotes = assessXijiPianNotes(shidiPillars, chart.day.gan);
  for (const xj of xjNotes) {
    huaqiNotes.push(`【渊海子平·喜忌篇·${xj.verse}】${xj.verdict}（古籍原文：${xj.quote}）`);
  }
  // B2367 渊海子平·论食神位置关系 2 判（食杀隔位/食神近杀）
  for (const sw of assessShiShenWeiZhi(shidiPillars, chart.day.gan)) {
    huaqiNotes.push(`【渊海子平·论食神·${sw.verse}】${sw.verdict}`);
  }
  // B2369 渊海子平·论日刃 2 判（日刃三柱/怕冲阳刃）
  for (const rr of assessYuanhaiRiRen(shidiPillars, chart.day.gan)) {
    huaqiNotes.push(`【渊海子平·论日刃·${rr.verse}】${rr.verdict}`);
  }
  // B2371 渊海子平·论魁罡/论金神 3 判（魁罡见财官/魁罡被冲/金神带杀刃火局）
  for (const kg of assessYuanhaiKgJs(shidiPillars, chart.day.gan)) {
    huaqiNotes.push(`【渊海子平·${kg.verse}】${kg.verdict}`);
  }
  // B2373 渊海子平·论日贵/论日德 4 判（忌刑冲/忌空亡/忌官财/忌魁罡重见）
  for (const rg of assessYuanhaiRiGuiDe(shidiPillars, chart.day.gan)) {
    huaqiNotes.push(`【渊海子平·${rg.verse}】${rg.verdict}`);
  }
  // B2375 渊海子平·论官杀混杂 2 判（官纯/混杂）
  for (const hz of assessYuanhaiHunZa(shidiPillars, chart.day.gan)) {
    huaqiNotes.push(`【渊海子平·${hz.verse}】${hz.verdict}`);
  }
  // B2496 三命通会·论进交退伏（阎东叟四组：进=发迹亨快/交=庶事不谐/退=官资降黜/伏=所作留滞）
  for (const jj of assessJinJiaoTuiFu(shidiPillars)) {
    huaqiNotes.push(`【三命通会·进交退伏·${jj.kind}】${jj.ganzhi}：${jj.verdict}`);
  }
  // B2377 渊海子平·干支体象 6 判
  for (const tx of assessYuanhaiTiXiang(shidiPillars, chart.day.gan)) {
    huaqiNotes.push(`【渊海子平·${tx.verse}】${tx.verdict}`);
  }
  // B2379 渊海子平·干支体象·地支 6 判
  for (const ztx of assessYuanhaiZhiTiXiang(shidiPillars)) {
    huaqiNotes.push(`【渊海子平·${ztx.verse}】${ztx.verdict}`);
  }
  // B2381 渊海子平·六亲总篇 6 判
  for (const lq of assessYuanhaiLiuQin(shidiPillars)) {
    huaqiNotes.push(`【渊海子平·${lq.verse}】${lq.verdict}`);
  }
  // B2383 渊海子平·六亲各节 6 判
  for (const lq2 of assessYuanhaiLiuQin2(shidiPillars)) {
    huaqiNotes.push(`【渊海子平·${lq2.verse}】${lq2.verdict}`);
  }
  // B2385 神峰通考·纯杂有制（制伏型去留）3 判
  for (const cz of assessShenfengChunZa(shidiPillars)) {
    huaqiNotes.push(`【神峰通考·${cz.verse}】${cz.verdict}`);
  }
  // B2891 子平真诠·论四吉神能破格/四凶神能成格（L161-165 十神两两搭配域 8 判+总纲 2 判）
  for (const zj of assessZhenquanJiXiong(shidiPillars)) {
    huaqiNotes.push(`【子平真诠·${zj.verse}】${zj.verdict}（古籍原文：「${zj.quote}」——《子平真诠》论四吉神能破格/四凶神能成格）`);
  }
  // B2891 子平真诠·论用神纯杂（L122-124 月令藏干两神并透域）
  for (const zcz of assessZhenquanChunZa(shidiPillars)) {
    huaqiNotes.push(`【子平真诠·用神纯杂·${zcz.kind}】${zcz.pair}——${zcz.verdict}（古籍原文：「${zcz.quote}」——《子平真诠》论用神纯杂）`);
  }
  // B2895 子平真诠·论生克先后分吉凶（L166-172 同格同神柱序先后域 6 判）
  for (const zxh of assessZhenquanShengkeXianhou(shidiPillars)) {
    huaqiNotes.push(`【子平真诠·生克先后·${zxh.verse}】${zxh.verdict}（古籍原文：「${zxh.quote}」——《子平真诠》论生克先后分吉凶）`);
  }
  // B2897 子平真诠·论正官贵局命例域（L227-230 薛相公/杂气孤官/金状元/范太傅 4 判）
  for (const zgl of assessZhenquanGuanLiLi(shidiPillars)) {
    huaqiNotes.push(`【子平真诠·官格贵局·${zgl.verse}】${zgl.verdict}（古籍原文：「${zgl.quote}」——《子平真诠》论正官）`);
  }
  // B2899 子平真诠·论正官取运（L232-236 总纲守卫 4 判+型喜忌 5 判）
  for (const zqy of assessZhenquanGuanQuyun(shidiPillars)) {
    huaqiNotes.push(`【子平真诠·官格取运·${zqy.verse}】${zqy.verdict}（古籍原文：「${zqy.quote}」——《子平真诠》论正官取运）`);
  }
  // B2901 子平真诠·偏官取运（L300-305 煞用食制/印绶/用财/带官/用刃 5 域）
  for (const zsy of assessZhenquanShaQuyun(shidiPillars)) {
    huaqiNotes.push(`【子平真诠·煞格取运·${zsy.verse}】${zsy.verdict}（古籍原文：「${zsy.quote}」——《子平真诠》偏官取运）`);
  }
  // B2903 子平真诠·禄劫取运（L345-351 官印护/财生喜印/用财带伤食/用煞食制/合存/用伤食/官煞并出 7 域）
  for (const zlj of assessZhenquanLuJieQuyun(shidiPillars)) {
    huaqiNotes.push(`【子平真诠·禄劫取运·${zlj.verse}】${zlj.verdict}（古籍原文：「${zlj.quote}」——《子平真诠》禄劫取运）`);
  }
  // B2916 子平真诠·建禄月劫正文（L332-344 官三型/官伤合去/煞制伏/合煞存财/化劫财生/财带伤食/伤食泄秀/官煞竞出 9 域）
  for (const zlz of assessZhenquanLuJieZhengwen(shidiPillars)) {
    huaqiNotes.push(`【子平真诠·建禄月劫·${zlz.verse}】${zlz.verdict}（古籍原文：「${zlz.quote}」——《子平真诠》论建禄月劫）`);
  }
  // B2928 子平真诠·墓库刑冲（L150-160 杂气透干清用/土官冲不破/水财官冲累/出库投库谬/带库求冲谬 6 域）
  for (const zmk of assessZhenquanMuKuXingChong(shidiPillars)) {
    huaqiNotes.push(`【子平真诠·墓库刑冲·${zmk.verse}】${zmk.verdict}（古籍原文：「${zmk.quote}」——《子平真诠》论墓库刑冲之说）`);
  }
  // B2936 子平真诠·因败得成（L133-134 官印逢伤阻隔泄秀/煞刃逢食合官留煞 双例原局层）
  for (const zbc of assessZhenquanYinBaiDeCheng(shidiPillars)) {
    huaqiNotes.push(`【子平真诠·因败得成·${zbc.verse}】${zbc.verdict}（古籍原文：「${zbc.quote}」——《子平真诠》论用神格局高低）`);
  }
  // B2905 子平真诠·食神取运（L284-288 生财轻重/煞印/带煞/太旺带印/带印透财解 5 句 7 判）
  for (const zss of assessZhenquanShiShenQuyun(shidiPillars)) {
    huaqiNotes.push(`【子平真诠·食神取运·${zss.verse}】${zss.verdict}（古籍原文：「${zss.quote}」——《子平真诠》食神取运）`);
  }
  // B2907 子平真诠·杂格（L352-359 一方秀气/从化/倒冲/朝阳/合禄/弃命/井栏 7 格）
  for (const zzg of assessZhenquanZaGeQuyun(shidiPillars)) {
    huaqiNotes.push(`【子平真诠·杂格·${zzg.verse}】${zzg.verdict}（古籍原文：「${zzg.quote}」——《子平真诠》论杂格）`);
  }
  // B2909 子平真诠·财格贵局+取运（L241-255 旺生官/食生/佩印/食印/伤官/带煞/煞印 7 局+取运）
  for (const zcg of assessZhenquanCaiGeQuyun(shidiPillars)) {
    huaqiNotes.push(`【子平真诠·财格取运·${zcg.verse}】${zcg.verdict}（古籍原文：「${zcg.quote}」——《子平真诠》论财格）`);
  }
  // B2911 子平真诠·印格贵局+取运（L257-273 透官/带伤食/用伤食/用煞/煞带伤食/用财/官煞竞透 7 局+取运）
  for (const zyg of assessZhenquanYinGeQuyun(shidiPillars)) {
    huaqiNotes.push(`【子平真诠·印格取运·${zyg.verse}】${zyg.verdict}（古籍原文：「${zyg.quote}」——《子平真诠》论印格）`);
  }
  // B2913 子平真诠·阳刃格（L323-331 官煞制刃/伤食印护裁损留煞/化刃为印/用财/取运）
  for (const yrg of assessZhenquanYangRenGe(shidiPillars)) {
    huaqiNotes.push(`【子平真诠·阳刃格·${yrg.verse}】${yrg.verdict}（古籍原文：「${yrg.quote}」——《子平真诠》论阳刃）`);
  }
  // B2915 子平真诠·伤官格（L305-322 用财/化伤为财/财伤有情/佩印/兼用财印/煞印/用官/官煞并透+取运）
  for (const sgg of assessZhenquanShangGuanGe(shidiPillars)) {
    huaqiNotes.push(`【子平真诠·伤官格·${sgg.verse}】${sgg.verdict}（古籍原文：「${sgg.quote}」——《子平真诠》论伤官）`);
  }
  // B2387 渊海子平·论官星太过/论印綬 5 判
  for (const gy of assessYuanhaiGuanYin(shidiPillars)) {
    huaqiNotes.push(`【渊海子平·${gy.verse}】${gy.verdict}`);
  }
  // B2389 渊海子平·论倒食补判（杀食制被枭破）
  for (const ds of assessYuanhaiDaoShui(shidiPillars)) {
    huaqiNotes.push(`【渊海子平·${ds.verse}】${ds.verdict}`);
  }
  // B2391 渊海子平·论阳刃 2 判
  for (const yr of assessYuanhaiYangren(shidiPillars)) {
    huaqiNotes.push(`【渊海子平·${yr.verse}】${yr.verdict}`);
  }
  // B2393 渊海子平·论魁罡 2 判
  for (const kg of assessYuanhaiKuiGang(shidiPillars)) {
    huaqiNotes.push(`【渊海子平·${kg.verse}】${kg.verdict}`);
  }
  // B2395 渊海子平·论金神 2 判
  for (const js of assessYuanhaiJinShen(shidiPillars)) {
    huaqiNotes.push(`【渊海子平·${js.verse}】${js.verdict}`);
  }
  // B2397 渊海子平·论父 2 判
  for (const lf of assessYuanhaiLunFu(shidiPillars)) {
    huaqiNotes.push(`【渊海子平·${lf.verse}】${lf.verdict}`);
  }
  // B2399 渊海子平·论母 3 判
  for (const lm of assessYuanhaiLunMu(shidiPillars)) {
    huaqiNotes.push(`【渊海子平·${lm.verse}】${lm.verdict}`);
  }
  // B2401 渊海子平·论兄弟姐妹 4 判
  for (const xd of assessYuanhaiLunXiongDi(shidiPillars)) {
    huaqiNotes.push(`【渊海子平·${xd.verse}】${xd.verdict}`);
  }
  // B2403 渊海子平·论妻妾 6 判
  for (const qq of assessYuanhaiLunQiQie(shidiPillars)) {
    huaqiNotes.push(`【渊海子平·${qq.verse}】${qq.verdict}`);
  }
  // B2405 渊海子平·论子息 3 判
  for (const zx of assessYuanhaiLunZixi(shidiPillars)) {
    huaqiNotes.push(`【渊海子平·${zx.verse}】${zx.verdict}`);
  }
  // B2407 渊海子平·论小儿 4 判
  for (const xe of assessYuanhaiLunXiaoer(shidiPillars)) {
    huaqiNotes.push(`【渊海子平·${xe.verse}】${xe.verdict}`);
  }
  // B2409 渊海子平·孤鸾煞/阴错阳差 2 判
  for (const gl of assessYuanhaiGuLuan(shidiPillars)) {
    huaqiNotes.push(`【渊海子平·${gl.verse}】${gl.verdict}`);
  }
  // B2411 渊海子平·女命总断歌/滚浪桃花 3 判（非性别结构判）
  for (const ng of assessYuanhaiNvGe(shidiPillars)) {
    huaqiNotes.push(`【渊海子平·${ng.verse}】${ng.verdict}`);
  }
  // B2415 渊海子平·弃命从杀论通则 3 判
  for (const qs of assessYuanhaiQiShaTongze(shidiPillars)) {
    huaqiNotes.push(`【渊海子平·${qs.verse}】${qs.verdict}`);
  }
  // B2417 渊海子平·相心赋十神心性 6 判
  for (const xx of assessXiangxinFu(shidiPillars)) {
    huaqiNotes.push(`【渊海子平·${xx.verse}】${xx.verdict}`);
  }
  // B2419 渊海子平·造微论五行偏枯 5 判
  for (const zw of assessZaoweiLun(shidiPillars)) {
    huaqiNotes.push(`【渊海子平·造微论·${zw.verse}】${zw.verdict}`);
  }
  // B2421 渊海子平·爱憎赋 3 判
  for (const az of assessAizengFu(shidiPillars)) {
    huaqiNotes.push(`【渊海子平·爱憎赋·${az.verse}】${az.verdict}`);
  }
  // B2423 渊海子平·万金赋 2 判
  for (const wj of assessWajinFu(shidiPillars)) {
    huaqiNotes.push(`【渊海子平·万金赋·${wj.verse}】${wj.verdict}`);
  }
  // B2425 渊海子平·渊源集说 5 判
  for (const yy2 of assessYuanyuanJishuo(shidiPillars)) {
    huaqiNotes.push(`【渊海子平·渊源集说·${yy2.verse}】${yy2.verdict}`);
  }
  // B2427 渊海子平·论八字撮要法+五行太过段 6 判
  for (const cy of assessCuoyaoFa(shidiPillars)) {
    huaqiNotes.push(`【渊海子平·撮要法·${cy.verse}】${cy.verdict}`);
  }
  // B2429 渊海子平·论命细法 1 判
  for (const xf of assessMingXiFa(shidiPillars)) {
    huaqiNotes.push(`【渊海子平·命细法·${xf.verse}】${xf.verdict}`);
  }
  // B2431 渊海子平·人鑑论 4 判
  for (const rj of assessRenjianLun(shidiPillars)) {
    huaqiNotes.push(`【渊海子平·人鑑论·${rj.verse}】${rj.verdict}`);
  }
  // B2433 渊海子平·四言独步时杀根气 2 判
  for (const sy of assessSiyanduYuanhai(shidiPillars)) {
    huaqiNotes.push(`【渊海子平·四言独步·${sy.verse}】${sy.verdict}`);
  }
  // B2435 渊海子平·身弱论补装 2 判
  for (const sr of assessShenruoBu(shidiPillars)) {
    huaqiNotes.push(`【渊海子平·身弱论·${sr.verse}】${sr.verdict}`);
  }
  // B2437 渊海子平·五行生剋赋 7 判
  for (const sk of assessWuxingShengke(shidiPillars)) {
    huaqiNotes.push(`【渊海子平·五行生剋赋·${sk.verse}】${sk.verdict}`);
  }
  // B2441 渊海子平·百章论科甲歌 3 判
  for (const kj of assessKejiaGe(shidiPillars)) {
    huaqiNotes.push(`【渊海子平·论科甲歌·${kj.verse}】${kj.verdict}（语证：《渊海子平》${kj.quote}）`);
  }
  // B2443 渊海子平·珞琭子消息赋 6 判（身旺鬼绝/鬼旺身衰/小盈大亏/庚辛临甲乙/木困金乡/木盛仁昌金亏义寡）
  for (const xf of assessXiaoxiFu(shidiPillars)) {
    huaqiNotes.push(`【渊海子平·珞琭子消息赋】${xf.verdict}（语证：珞琭子消息赋「${xf.quote}」）`);
  }
  // B2365 渊海子平·喜忌篇续批（背禄喜财）
  for (const xj2 of assessXijiPian2(shidiPillars, chart.day.gan)) {
    huaqiNotes.push(`【渊海子平·喜忌篇·${xj2.verse}】${xj2.verdict}`);
  }
  // B2345 渊海子平·继善篇续编 5 判（禄马同乡/财官双美/假杀为权/乙妹妻庚/五行救应）
  const js6Notes = assessJishanPian6(shidiPillars, chart.day.gan);
  for (const js6 of js6Notes) {
    huaqiNotes.push(`【渊海子平·继善篇·${js6.verse}】${js6.verdict}（古籍原文：${js6.quote}）`);
  }
  // B3063 三命通会·继善篇批七（群龙无首/调元赞化/蛇持剑/透印得财官/木神水火既济）
  const js7 = assessJishanPian7(shidiPillars, chart.day.gan);
  for (const j7 of js7.hits) {
    huaqiNotes.push(`【三命通会·继善篇·${j7.rank}】${j7.verdict}（古籍原文：${j7.quote}）`);
  }
  // B2347 渊海子平·杂论口诀 8 判
  const zlNotes = assessZalunKoujue(shidiPillars, chart.day.gan);
  for (const zl of zlNotes) {
    huaqiNotes.push(`【渊海子平·杂论口诀·${zl.verse}】${zl.verdict}（古籍原文：${zl.quote}）`);
  }
  // B2353 渊海子平·寸金搜髓歌诀补漏
  const ss3Notes = assessSousui3(shidiPillars, chart.day.gan);
  for (const ss3 of ss3Notes) {
    huaqiNotes.push(`【渊海子平·寸金搜髓·${ss3.verse}】${ss3.verdict}（古籍原文：${ss3.quote}）`);
  }
  // B2355 渊海子平·详解定真论
  for (const dz of assessDingzhen(shidiPillars, chart.day.gan)) {
    huaqiNotes.push(`【渊海子平·定真论·${dz.verse}】${dz.verdict}（古籍原文：${dz.quote}）`);
  }
  // B2357 神峰通考·通明赋/天玄赋/幽玄赋/命例批注
  for (const sf of assessShenfengFu(shidiPillars, chart.day.gan)) {
    huaqiNotes.push(`【神峰通考·${sf.verse}】${sf.verdict}（古籍原文：${sf.quote}）`);
  }
  // B2351 渊海子平·宝法二杀藏官露
  const bf2Notes = assessBaofa2(shidiPillars, chart.day.gan);
  for (const bf2 of bf2Notes) {
    huaqiNotes.push(`【渊海子平·宝法·${bf2.verse}】${bf2.verdict}（古籍原文：${bf2.quote}）`);
  }
  // B2349 渊海子平·杂论口诀尾段 4 判
  const zl2Notes = assessZalunKoujue2(shidiPillars, chart.day.gan);
  for (const zl2 of zl2Notes) {
    huaqiNotes.push(`【渊海子平·杂论口诀·${zl2.verse}】${zl2.verdict}（古籍原文：${zl2.quote}）`);
  }
  // B2361 渊海子平·杂论口诀余段（时杀喜冲/重犯财官）
  for (const zk3 of assessZaKouJue3(shidiPillars, chart.day.gan)) {
    huaqiNotes.push(`【渊海子平·杂论口诀·${zk3.verse}】${zk3.verdict}`);
  }
  // B2271 兰台妙选格库最小接线（仅干支组合类格匹配；纳音柱对/泛判据格不参与，见 matchMiaoxuanGeju）
  const mxHits = matchMiaoxuanGeju(
    [`${chart.year.gan}${chart.year.zhi}`, `${chart.month.gan}${chart.month.zhi}`, `${chart.day.gan}${chart.day.zhi}`, `${chart.hour.gan}${chart.hour.zhi}`],
    chart.month.zhi,
  );
  for (const m of mxHits) huaqiNotes.push(`【兰台妙选·${m.name}格】${m.condition}${m.negative ? '（凶格）' : ''}${m.note ? `；${m.note}` : ''}`);

  // B1817 六庚日十二时断（卷八：庚日主×时柱段总纲/日柱细断；命例引证/诗诀局名/行运细节不实装）
  const gengShiduan = assessGengRishiduan(
    shidiPillars,
    chart.day.gan,
    chart.day.zhi,
    chart.hour.gan,
    chart.hour.zhi,
    chart.month.zhi,
  );
  if (gengShiduan) {
    const scope = gengShiduan.dayZhi === '*' ? '总纲' : `庚${gengShiduan.dayZhi}日`;
    huaqiNotes.push(`六庚日${gengShiduan.hourGanZhi}时·${scope}：${gengShiduan.verdict}（${gengShiduan.quote}——《三命通会》六庚日十二时断》）`);
  }

  // B1819 六辛日十二时断（卷八：辛日主×时柱，同庚日语义；命例/局名/行运细则诚实不实装）
  const xinShiduan = assessXinRishiduan(
    shidiPillars,
    chart.day.gan,
    chart.day.zhi,
    chart.hour.gan,
    chart.hour.zhi,
    chart.month.zhi,
  );
  if (xinShiduan) {
    const scope = xinShiduan.dayZhi === '*' ? '总纲' : `辛${xinShiduan.dayZhi}日`;
    huaqiNotes.push(`六辛日${xinShiduan.hourGanZhi}时·${scope}：${xinShiduan.verdict}（${xinShiduan.quote}——《三命通会》六辛日十二时断》）`);
  }

  // B1821 六壬日十二时断（卷八：壬日主×时柱，同庚/辛日语义；命例/局名/行运细则诚实不实装）
  const renShiduan = assessRenRishiduan(
    shidiPillars,
    chart.day.gan,
    chart.day.zhi,
    chart.hour.gan,
    chart.hour.zhi,
    chart.month.zhi,
  );
  if (renShiduan) {
    const scope = renShiduan.dayZhi === '*' ? '总纲' : `壬${renShiduan.dayZhi}日`;
    huaqiNotes.push(`六壬日${renShiduan.hourGanZhi}时·${scope}：${renShiduan.verdict}（${renShiduan.quote}——《三命通会》六壬日十二时断》）`);
  }

  // B1823 六癸日十二时断（卷八：癸日主×时柱，同庚/辛/壬日语义；命例/行运细则诚实不实装）
  const guiShiduan = assessGuiRishiduan(
    shidiPillars,
    chart.day.gan,
    chart.day.zhi,
    chart.hour.gan,
    chart.hour.zhi,
    chart.month.zhi,
  );
  if (guiShiduan) {
    const scope = guiShiduan.dayZhi === '*' ? '总纲' : `癸${guiShiduan.dayZhi}日`;
    huaqiNotes.push(`六癸日${guiShiduan.hourGanZhi}时·${scope}：${guiShiduan.verdict}（${guiShiduan.quote}——《三命通会》六癸日十二时断》）`);
  }

  // B1825 六甲日十二时断（《三命通会》卷七）
  const jiaShiduan = assessJiaRishiduan(
    shidiPillars,
    chart.day.gan,
    chart.day.zhi,
    chart.hour.gan,
    chart.hour.zhi,
    chart.month.zhi,
  );
  if (jiaShiduan) {
    const scope = jiaShiduan.dayZhi === '*' ? '总纲' : `甲${jiaShiduan.dayZhi}日`;
    huaqiNotes.push(`六甲日${jiaShiduan.hourGanZhi}时·${scope}：${jiaShiduan.verdict}（${jiaShiduan.quote}——《三命通会》六甲日十二时断》）`);
  }

  // B1827 六乙日十二时断（《三命通会》卷七）
  const yiShiduan = assessYiRishiduan(
    shidiPillars,
    chart.day.gan,
    chart.day.zhi,
    chart.hour.gan,
    chart.hour.zhi,
    chart.month.zhi,
  );
  if (yiShiduan) {
    const scope = yiShiduan.dayZhi === '*' ? '总纲' : `乙${yiShiduan.dayZhi}日`;
    huaqiNotes.push(`六乙日${yiShiduan.hourGanZhi}时·${scope}：${yiShiduan.verdict}（${yiShiduan.quote}——《三命通会》六乙日十二时断》）`);
  }
  // B1829 六丙日十二时断（语料：《三命通会》卷七六丙日戊子~己亥时断）
  const bingShiduan = assessBingRishiduan(
    shidiPillars,
    chart.day.gan,
    chart.day.zhi,
    chart.hour.gan,
    chart.hour.zhi,
    chart.month.zhi,
  );
  const dingShiduan = assessDingRishiduan(
    shidiPillars,
    chart.day.gan,
    chart.day.zhi,
    chart.hour.gan,
    chart.hour.zhi,
    chart.month.zhi,
  );
  const wuShiduan = assessWuRishiduan(
    shidiPillars,
    chart.day.gan,
    chart.day.zhi,
    chart.hour.gan,
    chart.hour.zhi,
    chart.month.zhi,
  );
  if (wuShiduan) {
    huaqiNotes.push(`【三命通会·六戊日${wuShiduan.hourGanZhi}时断】${wuShiduan.verdict}（古籍原文：${wuShiduan.quote}）`);
  }
  const jiShiduan = assessJiRishiduan(
    shidiPillars,
    chart.day.gan,
    chart.day.zhi,
    chart.hour.gan,
    chart.hour.zhi,
    chart.month.zhi,
  );
  if (jiShiduan) {
    huaqiNotes.push(`【三命通会·六己日${jiShiduan.hourGanZhi}时断】${jiShiduan.verdict}（古籍原文：${jiShiduan.quote}）`);
  }
  // B1837 论正官：主论总纲+21 小格（天福贵人/天元坐禄/水火既济…）
  const zhengGuan = assessZhengGuan(shidiPillars, chart.day.gan, chart.month.zhi);
  if (zhengGuan) {
    const zgName = zhengGuan.grid === '*' ? '正官格总论' : zhengGuan.grid;
    huaqiNotes.push(`【三命通会·论正官·${zgName}】${zhengGuan.verdict}（古籍原文：${zhengGuan.quote}）`);
  }
  // B1951 六神篇 14 条（正官佩印不如乘马/七煞用财岂宜得禄/印逢财而罢职/财逢印以迁官/食神孑立逢枭/羊刃重逢破局/争正官不可无伤/归七煞最嫌有制/官居煞地难守其官/煞在官乡岂能变煞/贪财坏印擢高科/遇比用财纒万贯/运到旺乡身反弱/财逢劫处祸犹轻）
  const liuShen = assessLiuShenPian(shidiPillars, chart.day.gan, chart.month.zhi);
  for (const ls of liuShen.hits) {
    huaqiNotes.push(`【三命通会·六神篇·${ls.rank}】${ls.verdict}（古籍原文：${ls.quote}）`);
  }
  // B1957 憎爱赋 6 条（富莫富于纯粹/贫莫贫于战争/贵莫贵于秀实/贱莫贱于反伤/日干旺而灾咎寡/财命衰而惆怅多）
  const zengAi = assessZengAiFu(shidiPillars, chart.day.gan, chart.month.zhi);
  for (const za of zengAi.hits) {
    huaqiNotes.push(`【三命通会·憎爱赋·${za.rank}】${za.verdict}（古籍原文：${za.quote}）`);
  }
  // B1959 憎爱赋性情篇（神煞触发：华盖孤虚/偏官刼刃/魁罡六合/壬癸谋畧/丙丁威猛/甲乙仁慈/庚辛果断）
  const zengAi2 = assessZengAiXingqing(shidiPillars, chart.day.gan, chart.month.zhi);
  for (const zq of zengAi2.hits) {
    huaqiNotes.push(`【三命通会·憎爱赋·性情篇·${zq.rank}】${zq.verdict}（古籍原文：${zq.quote}）`);
  }
  // B1961 憎爱赋格破篇（德神相扶/贵禄拱位/格局见破：伤格伤福/破局招祸）
  const zengAi3 = assessZengAiGepo(shidiPillars, chart.day.gan, chart.month.zhi);
  for (const gp of zengAi3.hits) {
    huaqiNotes.push(`【三命通会·憎爱赋·格破篇·${gp.rank}】${gp.verdict}（古籍原文：${gp.quote}）`);
  }
  // B1963 憎爱赋组合篇（煞局文高武显/冠带业大才竒/己未见甲子/壬辰见丁巳/壬子丙午/辛酉丙申）
  const zengAi4 = assessZengAiZuHe(shidiPillars, chart.day.gan, chart.month.zhi);
  for (const zh of zengAi4.hits) {
    huaqiNotes.push(`【三命通会·憎爱赋·组合篇·${zh.rank}】${zh.verdict}（古籍原文：${zh.quote}）`);
  }
  // B1965 憎爱赋运限篇（格局纯杂/身旺经霜/时亏年月无下稍/生时旺气晚福/四柱旺衰定根基）
  const zengAi5 = assessZengAiYunxian(shidiPillars, chart.day.gan, chart.month.zhi);
  for (const yx of zengAi5.hits) {
    huaqiNotes.push(`【三命通会·憎爱赋·运限篇·${yx.rank}】${yx.verdict}（古籍原文：${yx.quote}）`);
  }
  // B1967 憎爱赋通滞篇（有情者通/有令者吉/有冲者凶——日主与月令十干关系）
  const zengAi6 = assessZengAiTongzhi(shidiPillars, chart.day.gan, chart.month.zhi);
  for (const tz of zengAi6.hits) {
    huaqiNotes.push(`【三命通会·憎爱赋·通滞篇·${tz.rank}】${tz.verdict}（古籍原文：${tz.quote}）`);
  }
  // B1969 消息赋初批（源浊流清/根甘裔苦/根在苗先/实从花后——胎根月苗日花时实）
  const xiaoxi1 = assessXiaoXiGenyuan(shidiPillars, chart.day.gan, chart.month.zhi);
  for (const xx of xiaoxi1.hits) {
    huaqiNotes.push(`【三命通会·消息赋·${xx.rank}】${xx.verdict}（古籍原文：${xx.quote}）`);
  }
  // B1971 消息赋贵地批（向背定贫富：向禄/背禄/建禄不富——干禄十二支向背）
  const xiaoxi2 = assessXiaoXiGuidi(shidiPillars, chart.day.gan, chart.month.zhi);
  for (const gd of xiaoxi2.hits) {
    huaqiNotes.push(`【三命通会·消息赋·贵地篇·${gd.rank}】${gd.verdict}（古籍原文：${gd.quote}）`);
  }
  // B1973 消息赋十干贵地批（五行官禄旺地方位：水火金土四干歌诀）
  const xiaoxi3 = assessXiaoXiWuxingGui(shidiPillars, chart.day.gan, chart.month.zhi);
  for (const wg of xiaoxi3.hits) {
    huaqiNotes.push(`【三命通会·消息赋·十干贵地篇·${wg.rank}】${wg.verdict}（古籍原文：${wg.quote}）`);
  }
  // B1975 消息赋孤寡批（临官天马财库+八孤五墓——辰戌丑未孤寡五墓/四柱临官）
  const xiaoxi4 = assessXiaoXiGugua(shidiPillars, chart.day.gan, chart.month.zhi);
  for (const gg of xiaoxi4.hits) {
    huaqiNotes.push(`【三命通会·消息赋·孤寡篇·${gg.rank}】${gg.verdict}（古籍原文：${gg.quote}）`);
  }
  // B1977 明通赋开篇批（日干为主/月支提纲/向官旺入格局/吉神无伤）
  const mt1 = assessMingTongKaipian(shidiPillars, chart.day.gan, chart.month.zhi);
  for (const mk of mt1.hits) {
    huaqiNotes.push(`【三命通会·明通赋·开篇·${mk.rank}】${mk.verdict}（古籍原文：${mk.quote}）`);
  }
  // B1979 明通赋地支局批（四库局/四生局/四败局/吉凶混杂化恶崇善）
  const mt2 = assessMingTongDizhiJu(shidiPillars, chart.day.gan, chart.month.zhi);
  for (const mj of mt2.hits) {
    huaqiNotes.push(`【三命通会·明通赋·地支局篇·${mj.rank}】${mj.verdict}（古籍原文：${mj.quote}）`);
  }
  // B1981 明通赋得局朝元批（三合局+朝元/犯垣/破局/得先失后）
  const mt3 = assessMingTongChaoYuan(shidiPillars, chart.day.gan, chart.month.zhi);
  for (const my of mt3.hits) {
    huaqiNotes.push(`【三命通会·明通赋·朝元篇·${my.rank}】${my.verdict}（古籍原文：${my.quote}）`);
  }
  // B1983 明通赋格局篇批（神煞相绊/真官时遇/良马月乘/月印附日）
  const mt4 = assessMingTongGeJu(shidiPillars, chart.day.gan, chart.month.zhi);
  for (const mg of mt4.hits) {
    huaqiNotes.push(`【三命通会·明通赋·格局篇·${mg.rank}】${mg.verdict}（古籍原文：${mg.quote}）`);
  }
  // B1985 明通赋格局篇二批（日禄归时/月令七煞/时上偏财/建禄坐禄归禄）
  const mt5 = assessMingTongGeJu2(shidiPillars, chart.day.gan, chart.month.zhi);
  for (const mg2 of mt5.hits) {
    huaqiNotes.push(`【三命通会·明通赋·格局二篇·${mg2.rank}】${mg2.verdict}（古籍原文：${mg2.quote}）`);
  }
  // B1987 明通赋格局三篇批（三刃格/月令专制七煞/三财豹变/年见正禄/日坐真贵/月内偏财）
  const mt6 = assessMingTongGeJu3(shidiPillars, chart.day.gan, chart.month.zhi);
  for (const mg3 of mt6.hits) {
    huaqiNotes.push(`【三命通会·明通赋·格局三篇·${mg3.rank}】${mg3.verdict}（古籍原文：${mg3.quote}）`);
  }
  // B1989 明通赋格局四篇批（日下正马/身浅坐煞/独主临官/食神生旺/倒食本宫）
  const mt7 = assessMingTongGeJu4(shidiPillars, chart.day.gan, chart.month.zhi);
  for (const mg4 of mt7.hits) {
    huaqiNotes.push(`【三命通会·明通赋·格局四篇·${mg4.rank}】${mg4.verdict}（古籍原文：${mg4.quote}）`);
  }
  // B1991 明通赋格局五篇批（胞胎格/官煞混杂去留/天元无气/年本偏官）
  const mt8 = assessMingTongGeJu5(shidiPillars, chart.day.gan, chart.month.zhi);
  for (const mg5 of mt8.hits) {
    huaqiNotes.push(`【三命通会·明通赋·格局五篇·${mg5.rank}】${mg5.verdict}（古籍原文：${mg5.quote}）`);
  }
  // B1993 明通赋格局六篇批（岁德/羊刃喜煞/金神/杂气财官/伤官伤尽/天地制合煞）
  const mt9 = assessMingTongGeJu6(shidiPillars, chart.day.gan, chart.month.zhi);
  for (const mg6 of mt9.hits) {
    huaqiNotes.push(`【三命通会·明通赋·格局六篇·${mg6.rank}】${mg6.verdict}（古籍原文：${mg6.quote}）`);
  }
  // B1995 明通赋格局七篇批（阳德阴贵/天罡地魁）
  const mt10 = assessMingTongGeJu7(shidiPillars, chart.day.gan, chart.month.zhi);
  for (const mg7 of mt10.hits) {
    huaqiNotes.push(`【三命通会·明通赋·格局七篇·${mg7.rank}】${mg7.verdict}（古籍原文：${mg7.quote}）`);
  }
  // B1997 明通赋格局八篇批（官印相函/禄马同居/建禄三吉/去留舒配）
  const mt11 = assessMingTongGeJu8(shidiPillars, chart.day.gan, chart.month.zhi);
  for (const mg8 of mt11.hits) {
    huaqiNotes.push(`【三命通会·明通赋·格局八篇·${mg8.rank}】${mg8.verdict}（古籍原文：${mg8.quote}）`);
  }
  // B1999 明通赋格局九篇批（背禄逐马/食神怕枭/戊午转印/丙丑转财）
  const mt12 = assessMingTongGeJu9(shidiPillars, chart.day.gan, chart.month.zhi);
  for (const mg9 of mt12.hits) {
    huaqiNotes.push(`【三命通会·明通赋·格局九篇·${mg9.rank}】${mg9.verdict}（古籍原文：${mg9.quote}）`);
  }
  // B2001 明通赋格局十篇批（官坐刃头/贵压三刑/德盖七煞/花迎六合/孤寡带印）
  const mt13 = assessMingTongGeJu10(shidiPillars, chart.day.gan, chart.month.zhi);
  for (const mg10 of mt13.hits) {
    huaqiNotes.push(`【三命通会·明通赋·格局十篇·${mg10.rank}】${mg10.verdict}（古籍原文：${mg10.quote}）`);
  }
  // B2003 明通赋格局十一篇批（纯格四式/全印/全冲/衰受众枭/身弱用印）
  const mt14 = assessMingTongGeJu11(shidiPillars, chart.day.gan, chart.month.zhi);
  for (const mg11 of mt14.hits) {
    huaqiNotes.push(`【三命通会·明通赋·格局十一篇·${mg11.rank}】${mg11.verdict}（古籍原文：${mg11.quote}）`);
  }
  // B2005 明通赋格局十二篇批（六阴朝阳/刑合/壬骑龙背/合官合财）
  const mt15 = assessMingTongGeJu12(shidiPillars, chart.day.gan, chart.month.zhi);
  for (const mg12 of mt15.hits) {
    huaqiNotes.push(`【三命通会·明通赋·格局十二篇·${mg12.rank}】${mg12.verdict}（古籍原文：${mg12.quote}）`);
  }
  // B2007 明通赋格局十三篇批（禄马诸格：子遥巳/専食合禄/正冲/丑遥巳/倒冲）
  const mt16 = assessMingTongGeJu13(shidiPillars, chart.day.gan, chart.month.zhi);
  for (const mg13 of mt16.hits) {
    huaqiNotes.push(`【三命通会·明通赋·格局十三篇·${mg13.rank}】${mg13.verdict}（古籍原文：${mg13.quote}）`);
  }
  // B2009 明通赋格局十四篇批（専印合禄/正气柱/井栏乂）
  const mt17 = assessMingTongGeJu14(shidiPillars, chart.day.gan, chart.month.zhi);
  for (const mg14 of mt17.hits) {
    huaqiNotes.push(`【三命通会·明通赋·格局十四篇·${mg14.rank}】${mg14.verdict}（古籍原文：${mg14.quote}）`);
  }
  // B2011 明通赋格局十五篇批（化格真假/贪合忘官/四偏格/拱贵拱禄/官印暗合）
  const mt18 = assessMingTongGeJu15(shidiPillars, chart.day.gan, chart.month.zhi);
  for (const mg15 of mt18.hits) {
    huaqiNotes.push(`【三命通会·明通赋·格局十五篇·${mg15.rank}】${mg15.verdict}（古籍原文：${mg15.quote}）`);
  }
  // B2013 明通赋凶煞诸忌篇批（沐浴逢煞/阳关阴关/伤官见官/官煞混杂/官库冲开）
  const mt19 = assessMingTongXiongSha(shidiPillars, chart.day.gan, chart.month.zhi);
  for (const mx of mt19.hits) {
    huaqiNotes.push(`【三命通会·明通赋·凶煞诸忌·${mx.rank}】${mx.verdict}（古籍原文：${mx.quote}）`);
  }
  // B2015 继善篇批一（衰旺鬼官/时禄忌官/官印廊庙/非格非局）
  const js1 = assessJishanPian1(shidiPillars, chart.day.gan, chart.month.zhi);
  for (const jh of js1.hits) {
    huaqiNotes.push(`【三命通会·继善篇·${jh.rank}】${jh.verdict}（古籍原文：${jh.quote}）`);
  }
  // B2017 继善篇批二（小人君子吉凶互见/甲巳中正/丁壬淫讹/丙辛威权）
  const js2 = assessJishanPian2(shidiPillars, chart.day.gan, chart.month.zhi);
  for (const jh2 of js2.hits) {
    huaqiNotes.push(`【三命通会·继善篇·${jh2.rank}】${jh2.verdict}（古籍原文：${jh2.quote}）`);
  }
  // B2019 继善篇批三（巳亥损夀/庚寅遇丙/乙巳身衰/独水体全/金土还魂）
  const js3 = assessJishanPian3(shidiPillars, chart.day.gan, chart.month.zhi);
  for (const jh3 of js3.hits) {
    huaqiNotes.push(`【三命通会·继善篇·${jh3.rank}】${jh3.verdict}（古籍原文：${jh3.quote}）`);
  }
  // B2021 继善篇批四（木火通明/水归冬旺/木在春生/土临卯位/金木交争）
  const js4 = assessJishanPian4(shidiPillars, chart.day.gan, chart.month.zhi);
  for (const jh4 of js4.hits) {
    huaqiNotes.push(`【三命通会·继善篇·${jh4.rank}】${jh4.verdict}（古籍原文：${jh4.quote}）`);
  }
  // B2023 继善篇批五（水火交争/木漂/金埋/五行中和/煞刃单显双显）
  const js5 = assessJishanPian5(shidiPillars, chart.day.gan, chart.month.zhi);
  for (const jh5 of js5.hits) {
    huaqiNotes.push(`【三命通会·继善篇·${jh5.rank}】${jh5.verdict}（古籍原文：${jh5.quote}）`);
  }
  // B2025 元理赋批一（煞刃两停/煞重身柔/身旺煞轻/财煞印权/食先煞后）
  const yl1 = assessYuanliFu1(shidiPillars, chart.day.gan, chart.month.zhi);
  for (const yh1 of yl1.hits) {
    huaqiNotes.push(`【三命通会·元理赋·${yh1.rank}】${yh1.verdict}（古籍原文：${yh1.quote}）`);
  }
  // B2027 元理赋批二（酉卯午财煞/归禄相停/晦火无光/盗木困顿/炼金漂木）
  const yl2 = assessYuanliFu2(shidiPillars, chart.day.gan, chart.month.zhi);
  for (const yh2 of yl2.hits) {
    huaqiNotes.push(`【三命通会·元理赋·${yh2.rank}】${yh2.verdict}（古籍原文：${yh2.quote}）`);
  }
  // B2029 元理赋批三（土止水流/五行性气/遐龄偏枯/辰戌并冲/子卯相刑）
  const yl3 = assessYuanliFu3(shidiPillars, chart.day.gan, chart.month.zhi);
  for (const yh3 of yl3.hits) {
    huaqiNotes.push(`【三命通会·元理赋·${yh3.rank}】${yh3.verdict}（古籍原文：${yh3.quote}）`);
  }
  // B2031 元理赋批四（食神制煞逢枭/阳刃重婚伤官再嫁/背禄逐马/官煞去留/正官七煞对举）
  const yl4 = assessYuanliFu4(shidiPillars, chart.day.gan, chart.month.zhi);
  for (const yh4 of yl4.hits) {
    huaqiNotes.push(`【三命通会·元理赋·${yh4.rank}】${yh4.verdict}（古籍原文：${yh4.quote}）`);
  }
  // B2033 元理赋批五（伤官反见夫枭神丧子/煞显无制财伏暗生/三戌冲辰/干合支刑/四败局）
  const yl5 = assessYuanliFu5(shidiPillars, chart.day.gan, chart.month.zhi);
  for (const yh5 of yl5.hits) {
    huaqiNotes.push(`【三命通会·元理赋·${yh5.rank}】${yh5.verdict}（古籍原文：${yh5.quote}）`);
  }
  // B2035 元理赋批六（因财致祸因食生疾/日时卯酉戌亥/阴克阴阳克阳/得局归垣/枭神营运）
  const yl6 = assessYuanliFu6(shidiPillars, chart.day.gan, chart.month.zhi);
  for (const yh6 of yl6.hits) {
    huaqiNotes.push(`【三命通会·元理赋·${yh6.rank}】${yh6.verdict}（古籍原文：${yh6.quote}）`);
  }
  // B2037 元理赋批七（龙藏亥卯财官俱败/孤鸾聪明裸形沐浴/饕食嗜杯/归禄财/财印混杂）
  const yl7 = assessYuanliFu7(shidiPillars, chart.day.gan, chart.month.zhi);
  for (const yh7 of yl7.hits) {
    huaqiNotes.push(`【三命通会·元理赋·${yh7.rank}】${yh7.verdict}（古籍原文：${yh7.quote}）`);
  }
  // B2039 元理赋批八（活木死土/羊刃战岁/庚丙癸戊/从化禄旺/生地败地）
  const yl8 = assessYuanliFu8(shidiPillars, chart.day.gan, chart.month.zhi);
  for (const yh8 of yl8.hits) {
    huaqiNotes.push(`【三命通会·元理赋·${yh8.rank}】${yh8.verdict}（古籍原文：${yh8.quote}）`);
  }
  // B2041 元理赋批九（丁酉绝嗣财临煞位/八专同类/官星带刃/财印相资/伤官煞刃印扶）
  const yl9 = assessYuanliFu9(shidiPillars, chart.day.gan, chart.month.zhi);
  for (const yh9 of yl9.hits) {
    huaqiNotes.push(`【三命通会·元理赋·${yh9.rank}】${yh9.verdict}（古籍原文：${yh9.quote}）`);
  }
  // B2043 真宝赋批一（财资七煞/煞刃月令/印司令/时上偏财/趋艮趋干）
  const zb1 = assessZhenbao1(shidiPillars, chart.day.gan, chart.month.zhi);
  for (const zh1 of zb1.hits) {
    huaqiNotes.push(`【三命通会·真宝赋·${zh1.rank}】${zh1.verdict}（古籍原文：${zh1.quote}）`);
  }
  // B2045 真宝赋批二（岁德扶干/二德配官/财星德秀/顽石产玉/伤官煞刃印）
  const zb2 = assessZhenbao2(shidiPillars, chart.day.gan, chart.month.zhi);
  for (const zh2 of zb2.hits) {
    huaqiNotes.push(`【三命通会·真宝赋·${zh2.rank}】${zh2.verdict}（古籍原文：${zh2.quote}）`);
  }
  // B2047 真宝赋批三（朝阳带印/鼠贵食印/遥巳财印/禄逢财印/金水被伤）
  const zb3 = assessZhenbao3(shidiPillars, chart.day.gan, chart.month.zhi);
  for (const zh3 of zb3.hits) {
    huaqiNotes.push(`【三命通会·真宝赋·${zh3.rank}】${zh3.verdict}（古籍原文：${zh3.quote}）`);
  }
  // B2049 真宝赋批四（木火气散/云龙风虎/飞禄资印/庚坐煞印/虎啸风生）
  const zb4 = assessZhenbao4(shidiPillars, chart.day.gan, chart.month.zhi);
  for (const zh4 of zb4.hits) {
    huaqiNotes.push(`【三命通会·真宝赋·${zh4.rank}】${zh4.verdict}（古籍原文：${zh4.quote}）`);
  }
  // B2051 真宝赋批五（一气顺食/青赤相投/伤官透官隐/天地交感/金白水清长生）
  const zb5 = assessZhenbao5(shidiPillars, chart.day.gan, chart.month.zhi);
  for (const zh5 of zb5.hits) {
    huaqiNotes.push(`【三命通会·真宝赋·${zh5.rank}】${zh5.verdict}（古籍原文：${zh5.quote}）`);
  }
  // B2053 真宝赋批六（财资七煞/金神带煞/岁德逢财/月煞印时伤官/丙时入亥）
  const zb6 = assessZhenbao6(shidiPillars, chart.day.gan, chart.month.zhi);
  for (const zh6 of zb6.hits) {
    huaqiNotes.push(`【三命通会·真宝赋·${zh6.rank}】${zh6.verdict}（古籍原文：${zh6.quote}）`);
  }
  // B2055 真宝赋批七（时上三奇/坤坎卦/时离岁巽/食神带刃二式）
  const zb7 = assessZhenbao7(shidiPillars, chart.day.gan, chart.month.zhi);
  for (const zh7 of zb7.hits) {
    huaqiNotes.push(`【三命通会·真宝赋·${zh7.rank}】${zh7.verdict}（古籍原文：${zh7.quote}）`);
  }
  // B2057 真宝赋批八（煞刃长生/刼带印资官/财生煞助印/煞刃两露/正官归禄）
  const zb8 = assessZhenbao8(shidiPillars, chart.day.gan, chart.month.zhi);
  for (const zh8 of zb8.hits) {
    huaqiNotes.push(`【三命通会·真宝赋·${zh8.rank}】${zh8.verdict}（古籍原文：${zh8.quote}）`);
  }
  // B2059 真宝赋批九（土重厚载/木盛土厚/土居坤艮/刃禄透财/财星坐煞）
  const zb9 = assessZhenbao9(shidiPillars, chart.day.gan, chart.month.zhi);
  for (const zh9 of zb9.hits) {
    huaqiNotes.push(`【三命通会·真宝赋·${zh9.rank}】${zh9.verdict}（古籍原文：${zh9.quote}）`);
  }
  // B2061 金声玉振赋批一（鸳鸯比翼/蝴蝶双飞/采精金/既济格/三正三偏）
  const jsv1 = assessJinsheng1(shidiPillars, chart.day.gan, chart.month.zhi);
  for (const jh1 of jsv1.hits) {
    huaqiNotes.push(`【三命通会·金声玉振赋·${jh1.rank}】${jh1.verdict}（古籍原文：${jh1.quote}）`);
  }
  // B2063 金声玉振赋批二（四柱归禄/木衰火旺/水冷金寒/甲春乙秋/丙卯难印）
  const jsv2 = assessJinsheng2(shidiPillars, chart.day.gan, chart.month.zhi);
  for (const jh2 of jsv2.hits) {
    huaqiNotes.push(`【三命通会·金声玉振赋·${jh2.rank}】${jh2.verdict}（古籍原文：${jh2.quote}）`);
  }
  // B2065 金声玉振赋批三（三奇伏歳/三奇时位/丙申子戊贵/辛羊兔乙富/戊寅喜财）
  const jsv3 = assessJinsheng3(shidiPillars, chart.day.gan, chart.month.zhi);
  for (const jh3 of jsv3.hits) {
    huaqiNotes.push(`【三命通会·金声玉振赋·${jh3.rank}】${jh3.verdict}（古籍原文：${jh3.quote}）`);
  }
  // B2067 金声玉振赋批四（三刑失合/空亡损妻/隔角兄弟/壬龙带刃/庚戌火煆/满路异香）
  const jsv4 = assessJinsheng4(shidiPillars, chart.day.gan, chart.month.zhi);
  for (const jh4 of jsv4.hits) {
    huaqiNotes.push(`【三命通会·金声玉振赋·${jh4.rank}】${jh4.verdict}（古籍原文：${jh4.quote}）`);
  }
  // B2069 金声玉振赋批五收官（一旬和气/归禄爱财/官令财优/从革三奇/曲直印绶）
  const jsv5 = assessJinsheng5(shidiPillars, chart.day.gan, chart.month.zhi);
  for (const jh5 of jsv5.hits) {
    huaqiNotes.push(`【三命通会·金声玉振赋·${jh5.rank}】${jh5.verdict}（古籍原文：${jh5.quote}）`);
  }
  // B3065 金声玉振赋批六收官（壬坐煞清/偏财食官/用神入墓/六害辜恩/地天泰/云雷屯）
  const jsv6 = assessJinsheng6(shidiPillars, chart.day.gan);
  for (const jh6 of jsv6.hits) {
    huaqiNotes.push(`【三命通会·金声玉振赋·${jh6.rank}】${jh6.verdict}（古籍原文：${jh6.quote}）`);
  }
  // B2071 金鼎神秘赋批一（禄马同乡/刚金遇火/旺火得水/勾陈得位/玄武当权）
  const jdv1 = assessJinding1(shidiPillars, chart.day.gan, chart.month.zhi);
  for (const jd1 of jdv1.hits) {
    huaqiNotes.push(`【三命通会·金鼎神秘赋·${jd1.rank}】${jd1.verdict}（古籍原文：${jd1.quote}）`);
  }
  // B2073 金鼎神秘赋批二（火秀离宫/水德坎位/纯阳空门/年月空亡/日时空亡）
  const jdv2 = assessJinding2(shidiPillars, chart.day.gan, chart.month.zhi);
  for (const jd2 of jdv2.hits) {
    huaqiNotes.push(`【三命通会·金鼎神秘赋·${jd2.rank}】${jd2.verdict}（古籍原文：${jd2.quote}）`);
  }
  // B2075 金鼎神秘赋批三（孤寡卯酉/子午死墓/嫌忌双冲/子午双包/干支一气/贵人得地）
  const jdv3 = assessJinding3(shidiPillars, chart.day.gan, chart.month.zhi);
  for (const jd3 of jdv3.hits) {
    huaqiNotes.push(`【三命通会·金鼎神秘赋·${jd3.rank}】${jd3.verdict}（古籍原文：${jd3.quote}）`);
  }
  // B2077 金鼎神秘赋批四（宅墓受煞/时落天中/合逢干头/日临絶位/刑尅互见/辰戌相加）
  const jdv4 = assessJinding4(shidiPillars, chart.day.gan, chart.month.zhi);
  for (const jd4 of jdv4.hits) {
    huaqiNotes.push(`【三命通会·金鼎神秘赋·${jd4.rank}】${jd4.verdict}（古籍原文：${jd4.quote}）`);
  }
  // B2079 金鼎神秘赋批五（年中无气/月内逢空/时在墓中/合地秀得天生/五行无气）
  const jdv5 = assessJinding5(shidiPillars, chart.day.gan, chart.month.zhi);
  for (const jd5 of jdv5.hits) {
    huaqiNotes.push(`【三命通会·金鼎神秘赋·${jd5.rank}】${jd5.verdict}（古籍原文：${jd5.quote}）`);
  }
  // B2081 金鼎神秘赋批六（阴阳纯一/支干刑害/用神休囚/秀气浅薄/驿马冲击）
  const jdv6 = assessJinding6(shidiPillars, chart.day.gan, chart.month.zhi);
  for (const jd6 of jdv6.hits) {
    huaqiNotes.push(`【三命通会·金鼎神秘赋·${jd6.rank}】${jd6.verdict}（古籍原文：${jd6.quote}）`);
  }
  // B2083 金鼎神秘赋批七（金水闲慢/魁罡重犯/酉戌重逢/纯阳独尅）
  const jdv7 = assessJinding7(shidiPillars, chart.day.gan, chart.month.zhi);
  for (const jd7 of jdv7.hits) {
    huaqiNotes.push(`【三命通会·金鼎神秘赋·${jd7.rank}】${jd7.verdict}（古籍原文：${jd7.quote}）`);
  }
  // B2085 金鼎神秘赋批八（满盘印绶/年月并伤/年时并伤/破命破月破日破时）
  const jdv8 = assessJinding8(shidiPillars, chart.day.gan, chart.month.zhi);
  for (const jd8 of jdv8.hits) {
    huaqiNotes.push(`【三命通会·金鼎神秘赋·${jd8.rank}】${jd8.verdict}（古籍原文：${jd8.quote}）`);
  }
  // B2087 金鼎神秘赋批九（暗中得贵/正官正印贵位/禄马朝元）
  const jdv9 = assessJinding9(shidiPillars, chart.day.gan, chart.month.zhi);
  for (const jd9 of jdv9.hits) {
    huaqiNotes.push(`【三命通会·金鼎神秘赋·${jd9.rank}】${jd9.verdict}（古籍原文：${jd9.quote}）`);
  }
  // B2089 金鼎神秘赋批十（财命有气/向禄财丰/身旺财化官/身衰财贫）
  const jdv10 = assessJinding10(shidiPillars, chart.day.gan, chart.month.zhi);
  for (const jd10 of jdv10.hits) {
    huaqiNotes.push(`【三命通会·金鼎神秘赋·${jd10.rank}】${jd10.verdict}（古籍原文：${jd10.quote}）`);
  }
  // B2091 金鼎神秘赋批十一（尅刑冲击/倒食逢财/财印相刑/秀中带鬼/重会悬针）
  const jdv11 = assessJinding11(shidiPillars, chart.day.gan, chart.month.zhi);
  for (const jd11 of jdv11.hits) {
    huaqiNotes.push(`【三命通会·金鼎神秘赋·${jd11.rank}】${jd11.verdict}（古籍原文：${jd11.quote}）`);
  }
  // B2093 金鼎神秘赋批十二（局中煞重/主本破伤/羊刃贵助/悬针煞扶）
  const jdv12 = assessJinding12(shidiPillars, chart.day.gan, chart.month.zhi);
  for (const jd12 of jdv12.hits) {
    huaqiNotes.push(`【三命通会·金鼎神秘赋·${jd12.rank}】${jd12.verdict}（古籍原文：${jd12.quote}）`);
  }
  // B2095 金鼎神秘赋批十三（日时冲马/马前劫财/偏财坐马/木浮坎宫）
  const jdv13 = assessJinding13(shidiPillars, chart.day.gan, chart.month.zhi);
  for (const jd13 of jdv13.hits) {
    huaqiNotes.push(`【三命通会·金鼎神秘赋·${jd13.rank}】${jd13.verdict}（古籍原文：${jd13.quote}）`);
  }
  // B2097 金鼎神秘赋批十四（德秀犯刑冲/学堂空亡/化而不成/华盖叠逢）
  const jdv14 = assessJinding14(shidiPillars, chart.day.gan, chart.month.zhi);
  for (const jd14 of jdv14.hits) {
    huaqiNotes.push(`【三命通会·金鼎神秘赋·${jd14.rank}】${jd14.verdict}（古籍原文：${jd14.quote}）`);
  }
  // B2099 金鼎神秘赋批十五（十干死墓/年月孤寡/空亡华盖/火盛水多）
  const jdv15 = assessJinding15(shidiPillars, chart.day.gan);
  for (const jd15 of jdv15.hits) {
    huaqiNotes.push(`【三命通会·金鼎神秘赋·${jd15.rank}】${jd15.verdict}（古籍原文：${jd15.quote}）`);
  }
  // B2101 金鼎神秘赋批十六（华盖夹贵/咸池/羊刃/三合辰戌时）
  const jdv16 = assessJinding16(shidiPillars, chart.day.gan);
  for (const jd16 of jdv16.hits) {
    huaqiNotes.push(`【三命通会·金鼎神秘赋·${jd16.rank}】${jd16.verdict}（古籍原文：${jd16.quote}）`);
  }
  // B2103 金鼎神秘赋批十七（先贫后富/日时生旺/月令储财/先富后贫/日时空破）
  const jdv17 = assessJinding17(shidiPillars, chart.day.gan);
  for (const jd17 of jdv17.hits) {
    huaqiNotes.push(`【三命通会·金鼎神秘赋·${jd17.rank}】${jd17.verdict}（古籍原文：${jd17.quote}）`);
  }
  // B2105 金鼎神秘赋批十八（财露虚浮/身旺印助/身弱财多/抛乡去井）
  const jdv18 = assessJinding18(shidiPillars, chart.day.gan);
  for (const jd18 of jdv18.hits) {
    huaqiNotes.push(`【三命通会·金鼎神秘赋·${jd18.rank}】${jd18.verdict}（古籍原文：${jd18.quote}）`);
  }
  // B2107 金鼎神秘赋批十九（昆仲必多/昆仲雕零——五行旺方支）
  const jdv19 = assessJinding19(shidiPillars, chart.day.gan);
  for (const jd19 of jdv19.hits) {
    huaqiNotes.push(`【三命通会·金鼎神秘赋·${jd19.rank}】${jd19.verdict}（古籍原文：${jd19.quote}）`);
  }
  // B2109 金鼎神秘赋批二十（逐干细表妻妾断：戊癸/甲巳/丙辛/庚乙/壬丁）
  const jdv20 = assessJinding20(shidiPillars, chart.day.gan);
  for (const jd20 of jdv20.hits) {
    huaqiNotes.push(`【三命通会·金鼎神秘赋·${jd20.rank}】${jd20.verdict}（古籍原文：${jd20.quote}）`);
  }
  // B2111 金鼎神秘赋批二十一（子嗣段五行克应：金离/火坎/时生/官财/衰絶/空亡）
  const jdv21 = assessJinding21(shidiPillars, chart.day.gan);
  for (const jd21 of jdv21.hits) {
    huaqiNotes.push(`【三命通会·金鼎神秘赋·${jd21.rank}】${jd21.verdict}（古籍原文：${jd21.quote}）`);
  }
  // B2113 金鼎神秘赋批二十二（女命段：木蛇金鸡/土夫木婚/孤鸾八专/日时阴干合多；调用域无 gender，verdict 已标注女命域）
  const jdv22 = assessJinding22(shidiPillars, chart.day.gan);
  for (const jd22 of jdv22.hits) {
    huaqiNotes.push(`【三命通会·金鼎神秘赋·${jd22.rank}】${jd22.verdict}（古籍原文：${jd22.quote}）`);
  }
  // B2115 金鼎神秘赋批二十三（入赘段：金寅卯/木丑未/魁罡华盖/丑未寡宿）
  const jdv23 = assessJinding23(shidiPillars, chart.day.gan);
  for (const jd23 of jdv23.hits) {
    huaqiNotes.push(`【三命通会·金鼎神秘赋·${jd23.rank}】${jd23.verdict}（古籍原文：${jd23.quote}）`);
  }
  // B2117 元机赋批一（年冲月令/日时对冲/日通月气/金神制伏）
  const yjv1 = assessYuanji1(shidiPillars, chart.day.gan);
  for (const yj1 of yjv1.hits) {
    huaqiNotes.push(`【三命通会·元机赋·${yj1.rank}】${yj1.verdict}（古籍原文：${yj1.quote}）`);
  }
  // B2119 元机赋批二（逐干四时：甲乙秋/丙丁冬/戊己春/庚辛夏/壬癸土旺）
  const yjv2 = assessYuanji2(shidiPillars, chart.day.gan);
  for (const yj2 of yjv2.hits) {
    huaqiNotes.push(`【三命通会·元机赋·${yj2.rank}】${yj2.verdict}（古籍原文：${yj2.quote}）`);
  }
  // B3066 元机赋批三收官（金生申酉/木多得土——B2117/B2119/B2303 后真缺口）
  const yjv3 = assessYuanji3(shidiPillars, chart.day.gan);
  for (const yj3 of yjv3.hits) {
    huaqiNotes.push(`【三命通会·元机赋·${yj3.rank}】${yj3.verdict}（古籍原文：${yj3.quote}）`);
  }
  // B2121 络绎赋批一（六亲结构：后煞克年/前煞克后/马入妻宫/禄入妻宫/印临子位/枭居祖位）
  const lyv1 = assessLuoyi1(shidiPillars, chart.day.gan);
  for (const ly1 of lyv1.hits) {
    huaqiNotes.push(`【三命通会·络绎赋·${ly1.rank}】${ly1.verdict}（古籍原文：${ly1.quote}）`);
  }
  // B2123 络绎赋批二（财官印链/伤财煞链/煞官混逢/财禄坐马/马落空亡/一气为根/两干不杂）
  const lyv2 = assessLuoyi2(shidiPillars, chart.day.gan);
  for (const ly2 of lyv2.hits) {
    huaqiNotes.push(`【三命通会·络绎赋·${ly2.rank}】${ly2.verdict}（古籍原文：${ly2.quote}）`);
  }
  // B2125 金玉赋批一（年伤日主/时克日辰/日克年兮/寅申巳亥叠犯/子午卯酉重逢/木秀火明/水深土厚）
  const jyv1 = assessJinyu1(shidiPillars, chart.day.gan);
  for (const jy1 of jyv1.hits) {
    huaqiNotes.push(`【三命通会·金玉赋·${jy1.rank}】${jy1.verdict}（古籍原文：${jy1.quote}）`);
  }
  // B2127 金玉赋批二（辛逢乙木/丙逢辛金/食神得地/羊刃夺财/印绶被伤/财星入墓）
  const jyv2 = assessJinyu2(shidiPillars, chart.day.gan);
  for (const jy2 of jyv2.hits) {
    huaqiNotes.push(`【三命通会·金玉赋·${jy2.rank}】${jy2.verdict}（古籍原文：${jy2.quote}）`);
  }
  // B2129 金玉赋批三（食神贪食/枭神兴/刑冲妻妾位/暗合财星/支下伏财/寅申巳亥互依倚）
  const jyv3 = assessJinyu3(shidiPillars, chart.day.gan);
  for (const jy3 of jyv3.hits) {
    huaqiNotes.push(`【三命通会·金玉赋·${jy3.rank}】${jy3.verdict}（古籍原文：${jy3.quote}）`);
  }
  // B2131 金玉赋批四（食神劫财/伤官伤尽/官杀落空/刑害嗣宫）
  const jyv4 = assessJinyu4(shidiPillars, chart.day.gan);
  for (const jy4 of jyv4.hits) {
    huaqiNotes.push(`【三命通会·金玉赋·${jy4.rank}】${jy4.verdict}（古籍原文：${jy4.quote}）`);
  }
  // B2133 金玉赋批五·收官（壬临午位/癸坐巳宫/丙临申位/庚坐燕寅/婚媾自刑）
  const jyv5 = assessJinyu5(shidiPillars, chart.day.gan);
  for (const jy5 of jyv5.hits) {
    huaqiNotes.push(`【三命通会·金玉赋·${jy5.rank}】${jy5.verdict}（古籍原文：${jy5.quote}）`);
  }
  // B3069 金玉赋批六补遗（华盖逢二德/煞旺天赦二德/月令食神健旺/财墓刑冲必发）
  const jyv6 = assessJinyu6(shidiPillars, chart.day.gan);
  for (const jy6 of jyv6.hits) {
    huaqiNotes.push(`【三命通会·金玉赋·${jy6.rank}】${jy6.verdict}（古籍原文：${jy6.quote}）`);
  }
  // B2135 心镜五七赋批一（日坐禄/时日夹禄/时日一气/羊刃煞/日坐食合/时官坐旺）
  const xjv1 = assessXinjing1(shidiPillars, chart.day.gan);
  for (const xj1 of xjv1.hits) {
    huaqiNotes.push(`【三命通会·心镜五七赋·${xj1.rank}】${xj1.verdict}（古籍原文：${xj1.quote}）`);
  }
  // B2137 心镜五七赋批二·收官（纯官无财/子卯刑挠/未丑戌刑）
  const xjv2 = assessXinjing2(shidiPillars, chart.day.gan);
  for (const xj2 of xjv2.hits) {
    huaqiNotes.push(`【三命通会·心镜五七赋·${xj2.rank}】${xj2.verdict}（古籍原文：${xj2.quote}）`);
  }
  // B3070 心镜五七赋批三（僧道孤寡/六害刃煞/刑羊刃法场/二德救神/三奇连禄马）
  const xjv3 = assessXinjing3(shidiPillars, chart.day.gan);
  for (const xj3 of xjv3.hits) {
    huaqiNotes.push(`【三命通会·心镜五七赋·${xj3.rank}】${xj3.verdict}（古籍原文：${xj3.quote}）`);
  }
  // B2139 造化论批一（官印相生/六合増业/空亡寡宿/日空寡妻）
  const zhv1 = assessZaohua1(shidiPillars, chart.day.gan);
  for (const zh1 of zhv1.hits) {
    huaqiNotes.push(`【三命通会·造化论·${zh1.rank}】${zh1.verdict}（古籍原文：${zh1.quote}）`);
  }
  // B2141 人鉴论批一（杀印相生/比肩重遇/印绶叠逢/劫财透年时/时支刑冲）
  const rjv1 = assessRenjian1(shidiPillars, chart.day.gan);
  for (const rj1 of rjv1.hits) {
    huaqiNotes.push(`【三命通会·人鉴论·${rj1.rank}】${rj1.verdict}（古籍原文：${rj1.quote}）`);
  }
  // B3071 造化论批二+人鉴论批二（马头带剑/勾绞编配/咸池日宫/鼓盆/胎宫白虎/嗣续空/官禄乡/夹贵/妻位犯煞）
  const zhv2b = assessZaohua2(shidiPillars, chart.day.gan);
  for (const zh2 of zhv2b.hits) {
    huaqiNotes.push(`【三命通会·${zh2.seg}·${zh2.rank}】${zh2.verdict}（古籍原文：${zh2.quote}）`);
  }
  // B2143 元妙论批一（三合局：木/火/金/水/土局）
  const ymv1 = assessYuanmiao1(shidiPillars, chart.day.gan);
  for (const ym1 of ymv1.hits) {
    huaqiNotes.push(`【三命通会·元妙论·${ym1.rank}】${ym1.verdict}（古籍原文：${ym1.quote}）`);
  }
  // B2145 元妙论批二（四方局：木方/金方/水方/火方+木火交辉/金水相涵）
  const ymv2 = assessYuanmiao2(shidiPillars, chart.day.gan);
  for (const ym2 of ymv2.hits) {
    huaqiNotes.push(`【三命通会·元妙论·${ym2.rank}】${ym2.verdict}（古籍原文：${ym2.quote}）`);
  }

  // B2147 元妙论批三（刑冲破害+月令透干组合域）
  const ymv3 = assessYuanmiao3(shidiPillars, chart.day.gan);
  for (const ym3 of ymv3.hits) {
    huaqiNotes.push(`【三命通会·元妙论·${ym3.rank}】${ym3.verdict}（古籍原文：${ym3.quote}）`);
  } 
  // B2149 元妙论批四（叠干/三合局/四库刑冲结构域）
  const zhv2 = assessYuanmiao4(shidiPillars, chart.day.gan);
  for (const ym4 of zhv2.hits) {
    huaqiNotes.push(`【三命通会·元妙论·${ym4.rank}】${ym4.verdict}（古籍原文：${ym4.quote}）`);
  } 
  // B3074 元妙论批五（季土/四正刑合/从星/专禄/刃官煞/四库大海/三奇天门/偏党/财破文书）
  const ymv5 = assessYuanmiao5(shidiPillars, chart.day.gan);
  for (const ym5 of ymv5.hits) {
    huaqiNotes.push(`【三命通会·元妙论·${ym5.rank}】${ym5.verdict}（古籍原文：${ym5.quote}）`);
  } 
  // B2151 精防论批一（十神透干结构域）
  const jfv1 = assessJingfang1(shidiPillars, chart.day.gan);
  for (const jf1 of jfv1.hits) {
    huaqiNotes.push(`【三命通会·精防论·${jf1.rank}】${jf1.verdict}（古籍原文：${jf1.quote}）`);
  }
  // B2153 精防论批二（禄刑破合空亡域）
  const jfv2 = assessJingfang2(shidiPillars, chart.day.gan);
  for (const jf2 of jfv2.hits) {
    huaqiNotes.push(`【三命通会·精防论·${jf2.rank}】${jf2.verdict}（古籍原文：${jf2.quote}）`);
  }
  // B3076 精防论批三+惊神论批三（神煞结构域收口）
  const jfv3 = assessJingfang3(shidiPillars, chart.day.gan);
  for (const jf3 of jfv3.hits) {
    huaqiNotes.push(`【三命通会·${jf3.seg}·${jf3.rank}】${jf3.verdict}（古籍原文：${jf3.quote}）`);
  }
  // B2155 惊神论批一（阴阳干/十神结构域）
  const jsh1 = assessJingshen1(shidiPillars, chart.day.gan);
  for (const js1 of jsh1.hits) {
    huaqiNotes.push(`【三命通会·惊神论·${js1.rank}】${js1.verdict}（古籍原文：${js1.quote}）`);
  }
  // B2157 惊神论批二（神煞结构域简化）
  const jsh2 = assessJingshen2(shidiPillars, chart.day.gan);
  for (const js2 of jsh2.hits) {
    huaqiNotes.push(`【三命通会·惊神论·${js2.rank}】${js2.verdict}（古籍原文：${js2.quote}）`);
  }
  // B3125 惊神论批四（财官结构域简化）
  const jsh4 = assessJingshen4(shidiPillars, chart.day.gan);
  for (const js4 of jsh4.hits) {
    huaqiNotes.push(`【三命通会·惊神论·${js4.rank}】${js4.verdict}（古籍原文：${js4.quote}）`);
  }
  // B3126 惊神论批五（天德长生财净复合判）
  const jsh5 = assessJingshen5(shidiPillars, chart.day.gan, chart.month.zhi);
  for (const js5 of jsh5.hits) {
    huaqiNotes.push(`【三命通会·惊神论·${js5.rank}】${js5.verdict}（古籍原文：${js5.quote}）`);
  }
  // B3127 惊神论批六（咸池华盖月时相犯）
  const jsh6 = assessJingshen6(shidiPillars, chart.year.zhi);
  for (const js6 of jsh6.hits) {
    huaqiNotes.push(`【三命通会·惊神论·${js6.rank}】${js6.verdict}（古籍原文：${js6.quote}）`);
  }
  // B3128 惊神论批七（五行/驿马计数泛判）
  const jsh7 = assessJingshen7(shidiPillars, chart.day.gan);
  for (const js7 of jsh7.hits) {
    huaqiNotes.push(`【三命通会·惊神论·${js7.rank}】${js7.verdict}（古籍原文：${js7.quote}）`);
  }
  // B3134 理愚歌引用句对拍（将星亡神/华盖妨面/四库全/学堂驿马）
  const lyg = assessLiyuGe(shidiPillars);
  // B3138 论运篇·论财六财句对拍（子母财/类财煞幽微煞/财会煞/长生财）
  const lyc = assessLunyunCai(shidiPillars);
  for (const lc of lyc.hits) {
    huaqiNotes.push(`【三命通会·论运篇·${lc.rank}】${lc.verdict}（古籍原文：${lc.quote}）`);
  }
  for (const ly of lyg.hits) {
    huaqiNotes.push(`【三命通会·理愚歌·${ly.rank}】${ly.verdict}（古籍原文：${ly.quote}）`);
  }
  // B3210 命海全编卷六·十二宫长生歌诀（日主×日/时支长生位；注记级不评分）
  for (const cg of assessChangshengGe(shidiPillars, chart.day.gan, birthData?.gender === '女').hits) {
    huaqiNotes.push(`【命海全编·${cg.rank}歌·${cg.pillar}】${cg.verdict}（古籍原文：${cg.quote}）`);
  }
  // B3131 骨髓歌对拍批一（官煞混杂无制/偏正财争竞/财多身弱/官临死绝）
  const gsth = assessGusuiTonghui(shidiPillars, chart.day.gan);
  for (const gt of gsth.hits) {
    huaqiNotes.push(`【三命通会·骨髓歌·${gt.rank}】${gt.verdict}（古籍原文：${gt.quote}）`);
  }
  // B3130 搜髓歌对拍批二（女命枭食/官财/伤官+乙巳庚午辛未美日）
  const sstg2 = assessSousuiTonghui2(shidiPillars, chart.day.gan, birthData?.gender === '女');
  for (const st2 of sstg2.hits) {
    huaqiNotes.push(`【三命通会·搜髓歌·${st2.rank}】${st2.verdict}（古籍原文：${st2.quote}）`);
  }
  // B3129 搜髓歌通会版对拍批一（煞官拱印/九夏水济/兄弟飘蓬/七煞带枭食）
  const sstg = assessSousuiTonghui(shidiPillars, chart.day.gan);
  for (const st of sstg.hits) {
    huaqiNotes.push(`【三命通会·搜髓歌·${st.rank}】${st.verdict}（古籍原文：${st.quote}）`);
  }
  // B2159 骨髄歌批一（十神结构域）
  const mgg1 = assessGusuiGe1(shidiPillars, chart.day.gan);
  for (const gg1 of mgg1.hits) {
    huaqiNotes.push(`【三命通会·骨髄歌·${gg1.rank}】${gg1.verdict}（古籍原文：${gg1.quote}）`);
  }
  // B2161 搜髄歌批一（结构域）
  const ssg1 = assessSousuiGe1(shidiPillars, chart.day.gan);
  for (const sg1 of ssg1.hits) {
    huaqiNotes.push(`【三命通会·搜髄歌·${sg1.rank}】${sg1.verdict}（古籍原文：${sg1.quote}）`);
  }
  // B2163 四言独歩批一（结构域）
  const syd1 = assessSiyandu1(shidiPillars, chart.day.gan);
  for (const yd1 of syd1.hits) {
    huaqiNotes.push(`【三命通会·四言独歩·${yd1.rank}】${yd1.verdict}（古籍原文：${yd1.quote}）`);
  }
  // B2165 四言独歩批二（结构域）
  const syd2 = assessSiyandu2(shidiPillars, chart.day.gan);
  for (const yd2 of syd2.hits) {
    huaqiNotes.push(`【三命通会·四言独歩·${yd2.rank}】${yd2.verdict}（古籍原文：${yd2.quote}）`);
  }
  // B2167 四言独歩批三（结构域）
  const syd3 = assessSiyandu3(shidiPillars, chart.day.gan);
  for (const yd3 of syd3.hits) {
    huaqiNotes.push(`【三命通会·四言独歩·${yd3.rank}】${yd3.verdict}（古籍原文：${yd3.quote}）`);
  }
  // B2169 五言独歩批一（结构域）
  const wuyd1 = assessWuyandu1(shidiPillars, chart.day.gan);
  for (const wd1 of wuyd1.hits) {
    huaqiNotes.push(`【三命通会·五言独歩·${wd1.rank}】${wd1.verdict}（古籍原文：${wd1.quote}）`);
  }
  // B2171 神峰通考格局段批一（结构域）
  const sfg1 = assessShenfengGe1(shidiPillars, chart.day.gan);
  for (const sg1 of sfg1.hits) {
    huaqiNotes.push(`【神峰通考·${sg1.rank}】${sg1.verdict}（古籍原文：${sg1.quote}）`);
  }
  // B2173 神峰通考格局段批二：谬说类辟谬注记+拱禄拱贵二格
  const sfg2 = assessShenfengGe2(shidiPillars, chart.day.gan);
  for (const sg2 of sfg2.hits) {
    huaqiNotes.push(`【神峰通考·${sg2.rank}】${sg2.verdict}（古籍原文：${sg2.quote}）`);
  }
  // B2175 神峰通考格局段批三：日禄归时六忌补遗+冲天杀+紫暗星
  const sfg3 = assessShenfengGe3(shidiPillars, chart.day.gan);
  for (const sg3 of sfg3.hits) {
    huaqiNotes.push(`【神峰通考·${sg3.rank}】${sg3.verdict}（古籍原文：${sg3.quote}）`);
  }
  // B2177 神峰通考格局段批四：杂气财官印绶格透干分支
  const sfg4 = assessShenfengGe4(shidiPillars, chart.day.gan);
  for (const sg4 of sfg4.hits) {
    huaqiNotes.push(`【神峰通考·${sg4.rank}】${sg4.verdict}（古籍原文：${sg4.quote}）`);
  }
  // B2183 琴堂百煞经四柱分域煞断（命海卷四语证；注记级不评分）
  const qtb = assessQintangBaisha(shidiPillars);
  for (const qb of qtb.hits) {
    huaqiNotes.push(`【琴堂百煞经·${qb.rule}】${qb.verdict}（古籍原文：${qb.quote}）`);
  }
// B1839 论偏官（七煞）：主论总纲+13 小格（时煞归库/弃命从煞/专禄要制/去官留煞…）
  const pianGuan = assessPianGuan(shidiPillars, chart.day.gan, chart.month.zhi);
  if (pianGuan) {
    const pgName = pianGuan.grid === '*' ? '偏官格总论' : pianGuan.grid;
    huaqiNotes.push(`【三命通会·论偏官·${pgName}】${pianGuan.verdict}（古籍原文：${pianGuan.quote}）`);
  }
  // B3105 三命通会卷六杂格补实装（虎午奔巳/羊击猪蛇/刑冲带合/飞财——互不排斥并列注记）
  const juan6Zage = assessJuan6Zage(shidiPillars);
  for (const jz of juan6Zage) {
    huaqiNotes.push(`【三命通会·卷六杂格·${jz.grid}】${jz.verdict}（古籍原文：${jz.quote}）`);
  }
  // B3106 三命通会卷六续片（闻喜不喜/当忧不忧——互不排斥并列注记）
  const juan6b = assessJuan6b(shidiPillars);
  for (const jb of juan6b) {
    huaqiNotes.push(`【三命通会·卷六·${jb.grid}】${jb.verdict}（古籍原文：${jb.quote}）`);
  }
  // B1841 论正财：主论总纲+6 小格（嵗带正马/时带正马/禄马同乡/财临库墓/天元坐财/财旺生官）
  const zhengCai = assessZhengCai(shidiPillars, chart.day.gan, chart.month.zhi);
  if (zhengCai) {
    const zcName = zhengCai.grid === '*' ? '正财格总论' : zhengCai.grid;
    huaqiNotes.push(`【三命通会·论正财·${zcName}】${zhengCai.verdict}（古籍原文：${zhengCai.quote}）`);
  }
  // B1843 论偏财：主论总纲+5 小格（年上偏财/月上偏财/纳音天财鬼财/禄命身三等财库/嵗制月建）
  const pianCai = assessPianCai(shidiPillars, chart.day.gan, chart.month.zhi, chart.day.zhi);
  if (pianCai) {
    const pcName = pianCai.grid === '*' ? '偏财格总论' : pianCai.grid;
    huaqiNotes.push(`【三命通会·论偏财·${pcName}】${pianCai.verdict}（古籍原文：${pianCai.quote}）`);
  }
  // B1845 论印绶：主论总纲+8 小格（鬼化为印/阳刃化印/时逢生印/胞胎逢印绶/弃印就财/印多清孤/有官有印/年印不济）
  // B1849 论食神：主体 7 线（食多散气/倒食/入墓/制煞/生财/纯粹暗合/月令生旺）+外格 3（天厨禄/専食合禄/専印合禄）
  // B1867 年柱立格接口（语料命例型：年干为元神的食神格）
  const nianGe = assessNianZhuShiShen(shidiPillars);
  if (nianGe) {
    huaqiNotes.push(`【三命通会·论食神·${nianGe.grid}】${nianGe.verdict}（古籍语证：${nianGe.quote.slice(0, 40)}…）`);
  }
  // B1869 倒食本家（年柱轴同窠镜像）+重叠带倒食
  const daoShi = assessDaoShiBenJia(shidiPillars);
  if (daoShi) {
  // B2275 论倒食专篇（卷五）：制合柱对表命中→「不能为食害」；无制+柱含食神→凶注
  // B2277 论杂气：库头鬼（轩车煞，犯忌变凶）/库头财/库中有财（年纳音）/时墓格
  // B2279 论煞：真五行鬼化官/变官为鬼（与 B1839 偏官十神性质不重复）
  // B2281 星平会海卷五凶星：埋儿煞/指背煞/冲夫煞/妨害煞（年命纳音）/天雄地雌
  // B2283 星平会海卷五吉星：节度/文星/天厨贵人
  // B2285 星平会海卷五禄互换系：飞腾禄/拱禄/交禄/夹禄/正夹禄/双夹禄
  for (const ln of assessLuHuhuan(shidiPillars, chart.day.gan)) {
    huaqiNotes.push(`【星平会海·禄互换·${ln.sha}】${ln.verdict}（${ln.quote}——《星平会海》卷五）`);
  }
  // B2289 渊海子平神趣八法：类/属/从/化/照/鬼/伏（返象诚实不装）
  for (const sq of assessShenQuBaFa(shidiPillars)) {
    huaqiNotes.push(`【渊海子平·神趣八法·${sq.fa}】${sq.verdict}（${sq.quote}——《渊海子平》神趣八法）`);
  }
  // B2291 渊海子平寸金搜髓论（印净禅师）：身旺财官/坐下财官/官露财藏/调候等十一判
  for (const cj of assessCunjinSousui({ wsTotal: evaluateWangshuai4D(chart).total, dayGan: chart.day.gan, yueZhi: chart.month.zhi, pillars: shidiPillars })) {
    huaqiNotes.push(`【渊海子平·寸金搜髓·${cj.verse}】${cj.verdict}（${cj.quote}——《渊海子平》寸金搜髓论）`);
  }
  // B2293 渊海子平六亲捷要歌+论父/母/兄弟/妻妾/子息（十六判，频次口径）
  for (const lq of assessLiuqinJieyao({ wsTotal: evaluateWangshuai4D(chart).total, dayGan: chart.day.gan, pillars: shidiPillars })) {
    huaqiNotes.push(`【渊海子平·六亲论·${lq.domain}·${lq.verse}】${lq.verdict}（${lq.quote}——《渊海子平》六亲捷要歌）`);
  }
  // B2295 渊海子平心印口诀（十二判，运/性别依赖诚实不装）
  for (const xy of assessXinyinKoujue({ wsTotal: evaluateWangshuai4D(chart).total, dayGan: chart.day.gan, pillars: shidiPillars })) {
    huaqiNotes.push(`【渊海子平·心印口诀·${xy.verse}】${xy.verdict}（${xy.quote}——《渊海子平》心印口诀）`);
  }
  // B2297 渊海子平心镜歌（十二判，运依赖/五行权贵句诚实不装）
  for (const xj of assessXinjingGe({ wsTotal: evaluateWangshuai4D(chart).total, dayGan: chart.day.gan, pillars: shidiPillars })) {
    huaqiNotes.push(`【渊海子平·心镜歌·${xj.verse}】${xj.verdict}（${xj.quote}——《渊海子平》心镜歌）`);
  }
  // B2299 渊海子平妖祥赋（九判，特殊外格历批已装不重装；运依赖诚实不装）
  for (const yx of assessYaoxiangFu({ wsTotal: evaluateWangshuai4D(chart).total, dayGan: chart.day.gan, pillars: shidiPillars })) {
    huaqiNotes.push(`【渊海子平·妖祥赋·${yx.verse}】${yx.verdict}（${yx.quote}——《渊海子平》妖祥赋）`);
  }
  // B2301 渊海子平络绎赋批三（财杀刑冲余段；批一/二及六亲宫位域历批已装不重装）
  for (const ly of assessLuoyiFu3({ wsTotal: evaluateWangshuai4D(chart).total, dayGan: chart.day.gan, pillars: shidiPillars })) {
    huaqiNotes.push(`【渊海子平·络绎赋·${ly.verse}】${ly.verdict}（${ly.quote}——《渊海子平》络绎赋）`);
  }
  // B2303 渊海子平玄机赋批一（结构/旺衰/五行清浊；运依赖句/性别句/历批已装格不重装）
  for (const xj of assessXuanjiFu({ wsTotal: evaluateWangshuai4D(chart).total, dayGan: chart.day.gan, pillars: shidiPillars })) {
    huaqiNotes.push(`【渊海子平·玄机赋·${xj.verse}】${xj.verdict}（${xj.quote}——《渊海子平》玄机赋）`);
  }
  // B2305 渊海子平幽微赋批一（六亲坐基长生域；女命段/借宫失令句/枭神兴等历批同阈不装）
  for (const yw of assessYouweiFu({ wsTotal: evaluateWangshuai4D(chart).total, dayGan: chart.day.gan, pillars: shidiPillars })) {
    huaqiNotes.push(`【渊海子平·幽微赋·${yw.verse}】${yw.verdict}（${yw.quote}——《渊海子平》幽微赋）`);
  }
  // B2307 渊海子平五行元理消息赋批一（体用格局/五行性情/刑破酒色域；权刃/官杀重/类象/归禄等历批同域不装）
  for (const yl of assessYuanliXiaoxi({ wsTotal: evaluateWangshuai4D(chart).total, dayGan: chart.day.gan, pillars: shidiPillars })) {
    huaqiNotes.push(`【渊海子平·元理消息赋·${yl.verse}】${yl.verdict}（${yl.quote}——《渊海子平》五行元理消息赋）`);
  }
  // B2311 三命通会论庚辛（月令季节+透干组合域；井栏叉/运依赖/命例引证不装）
  for (const gxi of assessGengxinSiji({ dayGan: chart.day.gan, pillars: shidiPillars })) {
    huaqiNotes.push(`【三命通会·论庚辛·${gxi.verse}】${gxi.verdict}（${gxi.quote}——《三命通会》论庚辛）`);
  }
  // B2313 三命通会论生尅制化批一（先干/支神/煞制/驿马桃花咸池/纯阳独虎学堂域）
  for (const skn of assessShengKeZhihua(shidiPillars, chart.day.gan)) {
    huaqiNotes.push(`【三命通会·论生尅制化·${skn.verse}】${skn.verdict}（${skn.quote}——《三命通会》论生尅制化）`);
  }
  for (const gn of assessJixingGuiren(shidiPillars, chart.day.gan)) {
    huaqiNotes.push(`【星平会海·诸吉星·${gn.sha}】${gn.verdict}（${gn.quote}——《星平会海》卷五）`);
  }
  for (const xn of assessXiongXingHuihai(shidiPillars, getNayinElement(getNayin(`${chart.year.gan}${chart.year.zhi}`)))) {
    huaqiNotes.push(`【星平会海·诸凶星·${xn.sha}】${xn.verdict}（${xn.quote}——《星平会海》卷五）`);
  }
  for (const gn of assessLunShaGuiGuan(shidiPillars.map((p) => `${p.gan}${p.zhi}`), chart.year.gan, `${chart.year.gan}${chart.year.zhi}`)) {
    huaqiNotes.push(`【三命通会·论煞·${gn.grid}】${gn.verdict}（${gn.quote}——《三命通会》论煞）`);
  }
  const zaqiNotes = assessZaqiCaiguan(shidiPillars.map((p) => `${p.gan}${p.zhi}`), chart.year.gan, undefined, chart.hour.zhi);
  for (const zn of zaqiNotes) {
    huaqiNotes.push(`【三命通会·论杂气·${zn.grid}】${zn.verdict}（${zn.quote}——《三命通会》论杂气）`);
  }
  const daoshiZ = assessDaoshi(shidiPillars.map((p) => `${p.gan}${p.zhi}`), chart.day.gan);
  if (daoshiZ) {
    huaqiNotes.push(`【三命通会·论倒食·${daoshiZ.kind === 'constrained' ? '倒食有制' : '倒食无制'}】${daoshiZ.verdict}（${daoshiZ.quote}——《三命通会》论倒食）`);
  }
    huaqiNotes.push(`【三命通会·论食神·${daoShi.grid}】${daoShi.verdict}（古籍语证：${daoShi.quote.slice(0, 40)}…）`);
  }
  const shiShen = assessShiShen(shidiPillars, chart.day.gan, chart.month.zhi);
  if (shiShen) {
    const ssName = shiShen.grid === '*' ? '食神格总论' : shiShen.grid;
    huaqiNotes.push(`【三命通会·论食神·${ssName}】${shiShen.verdict}（古籍语证：${shiShen.quote.slice(0, 40)}…）`);
  }
  // B1851 论阳刃总论（时上真刃/冲合岁君/刃分三/阴干刃变）+建禄格
  const yangrenZong = assessYangrenZong(shidiPillars, chart.day.gan);
  if (yangrenZong) {
    huaqiNotes.push(`【三命通会·论阳刃】${yangrenZong.verdict}（古籍语证：${yangrenZong.quote.slice(0, 40)}…）`);
  }
  const jianLu = assessJianLu(shidiPillars, chart.day.gan, chart.month.zhi);
  if (jianLu) {
    huaqiNotes.push(`【三命通会·论建禄】${jianLu.verdict}（古籍语证：${jianLu.quote.slice(0, 40)}…）`);
  }
  // B1863 禄忌线（破禄/闲禄/明暗合）——建禄格外的禄忌补充判读
  const luJi = assessLuJi(shidiPillars, chart.day.gan);
  if (luJi) {
    huaqiNotes.push(`【三命通会·论禄·${luJi.grid}】${luJi.verdict}（古籍语证：${luJi.quote.slice(0, 40)}…）`);
  }
  // B1873 论十干禄细目（拱禄/禄头财鬼/进退真禄/真禄/生成禄/库禄，年干轴）
  const luGe2 = assessLuXiangLu(shidiPillars, chart.year.gan);
  if (luGe2) {
    huaqiNotes.push(`【三命通会·论十干禄·${luGe2.grid}】${luGe2.verdict}}（古籍语证：${luGe2.quote.slice(0, 40)}…）`);
  }
  // B1883 论十干禄补线三（旬中禄/天禄贵神/禄入禄堂/禄值恶合/建向近合）
  const luGe3 = assessLuGe3(chart);
  if (luGe3) {
    huaqiNotes.push(`【三命通会·论十干禄·${luGe3.grid}】${luGe3.verdict}（古籍语证）`);
  }
  // B1901 干神变体·专重纳音取用（真数对+地支/干音条件，语序首条命中）
  const gsBianti = assessGanShenBianti(shidiPillars, chart.day.gan);
  if (gsBianti) {
    huaqiNotes.push(`【三命通会·干神变体·${gsBianti.grid}】${gsBianti.verdict}（歌诀：${gsBianti.quote}）`);
  }
  // B3033 纳音延伸篇 16 段（日柱纳音主体，与十干真数篇并列注记——语料两篇语义并列非互斥）
  const nyYanshen = assessNayinYanshen(shidiPillars);
  if (nyYanshen) {
    huaqiNotes.push(`【三命通会·纳音延伸·${nyYanshen.grid}】${nyYanshen.verdict}（歌诀：${nyYanshen.quote}）`);
  }
  // B3034 三兽四势格系+胎元受气系（卷六青龙伏形→八专禄旺，并列格多命中全出）
  const sanshouHits = assessSanshouSishi(shidiPillars);
  for (const ss of sanshouHits) {
    huaqiNotes.push(`【三命通会·三兽四势·${ss.grid}】${ss.verdict}（诗断：${ss.quote}）`);
  }
  // B3266 五行精纪·连珠粹美格（广信集）查表机判：四柱天干依序命中 42 组四元表（读法注记主表/异文；注记级不评分）
  const lianzhuHit = assessLianzhuCuimei(shidiPillars);
  if (lianzhuHit) {
    huaqiNotes.push(`【五行精纪·连珠粹美格】四柱天干${lianzhuHit.seq}一句唤就（${lianzhuHit.reading}读法）：为贵，更有吉杀定为卿相（语证：${lianzhuHit.quote}）`);
  }
  // B3267 五行精纪·干神二域三格（三五连合/鬼合/干头相类，并列可多命中；注记级不评分）
  for (const ge2 of assessGanshenGe2(shidiPillars, chart.year.gan)) {
    huaqiNotes.push(`【五行精纪·${ge2.grid}格】${ge2.verdict}（语证：${ge2.quote}）`);
  }
  // B3268 五行精纪·荣神格/五行纯阴阳格（月支定季+日时干合季/四干全阳全阴；注记级不评分）
  for (const ge3 of assessGanshenGe3(shidiPillars, chart.month.zhi)) {
    huaqiNotes.push(`【五行精纪·${ge3.grid}】${ge3.verdict}（语证：${ge3.quote}）`);
  }
  // B3269 五行精纪·墓杀/离鄕杀（年支三合局定墓库/旺支；注记级不评分；离鄕=将星同位凶读不互斥）
  for (const js of assessJingjiShas(shidiPillars, chart.year.zhi)) {
    huaqiNotes.push(`【五行精纪·${js.sha}】${js.verdict}（语证：${js.quote}）`);
  }
  // B3035 卷六末小格批（极返格→福会相迎，并列格多命中全出）
  const xiaoGeHits = assessXiaoGeWei(shidiPillars);
  for (const xg of xiaoGeHits) {
    huaqiNotes.push(`【三命通会·卷六末小格·${xg.grid}】${xg.verdict}（语证：${xg.quote.slice(0, 40)}…）`);
  }
  // B3036 卷十二赋篇 7 格（六合有功→柱盛食神，并列多命中全出）
  const fu12Hits = assessFu12Fupian(shidiPillars);
  for (const f12 of fu12Hits) {
    huaqiNotes.push(`【三命通会·卷十二赋·${f12.grid}】${f12.verdict}（语证：${f12.quote.slice(0, 40)}…）`);
  }
  // B3040 巫咸撮要第一切片（卷十 L367615-372269：二德豪富/三合滋荣/主本鬼官/宫位组，并列多命中全出）
  const wuXianHits = assessWuXianCuoyao(shidiPillars, chart.day.gan);
  for (const wxh of wuXianHits) {
    huaqiNotes.push(`【三命通会·巫咸撮要·${wxh.grid}】${wxh.verdict}（语证：${wxh.quote.slice(0, 40)}…）`);
  }
  const yinShou = assessYinShou(shidiPillars, chart.day.gan, chart.month.zhi);
  // B1905 禄用互替·闲神窃本（喜忌篇总论：伤尽官星用禄/冲破禄位用官+闲停窃本+妬争分夺）
  const luYong = assessLuYongHuTi(shidiPillars, chart.day.gan);
  if (luYong.luHuTi) {
    huaqiNotes.push(`【三命通会·喜忌总论·${luYong.luHuTi.kind}】${luYong.luHuTi.verdict}（语证：${luYong.luHuTi.quote}）`);
  }
  for (const xs of luYong.xianShen) {
    huaqiNotes.push(`【三命通会·喜忌总论·闲神窃本】${xs.verdict}（语证：闲停之神在左右…忽岁运助起耗我之气）`);
  }
  if (luYong.fenDuo) {
    huaqiNotes.push(`【三命通会·喜忌总论·妬争分夺】${luYong.fenDuo.verdict}（语证：${luYong.fenDuo.quote}）`);
  }
  // B1909 富贵高低五等第（喜忌总论：贵有等降明轻重，富有高低分厚薄）
  const dengDi = assessDengDi(shidiPillars, chart.day.gan);
  for (const dd of dengDi.hits) {
    huaqiNotes.push(`【三命通会·喜忌总论·五等第·${dd.rank}】${dd.verdict}（语证：${dd.quote}）`);
  }
  // B1911 贫贱寿延·富贵年夭五条（喜忌总论：定性注记不判生死）
  const shouYao = assessShouYao(shidiPillars, chart.day.gan);
  for (const sy of shouYao.hits) {
    huaqiNotes.push(`【三命通会·喜忌总论·寿天五条·${sy.rank}】${sy.verdict}（语证：${sy.quote}）`);
  }
  // B1913 喜忌总论后段四条（闉实火土/流行根源/德秀聪明休囚/偏气鄙俗）
  const xijiHou = assessXijiHouduan(shidiPillars, chart.day.gan);
  for (const xh of xijiHou.hits) {
    huaqiNotes.push(`【三命通会·喜忌总论·后段·${xh.rank}】${xh.verdict}（语证：${xh.quote}）`);
  }
  // B1847 论伤官：小格 6+主纲 8（窃气反例/官星有制复贵/背禄逐马/年干最重/时带/日带→见官五行分流/干合破伤/用印/用财/财印两全/无财/带煞）
  const shangGuan = assessShangGuan(shidiPillars, chart.day.gan, chart.month.zhi);
  if (shangGuan) {
    const sgName = shangGuan.grid === '*' ? '伤官格总论' : shangGuan.grid;
    huaqiNotes.push(`【三命通会·论伤官·${sgName}】${shangGuan.verdict}（古籍原文：${shangGuan.quote.slice(0, 40)}…）`);
  }
  if (yinShou) {
    const ysName = yinShou.grid === '*' ? '印绶格总论' : yinShou.grid;
    huaqiNotes.push(`【三命通会·论印绶·${ysName}】${yinShou.verdict}（古籍原文：${yinShou.quote}）`);
  }
  if (dingShiduan) {
    huaqiNotes.push(`【三命通会·六丁日${dingShiduan.hourGanZhi}时断】${dingShiduan.verdict}（古籍原文：${dingShiduan.quote}）`);
  }
  if (bingShiduan) {
    const scopeB = bingShiduan.dayZhi === '*' ? '总纲' : `丙${bingShiduan.dayZhi}日`;
    huaqiNotes.push(`六丙日${bingShiduan.hourGanZhi}时·${scopeB}：${bingShiduan.verdict}（${bingShiduan.quote}——《三命通会》六丙日十二时断》）`);
  }

  return {
    stem: dayStem,
    element,
    polarity,
    nayin,
    lixuzhong: lz ? { alias: lz.alias, text: lz.text } : undefined,
    // B1739 五合性情附注
    personality: (DAYMASTER_PERSONALITY[dayStem] || `${dayStem}${element}日主，性格独特。`) + wuheNote,
    // B1741 化气特格注记
    ...(huaqiNotes.length > 0 ? { huaqiNotes } : {}),
    portrait: DAYMASTER_PORTRAIT[dayStem] || `${dayStem}${element}日主之人，有其独特的人生轨迹。`,
    strengths: DAYMASTER_STRENGTHS[dayStem] || ['性格独特'],
    weaknesses: DAYMASTER_WEAKNESSES[dayStem] || ['需要完善'],
  };
}

// ═══════════════════════════════════════════
// 二、用神喜忌分析
// ═══════════════════════════════════════════

function generateWuxingAnalysis(chart: BaziChart, scoring: BaziScoring): WuxingAnalysis {
  const dayElement = getElement(chart.day.gan);
  const strengths: Record<string, number> = { '木': 0, '火': 0, '土': 0, '金': 0, '水': 0 };

  // 统计四柱天干五行力量
  const stems = [chart.year.gan, chart.month.gan, chart.day.gan, chart.hour.gan];
  for (const s of stems) {
    const el = getElement(s);
    if (el && strengths[el] !== undefined) strengths[el] += 10;
  }

  // 统计地支藏干
  const branches = [chart.year.zhi, chart.month.zhi, chart.day.zhi, chart.hour.zhi];
  for (let i = 0; i < branches.length; i++) {
    const cangs = ZHI_CANG_GAN[branches[i]] || [];
    // B3976：同 bazi_bingyao —— 权重表与藏干个数必须等长，缺项即不变式失效
    const weights = cangs.length === 1 ? [8] : cangs.length === 2 ? [6, 3] : [5, 2, 1];
    if (weights.length !== cangs.length) {
      throw new Error(`藏干权重表长度不符：藏干 ${cangs.length} 个，权重 ${weights.length} 项（${branches[i]}）`);
    }
    for (let j = 0; j < cangs.length; j++) {
      const el = getElement(cangs[j]);
      if (el && strengths[el] !== undefined) {
        const bonus = (i === 1 && j === 0) ? 5 : 0;
        strengths[el] += weights[j] + bonus;
      }
    }
  }

  const relations: string[] = [];
  const shengEl = SHENG_MAP[dayElement];
  const keEl = KE_MAP[dayElement];
  if (shengEl) relations.push(`日主${dayElement}生${shengEl}（食伤泄秀）`);
  if (keEl) relations.push(`${keEl}克日主${dayElement}（官杀制身）`);
  if (strengths[dayElement] > 20) relations.push(`${dayElement}行力量充沛，身强有力`);
  if (strengths[dayElement] < 10) relations.push(`${dayElement}行力量薄弱，身弱需扶`);

  const maxEl = Object.entries(strengths).reduce((a, b) => a[1] > b[1] ? a : b)[0];
  const minEl = Object.entries(strengths).reduce((a, b) => a[1] < b[1] ? a : b)[0];
  const summary = `五行力量分布：最旺为${maxEl}（${strengths[maxEl]}分），最弱为${minEl}（${strengths[minEl]}分）。日主${dayElement}行${strengths[dayElement]}分，${strengths[dayElement] >= 20 ? '力量充沛身偏旺' : strengths[dayElement] >= 10 ? '力量适中' : '力量不足身偏弱'}。`;

  return { dayMasterElement: dayElement, elementStrengths: strengths, shengKeRelations: relations, summary };
}

function generateTiaohouAnalysis(chart: BaziChart): TiaohouAnalysis {
  const monthZhi = chart.month.zhi;
  const dayStem = chart.day.gan;
  let season = '春季';
  if (['巳', '午', '未'].includes(monthZhi)) season = '夏季';
  else if (['申', '酉', '戌'].includes(monthZhi)) season = '秋季';
  else if (['亥', '子', '丑'].includes(monthZhi)) season = '冬季';

  const qtEntry = getQiongtongYongShen(dayStem, monthZhi);
  const primaryYongshen = qtEntry ? qtEntry.primaryYongShen : (season === '冬季' ? '丙' : season === '夏季' ? '壬' : '');
  const need = qtEntry
    ? `穷通宝鉴：${dayStem}日${monthZhi}月，${qtEntry.description}`
    : `${season}出生，${season === '冬季' ? '寒冷需火暖局' : season === '夏季' ? '炎热需水调候' : '气候温和'}`;
  const description = qtEntry
    ? `${need}。取${primaryYongshen}为调候用神。${qtEntry.analysis}`
    : `${need}。${season === '冬季' ? '取火为调候用神，暖局解冻。' : season === '夏季' ? '取水为调候用神，凉局润燥。' : '无需特别调候。'}`;

  return { monthZhi, season, need, primaryYongshen, description };
}

function generateXingchongAnalysis(chart: BaziChart): XingchongAnalysis {
  const branches = [chart.year.zhi, chart.month.zhi, chart.day.zhi, chart.hour.zhi];
  const pillarNames = ['年支', '月支', '日支', '时支'];
  const clashes: string[] = [];
  const combinations: string[] = [];
  const harms: string[] = [];
  const punishments: string[] = [];

  // 六冲检查
  for (let i = 0; i < branches.length; i++) {
    for (let j = i + 1; j < branches.length; j++) {
      if (CLASH_MAP_ZHI[branches[i]] === branches[j]) {
        clashes.push(`${pillarNames[i]}${branches[i]}与${pillarNames[j]}${branches[j]}相冲`);
      }
    }
  }

  // 六合检查
  const LIU_HE: [string, string, string][] = [
    ['子', '丑', '土'], ['寅', '亥', '木'], ['卯', '戌', '火'],
    ['辰', '酉', '金'], ['巳', '申', '水'], ['午', '未', '土'],
  ];
  for (let i = 0; i < branches.length; i++) {
    for (let j = i + 1; j < branches.length; j++) {
      for (const [b1, b2, el] of LIU_HE) {
        if ((branches[i] === b1 && branches[j] === b2) || (branches[i] === b2 && branches[j] === b1)) {
          combinations.push(`${pillarNames[i]}${branches[i]}与${pillarNames[j]}${branches[j]}六合化${el}`);
        }
      }
    }
  }

  // 六害检查
  for (let i = 0; i < branches.length; i++) {
    for (let j = i + 1; j < branches.length; j++) {
      if (HARM_MAP[branches[i]] === branches[j]) {
        harms.push(`${pillarNames[i]}${branches[i]}与${pillarNames[j]}${branches[j]}相害`);
      }
    }
  }

  // 三刑检查（简化）
  const XING_GROUPS: { branches: string[]; name: string }[] = [
    { branches: ['寅', '巳', '申'], name: '无恩之刑' },
    { branches: ['丑', '戌', '未'], name: '恃势之刑' },
    { branches: ['子', '卯'], name: '无礼之刑' },
  ];
  for (const group of XING_GROUPS) {
    const found = group.branches.filter(b => branches.includes(b));
    if (found.length >= 2) {
      punishments.push(`${found.join('、')}构成${group.name}（${found.length}/${group.branches.length}）`);
    }
  }

  const total = clashes.length + combinations.length + harms.length + punishments.length;
  const summary = total === 0
    ? '四柱地支关系平和，无明显的刑冲合害，命局稳定，一生少波折。'
    : `四柱地支共有${total}组刑冲合害关系：${clashes.length}组冲、${combinations.length}组合、${harms.length}组害、${punishments.length}组刑。${clashes.length > 0 ? '冲多主动荡变迁。' : ''}${combinations.length > 0 ? '合多主人缘和合。' : ''}${punishments.length > 0 ? '刑多主刑伤是非。' : ''}`;

  return { clashes, combinations, harms, punishments, summary };
}

// B220 遗留补齐：格局成败救应读法（真诠·论用神成败救应）接入报告层
function gejuChengBaiText(scoring: BaziScoring): string {
  const cb = scoring.gejuChengBai;
  if (!cb) return '';
  const verdictText = cb.verdict === '成' ? '成（无败因，格局纯粹）'
    : cb.verdict === '败而救' ? '败中有救（有破格因素，亦有救应）' : '败（破格因素无救应）';
  let text = `【格局成败救应】判定：${verdictText}`;
  if (cb.baiFactors.length > 0) text += `\n· 败因：${cb.baiFactors.join('；')}`;
  if (cb.jiuyingFactors.length > 0) text += `\n· 救应：${cb.jiuyingFactors.join('；')}`;
  if (cb.readings.length > 0) text += `\n· 依据：${cb.readings.join('；')}`;
  return '\n\n' + text;
}

function generateGejuAnalysis(chart: BaziChart, scoring: BaziScoring): GejuAnalysis {
  const patterns = detectBaziPatterns(chart, scoring);
  const best = patterns.length > 0 ? patterns[0] : null;

  if (best) {
    // 使用断语增强引擎生成格局深度解读
    const detailedAnalysis = generatePatternDetailedAnalysis(best, chart, scoring);
    // B497：破格因素透传（breakReasons 由 detectBaziPatterns 填充，诚信化呈现「为何破格」）
    const breakText = best.breakReasons?.length
      ? '\n\n【破格因素】' + best.breakReasons.join('；')
      : '';
    return {
      patternName: best.patternName,
      category: best.category === 'normal' ? '正格' : best.category === 'special' ? '特殊格局' : best.category === 'congge' ? '从格' : '化格',
      description: best.details,
      implications: best.implications + '\n\n【格局深度解读】' + detailedAnalysis + gejuChengBaiText(scoring) + breakText,
      confidence: best.confidence,
    };
  }

  return {
    patternName: scoring.geJuName || '普通格局',
    category: '正格',
    description: `格局评分${scoring.geJuScore}分，${scoring.geJuName}。`,
    implications: '命局平稳，无特殊格局成立，以正格论命。' + gejuChengBaiText(scoring),
    confidence: 0.6,
  };
}

function generateYongshenReport(chart: BaziChart, scoring: BaziScoring): YongshenReport {
  const yongshenResult = analyzeYongShen(chart, scoring);
  const wuxing = generateWuxingAnalysis(chart, scoring);
  const tiaohou = generateTiaohouAnalysis(chart);
  const xingchong = generateXingchongAnalysis(chart);
  const geju = generateGejuAnalysis(chart, scoring);

  const xiList = scoring.xiElements.join('、');
  const jiList = scoring.jiElements.join('、');

  // 十神关系链分析（增强引擎）
  const tenGodChainAnalysis = analyzeTenGodChain(chart, scoring);

  // B3306：《三命通会》卷六源清流浊/源浊流清——用神在年月（源）与日时（流）的得气分布
  const yqPillars = [chart.year, chart.month, chart.day, chart.hour].map((p) => ({ gan: p.gan, zhi: p.zhi }));
  const yuanQingHits = assessYuanQingLiuZhuo(
    yqPillars,
    chart.day.gan,
    yongshenResult.primaryYongShen,
    chart.kongwang?.kongwangBranches ?? [],
  );

  const reasoning = `【旺衰判定】日主${wuxing.dayMasterElement}行，旺衰分${scoring.wangshuaiScore.toFixed(1)}，属${scoring.wangshuaiLevel}。${wuxing.summary}\n\n` +
    `【调候分析】${tiaohou.description}\n\n` +
    `【刑冲合害】${xingchong.summary}\n\n` +
    `【格局分析】${geju.patternName}（${geju.category}），置信度${(geju.confidence * 100).toFixed(0)}%。${geju.implications}\n\n` +
    `【十神关系链】${tenGodChainAnalysis}\n\n` +
    `【取用结论】${yongshenResult.reasoning}综合旺衰、调候、格局三方面，正用神取${yongshenResult.primaryYongShen}（${yongshenResult.primaryYongShen}五行），${yongshenResult.secondaryYongShen ? '辅用神取' + yongshenResult.secondaryYongShen + '。' : ''}`;

  /**
   * B4833 —— **合化对用神的影响**（此前 `evaluateHehuaEffectOnYongshen` 零引用）。
   *
   * 与 `bazi_scoring.calcHechongxinghaiScore` 的区别：那里判的是「化出五行帮扶**日主**」，
   * 这里判的是「化出五行 vs **用神**」（身弱用印时二者并不相同）⇒ 不是重复实现。
   *
   * **只做注记，不改评分**（B4475/B4476 口径：补论证与计分分开）。
   */
  const hehuaOnYongshen = evaluateHehuaEffectOnYongshen(
    analyzeAllHehua(chart),
    yongshenResult.primaryYongShen,
  );
  const hehuaOnYongshenLine = hehuaOnYongshen.score !== 0
    ? `

【合化影响用神】${hehuaOnYongshen.description}（${hehuaOnYongshen.score > 0 ? '+' : ''}${hehuaOnYongshen.score.toFixed(1)} 分｜注记不计分）`
    : '';

  return {
    wuxing,
    tiaohou,
    xingchong,
    geju,
    yongshen: yongshenResult.primaryYongShen,
    xishen: xiList || yongshenResult.primaryYongShen,
    jishen: jiList || yongshenResult.jiShen,
    reasoning: reasoning + hehuaOnYongshenLine,
    ...(yuanQingHits.length > 0
      ? { yuanQingLiuZhuo: yuanQingHits.map((h) => `${h.grid}：${h.verdict}（《三命通会》卷六）`) }
      : {}),
  };
}

// ═══════════════════════════════════════════
// 三、人生八维度分析
// ═══════════════════════════════════════════

function getTenGodScore(chart: BaziChart, scoring: BaziScoring, tenGod: string): number {
  return scoring.tenGodScores[tenGod] || 0;
}

function hasShensha(chart: BaziChart, name: string): boolean {
  const all = [
    ...(chart.year.shensha || []),
    ...(chart.month.shensha || []),
    ...(chart.day.shensha || []),
    ...(chart.hour.shensha || []),
  ];
  return all.includes(name);
}

function generateFamilyAnalysis(chart: BaziChart, scoring: BaziScoring): DimensionAnalysis {
  const yinScore = getTenGodScore(chart, scoring, '正印') + getTenGodScore(chart, scoring, '偏印');
  const biScore = getTenGodScore(chart, scoring, '比肩') + getTenGodScore(chart, scoring, '劫财');
  const yearNayin = chart.year.nayin;
  const hasYin = yinScore > 5;
  const hasBi = biScore > 5;
  const hasTianyi = hasShensha(chart, '天乙贵人');

  let score = 50;
  if (hasYin) score += 15;
  if (hasBi) score += 10;
  if (hasTianyi) score += 5;
  if (scoring.wangshuaiScore > 40 && scoring.wangshuaiScore < 70) score += 10;
  score = Math.min(100, Math.max(0, score));

  const factors: string[] = [];
  if (hasYin) factors.push(`印星有力（${yinScore.toFixed(0)}分），父母缘深，得长辈荫庇`);
  if (hasBi) factors.push(`比劫旺盛（${biScore.toFixed(0)}分），兄弟姐妹关系密切`);
  if (hasTianyi) factors.push('天乙贵人入命，家族有贵人相助');
  factors.push(`年柱纳音${yearNayin}，${yearNayin.includes('金') || yearNayin.includes('土') ? '祖业根基较稳' : '祖业需自力更生'}`);

  const analysis = `家庭关系方面：${factors.join('。')}。年柱代表祖上和父母，年干${chart.year.gan}（${getElement(chart.year.gan)}）与日主${chart.day.gan}（${getElement(chart.day.gan)}）的关系为${getTenGod(chart.day.gan, chart.year.gan)}，${yinScore > biScore ? '印星力量大于比劫，家庭中父母的影响力更为显著，成长环境注重教育和文化熏陶' : '比劫力量较强，兄弟姐妹在成长中扮演重要角色，家庭氛围活跃但竞争也较多'}。月柱${chart.month.gan}${chart.month.zhi}代表青年时期和家庭内部环境，十神为${getTenGod(chart.day.gan, chart.month.gan)}，显示家庭对性格养成有${scoring.wangshuaiScore > 50 ? '正面积极' : '磨练塑造'}的影响。综合来看，家庭缘分评分${score}分，属${scoreToLevel(score)}水平。`;

  return { score, level: scoreToLevel(score), analysis, keyFactors: factors, favorableYears: [], unfavorableYears: [] };
}

function generateCharacterAnalysis(chart: BaziChart, scoring: BaziScoring): DimensionAnalysis {
  const dayElement = getElement(chart.day.gan);
  const shishenScore = getTenGodScore(chart, scoring, '食神') + getTenGodScore(chart, scoring, '伤官');
  const yinScore = getTenGodScore(chart, scoring, '正印') + getTenGodScore(chart, scoring, '偏印');
  const guanScore = getTenGodScore(chart, scoring, '正官') + getTenGodScore(chart, scoring, '七杀');

  let score = 55;
  if (scoring.wangshuaiScore > 40 && scoring.wangshuaiScore < 65) score += 15;
  if (shishenScore > 5 && yinScore > 5) score += 10;
  if (guanScore > 3 && guanScore < 15) score += 5;
  if (hasShensha(chart, '华盖')) score += 5;
  score = Math.min(100, Math.max(0, score));

  const factors: string[] = [
    `日主${chart.day.gan}${dayElement}，${scoring.wangshuaiLevel}之体`,
    `食伤${shishenScore.toFixed(0)}分（才华表达力）`,
    `印星${yinScore.toFixed(0)}分（学习吸收力）`,
    `官杀${guanScore.toFixed(0)}分（自律约束力）`,
  ];

  const analysis = `性格养成方面：${factors.join('，')}。日支${chart.day.zhi}为内心世界和潜意识，藏干${(ZHI_CANG_GAN[chart.day.zhi] || []).join('、')}，主气为${getTenGod(chart.day.gan, (ZHI_CANG_GAN[chart.day.zhi] || [chart.day.zhi])[0])}，内心${shishenScore > yinScore ? '追求自由表达和创意发挥，性格中带有浪漫和理想主义色彩' : '注重内在修养和知识积累，性格中带有理性和务实倾向'}。食伤与印星的平衡关系决定了性格的内外向程度：当前食伤${shishenScore > yinScore ? '偏旺，性格偏向外向活泼' : '偏弱或相当，性格偏向内敛沉稳'}。月令${chart.month.zhi}对性格的塑造作用显著，月令十神为${getTenGod(chart.day.gan, (ZHI_CANG_GAN[chart.month.zhi] || [chart.month.zhi])[0])}，显示青少年时期${guanScore > 10 ? '受到较严格的管教和约束，养成了守纪律和负责任的性格' : '成长环境相对宽松自由，养成了独立自主和富有创造力的性格'}。综合评分${score}分，属${scoreToLevel(score)}水平。`;

  return { score, level: scoreToLevel(score), analysis, keyFactors: factors, favorableYears: [], unfavorableYears: [] };
}

function generateEducationAnalysis(chart: BaziChart, scoring: BaziScoring): DimensionAnalysis {
  const yinScore = getTenGodScore(chart, scoring, '正印') + getTenGodScore(chart, scoring, '偏印');
  const shishenScore = getTenGodScore(chart, scoring, '食神') + getTenGodScore(chart, scoring, '伤官');
  const hasWenchang = hasShensha(chart, '文昌');
  const hasHuagai = hasShensha(chart, '华盖');

  let score = 50;
  if (yinScore > 8) score += 15;
  if (shishenScore > 5) score += 10;
  if (hasWenchang) score += 10;
  if (hasHuagai) score += 5;
  if (scoring.geJuName.includes('印')) score += 5;
  score = Math.min(100, Math.max(0, score));

  const factors: string[] = [];
  if (yinScore > 8) factors.push(`印星有力（${yinScore.toFixed(0)}分），主学业聪颖`);
  if (hasWenchang) factors.push('文昌星入命，主考试运佳');
  if (hasHuagai) factors.push('华盖星入命，主学术天赋');
  if (shishenScore > 5) factors.push(`食伤泄秀（${shishenScore.toFixed(0)}分），主才华出众`);

  const analysis = `学业方面：${factors.length > 0 ? factors.join('，') : '印星与食伤力量一般，学业需靠后天努力'}。印星代表学业和学历，正印主正规学历教育，偏印主特殊技能和自学能力。当前正印${scoring.tenGodScores['正印'] || 0}分、偏印${scoring.tenGodScores['偏印'] || 0}分，${yinScore > 10 ? '印星力量充沛，学业基础扎实，有较高的学历潜力' : yinScore > 5 ? '印星力量适中，学业表现良好，但需结合大运流年印星旺盛期方能突破' : '印星力量偏弱，正规学历方面可能遇到阻碍，但可通过后天努力和偏印途径（自学、技能学习）弥补'}。食伤代表才华的发挥和创造力，当前食伤总分${shishenScore.toFixed(0)}分，${shishenScore > 10 ? '才华横溢，在学业上有出色的表现和创造力' : '才华发挥需要时间和积累'}。综合评分${score}分，属${scoreToLevel(score)}水平。`;

  return { score, level: scoreToLevel(score), analysis, keyFactors: factors.length > 0 ? factors : ['印星偏弱', '需后天努力'], favorableYears: [], unfavorableYears: [] };
}

function generateWorkAnalysis(chart: BaziChart, scoring: BaziScoring): DimensionAnalysis {
  const guanScore = getTenGodScore(chart, scoring, '正官') + getTenGodScore(chart, scoring, '七杀');
  const yinScore = getTenGodScore(chart, scoring, '正印') + getTenGodScore(chart, scoring, '偏印');
  const shishenScore = getTenGodScore(chart, scoring, '食神') + getTenGodScore(chart, scoring, '伤官');

  let score = 50;
  if (guanScore > 5 && guanScore < 20) score += 15;
  if (yinScore > 5) score += 10;
  if (shishenScore > 5) score += 5;
  if (scoring.wangshuaiScore > 40 && scoring.wangshuaiScore < 65) score += 10;
  score = Math.min(100, Math.max(0, score));

  const factors: string[] = [
    `官杀${guanScore.toFixed(0)}分（管理执行力）`,
    `印星${yinScore.toFixed(0)}分（专业资质力）`,
    `食伤${shishenScore.toFixed(0)}分（创新表达力）`,
  ];

  const workType = guanScore > shishenScore
    ? '适合体制内工作、管理岗位、行政公务等需要组织纪律性的职业'
    : '适合自由职业、创意产业、技术研发等需要灵活性和创造力的工作';

  const analysis = `工作方面：${factors.join('，')}。工作环境的选择与十神配置密切相关。当前官杀${guanScore > 10 ? '力量充足' : '力量偏弱'}，${guanScore > 10 ? '有较强的管理能力和执行力，适合在组织中担任领导或管理角色' : '不太适合受约束的工作环境，更倾向于自主安排工作方式'}。印星${yinScore > 8 ? '有力，具备扎实的专业技能和知识储备，工作中注重资质认证和专业深造' : '力量一般，工作中更依赖实践经验和灵活应变'}。食伤${shishenScore > 8 ? '旺盛，工作中富有创意和表达能力，善于发现问题和提出解决方案' : '适中，工作中踏实肯干'}。${workType}。综合评分${score}分，属${scoreToLevel(score)}水平。`;

  return { score, level: scoreToLevel(score), analysis, keyFactors: factors, favorableYears: [], unfavorableYears: [] };
}

function generateCareerAnalysis(chart: BaziChart, scoring: BaziScoring): DimensionAnalysis {
  const guanScore = getTenGodScore(chart, scoring, '正官') + getTenGodScore(chart, scoring, '七杀');
  const yinScore = getTenGodScore(chart, scoring, '正印') + getTenGodScore(chart, scoring, '偏印');
  const caiScore = getTenGodScore(chart, scoring, '正财') + getTenGodScore(chart, scoring, '偏财');
  const hasJiangxing = hasShensha(chart, '将星');
  const hasGuoyin = hasShensha(chart, '国印');

  let score = 50;
  if (guanScore > 5 && yinScore > 5) score += 15; // 官印相生
  if (hasJiangxing) score += 10;
  if (hasGuoyin) score += 5;
  if (scoring.wangshuaiScore > 45 && scoring.wangshuaiScore < 65) score += 10;
  if (caiScore > 5) score += 5;
  score = Math.min(100, Math.max(0, score));

  const factors: string[] = [];
  if (guanScore > 5 && yinScore > 5) factors.push('官印相生，仕途通达');
  if (hasJiangxing) factors.push('将星入命，有掌权之象');
  if (caiScore > 5) factors.push(`财星生官（${caiScore.toFixed(0)}分），名利双收`);

  const analysis = `事业方面：${factors.length > 0 ? factors.join('，') : '事业基础稳固，中年后渐入佳境'}。事业成就与官杀和印星的配合密切相关。正官代表正统事业和社会地位，七杀代表竞争压力和开创精神。当前正官${scoring.tenGodScores['正官'] || 0}分、七杀${scoring.tenGodScores['七杀'] || 0}分，${guanScore > 10 ? '官杀力量充沛，事业心强，有明确的目标和追求' : guanScore > 5 ? '事业心适中，能在稳定中求发展' : '事业心偏弱，更适合技术型或专业型发展路径'}。${yinScore > 5 ? '印星有力，事业中有贵人扶持和学识支撑' : '印星偏弱，事业发展更依赖个人能力和实际表现'}。大运走势对事业发展有重要影响，喜用神到位的大运期间事业将有显著提升。综合评分${score}分，属${scoreToLevel(score)}水平。`;

  return { score, level: scoreToLevel(score), analysis, keyFactors: factors.length > 0 ? factors : ['官印配合一般', '需大运助力'], favorableYears: [], unfavorableYears: [] };
}

function generateMarriageAnalysis(chart: BaziChart, scoring: BaziScoring, birthData: any): DimensionAnalysis {
  const dayZhi = chart.day.zhi;
  const caiScore = getTenGodScore(chart, scoring, '正财') + getTenGodScore(chart, scoring, '偏财');
  const guanScore = getTenGodScore(chart, scoring, '正官') + getTenGodScore(chart, scoring, '七杀');
  const hasTaohua = hasShensha(chart, '桃花') || hasShensha(chart, '红鸾') || hasShensha(chart, '天喜');

  // 男看财星，女看官杀
  const gender = birthData?.gender || '女';
  const marriageStar = gender === '男' ? caiScore : guanScore;
  const marriageStarName = gender === '男' ? '财星' : '官杀';

  let score = 50;
  if (marriageStar > 5 && marriageStar < 20) score += 15;
  if (hasTaohua) score += 5;
  if (scoring.wangshuaiScore > 40 && scoring.wangshuaiScore < 65) score += 10;
  // 日支关系
  const dayZhiCang = ZHI_CANG_GAN[dayZhi] || [];
  const dayZhiShishen = dayZhiCang.length > 0 ? getTenGod(chart.day.gan, dayZhiCang[0]) : '';
  if (dayZhiShishen === '正财' || dayZhiShishen === '正官') score += 5;
  score = Math.min(100, Math.max(0, score));

  const factors: string[] = [];
  factors.push(`${marriageStarName}总分${marriageStar.toFixed(0)}分`);
  if (hasTaohua) factors.push('桃花/红鸾/天喜入命');
  factors.push(`日支${dayZhi}藏干主气十神为${dayZhiShishen || '未知'}`);
  if (CLASH_MAP_ZHI[dayZhi] && [chart.year.zhi, chart.month.zhi, chart.hour.zhi].includes(CLASH_MAP_ZHI[dayZhi])) {
    factors.push('日支受冲，婚姻有波折之象');
    score -= 10;
  }

  const analysis = `姻缘方面：${factors.join('，')}。日支${dayZhi}为配偶宫，代表婚姻关系和配偶特征。日支藏干${dayZhiCang.join('、')}，主气十神为${dayZhiShishen}，${dayZhiShishen === '正财' || dayZhiShishen === '正官' ? '配偶宫坐正星，婚姻关系正统稳固，配偶品行端正' : dayZhiShishen === '偏财' || dayZhiShishen === '七杀' ? '配偶宫坐偏星，婚姻中带有激情和挑战，配偶个性鲜明' : '配偶宫坐' + (dayZhiShishen || '其他') + '，婚姻关系有其独特的相处模式'}。${gender === '男' ? '男命以财星论婚姻' : '女命以官杀论婚姻'}，当前${marriageStarName}${marriageStar > 10 ? '力量充足，姻缘深厚' : marriageStar > 5 ? '力量适中，姻缘正常' : '力量偏弱，婚姻缘分较浅或来得较晚'}。${hasTaohua ? '命带桃花/红鸾/天喜等姻缘星，异性缘佳，感情丰富。' : ''}综合评分${score}分，属${scoreToLevel(score)}水平。`;

  return { score, level: scoreToLevel(score), analysis, keyFactors: factors, favorableYears: [], unfavorableYears: [] };
}

function generateWealthAnalysis(chart: BaziChart, scoring: BaziScoring): DimensionAnalysis {
  const caiScore = getTenGodScore(chart, scoring, '正财') + getTenGodScore(chart, scoring, '偏财');
  const shishenScore = getTenGodScore(chart, scoring, '食神') + getTenGodScore(chart, scoring, '伤官');
  const hasLushen = hasShensha(chart, '禄神');

  let score = 50;
  if (caiScore > 8) score += 15;
  if (shishenScore > 5 && caiScore > 5) score += 10; // 食伤生财
  if (hasLushen) score += 5;
  if (scoring.wangshuaiScore > 45 && scoring.wangshuaiScore < 65) score += 10; // 身旺能任财
  score = Math.min(100, Math.max(0, score));

  const factors: string[] = [];
  if (caiScore > 8) factors.push(`财星有力（${caiScore.toFixed(0)}分）`);
  if (shishenScore > 5) factors.push(`食伤生财（${shishenScore.toFixed(0)}分）`);
  if (hasLushen) factors.push('禄神入命');
  if (scoring.wangshuaiScore > 50) factors.push('身旺能任财');

  const wealthType = caiScore > 10
    ? (scoring.tenGodScores['偏财'] || 0) > (scoring.tenGodScores['正财'] || 0)
      ? '偏财旺于正财，适合投资、经商、风险性收益等偏财途径致富'
      : '正财旺于偏财，适合稳定工作、薪资收入等正财途径积累财富'
    : '财星力量一般，需结合大运流年财星旺盛期方能积累财富';

  const analysis = `财富方面：${factors.length > 0 ? factors.join('，') : '财运平稳，需脚踏实地'}。财富格局与财星和食伤的配合密切相关。正财代表稳定收入和正当财富，偏财代表意外之财和投资收益。当前正财${scoring.tenGodScores['正财'] || 0}分、偏财${scoring.tenGodScores['偏财'] || 0}分，${caiScore > 10 ? '财星力量充沛，一生财运较佳，有积累财富的能力' : caiScore > 5 ? '财星力量适中，财运平稳，需抓住机遇' : '财星偏弱，求财较为辛苦，需注重理财规划'}。${shishenScore > 5 ? '食伤有力生财，有赚钱的门路和方法，善于将才华转化为财富' : '食伤力量一般，赚钱需要更多依靠勤奋和努力'}。${wealthType}。综合评分${score}分，属${scoreToLevel(score)}水平。`;

  return { score, level: scoreToLevel(score), analysis, keyFactors: factors.length > 0 ? factors : ['财星偏弱', '需脚踏实地'], favorableYears: [], unfavorableYears: [] };
}

function generateHealthAnalysis(chart: BaziChart, scoring: BaziScoring): DimensionAnalysis {
  const dayElement = getElement(chart.day.gan);
  const ws = scoring.wangshuaiScore;

  // 五行偏枯分析
  const strengths: Record<string, number> = { '木': 0, '火': 0, '土': 0, '金': 0, '水': 0 };
  const stems = [chart.year.gan, chart.month.gan, chart.day.gan, chart.hour.gan];
  for (const s of stems) {
    const el = getElement(s);
    if (el) strengths[el] += 10;
  }
  const branches = [chart.year.zhi, chart.month.zhi, chart.day.zhi, chart.hour.zhi];
  for (const b of branches) {
    const cangs = ZHI_CANG_GAN[b] || [];
    for (const cg of cangs) {
      const el = getElement(cg);
      if (el) strengths[el] += 5;
    }
  }

  const maxEl = Object.entries(strengths).reduce((a, b) => a[1] > b[1] ? a : b)[0];
  const minEl = Object.entries(strengths).reduce((a, b) => a[1] < b[1] ? a : b)[0];
  const zeroEls = Object.entries(strengths).filter(([, v]) => v === 0).map(([k]) => k);

  let score = 55;
  if (ws > 35 && ws < 70) score += 15;
  if (zeroEls.length === 0) score += 10;
  if (zeroEls.length > 1) score -= 10;
  score = Math.min(100, Math.max(0, score));

  const HEALTH_MAP: Record<string, string> = {
    '木': '肝胆系统、筋骨、眼睛',
    '火': '心脏系统、小肠、血压、眼睛',
    '土': '脾胃系统、消化系统、肌肉',
    '金': '肺部系统、呼吸系统、大肠、皮肤',
    '水': '肾脏系统、泌尿系统、膀胱、生殖系统',
  };

  const factors: string[] = [];
  factors.push(`日主${dayElement}行，旺衰分${ws.toFixed(0)}（${scoring.wangshuaiLevel}）`);
  // B3992：健康类断语缺映射 ⇒ 只说五行本身，不凭空指“某某系统”（B3949：健康默认值会被当真）
  if (zeroEls.length > 0) {
    const sys = zeroEls.map((e) => HEALTH_MAP[e]).filter((v): v is string => !!v);
    factors.push(`五行缺${zeroEls.join('、')}，需注意${sys.length ? sys.join('和') : '相应系统（未收录）'}健康`);
  }
  factors.push(`${maxEl}行最旺（${strengths[maxEl]}分），需防${HEALTH_MAP[maxEl] ?? `${maxEl}行过亢`}`);
  if (strengths[minEl] === 0) factors.push(`${minEl}行缺失，${HEALTH_MAP[minEl] ?? `${minEl}行`}为薄弱环节`);

  // B3992：健康断语里 HEALTH_MAP 缺项 ⇒ **不写具体身体系统**（B3949：健康类默认值会被当真）
  const daySys = HEALTH_MAP[dayElement];
  const maxSys = HEALTH_MAP[maxEl];
  const zeroSysList = zeroEls.map((e) => HEALTH_MAP[e]).filter((v): v is string => !!v);
  const analysis = `健康方面：${factors.join('，')}。`
    + (daySys ? `日主${dayElement}行对应${daySys}，` : `日主${dayElement}行（该五行健康映射未收录），`)
    + `${ws > 60 ? '身偏旺，体质较好但需防过亢导致的上火和炎症' : ws > 40 ? '身中和，体质均衡，注意保持良好作息' : '身偏弱，体质稍差，需注意增强免疫力和适当锻炼'}。`
    + `五行偏枯方面，${zeroEls.length > 0
      ? (zeroSysList.length > 0
        ? `命局缺${zeroEls.join('、')}，对应的${zeroSysList.join('、')}需要特别关注和保养`
        : `命局缺${zeroEls.join('、')}（相应健康映射未收录，不作具体系统推断）`)
      : '五行俱全，身体各系统较为均衡'}。`
    + (maxSys ? `${maxEl}行最旺，需防${maxSys}方面的问题。` : `${maxEl}行最旺。`)
    + `建议平时多接触${minEl}行的事物以补足五行不足。综合评分${score}分，属${scoreToLevel(score)}水平。`;

  return { score, level: scoreToLevel(score), analysis, keyFactors: factors, favorableYears: [], unfavorableYears: [] };
}

function generateLifeAnalysis(chart: BaziChart, scoring: BaziScoring, birthData: any): LifeAnalysis {
  return {
    family: generateFamilyAnalysis(chart, scoring),
    character: generateCharacterAnalysis(chart, scoring),
    education: generateEducationAnalysis(chart, scoring),
    work: generateWorkAnalysis(chart, scoring),
    career: generateCareerAnalysis(chart, scoring),
    marriage: generateMarriageAnalysis(chart, scoring, birthData),
    wealth: generateWealthAnalysis(chart, scoring),
    health: generateHealthAnalysis(chart, scoring),
  };
}

// ═══════════════════════════════════════════
// 四、大运阶段分析
// ═══════════════════════════════════════════

function generateDayunPhases(chart: BaziChart, scoring: BaziScoring): DayunPhaseAnalysis[] {
  const dayuns = scoring.dayunScores || [];
  const dayunDetails = scoring.dayunDetails || [];

  return dayuns.map((dy, i) => {
    const detail = dayunDetails.find(d => d.dayunGanZhi === dy.ganZhi);
    const dayunGan = dy.ganZhi[0];
    const dayunZhi = dy.ganZhi[1];
    const dayunGanShishen = getTenGod(chart.day.gan, dayunGan);
    const dayunZhiShishen = getTenGod(chart.day.gan, (ZHI_CANG_GAN[dayunZhi] || [dayunZhi])[0]);

    const highlights: string[] = [];
    const challenges: string[] = [];

    // B2195：命海全编卷六「论运行得数/反背」大运行地注记（注记级不评分）
    const xingdiNote = assessDayunXingdi(chart.day.gan, [dy.ganZhi]);
    for (const nd of xingdiNote) {
      if (nd.verdict === '得数') highlights.push(`大运${nd.ganZhi}行${nd.zhi}地，运行得数（命海全编卷六）`);
      else challenges.push(`大运${nd.ganZhi}行${nd.zhi}地，运行反背（命海全编卷六）`);
    }

    // B2933 子平真诠·论行运成格变格（L203-207 成格 C1-C2/变格 B1-B3/豁免 E1-E2 逐大运注记；注记级不评分）
    const cgbgPillars: Array<{ gan: string; zhi: string }> = [
      { gan: chart.year.gan, zhi: chart.year.zhi },
      { gan: chart.month.gan, zhi: chart.month.zhi },
      { gan: chart.day.gan, zhi: chart.day.zhi },
      { gan: chart.hour.gan, zhi: chart.hour.zhi },
    ];
    for (const ncg of assessZhenquanChengGeBianGe(cgbgPillars, dy.ganZhi)) {
      const note = `真诠成格变格·${ncg.verse}：${ncg.verdict}`;
      if (ncg.verse.includes('成格') && !ncg.verse.includes('不喜')) highlights.push(note);
      else if (ncg.verse.includes('变格') && !ncg.verse.includes('不忌')) challenges.push(note);
      else highlights.push(`【真诠豁免】${note}`);
    }

    // B2937 子平真诠·官格取运运层守卫接线（B2899 W1-W4 缺口补全：L232 后半「官露不可逢合/杂煞/重官/刑冲」逐大运判定）
    for (const nw of assessZhenquanGuanQuyunDayun(cgbgPillars, dy.ganZhi)) {
      challenges.push(`真诠官格守卫·${nw.verse}：${nw.verdict}`);
    }

    // B3211 命海全编卷六「论运行吉凶」交伤生死诀（大运生旺/墓绝死/并冲；B2195 覆盖域去重；注记级不评分）
    for (const js of assessJiaoshangShengsi(chart.day.gan, dy.ganZhi, cgbgPillars.map(p => p.zhi))) {
      if (js.kind === '生旺') highlights.push(`大运${js.ganZhi}${js.verdict}（交伤生死诀·命海全编卷六）`);
      else challenges.push(`大运${js.ganZhi}${js.verdict}（交伤生死诀·命海全编卷六）`);
    }

    // B3213 命海全编卷六「四季喜忌歌」+冲坐死败运+断劫运（月支定季+四柱体感；夏冬装机/春秋登记；注记级不评分）
    for (const sx of assessSijiXiji(cgbgPillars, chart.day.gan, chart.month.zhi, dy.ganZhi)) {
      if (sx.kind === '宜') highlights.push(`大运${sx.ganZhi}${sx.verdict}（${sx.verse}·命海全编卷六）`);
      else challenges.push(`大运${sx.ganZhi}${sx.verdict}（${sx.verse}·命海全编卷六）`);
    }

    // B3238 滴天髓阐微十干性论（原文+原注判据；日干体注记，非运限——全生命周期一次注入；注记级不评分）
    for (const gn of assessDitiansuiGanxing(cgbgPillars)) {
      if (gn.negative) challenges.push(`${gn.verdict}（滴天髓十干性论·阐微）`);
      else highlights.push(`${gn.verdict}（滴天髓十干性论·阐微）`);
    }

    // B3271 五行精纪卷卅三八限+灾位限（鬼谷遗文；日主/年柱近似判据简化口径逐条登记；注记级不评分）
    for (const xb of assessXianyunBayin({
      dayunGZ: dy.ganZhi,
      yearGZ: `${chart.year.gan}${chart.year.zhi}`,
      dayGan: chart.day.gan,
      pillarZhis: cgbgPillars.map(p => p.zhi),
    })) {
      const tag = `大运${xb.ganZhi}${xb.limit}：${xb.verdict}`;
      if (['得势限'].includes(xb.limit)) highlights.push(tag);
      else challenges.push(tag);
    }

    // B3239 滴天髓地支章（生方冲/败地冲支对注记，均属冲动荡审慎面→challenges；库冲互斥照录登记不装；注记级不评分）
    for (const dz of assessDitiansuiDizhi(cgbgPillars)) {
      challenges.push(`${dz.verdict}（滴天髓地支章·阐微）`);
    }

    // B3240 滴天髓君臣母子四象（满局比劫+异党一二气结构注记；与从格域互补；注记级不评分）
    for (const sx of assessDitiansuiSixiang(cgbgPillars)) {
      const tag = `【滴天髓·${sx.xiang}】${sx.verdict}（${sx.quote}·阐微）`;
      if (sx.negative) challenges.push(tag);
      else highlights.push(tag);
    }

    // B3241 滴天髓性情章（党势激化注记；与 B2329 渊海论性情主德角度不同并存；注记级不评分）
    for (const xq of assessDitiansuiXingqing(cgbgPillars)) {
      const tag = `【滴天髓·性情】${xq.verdict}（${xq.quote}·阐微）`;
      if (xq.negative) challenges.push(tag);
      else highlights.push(tag);
    }

    // B3243 滴天髓寒暖燥湿章（全盘党势+根气注记；与调候分析通用面/B3238 干性体注记角度不同并存；不评分）
    for (const hn of assessDitiansuiHannuan(cgbgPillars)) {
      const tag = `【滴天髓·寒暖】${hn.verdict}（${hn.quote}·阐微）`;
      if (hn.negative) challenges.push(tag);
      else highlights.push(tag);
    }

    // B3248 滴天髓反局章（印旺反生/杀旺食制/母慈灭子/夫健怕妻结构注记；与 B3240 四象章互补；不评分）
    for (const fj of assessDitiansuiFanju(cgbgPillars)) {
      const tag = `【滴天髓·反局】${fj.verdict}（${fj.quote}·阐微）`;
      if (fj.negative) challenges.push(tag);
      else highlights.push(tag);
    }

    if (dy.score >= 65) {
      highlights.push(`大运${dy.ganZhi}评分${dy.score}，整体运势较佳`);
      highlights.push(`${dayunGanShishen}+${dayunZhiShishen}组合，${dy.score >= 75 ? '事业财运双丰收' : '发展顺遂'}`);
    } else if (dy.score >= 45) {
      highlights.push(`运势平稳，有发展空间`);
      challenges.push('需抓住机遇，不可过于保守');
    } else {
      challenges.push(`大运${dy.ganZhi}评分${dy.score}，整体运势偏弱`);
      challenges.push('宜守不宜攻，谨慎行事');
    }

    if (detail) {
      if (detail.yongshenMatch === '喜') highlights.push('大运为喜用神，助力明显');
      if (detail.yongshenMatch === '忌') challenges.push('大运为忌神，需防破耗');
      if (detail.dayunShensha.length > 0) {
        const jiShensha = detail.dayunShensha.filter(s => ['天乙贵人', '驿马', '文昌', '禄神', '将星'].includes(s));
        const xiongShensha = detail.dayunShensha.filter(s => ['羊刃', '劫煞', '空亡', '桃花'].includes(s));
        if (jiShensha.length > 0) highlights.push(`吉神：${jiShensha.join('、')}`);
        if (xiongShensha.length > 0) challenges.push(`凶煞：${xiongShensha.join('、')}`);
      }
    }

    const yearBreakdown: YearBreakdown[] = (detail?.yearlyOverview || dy.yearlyScores.map((s, idx) => ({
      age: dy.startAge + idx,
      year: 0,
      ganzhi: '',
      liunianGanZhi: '',
      score: s,
      summary: `流年评分${s}`,
    }))).map(y => ({
      age: y.age,
      year: y.year,
      ganzhi: y.liunianGanZhi || '',
      score: y.score,
      summary: y.summary || `流年评分${y.score}`,
    }));

    const analysis = detail
      ? detail.summary
      : `大运${dy.ganZhi}（${dy.startAge}-${dy.endAge}岁），天干${dayunGan}十神为${dayunGanShishen}，地支${dayunZhi}藏干主气十神为${dayunZhiShishen}。${dayunGanShishen}主${dayunGanShishen.includes('官') || dayunGanShishen.includes('杀') ? '事业权力' : dayunGanShishen.includes('财') ? '财富收入' : dayunGanShishen.includes('印') ? '学业贵人' : dayunGanShishen.includes('食') || dayunGanShishen.includes('伤') ? '才华表达' : '竞争变化'}，${dayunZhiShishen}主内在根基。此步大运综合评分${dy.score}分，${dy.score >= 65 ? '为人生黄金期，宜积极进取' : dy.score >= 45 ? '运势平稳，宜稳扎稳打' : '运势偏弱，宜韬光养晦'}。`;

    return {
      dayun: dy.ganZhi,
      ageRange: `${dy.startAge}-${dy.endAge}岁`,
      score: dy.score,
      analysis,
      highlights,
      challenges,
      yearBreakdown,
    };
  });
}

// ═══════════════════════════════════════════
// 主函数：生成综合报告
// ═══════════════════════════════════════════

function generateStructureJudgment(baziChart: BaziChart, baziScoring: BaziScoring): BaziStructureJudgment {
  const ssl = detectShiShiDeLing(baziChart);
  const qrw = detectQiangRuoWangShuaiBai(baziChart);
  const gj = detectChaoGongFuJia(baziChart);
  const sn = detectShunNiWangShuai(baziChart, baziScoring);
  const gongJiaText = gj.gong.map(function (p) { return p.a + p.b + '拱' + p.midZhi; })
    .concat(gj.jia.map(function (p) { return p.a + p.b + '夹' + p.midZhi; }))
    .join('、');
  return {
    shiShiDeLing: ssl.note,
    shiShiDeLingLevel: ssl.level,
    qiangRuoWangShuaiBai: qrw.note,
    chaoGongFuJia: gongJiaText || baziChart.day.gan + '日主四柱地支无拱夹格局',
    shunNiWangShuai: sn.note,
  };
}

export function generateComprehensiveReport(
  baziChart: BaziChart,
  baziScoring: BaziScoring,
  birthData?: any,
): ComprehensiveBaziReport {
  let annualReadings: AnnualReadingResult[] = [];
  try {
    annualReadings = generateAnnualReadings(baziChart, baziScoring);
  } catch {
    annualReadings = [];
  }
  return {
    dayMaster: generateDayMasterReport(baziChart, birthData),
    yongshenAnalysis: generateYongshenReport(baziChart, baziScoring),
    lifeAnalysis: generateLifeAnalysis(baziChart, baziScoring, birthData),
    dayunPhases: generateDayunPhases(baziChart, baziScoring),
    structureJudgment: generateStructureJudgment(baziChart, baziScoring),
    gejuDayunImpacts: analyzeGejuDayunImpact(baziChart, baziScoring),
    annualReadings,
  };
}
