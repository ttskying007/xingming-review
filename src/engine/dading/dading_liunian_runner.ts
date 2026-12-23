/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * 大定神数「数理推流年」编排引擎（体系②）
 * 数据来源：马川《正宗大定神数函授讲义下册·高级大定数理断流年法诀》。
 *
 * ⚠️ 两套大定数表严禁混用：
 *   体系① dading_tables.ts 的 DADING_60（六十甲子单值表）→ 本命大定数取数（calcDading/fullLife）；
 *   体系② dading_liunian_tables.ts 的 DADING_LIUNIAN_SHU（8卦×干支480格）→ 流年/流月起数。
 *
 * 本文件只做「编排」：全部逻辑函数位于 liunian_formula.ts（已评审通过，禁止改动）；
 * 此处补齐公式层缺失的「世爻/动爻自动化」与「按流年逐级推算」调用链。
 *
 * 权威编排链（源自交付包 大定数排盘.html L1281-1354，已逐行验证）：
 *   cuo = 四柱各自错综数
 *   benMing = dadingLiunianBenMingShu(cuo, 年支)      # 大定流年本命数（年支阴阳策：亥720/子360/丑360）
 *   （B3934 改名：与铁板本命数 tiebanBenMingShu 区分，两者公式不同）
 *   liuMing = liuMingShu(benMing, 世支配数, 动支配数, 流年错综数)
 *   gong    = liuMingGong(liuMing)                   # 元/会/运/世
 *   zs      = liuNianZhiShu(liuMing, 流年干支, 世五行, 动五行, {gong})  # 流年秩数
 *   guaRes  = zhiShuToGua(gong, zs)                  # {ganzhi, gua} 移干换卦
 *   sy      = sanYuan(guaRes.gua)                    # 天/地/人元
 *   wy      = (sy.di && sy.ren) ? wuYinOf(sy.tian, sy.ren) : null  # 三元五音
 *   shu     = daDingLiuNianShu(流年干支, guaRes.gua)  # 每数：liuNianShuYi + isJi（偶吉奇凶）
 *   流月    = 12 个月干支（五虎遁年上起月，寅月起）→ liuYue(gong, zs, 月干支) + liuYueJue
 *
 * 世爻/动爻自动推导（交付包中为手动下拉，此处自动化）：
 *   本命卦   = szXianTian(pillars, gender).gua（河洛理数起卦，六十四卦名）
 *   六爻地支 = NAJIA[下卦]前3 + NAJIA[上卦]后3（初爻→上爻）
 *   世爻     = SHIWEI[本命卦]（京房八宫世爻表，1-6）
 *   动爻     = 日支定爻位（马川规则）：亥子1 丑戌2 寅酉3 卯申4 辰未5 巳午6
 *   配数     = zhiPeiShu(地支)；五行 = ZHI_WX[地支]
 */

import type { DadingPillars } from "./dading_engine.ts";
import { xianTian as szXianTian } from "./dading_shaozi.ts";
import { NAJIA, SHIWEI, ZHI_WX } from "./dading_shaozi.ts";
import {
  zhiPeiShu, dadingLiunianBenMingShu, liuMingShu, liuMingGong, liuNianZhiShu,
  zhiShuToGua, sanYuan, wuYinOf, daDingLiuNianShu, liuNianShuYi,
  liuNianShuAttr, isJi, cuoZongShu, liuYue, liuYueJue,
  type SanYuanResult,
} from "./liunian_formula.ts";
import { yearGz } from "./dading_yuncheng.ts";

/** 马川规则：日支定动爻位（亥子1 丑戌2 寅酉3 卯申4 辰未5 巳午6） */
export const RI_ZHI_DONG_YAO_POS: Record<string, number> = {
  亥: 1, 子: 1,
  丑: 2, 戌: 2,
  寅: 3, 酉: 3,
  卯: 4, 申: 4,
  辰: 5, 未: 5,
  巳: 6, 午: 6,
};

/** 世爻/动爻（含本命卦）推导结果 */
export interface ShiDongYaoResult {
  /** 本命卦（六十四卦名，河洛理数起卦） */
  benMingGua: string;
  /** 上卦（外卦，八卦名） */
  benMingGuaUp: string;
  /** 下卦（内卦，八卦名） */
  benMingGuaDn: string;
  /** 纳甲六爻地支（初爻→上爻） */
  sixYao: string[];
  /** 世爻（位置+地支+五行+配数） */
  shiYao: LiuNianYao;
  /** 动爻（位置+地支+五行+配数） */
  dongYao: LiuNianYao;
}

/** 一爻：位置(1初~6上) + 地支 + 五行 + 地支配数 */
export interface LiuNianYao {
  pos: number;
  zhi: string;
  wx: string;
  peiShu: number;
}

/** 大定流年数条目：数 + 二十四位含义 + 组合属性 + 偶吉奇凶 */
export interface LiuNianShuEntry {
  n: number;
  yi: string;
  attr: string;
  ji: boolean;
}

