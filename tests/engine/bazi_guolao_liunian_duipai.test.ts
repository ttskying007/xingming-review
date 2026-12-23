/**
 * 八字果老流年神煞对拍（B239）：披头/血刃/浮沉/豹尾
 *
 * 语料锚：
 * - 披头=(4−年支)%12：《星学大成》「披头以子年加辰逆数」明文 + 张果星宗流年表
 *   「辰卯寅丑子亥戌酉申未午巳」（docs/gj/txt/xingxue_dacheng.txt L429、zhangguo_xingzong.txt L816）
 * - 血刃=浮沉=(10−年支)%12：《星学大成》歌「血刃浮沉及解神戌上分明」+ 张果表
 *   「戌酉申未午巳辰卯寅丑子亥」（同列同位，xingxue_dacheng.txt L495、zhangguo_xingzong.txt L811-813）
 * - 豹尾=[10,7,4,1][年支%4]（黄幡三合墓对冲）：协纪辨方书·广圣历「黄幡：寅午戌岁在戌，
 *   申子辰岁在辰，亥卯未岁在未，巳酉丑岁在丑」+乾坤宝典「豹尾常居黄幡对冲」，
 *   按语四组（黄幡即官符/白虎/太岁，豹尾即吊客/丧门/岁破）全自洽（xieli_bianfang.txt L41323）；
 *   张果表寅卯组「未/戌」系抄讹（寅年应戌=寅午戌火局墓）
 *
 * 引擎旧值：披头+4（辰起顺）、血刃+7（未起顺）、浮沉=亡神位、豹尾=年支−3 均无古籍锚，废置。
 */
import { describe, expect, it } from "vitest";
import { calculatePalaceShensha, calculatePillarShensha } from "../../src/engine/bazi/bazi_engine";

const DIZHI = ["子", "丑", "寅", "卯", "辰", "巳", "午", "未", "申", "酉", "戌", "亥"];

const probe = (zhi: string, yearZhi: string) =>
  calculatePalaceShensha(zhi, yearZhi, "子", "甲", "甲", "子", "子");

