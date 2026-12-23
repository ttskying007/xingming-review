/**
 * B1309 永久测试：命海卷二「五星忌宫歌/五星解神歌」对拍 + 解神登记
 *
 * 语源：docs/gj/txt/minghai_quanbian_juan2.txt @5136/@5302（B1297 落盘）。
 * 锁：①忌宫歌五行映射与星学大成怒宫表逐星一致（对拍核心）
 * ②解神登记表照录 ③纯登记无命中判定（红线 3/4）。
 */
import { describe, it, expect } from 'vitest';
import {
  XINGDU_NU_ENTRIES,
  XINGYAO_JIESHEN_ENTRIES,
} from '../../src/engine/qizheng/qizheng_miao_table';

describe('B1309 五星忌宫/解神对拍与登记', () => {
  it('对拍核心：忌宫歌支位与怒宫表 XINGDU_NU_ENTRIES 逐星全一致', () => {
    expect(XINGDU_NU_ENTRIES).toHaveLength(5);
    for (const js of XINGYAO_JIESHEN_ENTRIES) {
      const nu = XINGDU_NU_ENTRIES.find((e) => e.star === js.star);
      expect(nu, `${js.star} 怒宫条目应存在`).toBeDefined();
      expect(nu!.palace, `${js.star} 忌宫支位两源一致（${js.palaceName}宫=${js.palaceBranch}）`).toBe(js.palaceBranch);
    }
  });

  it('解神登记表照录锁（五对忌星→解神）', () => {
    expect(XINGYAO_JIESHEN_ENTRIES).toHaveLength(5);
    const pairs = XINGYAO_JIESHEN_ENTRIES.map((e) => `${e.star}→${e.jieshen}`);
    expect(pairs).toContain('水星→日');
    expect(pairs).toContain('火星→月');
    expect(pairs).toContain('木星→罗');
    expect(pairs).toContain('金星→土');
    expect(pairs).toContain('土星→炁');
    // 锚句在位
    expect(XINGYAO_JIESHEN_ENTRIES[0].jieshenQuote).toBe('水漂白羊喜太陽');
    expect(XINGYAO_JIESHEN_ENTRIES[2].tabooQuote).toBe('朩打寶瓶'); // OCR 朩=木 照录
  });

  it('纯登记无命中判定（红线 3/4 体例）：条目不含 check/hit 字段', () => {
    for (const e of XINGYAO_JIESHEN_ENTRIES) {
      expect('check' in e).toBe(false);
      expect('hit' in e).toBe(false);
    }
  });
});
