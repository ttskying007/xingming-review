/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Siyu Algorithm Engine (四余星体计算引擎)
 *
 * ★B399 摄动重锚（2026-09-09 审计）：
 * 本引擎罗睺/计都摄动此前为无据混杂 10 项（首项自变量 2D 应为 2(D−F)、第 3 项
 * −0.1246·sin(2F) 应为 −0.1226·sin(2D)、另 5 项无出处、缺 2 项），J2000 对拍
 * 偏差 +2.39°；月孛 4 项摄动（3.1251·sin(2D−M) 等）与紫气 0.245·sin(50+13000t)
 * 项均查无出处，月孛对拍偏差最高 3.7°。本次全部重锚：
 *
 * 1) 罗睺（真交点）摄动 = Meeus《Astronomical Algorithms》2nd ed. Ch.47 eq 47.7
 *    五项修正（单位：度，mean equinox of date）：
 *      corr = −1.4979·sin 2(D−F) − 0.15·sin M − 0.1226·sin 2D
 *             + 0.1176·sin 2F − 0.0801·sin 2(M′−F)
 *    其中 M=太阳平近点角、M′=月亮平近点角、D=平距角、F=纬度角。
 *    语证双源：
 *    a. pymeeus v0.6.0 Moon.py longitude_true_ascending_node（逐字转写，MIT），
 *       https://github.com/architest/pymeeus（检索于 2026-09-09）；
 *    b. siderust meeus ch47 转写（B74b 已采信，双源一字一致）。
 *    黄金锚：Meeus 书内例 1913-05-27 → 真交点 0.8763°（pymeeus doctest），
 *    本地复现精确一致。外部锚：JPL HORIZONS 月亮（COMMAND=301）密切根数
 *    Ω=123.958055°（J2000 TDB，REF_PLANE=ECLIPTIC，QUANTITIES=18），
 *    eq 47.7 修复版差 −0.032°（2 弧分，吻合该式 ~10″–10′ 精度量级），
 *    旧实现差 +2.39°。
 *
 * 2) 平根数（D/M/M′/F/Ω）升级为 Meeus Ch.47/47.T1 完整多项式（含 t²/t³ 项，
 *    同 pymeeus 转写）；旧一阶截断版系数差 <0.001°（t<1 世纪），升级为零风险
 *    溯源完整化。
 *
 * 3) 月孛（平远地点）：删除 4 项无据摄动，corrected = mean（83.353243+
 *    4069.013711t−0.01032t² +180°）。口径依据：《张果星宗》卷十四【月孛算法
 *    孛星篇】（zhangguo_xingzong.txt）「置积日加一千二百三十五以三千二百二十
 *    五大数除之……平行一日行十一分二十九秒」——古籍推步为纯平推（无摄动项），
 *    「大约九年行一周天」与 8.85 年近点月周期一致；现代对应 Swiss Eph
 *    SE_MEAN_APOG（平远地点）口径。Meeus 平近地点公式（Ch.47）+180° 即本式。
 *
 * 4) 紫气：删除 0.245·sin(50+13000t) 无据项，corrected = mean。紫气无天文实体
 *    （古籍明言「在天无象」），平推 10228 日周期已由 B337 双源锚定
 *    （《张果星宗》紫气算法篇+《星学大成》总龟筭法），摄动项无任何古籍/天文依据。
 *
 * 5) 计都传导：corr = 罗睺 + 180°（《张果星宗》算法篇「将罗喉定度加半周天数」，
 *    B337 已锚），真交点摄动同步传导，保持对跖守恒。
 *
 * 6) ★B404 ΔT 口径诚实化：本引擎入参 jd 为 UT 基（与全链一致），Meeus 多项式
 *    隐式按 TT 取值——同 calculateTrueSolarTime/sunApparentLongitudeDeg 的隐式
 *    TT 口径决策（B402 备案）。四余对本差异数值不敏感：月孛 0.111°/日×69s
 *    =0.00009°、罗睺 0.053°/日×69s=0.00004°、紫气/计都同源传导——均低于
 *    0.01° 输出量子三个量级，不 TT 化（对照 B401/B403：月亮 0.0105° 超
 *    量子故必修）。全量程 1900-2050 实测翻转率 0%（7827 采样探针）。
 *
 * PULSATING_EPHEMERIS 与 GEOCENTRIC_CORRECTED 共用本摄动分支（既有行为不变）；
 * CONSTANT_DRIVE 为纯平推（对照组口径）。
 */

