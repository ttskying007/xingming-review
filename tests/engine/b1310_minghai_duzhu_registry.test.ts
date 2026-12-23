/**
 * B1310 永久测试：命海卷二「二十八宿所属宫度诗」度主登记
 * 语源：docs/gj/txt/minghai_quanbian_juan2.txt @5508（B1297 落盘）。
 * 锁：①28 宿全收 ②地支归属锚 ③歧义存疑照录 ④纯登记无行为（红线 3/4）。
 */
import { describe, it, expect } from 'vitest';
import {
  MINGHAI_DUZHU_TABLE,
  MINGHAI_DUZHU_VERSE_TAIL,
  getMinghaiDuzhu,
} from '../../src/engine/qizheng/qizheng_duzhu_minghai';

const MANSIONS_28 = [
  '角', '亢', '氐', '房', '心', '尾', '箕',
  '斗', '牛', '女', '虚', '危', '室', '壁',
  '奎', '娄', '胃', '昴', '毕', '觜', '参',
  '井', '鬼', '柳', '星', '张', '翼', '轸',
];

describe('B1310 命海度主登记', () => {
  it('28 宿全收且顺序与二十八宿一致', () => {
    expect(MINGHAI_DUZHU_TABLE).toHaveLength(28);
    expect(MINGHAI_DUZHU_TABLE.map((e) => e.mansion)).toEqual(MANSIONS_28);
    expect(MINGHAI_DUZHU_VERSE_TAIL).toContain('又以月令推論');
  });

  it('地支归属锚：原文明文句逐宿核对', () => {
    expect(getMinghaiDuzhu('角')!.branch).toBe('辰');
    expect(getMinghaiDuzhu('心')!.branch).toBe('卯');
    expect(getMinghaiDuzhu('尾')!.branch).toBe('寅');
    expect(getMinghaiDuzhu('牛')!.branch).toBe('丑');
    expect(getMinghaiDuzhu('奎')!.branch).toBe('戌');
    expect(getMinghaiDuzhu('觜')!.branch).toBe('申');
    expect(getMinghaiDuzhu('柳')!.branch).toBe('午');
    expect(getMinghaiDuzhu('轸')!.branch).toBe('巳');
  });

  it('基态五行抽查：角木/亢金/牛土/壁水/鬼月/星日', () => {
    expect(getMinghaiDuzhu('角')!.element).toBe('木');
    expect(getMinghaiDuzhu('亢')!.element).toBe('金');
    expect(getMinghaiDuzhu('牛')!.element).toBe('土');
    expect(getMinghaiDuzhu('壁')!.element).toBe('水');
    expect(getMinghaiDuzhu('鬼')!.element).toBe('月');
    expect(getMinghaiDuzhu('星')!.element).toBe('日');
  });

  it('歧义存疑照录：翼异读/房句位/参两读 不仲裁', () => {
    expect(getMinghaiDuzhu('翼')!.variant).toContain('不仲裁');
    expect(getMinghaiDuzhu('房')!.variant).toContain('存疑');
    expect(getMinghaiDuzhu('参')!.variant).toContain('两读存疑');
  });

  it('变通注记在位：心昼火夜月/危十二度后月/井春木夜月/张昼阳夜月', () => {
    expect(getMinghaiDuzhu('心')!.variant).toContain('夜');
    expect(getMinghaiDuzhu('危')!.variant).toContain('十二度后太阴');
    expect(getMinghaiDuzhu('井')!.variant).toContain('春');
    expect(getMinghaiDuzhu('张')!.variant).toContain('昼阳夜月');
  });

  it('纯登记无行为（红线 3/4）：条目不含 check/hit/score 字段', () => {
    for (const e of MINGHAI_DUZHU_TABLE) {
      expect('check' in e).toBe(false);
      expect('hit' in e).toBe(false);
      expect('score' in e).toBe(false);
    }
  });
});