describe("果老流年神煞 B239 对拍", () => {
  it("擎天/游奕混植移除：旧年支+3/+11 位 12 支全不命中（B260 干支组合系判决）", () => {
    for (let z = 0; z < 12; z++) {
      // 旧擎天=yIdx+3、旧游奕=yIdx+11（恰为+3 对冲，游奕随擎天联动）
      expect(probe(DIZHI[(z + 3) % 12], DIZHI[z]), `${DIZHI[z]}年旧擎天位`).not.toContain("擎天");
      expect(probe(DIZHI[(z + 11) % 12], DIZHI[z]), `${DIZHI[z]}年旧游奕位`).not.toContain("游奕");
    }
  });

  it("披头=辰起子年逆数：12 支全对拍（旧 +4 顺位不命中）", () => {
    for (let z = 0; z < 12; z++) {
      const pos = (4 - z + 12) % 12;
      expect(probe(DIZHI[pos], DIZHI[z]), `${DIZHI[z]}年披头应在${DIZHI[pos]}`).toContain("披头");
      const oldPos = (z + 4) % 12;
      if (oldPos !== pos) {
        // 子/午年新旧位重合（z+4≡4−z），排除
        expect(probe(DIZHI[oldPos], DIZHI[z]), `旧位不命中`).not.toContain("披头");
      }
    }
  });

  it("血刃=浮沉=戌起子年逆数：12 支全对拍（旧 +7 位/亡神位不命中）", () => {
    for (let z = 0; z < 12; z++) {
      const pos = (10 - z + 12) % 12;
      const r = probe(DIZHI[pos], DIZHI[z]);
      expect(r, `${DIZHI[z]}年血刃应在${DIZHI[pos]}`).toContain("血刃");
      expect(r, `${DIZHI[z]}年浮沉应在${DIZHI[pos]}`).toContain("浮沉");
      expect(probe(DIZHI[(z + 7) % 12], DIZHI[z]), `旧血刃位不命中`).not.toContain("血刃");
    }
  });

  it("地解=年系六阴位（子丑未寅卯申辰巳酉午未戌申酉亥戌亥午）：12 支全对拍+月时不变性", () => {
    // 协纪歷例+张果表双源逐字一致；引擎旧月系不规则映射废置
    const P = [7, 7, 8, 8, 9, 9, 10, 10, 11, 11, 6, 6];
    for (let z = 0; z < 12; z++) {
      const a = probe(DIZHI[P[z]], DIZHI[z]);
      expect(a, `${DIZHI[z]}年地解应在${DIZHI[P[z]]}`).toContain("地解");
      // 月支/时支扰动不变性（旧式受月支索引扰动应无此性质）
      const b = calculatePalaceShensha(DIZHI[P[z]], DIZHI[z], "子", "甲", "甲", "午", "卯");
      expect(b, `地解不随月时漂移`).toContain("地解");
    }
  });

  it("三丘五墓=月系季节位（春丑夏辰秋未冬戌+对宫）：12 月支全对拍+年支不变性", () => {
    // 神峰通考歌：春丑夏龙秋即未，三冬逢犬是三丘，欲知五墓对宫是
    const P = [10, 10, 1, 1, 1, 4, 4, 4, 7, 7, 7, 10]; // DIZHI 序（子月起）：亥子丑月冬→戌、寅卯辰春→丑、巳午未夏→辰、申酉戌秋→未
    for (let m = 0; m < 12; m++) {
      expect(calculatePalaceShensha(DIZHI[P[m]], "子", "子", "甲", "甲", DIZHI[m], "子"),
        `${DIZHI[m]}月三丘应在${DIZHI[P[m]]}`).toContain("三丘");
      expect(calculatePalaceShensha(DIZHI[(P[m] + 6) % 12], "子", "子", "甲", "甲", DIZHI[m], "子"),
        `${DIZHI[m]}月五墓应在${DIZHI[(P[m] + 6) % 12]}`).toContain("五墓");
    }
  });

  it("B243 黄黑道十二神混植移除：十条年支化条目在任意年支/宫位组合均不再产出", () => {
    const REMOVED = ["天刑", "朱雀", "天牢", "玄武", "勾陈", "河魁", "明堂", "青龙", "司命", "金匮", "天罡"];
    for (let z = 0; z < 12; z++) {
      for (let p = 0; p < 12; p++) {
        const r = probe(DIZHI[p], DIZHI[z]);
        for (const star of REMOVED) {
          expect(r, `${DIZHI[z]}年${DIZHI[p]}宫不应含${star}`).not.toContain(star);
        }
      }
    }
  });

  it("白虎=岁后四辰：12 支全对拍+按语自洽（寅申巳亥年黄幡即白虎位）+旧 +9 位不命中", () => {
    // 协纪人元秘枢经+曹震圭三合后辰例+果老驾前@8 同位
    for (let z = 0; z < 12; z++) {
      const pos = (z + 8) % 12;
      expect(probe(DIZHI[pos], DIZHI[z]), `${DIZHI[z]}年白虎应在${DIZHI[pos]}`).toContain("白虎");
      expect(probe(DIZHI[(z + 9) % 12], DIZHI[z]), `旧位不命中`).not.toContain("白虎");
    }
    // 按语自洽：寅申巳亥年白虎位=黄幡位（寅年戌/申年辰/巳年丑/亥年未）
    expect(probe("戌", "寅")).toContain("白虎");
    expect(probe("辰", "申")).toContain("白虎");
    expect(probe("丑", "巳")).toContain("白虎");
    expect(probe("未", "亥")).toContain("白虎");
  });

  it("黄幡=三合墓位（申子辰→辰寅午戌→戌巳酉丑→未亥卯未→丑）：12 支全对拍+按语自洽+旧对冲位不命中", () => {
    // 协纪广圣历明文；旧表各局写成对冲位（与豹尾镜像混淆）
    const HF: Record<number, number> = { 0: 4, 4: 4, 8: 4, 2: 10, 6: 10, 10: 10, 5: 1, 9: 1, 1: 1, 11: 7, 3: 7, 7: 7 };
    for (let z = 0; z < 12; z++) {
      const pos = HF[z];
      expect(probe(DIZHI[pos], DIZHI[z]), `${DIZHI[z]}年黄幡应在${DIZHI[pos]}`).toContain("黄幡");
      // 与豹尾互补：同一年黄幡宫与豹尾宫应为对冲
      const bw = [10, 7, 4, 1][z % 4];
      expect((pos + 6) % 12, `黄幡${pos}豹尾${bw}应对冲`).toBe(bw);
    }
  });

  it("天解=戌起子年逆数（补建）：12 支全对拍+与血刃/浮沉同位", () => {
    for (let z = 0; z < 12; z++) {
      const pos = (10 - z + 12) % 12;
      const r = probe(DIZHI[pos], DIZHI[z]);
      expect(r, `${DIZHI[z]}年天解应在${DIZHI[pos]}`).toContain("天解");
      expect(r, `天解与血刃同位`).toContain("血刃");
      expect(r, `天解与浮沉同位`).toContain("浮沉");
    }
  });

  it("红鸾=卯起子年逆数+天喜对冲（神峰鵉喜歌）：12 支全对拍", () => {
    // 神峰通考鵉喜二德解神歌「卯起红鸾逆数通，欲知天喜是相冲」——B239 遗留 defer 闭合
    for (let z = 0; z < 12; z++) {
      const pos = (3 - z + 12) % 12;
      const r = probe(DIZHI[pos], DIZHI[z]);
      expect(r, `${DIZHI[z]}年红鸾应在${DIZHI[pos]}`).toContain("红鸾");
      const r2 = probe(DIZHI[(pos + 6) % 12], DIZHI[z]);
      expect(r2, `${DIZHI[z]}年天喜应在红鸾对冲`).toContain("天喜");
      // 旧大耗=天喜同位（红鸾+6）；负断言：非冲位不命中（排除红鸾天喜重合年支）
      if (z % 6 !== 3) {
        const r3 = probe(DIZHI[(pos + 1) % 12], DIZHI[z]);
        expect(r3, `${DIZHI[z]}年红鸾不应落在邻位`).not.toContain("红鸾");
      }
    }
  });

  it("B246 月神八条协纪历例对拍：天医/圣心/续世/天吏/大时/月虚/五虚/五离", () => {
    // 协纪辨方书·义例历例（L52156/L79393/L79735/L77068/L76761/L76256/L69345/L71227）
    // k=寅起月序：k%2 阳月阴月交替；四仲=[9,6,3,0] 逆、四季=[1,10,7,4] 逆
    const probeM = (palace: string, mIdx: number) =>
      calculatePalaceShensha(palace, "子", "子", "甲", "甲", DIZHI[mIdx], "子");
    for (let mIdx = 0; mIdx < 12; mIdx++) {
      const k = (mIdx - 2 + 12) % 12;
      expect(probeM(DIZHI[(k + 10) % 12], mIdx), `${DIZHI[mIdx]}月天医`).toContain("天医");
      // 圣心：阳月（k 偶）亥子丑寅卯辰序、阴月巳午未申酉戌序
      const sx = k % 2 === 0 ? (11 + k / 2) % 12 : (5 + (k - 1) / 2) % 12;
      expect(probeM(DIZHI[sx], mIdx), `${DIZHI[mIdx]}月圣心`).toContain("圣心");
      // 续世：正丑未寅申卯酉…（k 偶：(k/2+1)%12；k 奇：(k+7)/2+... 未表展开）
      const xs = k % 2 === 0 ? (1 + k / 2) % 12 : (7 + (k - 1) / 2) % 12;
      expect(probeM(DIZHI[xs], mIdx), `${DIZHI[mIdx]}月续世`).toContain("续世");
      expect(probeM(DIZHI[[9, 6, 3, 0][k % 4]], mIdx), `天吏逆四仲`).toContain("天吏");
      expect(probeM(DIZHI[[3, 0, 9, 6][k % 4]], mIdx), `大时逆四仲`).toContain("大时");
      expect(probeM(DIZHI[[1, 10, 7, 4][k % 4]], mIdx), `月虚逆四季`).toContain("月虚");
    }
    // 五虚=季三合绝辰（春巳酉丑夏申子辰秋亥卯未冬寅午戌）
    const seasons = [["寅", "卯", "辰", [5, 9, 1]], ["巳", "午", "未", [8, 0, 4]],
      ["申", "酉", "戌", [11, 3, 7]], ["亥", "子", "丑", [2, 6, 10]]];
    for (const [a, b, c, xs] of seasons as [string, string, string, number[]][]) {
      for (const m of [DIZHI.indexOf(a), DIZHI.indexOf(b), DIZHI.indexOf(c)]) {
        for (const x of xs) {
          expect(probeM(DIZHI[x], m), `${DIZHI[m]}月五虚应在${DIZHI[x]}`).toContain("五虚");
        }
      }
    }
    // 五离=申酉支固定（不系月）
    for (let m = 0; m < 12; m++) {
      expect(probeM("申", m), `申宫恒五离`).toContain("五离");
      expect(probeM("酉", m), `酉宫恒五离`).toContain("五离");
      expect(probeM("午", m), `午宫不五离`).not.toContain("五离");
    }
  });

  it("B247 血支/天贼/地火协纪历例对拍+往亡血忌零改动确认：12 月支全对拍", () => {
    // 星历考元/协纪历例：血支正丑顺行、天贼正丑逆行、地火正戌逆行（月厌）；
    // 往亡孟仲季序+血忌正丑未寅序与引擎逐位全同（0 改动确认）
    const probeM = (palace: string, mIdx: number) =>
      calculatePalaceShensha(palace, "子", "子", "甲", "甲", DIZHI[mIdx], "子");
    for (let mIdx = 0; mIdx < 12; mIdx++) {
      const k = (mIdx - 2 + 12) % 12;
      expect(probeM(DIZHI[(k + 1) % 12], mIdx), `${DIZHI[mIdx]}月血支`).toContain("血支");
      expect(probeM(DIZHI[(1 - k + 12) % 12], mIdx), `${DIZHI[mIdx]}月天贼`).toContain("天贼");
      expect(probeM(DIZHI[(10 - k + 12) % 12], mIdx), `${DIZHI[mIdx]}月地火`).toContain("地火");
      // 往亡：孟仲季序 [寅巳申亥,卯午酉子,辰未戌丑] 逐月直表
      const ww = [2, 5, 8, 11, 3, 6, 9, 0, 4, 7, 10, 1][k];
      expect(probeM(DIZHI[ww], mIdx), `往亡`).toContain("往亡");
      // 血忌：正丑未寅申卯酉辰戌巳亥午子（k 偶 (k/2+1)%12，k 奇 (k+13)/2 序）
      const xj = k % 2 === 0 ? (1 + k / 2) % 12 : (7 + (k - 1) / 2) % 12;
      expect(probeM(DIZHI[xj], mIdx), `血忌`).toContain("血忌");
    }
  });

  it("B248 归忌/游祸锚外补全+六仪/月厌对拍：归忌零改动+六仪厌对+月厌阴建", () => {
    // 协纪历例：归忌孟丑仲寅季子（后汉书历法同，引擎逐位全同 0 改动）；
    // 六仪正起辰逆行=厌对（按语「厌对之即为六仪明甚」）；月厌正起戌逆行=阴建
    const probeM = (palace: string, mIdx: number) =>
      calculatePalaceShensha(palace, "子", "子", "甲", "甲", DIZHI[mIdx], "子");
    for (let mIdx = 0; mIdx < 12; mIdx++) {
      const k = (mIdx - 2 + 12) % 12;
      // 归忌：孟月（k%3==0）丑、仲月（k%3==1）寅、季月（k%3==2）子
      const gj = k % 3 === 0 ? 1 : k % 3 === 1 ? 2 : 0;
      expect(probeM(DIZHI[gj], mIdx), `${DIZHI[mIdx]}月归忌`).toContain("归忌");
      // 六仪=月厌冲（厌=(10−k)%12 起戌逆行；仪=(4−k)%12 起辰逆行）
      expect(probeM(DIZHI[(4 - k + 12) % 12], mIdx), `${DIZHI[mIdx]}月六仪`).toContain("六仪");
      expect(probeM(DIZHI[(10 - k + 12) % 12], mIdx), `${DIZHI[mIdx]}月月厌`).toContain("月厌");
    }
  });

  it("B249 天赦/天愿/四相/时德协纪历例对拍：干支组合复活+夏组勘误", () => {
    // 协纪/总要历：天赦春戊寅夏甲午秋戊申冬甲子；天愿逐月干支；四相春丙丁夏戊巳秋壬癸
    // 冬甲乙；时德春午夏辰秋子冬寅（我生者阳辰）
    const SEASONS: [string[], string][] = [
      [["寅", "卯", "辰"], "春"], [["巳", "午", "未"], "夏"],
      [["申", "酉", "戌"], "秋"], [["亥", "子", "丑"], "冬"]];
    const tianshe: Record<string, [string, string]> = {
      春: ["戊", "寅"], 夏: ["甲", "午"], 秋: ["戊", "申"], 冬: ["甲", "子"] };
    const sixiang: Record<string, string[]> = {
      春: ["丙", "丁"], 夏: ["戊", "己"], 秋: ["壬", "癸"], 冬: ["甲", "乙"] };
    const shide: Record<string, string> = { 春: "午", 夏: "辰", 秋: "子", 冬: "寅" };
    const tianyuan: Record<string, [string, string]> = {
      寅: ["甲", "午"], 卯: ["甲", "戌"], 辰: ["乙", "酉"], 巳: ["丙", "子"],
      午: ["丁", "丑"], 未: ["戊", "午"], 申: ["甲", "寅"], 酉: ["丙", "辰"],
      戌: ["辛", "卯"], 亥: ["戊", "辰"], 子: ["甲", "子"], 丑: ["癸", "未"] };
    for (const [months, sn] of SEASONS) {
      const [sg, sz] = tianshe[sn];
      expect(calculatePalaceShensha(sz, "子", sz, sg, "甲", months[0], "子"),
        `${sn}天赦${sg}${sz}`).toContain("天赦");
      expect(calculatePalaceShensha(sz, "子", sz, sg === "戊" ? "甲" : "戊", "甲", months[0], "子"),
        `非赦干不命`).not.toContain("天赦");
      for (const g of sixiang[sn]) {
        expect(calculatePalaceShensha(DIZHI[(DIZHI.indexOf(months[0]) + 3) % 12], "子", "子", g, "甲", months[0], "子"),
          `${sn}四相${g}`).toContain("四相");
      }
      expect(calculatePalaceShensha(shide[sn], "子", "子", "甲", "甲", months[0], "子"),
        `${sn}时德${shide[sn]}`).toContain("时德");
    }
    for (const m of Object.keys(tianyuan) as (keyof typeof tianyuan)[]) {
      const [g, z] = tianyuan[m];
      expect(calculatePalaceShensha(z, "子", z, g, "甲", m, "子"), `${m}月天愿${g}${z}`).toContain("天愿");
    }
  });

  it("B250 大杀=岁三合旺位（将星四正）：12 支全对拍+旧墓位不命中", () => {
    // 协纪引明时总要「子年起子逆行四仲」+考原逐位明文：申子辰→子、巳酉丑→酉、
    // 寅午戌→午、亥卯未→卯；旧墓位（戌辰未丑=豹尾位）不命中
    const jiangxing: Record<string, string> = {
      子: "子", 辰: "子", 申: "子", 酉: "酉", 巳: "酉", 丑: "酉",
      午: "午", 寅: "午", 戌: "午", 卯: "卯", 亥: "卯", 未: "卯" };
    for (const y of Object.keys(jiangxing) as (keyof typeof jiangxing)[]) {
      expect(calculatePalaceShensha(jiangxing[y], y, "子", "甲", "甲", "寅", "子"),
        `${y}年大杀旺位`).toContain("大杀");
    }
    for (const y of ["申", "巳", "寅", "亥"]) {
      const mu = jiangxing[y] === "子" ? "戌" : jiangxing[y] === "酉" ? "辰" : jiangxing[y] === "午" ? "未" : "丑";
      expect(calculatePalaceShensha(mu, y, "子", "甲", "甲", "寅", "子"),
        `${y}年旧墓位不命`).not.toContain("大杀");
    }
  });

  it("B251 母仓四季生我位对拍：12 月支全对拍+旧冬组巳午不命中", () => {
    // 协纪历例：春亥子夏寅卯秋辰戌丑未冬申酉（生我者为母积藏为仓）；
    // 旧冬组巳午全错（与夏组镜像互窜）不命中
    const mc: Record<string, string[]> = {
      寅: ["亥", "子"], 卯: ["亥", "子"], 辰: ["亥", "子"],
      巳: ["寅", "卯"], 午: ["寅", "卯"], 未: ["寅", "卯"],
      申: ["辰", "戌", "丑", "未"], 酉: ["辰", "戌", "丑", "未"], 戌: ["辰", "戌", "丑", "未"],
      亥: ["申", "酉"], 子: ["申", "酉"], 丑: ["申", "酉"] };
    for (const m of Object.keys(mc) as (keyof typeof mc)[]) {
      for (const z of mc[m]) {
        expect(calculatePalaceShensha(z, "子", "子", "甲", "甲", m, "子"),
          `${m}月母仓${z}`).toContain("母仓");
      }
    }
    // 旧冬组巳午不命中
    for (const m of ["亥", "子", "丑"]) {
      for (const z of ["巳", "午"]) {
        expect(calculatePalaceShensha(z, "子", "子", "甲", "甲", m, "子"),
          `${m}月旧冬位不命`).not.toContain("母仓");
      }
    }
  });

  it("B252 五富三合长生合位+民日死绝辰：12 月支全对拍+旧错位不命中", () => {
    // 协纪历例：五富正起亥顺行四孟（寅午戌→亥、亥卯未→寅、申子辰→巳、巳酉丑→申）；
    // 民日春午夏酉秋子冬卯（四时死绝之辰）
    const wf = ["亥", "寅", "巳", "申"];
    const mr = ["午", "酉", "子", "卯"];
    for (let mIdx = 0; mIdx < 12; mIdx++) {
      const k = (mIdx - 2 + 12) % 12;
      expect(calculatePalaceShensha(wf[k % 4], "子", "子", "甲", "甲", DIZHI[mIdx], "子"),
        `${DIZHI[mIdx]}月五富`).toContain("五富");
      expect(calculatePalaceShensha(mr[Math.floor(k / 3)], "子", "子", "甲", "甲", DIZHI[mIdx], "子"),
        `${DIZHI[mIdx]}月民日`).toContain("民日");
    }
    // 旧错位不命中：五富旧卯月子、民日旧冬组子寅辰
    expect(calculatePalaceShensha("子", "子", "子", "甲", "甲", "卯", "子")).not.toContain("五富");
    for (const [m, z] of [["亥", "子"], ["子", "寅"], ["丑", "辰"]]) {
      expect(calculatePalaceShensha(z, "子", "子", "甲", "甲", m, "子"), `${m}月旧民日位不命`).not.toContain("民日");
    }
  });

  it("B253 要安逐月明文对拍：12 月支全对拍+旧错循环不命中", () => {
    // 协纪·枢要历历例：正寅二申三卯四酉五辰六戌七巳八亥九午十子冬未腊丑
    const ya = ["寅", "申", "卯", "酉", "辰", "戌", "巳", "亥", "午", "子", "未", "丑"];
    const oldBad = ["午", "申", "戌", "子", "寅", "辰", "午", "申", "戌", "子", "寅", "辰"];
    const M = ["寅", "卯", "辰", "巳", "午", "未", "申", "酉", "戌", "亥", "子", "丑"];
    for (let i = 0; i < 12; i++) {
      expect(calculatePalaceShensha(ya[i], "子", "子", "甲", "甲", M[i], "子"),
        `${M[i]}月要安`).toContain("要安");
      if (oldBad[i] !== ya[i]) {
        expect(calculatePalaceShensha(oldBad[i], "子", "子", "甲", "甲", M[i], "子"),
          `${M[i]}月旧错位不命`).not.toContain("要安");
      }
    }
  });

  it("B254 五合寅卯固定（与五离申酉同构对称）：正负断言", () => {
    // 协纪·考原「五合者寅卯日也…反此则为申酉」：五合寅卯支固定不系月
    for (const z of ["寅", "卯"]) {
      expect(calculatePalaceShensha(z, "子", "子", "甲", "甲", "寅", "子"),
        `${z}宫五合`).toContain("五合");
    }
    for (const z of ["申", "酉", "午", "子"]) {
      expect(calculatePalaceShensha(z, "子", "子", "甲", "甲", "寅", "子"),
        `${z}宫非五合位`).not.toContain("五合");
    }
    // 月支不变性（不系月）
    for (const m of ["寅", "午", "戌", "申", "子"]) {
      expect(calculatePalaceShensha("卯", "子", "子", "甲", "甲", m, "子"),
        `${m}月卯宫恒五合`).toContain("五合");
    }
  });

  it("B255 天仓逆行十二辰+斗杓月建：12 月支全对拍+旧位不命中", () => {
    // 协纪历例：天仓正起寅逆行（寅寅卯丑辰子…）；星学大成：斗杓=月建所在辰
    const tc = ["寅", "丑", "子", "亥", "戌", "酉", "申", "未", "午", "巳", "辰", "卯"];
    const M = ["寅", "卯", "辰", "巳", "午", "未", "申", "酉", "戌", "亥", "子", "丑"];
    for (let i = 0; i < 12; i++) {
      expect(calculatePalaceShensha(tc[i], "子", "子", "甲", "甲", M[i], "子"),
        `${M[i]}月天仓${tc[i]}`).toContain("天仓");
      // 旧季节双辰位不命中（寅月丑/未非仓；丑唯卯月仓故跳过）
      if (M[i] !== "卯") {
        expect(calculatePalaceShensha("丑", "子", "子", "甲", "甲", M[i], "子"),
          `${M[i]}月丑非仓`).not.toContain("天仓");
      }
      expect(calculatePalaceShensha(M[i], "子", "子", "甲", "甲", M[i], "子"),
        `${M[i]}月月建=斗杓`).toContain("斗杓");
      expect(calculatePalaceShensha(DIZHI[(DIZHI.indexOf(M[i]) + 5) % 12], "子", "子", "甲", "甲", M[i], "子"),
        `${M[i]}月旧年+5 位不命斗杓`).not.toContain("斗杓");
    }
  });

  it("B256 月廉申起/月符午起/注受月表+月杀零改动确认", () => {
    // 张果星宗·月建吉凶星例：月廉正申顺行、月符正午顺行、注受子亥戌酉戌亥子丑寅卯寅丑；
    // 月杀协纪正丑逆四季与引擎现表逐位全同（零改动确认）
    const M = ["寅", "卯", "辰", "巳", "午", "未", "申", "酉", "戌", "亥", "子", "丑"];
    const zs = ["子", "亥", "戌", "酉", "戌", "亥", "子", "丑", "寅", "卯", "寅", "丑"];
    const ys = ["丑", "戌", "未", "辰", "丑", "戌", "未", "辰", "丑", "戌", "未", "辰"];
    for (let i = 0; i < 12; i++) {
      const mIdx = DIZHI.indexOf(M[i]);
      expect(calculatePalaceShensha(DIZHI[(mIdx + 6) % 12], "子", "子", "甲", "甲", M[i], "子"),
        `${M[i]}月月廉申起顺行`).toContain("月廉");
      expect(calculatePalaceShensha(DIZHI[(mIdx + 4) % 12], "子", "子", "甲", "甲", M[i], "子"),
        `${M[i]}月月符午起顺行`).toContain("月符");
      expect(calculatePalaceShensha(zs[i], "子", "子", "甲", "甲", M[i], "子"),
        `${M[i]}月注受`).toContain("注受");
      expect(calculatePalaceShensha(ys[i], "子", "子", "甲", "甲", M[i], "子"),
        `${M[i]}月月杀`).toContain("月杀");
    }
    // 旧年系位不命中：子年旧月廉位寅、旧月符/注受位丑（寅月新位申/午）
    expect(calculatePalaceShensha("寅", "子", "子", "甲", "甲", "寅", "子"), "旧月廉位").not.toContain("月廉");
    expect(calculatePalaceShensha("丑", "子", "子", "甲", "甲", "寅", "子"), "旧月符位").not.toContain("月符");
    expect(calculatePalaceShensha("丑", "子", "子", "甲", "甲", "寅", "子"), "旧注受位").not.toContain("注受");
  });

  it("B257 驾前神杀系位序勘误（以驾位为一）：12 年支全对拍", () => {
    // 驾前神杀歌位序：天空二/off1、丧门地雌三/off2、贯索勾神四/off3、官符五鬼飞符五/off4、
    // 死符小耗六/off5、岁破大耗七/off6、暴败天厄八/off7、白虎天雄九/off8、绞杀十/off9（B613 重标定：
    // 天德卷舌绞杀第十行非第九行；三命勾绞前3后3对冲互证）、吊客天狗十一/off10、
    // 病符蓦越十一/off11；交叉锚：暴败子年加未（星学大成）+丧门 B237+白虎 B242+吊客 B237
    for (const y of DIZHI) {
      const yIdx = DIZHI.indexOf(y);
      const P = (o: number) => calculatePalaceShensha(DIZHI[(yIdx + o) % 12], y, "子", "甲", "甲", "寅", "子");
      expect(P(1), `${y}年天空`).toContain("天空");
      expect(P(2), `${y}年地雌`).toContain("地雌");
      expect(P(3), `${y}年勾神`).toContain("勾神");
      expect(P(4), `${y}年五鬼+年符`).toContain("五鬼");
      expect(P(4), `${y}年年符`).toContain("年符");
      expect(P(5), `${y}年死符`).toContain("死符");
      expect(P(7), `${y}年天厄`).toContain("天厄");
      expect(P(8), `${y}年天雄`).toContain("天雄");
      expect(P(9), `${y}年绞杀`).toContain("绞杀");
      expect(P(9), `${y}年卷舌`).toContain("卷舌");
      expect(P(10), `${y}年天狗`).toContain("天狗");
      // 旧位不命中
      expect(P(2), `${y}旧天空位`).not.toContain("天空");
      expect(P(4), `${y}旧天雄位`).not.toContain("天雄");
      expect(P(8), `${y}旧绞杀位`).not.toContain("绞杀");
      expect(P(7), `${y}旧死符位`).not.toContain("死符");
    }
  });

  it("B258 唐符禄前七（飞刃宫）+国印零改动确认：10 年干对拍", () => {
    // 张果星宗十干例文全表：唐符=飞刃宫（阳刃对冲），国印=唐符+1；旧年支+8 废置
    const tf = ["酉", "戌", "子", "丑", "子", "丑", "卯", "辰", "午", "未"];
    const gy = ["戌", "亥", "丑", "寅", "丑", "寅", "辰", "巳", "未", "申"];
    const G = ["甲", "乙", "丙", "丁", "戊", "己", "庚", "辛", "壬", "癸"];
    for (let i = 0; i < 10; i++) {
      expect(calculatePalaceShensha(tf[i], "子", "子", G[i], G[i], "寅", "子"),
        `${G[i]}干唐符${tf[i]}`).toContain("唐符");
      expect(calculatePalaceShensha(gy[i], "子", "子", G[i], G[i], "寅", "子"),
        `${G[i]}干国印${gy[i]}`).toContain("国印");
    }
    // 旧年系位不命中（子年+8=申非唐符）
    expect(calculatePalaceShensha("申", "子", "子", "甲", "甲", "寅", "子"), "旧唐符位").not.toContain("唐符");
  });

  it("豹尾=黄幡三合墓对冲：12 支全对拍（按语四组自洽抽查+旧 −3 位不命中）", () => {
    for (let z = 0; z < 12; z++) {
      const pos = [10, 7, 4, 1][z % 4];
      expect(probe(DIZHI[pos], DIZHI[z]), `${DIZHI[z]}年豹尾应在${DIZHI[pos]}`).toContain("豹尾");
      expect(probe(DIZHI[(z - 3 + 12) % 12], DIZHI[z]), `旧位不命中`).not.toContain("豹尾");
    }
    // 协纪按语自洽抽查：寅申巳亥年豹尾=丧门位（寅年@辰含丧门）、辰戌丑未年豹尾=岁破位（引擎名大耗，辰年@戌含大耗）
    expect(probe("辰", "寅")).toContain("丧门");
    expect(probe("戌", "辰")).toContain("大耗");
  });
});