import { SiyuAlgorithmVal } from "./types.ts";

export interface SiyuPosition {
  name: string;
  meanLongitude: number;
  correctedLongitude: number;
  speed: number;
}

const J2000 = 2451545.0;

export class SiyuAlgorithmEngine {
  /**
   * Calculates the position of a specific phantom star with high-precision geocentric celestial coordinate corrections.
   */
  public static calculateStar(
    starName: "紫气" | "月孛" | "罗睺" | "计都",
    jd: number,
    algorithm: SiyuAlgorithmVal
  ): SiyuPosition {
    const diffDays = jd - J2000;
    const t = diffDays / 36525.0; // Julian centuries

    const rad = (deg: number) => (deg * Math.PI) / 180;
    const deg = (r: number) => (r * 180) / Math.PI;

    // A. FUNDAMENTAL LUNAR & SOLAR ARGUMENTS
    // ★B399：升级为 Meeus Ch.47 完整多项式（pymeeus Moon.py 逐字转写，双源见头注）。
    // 注意变量映射：本代码 Ms=太阳平近点角（Meeus 的 M），M=月亮平近点角（Meeus 的 M′）。
    const D = rad((297.8501921 + (445267.1114034 + (-0.0018819 + (1.0 / 545868 - t / 113065000) * t) * t) * t) % 360);   // Mean elongation of Moon
    const M = rad((134.9633964 + (477198.8675055 + (0.0087414 + (1.0 / 69699 - t / 14712000) * t) * t) * t) % 360);   // Moon mean anomaly (Meeus M′)
    const Ms = rad((357.5291092 + (35999.0502909 + (-0.0001536 + t / 24490000) * t) * t) % 360);  // Sun mean anomaly (Meeus M)
    const F = rad((93.2720950 + (483202.0175233 + (-0.0036539 + (-1.0 / 3526000 + t / 863310000) * t) * t) * t) % 360);    // Argument of latitude

    // B. MEAN LONGITUDES OF PHANTOM STARS
    // Rahu (North Node) Mean Longitude — ★B399：Meeus Ch.47 Ω 完整多项式（pymeeus 转写）
    const meanRahu = (125.0445479 + (-1934.1362891 + (0.0020754 + (1.0 / 467441 - t / 60616000) * t) * t) * t) % 360;
    const baseRahu = meanRahu < 0 ? meanRahu + 360 : meanRahu;
    const baseKetu = (baseRahu + 180) % 360;

    // Yuebo (Lunar Apogee / Black Moon Lilith) Mean Longitude
    const meanYuePerigee = (83.353243 + 4069.013711 * t - 0.01032 * t * t) % 360;
    const baseYuebo = (meanYuePerigee + 180) % 360;

    // Ziqi (Spiritual Auspicious Star) Mean Longitude
    // ★B337 勘误（语料对拍）：紫气周期由 29 年改 10228 日
    // （360/10228 = 0.0351974971 °/日；与平行日行 10/280 古度/日×360/365.2857 精确等价）。
    // 权威双源（一字一致）：
    // 1.《张果星宗》卷十四【紫气算法气星篇】（zhangguo_xingzong.txt）
    //   「置积日减一千二百八十八以一万，二百二十八大数除之不尽为残，分转一当十
    //    以二百八十为一度，二十八为一分，次下除为秒。平行：一日行三分五十七秒。」
    //   → 10228 日一周天（10228×10÷280 = 365.28 古度 ≈ 一周天），平行 10/280 =
    //   0.0357 古度/日，算式内部完全自洽。
    // 2.《星学大成》万民英【总龟筭法】（xingxue_dacheng.txt @3154）
    //   「总龟筭法置积日减一千二百八十八以一万二百二十八大数除之不尽者为残分
    //    转一当十以二百八十为一度二十八为一分次下除为秒」——与张果星宗一字一致。
    // 旧值 0.03397036（批次68）采《星曜行度》散文「大约二十九月一宫，二十九年
    // 一周天」——散文自带「大约」二字且内部不自洽（29 年=10592 日，与二十九月
    // ×12=348 月≈10278 日差 3.1%）；同书算法篇 10228 日与 348 月仅差 0.5%，
    // 且同篇五星会合周期（木 398.8861/土 378.0923/金 583.9027/水 115.8761 日）
    // 与现代值四位小数全同，证明算法篇为操作型精确数据源。
    // ★B408 起点标定（文献内标定）：旧起点 230.450125° 系历史沿用无锚值（「各派
    // 无统一口径，维持原值」）。古籍算法篇只载周期与换算，「积日=0 时紫气在何
    // 宿」全文未载（太阳算法「置积日减一筭」同例，属通例）→ 起点唯一标定途径
    // 为同书命例反推。
    // 标定依据（《张果星宗》卷十三白布政案 L1209+L1219，1419 永乐十七年己亥）：
    // - 案A 四月廿九子时：日期+时辰+命度危12°三重命中（B408 probe1–13），
    //   「计罗辰戌漏一气在斗」→ 紫气须在斗宿（罗轸13/计奎6/孛胃1.4 同批命中）；
    // - 案B 八月十四午时：「气在斗月在危」→ 紫气须在斗宿（其在危失配为独立
    //   传抄疑点，不参与 epoch 标定，仅取「气在斗」条款；命度尾寅 13:00 边缘命中）。
    // - 判宿帧口径（★B408 复核定谳）：宿匹配在 Spica 距星弧框架（locatePalaceAnd
    //   Mansion: frameLong = 黄经 − getMansionFrameOffset(jd)，B396/B397 契约），
    //   epoch 反解必须同帧。probe24 初版矩阵漏减帧偏移（1419 offset≈195.73°）
    //   已作废；修正矩阵（B408 verify2）：1419A C∈[174.56,196.56]、1419B C∈
    //   [170.93,192.93] → 双案交叠 [174.56,192.93] 非空，取中点 183.75°（两案各余
    //   ~9° 容差）：案A 得紫气斗9.2、案B 斗12.8（引擎实测）。
    // - 语证互证：《星学大成》@3157 紫炁论琅玕经「炁星牛斗最为珍」+「庙在丑
    //   旺在亥好在寅」——牛斗为紫气吉位，与白布政「气在斗」贵格读法一致。
    // - 互斥记录：1959 候选组（日期失配 5 天）要求 C∈[79.93,98.29]，与 1419
    //   组互斥（跨 ~105°）；1419 凭年锚（季节+时辰+命度）胜出，1959 组全废。
    // 性质标注：本起点为「双案文献内标定」，非原文直接锚定（原文无历元）；
    // 周期 10228 日双源直锚不动。测试锚：tests/engine/b337_siyu_ziqi_duipai.test.ts
    // （J2000=183.75/1990-06-15=61.02/2024-01-01=132.31，B408 随起点平移重锚）
    // 与 tests/engine/b408_zhangguo_case2_duipai.test.ts（1419 双案斗宿锚）。
    const baseZiqi = (183.75 + (360 / 10228) * diffDays) % 360;

    const speedRahu = -0.05295392; 
    const speedKetu = -0.05295392; 
    const speedZiqi = 360 / 10228;   // 10228 日一周天（★B337，《张果星宗》紫气算法篇+《星学大成》总龟筭法双源）
    const speedYuebo = 0.11140356;  

    let meanLong = 0;
    let corrLong = 0;
    let speed = 0;

    switch (starName) {
      case "罗睺":
        meanLong = baseRahu;
        speed = speedRahu;
        break;
      case "计都":
        meanLong = baseKetu;
        speed = speedKetu;
        break;
      case "紫气":
        meanLong = baseZiqi;
        speed = speedZiqi;
        break;
      case "月孛":
        meanLong = baseYuebo;
        speed = speedYuebo;
        break;
    }

    if (meanLong < 0) meanLong += 360;
    corrLong = meanLong;

    // C. DYNAMIC HIGH-PRECISION CORRECTIONS
    if (algorithm === "CONSTANT_DRIVE") {
      corrLong = meanLong;
    } else {
      // Apply rigorous astronomical perturbations (similar to Swiss Ephemeris True Node)
      if (starName === "罗睺" || starName === "计都") {
        // ★B399：Meeus Ch.47 eq 47.7 真交点五项修正（度，mean equinox of date）。
        // 语证：pymeeus Moon.py longitude_true_ascending_node 逐字转写（头注）。
        // 变量映射：Ms=Meeus M（太阳），M=Meeus M′（月亮）。
        const trueNodePerturb =
          -1.4979 * Math.sin(2 * (D - F)) -
          0.15 * Math.sin(Ms) -
          0.1226 * Math.sin(2 * D) +
          0.1176 * Math.sin(2 * F) -
          0.0801 * Math.sin(2 * (M - F));

        if (starName === "罗睺") {
          corrLong = (meanLong + trueNodePerturb + 360) % 360;
          // Dynamically adjust retrograde speed vector based on perturbation derivatives
          const step = 0.01;
          const t_step = (diffDays + step) / 36525.0;
          const D_s = rad((297.8501921 + (445267.1114034 + (-0.0018819 + (1.0 / 545868 - t_step / 113065000) * t_step) * t_step) * t_step) % 360);
          const Ms_s = rad((357.5291092 + (35999.0502909 + (-0.0001536 + t_step / 24490000) * t_step) * t_step) % 360);
          const F_s = rad((93.2720950 + (483202.0175233 + (-0.0036539 + (-1.0 / 3526000 + t_step / 863310000) * t_step) * t_step) * t_step) % 360);
          const M_s = rad((134.9633964 + (477198.8675055 + (0.0087414 + (1.0 / 69699 - t_step / 14712000) * t_step) * t_step) * t_step) % 360);
          const r_mean_step = (125.0445479 + (-1934.1362891 + (0.0020754 + (1.0 / 467441 - t_step / 60616000) * t_step) * t_step) * t_step) % 360;
          const pert_step =
            -1.4979 * Math.sin(2 * (D_s - F_s)) -
            0.15 * Math.sin(Ms_s) -
            0.1226 * Math.sin(2 * D_s) +
            0.1176 * Math.sin(2 * F_s) -
            0.0801 * Math.sin(2 * (M_s - F_s));
          const nextLong = (r_mean_step + pert_step + 360) % 360;
          let dLong = nextLong - corrLong;
          if (dLong > 180) dLong -= 360;
          if (dLong < -180) dLong += 360;
          speed = dLong / step;
        } else {
          // Ketu exact opposite
          const rahuLong = (baseRahu + trueNodePerturb + 360) % 360;
          corrLong = (rahuLong + 180) % 360;
          speed = speedRahu; // Correlated nodes
        }
      } else if (starName === "月孛") {
        // ★B399：删除 4 项无据摄动（3.1251/0.4201/0.2105/0.1254 项查无出处，
        // 对拍偏差最高 3.7°）。corrected = mean 平远地点——口径依据《张果星宗》
        // 月孛算法篇纯平推 + Swiss Eph SE_MEAN_APOG（头注第 3 条）。
        corrLong = meanLong;
      } else if (starName === "紫气") {
        // ★B399：删除 0.245·sin(50+13000t) 无据项。紫气无天文实体（「在天无象」），
        // 平推 10228 日周期 B337 双源锚定，corrected = mean（头注第 4 条）。
        corrLong = meanLong;
      }
    }

    return {
      name: starName,
      meanLongitude: Number(meanLong.toFixed(2)),
      correctedLongitude: Number(corrLong.toFixed(2)),
      speed: Number(speed.toFixed(5))
    };
  }

  /**
   * Compute positions for all four phantom stars based on global or specific star options.
   */
  public static calculateAll(
    jd: number,
    globalAlgorithm: SiyuAlgorithmVal,
    overrides?: {
      ziqi?: SiyuAlgorithmVal;
      yuebo?: SiyuAlgorithmVal;
      rahu?: SiyuAlgorithmVal;
      ketu?: SiyuAlgorithmVal;
    }
  ): Record<string, SiyuPosition> {
    const algZiqi = overrides?.ziqi || globalAlgorithm;
    const algYuebo = overrides?.yuebo || globalAlgorithm;
    const algRahu = overrides?.rahu || globalAlgorithm;
    const algKetu = overrides?.ketu || globalAlgorithm;

    return {
      "紫气": this.calculateStar("紫气", jd, algZiqi),
      "月孛": this.calculateStar("月孛", jd, algYuebo),
      "罗睺": this.calculateStar("罗睺", jd, algRahu),
      "计都": this.calculateStar("计都", jd, algKetu)
    };
  }
}