/** 断流月：一个月干支的推算结果 */
export interface LiuYueDetail {
  yueGz: string;
  liuYueZhiShu: number;
  /** 秩数配天干 */
  gan: string;
  /** 流月卦（移干换卦） */
  gua: string;
  /** 大定流月数 */
  liuYueShu: number[];
  /** 流月错综数 */
  cuoZongShu: number;
  /** 断流月诀命中条文 */
  jue: string[];
}

/** 单个流年的完整推算 */
export interface LiuNianYear {
  gz: string;
  /** 流命数 */
  liuMing: number;
  /** 宫位（元/会/运/世） */
  gong: string;
  /** 流年秩数 */
  zhiShu: number;
  /** 秩数配天干 */
  gan: string;
  /** 流年卦（移干换卦，可含多卦字符串） */
  gua: string;
  sanYuan: SanYuanResult;
  /** 三元五音（天/地/人元不全时为 null） */
  wuYin: string | null;
  /** 大定流年数（含含义与吉凶） */
  shu: LiuNianShuEntry[];
  /** 12 流月（五虎遁，寅月起） */
  liuYue: LiuYueDetail[];
}

/** 大定数理推流年完整结果 */
export interface DaDingLiuNianResult {
  pillars: DadingPillars;
  gender: "男" | "女";
  benMingGua: string;
  benMingGuaUp: string;
  benMingGuaDn: string;
  sixYao: string[];
  shiYao: LiuNianYao;
  dongYao: LiuNianYao;
  /** 本命数 = Σ四柱错综数 + 年支阴阳策 */
  benMing: number;
  /** 本命数构成明细（如 "54＋162＋72＋162＋年支策0"） */
  benMingDetail: string;
  years: LiuNianYear[];
  /** 编排过程步骤（供算法步骤 Tab 展示） */
  calcSteps: string[];
}

/**
 * 世爻/动爻自动推导：本命卦（szXianTian）→ 纳甲六爻 → SHIWEI 世爻位；日支定动爻位。
 */
export function deriveShiDongYao(pillars: DadingPillars, gender: "男" | "女"): ShiDongYaoResult {
  const xt = szXianTian(pillars, gender);
  const gua = xt.gua;
  const up = xt.up;
  const dn = xt.dn;
  const sixYao = (NAJIA[dn] ?? []).slice(0, 3).concat((NAJIA[up] ?? []).slice(3, 6));
  const shiPos = SHIWEI[gua];
  if (shiPos == null) throw new Error("京房八宫世爻表无此卦：" + gua);
  const dongPos = RI_ZHI_DONG_YAO_POS[pillars.day[1]];
  if (dongPos == null) throw new Error("日支定爻位表无此支：" + pillars.day[1]);
  const mkYao = (pos: number, zhi: string): LiuNianYao => ({
    pos,
    zhi,
    wx: ZHI_WX[zhi],
    peiShu: zhiPeiShu(zhi),
  });
  return {
    benMingGua: gua,
    benMingGuaUp: up,
    benMingGuaDn: dn,
    sixYao,
    shiYao: mkYao(shiPos, sixYao[shiPos - 1]),
    dongYao: mkYao(dongPos, sixYao[dongPos - 1]),
  };
}

const GAN_ORDER = ["甲", "乙", "丙", "丁", "戊", "己", "庚", "辛", "壬", "癸"];
const ZHI_ORDER = ["子", "丑", "寅", "卯", "辰", "巳", "午", "未", "申", "酉", "戌", "亥"];
/** 五虎遁年上起月：年干 → 寅月天干（甲己丙 乙庚戊 丙辛庚 丁壬壬 戊癸甲） */
const WU_HU_START: Record<string, string> = {
  甲: "丙", 乙: "戊", 丙: "庚", 丁: "壬", 戊: "甲",
  己: "丙", 庚: "戊", 辛: "庚", 壬: "壬", 癸: "甲",
};

/**
 * 五虎遁生流年 12 个月干支（寅月起，至丑月）。
 * 例：甲子年 → 丙寅 丁卯 戊辰 己巳 庚午 辛未 壬申 癸酉 甲戌 乙亥 丙子 丁丑。
 */
export function liuNianMonthGanZhi(yearGzStr: string): string[] {
  const start = WU_HU_START[yearGzStr[0]];
  if (!start) throw new Error("五虎遁无此年干：" + yearGzStr[0]);
  const startIdx = GAN_ORDER.indexOf(start);
  const out: string[] = [];
  for (let i = 0; i < 12; i++) {
    out.push(GAN_ORDER[(startIdx + i) % 10] + ZHI_ORDER[(i + 2) % 12]);
  }
  return out;
}

/**
 * 大定数理推流年主编排（体系②）。
 * @param pillars 四柱干支（格式同 DadingPillars）
 * @param gender 性别
 * @param liuNianGzList 流年干支列表（60甲子任意子集，去重保留顺序）
 */
