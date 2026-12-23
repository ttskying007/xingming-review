/**
 * B1763 暗金的煞（一曰吟呻 / 二曰破碎 / 三曰白衣）—— 《三命通会》L94800+ 段：
 * 「子午卯酉在巳、寅申巳亥在酉、辰戌丑未在丑……巳者金生之地……故曰吟呻；
 *  酉者金旺之地……故曰破碎；丑乃金之库墓……故曰白衣；五行中惟金能煞物故总名曰暗金的煞」。
 * 判据：年支三正组（子午卯酉/寅申巳亥/辰戌丑未）→ 柱支见对应金局支（巳/酉/丑）。
 * 原文缓解：「与贵人建禄并则稍慢」→ 命见年干贵人或禄位支时注记降险；
 * 诚实登记：夭丧刑伤/癞病瘫痪/流血伤残/水蛊毒药等健康寿元细化句不输出（红线），
 * 「入贵格则无害」格局域不实装，仅输出防象注记。
 */
import { GAN_MAP } from "./shensha_calc.ts";
import { BRANCHES as DIZHI } from "../constants.ts";

/** 三正组（按支序 i%3 归组，数学恒等：子午卯酉 i%3=0 / 辰戌丑未 i%3=1 / 寅申巳亥 i%3=2） */
const ANJIN_TARGET: Readonly<Record<number, { zhi: string; name: string; reason: string }>> = {
  0: { zhi: "巳", name: "吟呻", reason: "金生之地主杖楚刑狱呻吟之灾" },
  2: { zhi: "酉", name: "破碎", reason: "金旺之地煞物当时主支离流血之灾" },
  1: { zhi: "丑", name: "白衣", reason: "金之库墓临鬼门主妨害丧服哭泣之事" },
};

export interface AnjinShaResult {
  /** 命中暗金的煞 */
  hit: boolean;
  /** 煞名（吟呻/破碎/白衣） */
  name: string;
  /** 缓解（贵人/建禄并见，原文「稍慢」） */
  mitigated: boolean;
  /** 防象注记（空串=未命中） */
  detail: string;
}

export function assessAnjinSha(yearZhi: string, pillars: { gan: string; zhi: string }[]): AnjinShaResult {
  const yi = DIZHI.indexOf(yearZhi);
  if (yi < 0) return { hit: false, name: "", mitigated: false, detail: "" };
  const grp = yi % 3;
  const t = ANJIN_TARGET[grp];
  const hit = pillars.some((p) => p.zhi === t.zhi);
  if (!hit) return { hit: false, name: "", mitigated: false, detail: "" };
  // 缓解：柱支见年干贵人位，或柱支见年干禄位（原文「与贵人建禄并则稍慢」）
  const tianyi = GAN_MAP.tianyi as unknown as Record<string, string[]>;
  const lu = GAN_MAP.lu as unknown as Record<string, string[]>;
  const yGan = pillars.find((p) => p.zhi === t.zhi)?.gan ?? "";
  const isTianyi = tianyi[yGan]?.includes(t.zhi) ?? false;
  const isLu = lu[yGan]?.includes(t.zhi) ?? false; // B1767 勘误：GAN_MAP.lu 为数组（B1763 首版误作字符串致建禄缓解恒否）
  const mitigated = isTianyi || isLu;
  const detail = `暗金的煞（${t.name}，${t.reason}，${mitigated ? "与贵人建禄并稍慢，" : ""}防象注记，《三命通会》论暗金的煞段；健康寿元细化句依红线不输出）`;
  return { hit: true, name: t.name, mitigated, detail };
}