describe("斗标 B261 对拍（张果三例+通例）", () => {
  const DZ = (z: string) => z;
  const P = (monthZhi: string, hourZhi: string, palace: string) =>
    calculatePalaceShensha(palace, "子", "子", "甲", "甲", monthZhi, hourZhi);
  const at = (rs: string[], n: string) => rs.includes(n);

  it("张果正文三例全合：正月卯时→未/戊寅正月巳时→酉/甲戌十月丑时→寅", () => {
    // 例1「正月卯时生以戌时加寅宫顺数至未得本生时为斗标」
    expect(at(P("寅", "卯", "未"), "斗标"), "正月卯时斗标在未").toBe(true);
    // 例2「戊寅正月巳时生人命坐酉宫斗柄之中」：正月巳时→戌+9=酉（命宫即斗标）
    expect(at(P("寅", "巳", "酉"), "斗标"), "正月巳时斗标在酉").toBe(true);
    // 例3「甲戌生于十月丑时寅上立命值斗杓」：十月建亥，丑时→亥+3=寅
    expect(at(P("亥", "丑", "寅"), "斗标"), "十月丑时斗标在寅").toBe(true);
  });

  it("通例 12 月×12 时全对拍：斗标宫=月建宫+(时支−戌)mod12；戌时=月建位", () => {
    for (let m = 0; m < 12; m++) {
      const month = DIZHI[(2 + m) % 12];
      for (let h = 0; h < 12; h++) {
        const target = DIZHI[(2 + m + ((h - 10 + 12) % 12)) % 12];
        expect(at(P(month, DIZHI[h], target), "斗标"), `${month}月${DIZHI[h]}时斗标应在${target}`).toBe(true);
      }
    }
    // 戌时斗标=月建宫本位；其余宫不应命中
    expect(at(P("寅", "戌", "卯"), "斗标"), "戌时非月建宫不命中").toBe(false);
  });
});
describe("卦气 B262 对拍（年干纳甲八宫系）", () => {
  // 张果/星学大成/星命总括三源：卦气=年干纳甲八宫正位支
  const GUAQI: Record<string, string> = {
    "甲": "亥", "壬": "亥", "乙": "申", "癸": "申",
    "丙": "寅", "丁": "酉", "戊": "子", "己": "午", "庚": "卯", "辛": "巳"
  };
  const P = (palace: string, yearGan: string) =>
    calculatePalaceShensha(palace, "子", "子", "甲", yearGan, "子", "子");

  it("10 年干卦气位全对拍：正位命中+例文锚（甲生人亥/戊生子）+戌宫永不命中（戌宫命无卦气反证）", () => {
    for (const [gan, zhi] of Object.entries(GUAQI)) {
      expect(P(zhi, gan), `${gan}干卦气应在${zhi}`).toContain("卦气");
    }
    // 张果例文「甲生人亥上即是卦气宫」、星命总括「六戊生人卦气在坎（子）」
    expect(P("亥", "甲")).toContain("卦气");
    expect(P("子", "戊")).toContain("卦气");
    // 戌宫命「无禄马无卦气」——八宫正位无一在戌，10 干全负断言
    for (const gan of Object.keys(GUAQI)) {
      expect(P("戌", gan), `${gan}干戌宫不应有卦气`).not.toContain("卦气");
    }
  });

  it("旧月支三合季组（春申/夏亥/秋寅/冬巳）不命中：年干非对应纳甲干即无卦气", () => {
    // 旧系正月建寅（春）卦气在申——申=乙癸纳甲位，甲年生人旧系误命中、新系不命中
    expect(P("申", "甲")).not.toContain("卦气");
    expect(P("亥", "庚")).not.toContain("卦气");
    expect(P("寅", "壬")).not.toContain("卦气");
    expect(P("巳", "戊")).not.toContain("卦气");
  });
});
describe("天巫/天厨 B263 对拍", () => {
  const P = (palace: string, monthZhi: string, yearGan: string, dayGan: string) =>
    calculatePalaceShensha(palace, "子", "子", yearGan, dayGan, monthZhi, "子");
  const GAN: Record<string, string> = { "甲": "巳", "乙": "午", "丙": "子", "丁": "巳", "戊": "午", "己": "申", "庚": "寅", "辛": "午", "壬": "酉", "癸": "亥" };

  it("天巫=月建前二辰（协纪历例+曹震圭义与福德同）：12 月正位+旧三合位负断言", () => {
    // 天巫系柱层神煞（calculatePillarShensha 第 6 参 monthZhi）
    const PP = (zhi: string, monthZhi: string) =>
      calculatePillarShensha(zhi, "子", "子", "甲", "甲", monthZhi);
    for (let m = 0; m < 12; m++) {
      const month = DIZHI[(2 + m) % 12];
      const pos = (2 + m + 2) % 12;
      expect(PP(DIZHI[pos], month), `${month}月天巫应在${DIZHI[pos]}`).toContain("天巫");
      // 旧三合进位表首位（寅巳/卯申/辰亥/巳寅…）不命中（非+2 位时）
      const oldPos = (2 + m + 3) % 12;
      if (oldPos !== pos) {
        expect(PP(DIZHI[oldPos], month), "旧三合位不命中天巫").not.toContain("天巫");
      }
    }
  });

  it("天厨=张果十干歌诀（年干/日干禄位）：正位命中+例文锚（甲巳/乙午）+旧表 8 干错位负断言", () => {
    for (const [gan, zhi] of Object.entries(GAN)) {
      expect(P(zhi, "子", gan, "甲"), `${gan}年干天厨应在${zhi}`).toContain("天厨");
    }
    // 张果例文：甲生人逢巳（甲食丙丙禄在巳）、乙生人逢午（乙食丁丁禄居午）
    expect(P("巳", "子", "甲", "甲")).toContain("天厨");
    expect(P("午", "子", "乙", "乙")).toContain("天厨");
    // 旧表错位负断言（年/日干均用本干避免甲日干巳宫干扰）：
    // 丙旧=巳（正确=子）、庚旧=亥（正确=寅）、壬旧=寅（正确=酉）、癸旧=卯（正确=亥）
    expect(P("巳", "子", "丙", "丙")).not.toContain("天厨");
    expect(P("亥", "子", "庚", "庚")).not.toContain("天厨");
    expect(P("寅", "子", "壬", "壬")).not.toContain("天厨");
    expect(P("卯", "子", "癸", "癸")).not.toContain("天厨");
  });

  it("月煞=三合养位（三命通会寅午戌月丑亥卯未月戌申子辰月未巳酉丑月辰）：12 月正位+旧月建逆行位负断言", () => {
    // 月煞系柱层神煞（PP 探针，同天巫）
    const PP = (zhi: string, monthZhi: string) =>
      calculatePillarShensha(zhi, "子", "子", "甲", "甲", monthZhi);
    const TRIO: Record<string, string> = {
      "寅": "丑", "卯": "戌", "辰": "未", "巳": "辰", "午": "丑", "未": "戌",
      "申": "未", "酉": "辰", "戌": "丑", "亥": "戌", "子": "未", "丑": "辰"
    };
    for (let m = 0; m < 12; m++) {
      const month = DIZHI[(2 + m) % 12];
      const pos = TRIO[month];
      expect(PP(pos, month), `${month}月月煞应在${pos}`).toContain("月煞");
      // 旧「月建逆行一位」表（寅丑/卯子/辰亥/巳戌/午酉/未申…）当与新位不同时不命中
      const oldPos = (2 + m + 11) % 12;
      if (oldPos !== DIZHI.indexOf(pos)) {
        expect(PP(DIZHI[oldPos], month), `${month}月旧逆行位不应命中月煞`).not.toContain("月煞");
      }
    }
    // 与宫层 B246 同值交叉（宫层月煞 L1557 同三合养位表）
    expect(calculatePalaceShensha("戌", "子", "子", "甲", "甲", "卯", "子")).toContain("月煞");
    expect(calculatePalaceShensha("未", "子", "子", "甲", "甲", "申", "子")).toContain("月煞");
  });

  it("不将=协纪天宝历逐月干支组合（厌前干配厌后枝）：历例代表日正位+旧干组死代码清零", () => {
    // 不将系柱层日柱干支组合（dayGan+dayZhi∈当月表，仅日柱位标注）
    const BD = (monthZhi: string, dayGan: string, dayZhi: string) =>
      calculatePillarShensha(dayZhi, "子", dayZhi, dayGan, "甲", monthZhi);
    // 历例代表：正月辛亥/丙子、二月庚戌、八月癸卯（癸己讹字校勘）、十一月丁巳
    expect(BD("寅", "辛", "亥"), "正月辛亥不将").toContain("不将");
    expect(BD("寅", "丙", "子"), "正月丙子不将").toContain("不将");
    expect(BD("卯", "庚", "戌"), "二月庚戌不将").toContain("不将");
    expect(BD("酉", "癸", "卯"), "八月癸卯不将").toContain("不将");
    expect(BD("子", "丁", "巳"), "十一月丁巳不将").toContain("不将");
    // 阳将/俱将负断言：正月甲子（厌后干配厌后支）、正月戊午（春戊不将律）
    expect(BD("寅", "甲", "子"), "正月甲子非不将").not.toContain("不将");
    expect(BD("寅", "戊", "午"), "正月戊午非不将").not.toContain("不将");
    // 旧四步干循环死代码清零：旧系卯月[甲乙]比支——甲乙为干字永不等于支，本轮前
    // 该块永假；新系卯月乙丑=厌前干配厌后支真命中（上例二月乙丑）
    expect(BD("卯", "乙", "丑"), "二月乙丑不将").toContain("不将");
    // 季节律：四月(夏)己不将——己酉在四月表不存在
    expect(BD("巳", "己", "酉"), "四月己酉非不将").not.toContain("不将");
  });
});
