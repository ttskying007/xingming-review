/**
 * 明译天文书七曜性格测试（B112 深度文献补全；B328 诚实化）
 *
 * ★B328 勘误：本地语料库未收录《明译天文书》，d5168.com 转录不可作本地
 * 校勘锚；七曜气质表降级 developer_note 通行口径（燥湿寒温维度）。
 */
import { describe, it, expect } from "vitest";
import { QIYAO_XINGGE, getQiyaoXingge, mingduXingge } from "../../src/engine/qizheng/qizheng_xingge.ts";
import { readFileSync } from "node:fs";
import path from "node:path";

describe("七曜性格库（明译天文书）", () => {
  it("七曜全收录", () => {
    expect(Object.keys(QIYAO_XINGGE)).toHaveLength(7);
    for (const s of ["太阳", "太阴", "土星", "木星", "火星", "金星", "水星"]) {
      expect(QIYAO_XINGGE[s]).toBeDefined();
    }
  });

  it("燥湿与寒温属性正确", () => {
    expect(QIYAO_XINGGE["太阳"].zaoShi).toBe("燥");
    expect(QIYAO_XINGGE["太阴"].zaoShi).toBe("湿");
    expect(QIYAO_XINGGE["火星"].zaoShi).toBe("燥");
    expect(QIYAO_XINGGE["金星"].zaoShi).toBe("湿");
    expect(QIYAO_XINGGE["水星"].zaoShi).toBe("不定");
    expect(QIYAO_XINGGE["土星"].hanWen).toBe("寒");
    expect(QIYAO_XINGGE["火星"].hanWen).toBe("极热");
  });

  it("描述含明译天文书出处", () => {
    expect(QIYAO_XINGGE["太阳"].desc).toContain("明译天文书");
    expect(QIYAO_XINGGE["水星"].desc).toContain("属气生风");
  });

  it("mingduXingge 返回命度主性格或未载", () => {
    expect(mingduXingge("太阳")).toContain("性热且燥");
    expect(mingduXingge("不存在的星")).toContain("未载");
  });

  it("接入星格特征（qizheng_classic_link 引用）", () => {
    const src = readFileSync(path.resolve(process.cwd(), "src/engine/qizheng/qizheng_classic_link.ts"), "utf-8");
    expect(src).toContain("mingduXingge");
    expect(src).toContain("说七曜性格");
  });
});