export function calcDaDingLiuNian(
  pillars: DadingPillars,
  gender: "男" | "女",
  liuNianGzList: string[],
): DaDingLiuNianResult {
  const steps: string[] = [];
  const sd = deriveShiDongYao(pillars, gender);
  steps.push(`本命卦（河洛起卦）：${sd.benMingGua}（${sd.benMingGuaUp}上${sd.benMingGuaDn}下）`);
  steps.push(`纳甲六爻（初→上）：${sd.sixYao.join("、")}`);
  steps.push(`世爻：第${sd.shiYao.pos}爻 ${sd.shiYao.zhi}（${sd.shiYao.wx}，配数${sd.shiYao.peiShu}）`);
  steps.push(`动爻：日支${pillars.day[1]}定第${sd.dongYao.pos}爻 ${sd.dongYao.zhi}（${sd.dongYao.wx}，配数${sd.dongYao.peiShu}）`);

  const pillarsArr = [pillars.year, pillars.month, pillars.day, pillars.hour];
  const cuo = pillarsArr.map((gz) => cuoZongShu(gz));
  const nianZhi = pillars.year[1];
  const benMing = dadingLiunianBenMingShu(cuo, nianZhi);
  const ce = benMing - cuo.reduce((a, b) => a + b, 0);
  const benMingDetail =
    `${cuo.join("＋")}${ce > 0 ? `＋年支${nianZhi}阴阳策${ce}` : ""}＝${benMing}`;
  steps.push(`四柱错综数：${pillarsArr.map((g, i) => `${g}=${cuo[i]}`).join("、")}`);
  steps.push(`本命数：${benMing}（${benMingDetail}）`);

  const years: LiuNianYear[] = [];
  const seen = new Set<string>(); // 去重保留顺序（与 docstring 契约一致）
  for (const gz of liuNianGzList) {
    if (seen.has(gz)) continue;
    seen.add(gz);
    const liuMing = liuMingShu(benMing, sd.shiYao.peiShu, sd.dongYao.peiShu, cuoZongShu(gz));
    const gong = liuMingGong(liuMing);
    const zhiShu = liuNianZhiShu(liuMing, gz, sd.shiYao.wx, sd.dongYao.wx, { gong });
    const guaRes = zhiShuToGua(gong, zhiShu);
    const sy = sanYuan(guaRes.gua);
    // 五音取天元×人元（公式层形参名 diYuanGua 有歧义，此处第二参实为人元，勿改）
    const wuYin = sy.di && sy.ren ? wuYinOf(sy.tian, sy.ren) : null;
    const shu: LiuNianShuEntry[] = daDingLiuNianShu(gz, guaRes.gua).map((n) => ({
      n,
      yi: liuNianShuYi(n),
      attr: liuNianShuAttr(n),
      ji: isJi(n),
    }));
    const months: LiuYueDetail[] = liuNianMonthGanZhi(gz).map((yueGz) => {
      const r = liuYue(gong, zhiShu, yueGz);
      return {
        yueGz,
        liuYueZhiShu: r.liuYueZhiShu,
        gan: r.gan,
        gua: r.gua,
        liuYueShu: r.liuYueShu,
        cuoZongShu: r.cuoZongShu,
        jue: liuYueJue(r.liuYueShu),
      };
    });
    steps.push(
      `流年${gz}：流命数 ${liuMing}（${benMing}−5×${sd.shiYao.peiShu}−${sd.dongYao.peiShu}＋错综${cuoZongShu(gz)}）→ ${gong}位 → 秩数 ${zhiShu} → 配天干 ${guaRes.ganzhi} → 卦 ${guaRes.gua}${wuYin ? ` → 三元五音 ${wuYin}` : ""}`,
    );
    steps.push(`流年${gz}断流月：${months.map((m) => `${m.yueGz}=${m.liuYueZhiShu}(${m.gua})`).join(" ")}`);
    years.push({ gz, liuMing, gong, zhiShu, gan: guaRes.ganzhi, gua: guaRes.gua, sanYuan: sy, wuYin, shu, liuYue: months });
  }

  return {
    pillars,
    gender,
    benMingGua: sd.benMingGua,
    benMingGuaUp: sd.benMingGuaUp,
    benMingGuaDn: sd.benMingGuaDn,
    sixYao: sd.sixYao,
    shiYao: sd.shiYao,
    dongYao: sd.dongYao,
    benMing,
    benMingDetail,
    years,
    calcSteps: steps,
  };
}

/**
 * 默认流年列表：从出生公历年干支起连续 count 年（立春近似按年首，与交付包 yearGz 口径一致）。
 */
export function defaultLiuNianList(birthYear: number, count = 10): string[] {
  return Array.from({ length: count }, (_, i) => yearGz(birthYear + i));
}
