import { describe, expect, it } from 'vitest';

import {
  formatDateTime,
  formatDateTimeIn,
  isValidTimezone,
  timezoneOptions,
} from '@/utils/common';

/** 2024-01-01T00:00:00Z，固定时间戳避免用例依赖当前时间。 */
const FIXED_MS = 1_704_067_200_000;

describe('timezone utilities', () => {
  it('共享选项都使用有效且唯一的 IANA 时区', () => {
    const values = timezoneOptions.map(({ value }) => value);

    expect(values.every(isValidTimezone)).toBe(true);
    expect(new Set(values).size).toBe(values.length);
  });

  it.each(['', 'Mars/Olympus_Mons', '../Asia/Shanghai', undefined])(
    '拒绝无效时区 %s',
    (timezone) => {
      expect(isValidTimezone(timezone)).toBe(false);
    },
  );

  it('同一时区重复校验命中缓存后结果保持一致', () => {
    // 第一次探测后写缓存，第二次走缓存；合法与非法值都必须稳定
    expect(isValidTimezone('Asia/Shanghai')).toBe(true);
    expect(isValidTimezone('Asia/Shanghai')).toBe(true);
    expect(isValidTimezone('Europe/London')).toBe(true);
    expect(isValidTimezone('Europe/London')).toBe(true);

    expect(isValidTimezone('Mars/Olympus_Mons')).toBe(false);
    expect(isValidTimezone('Mars/Olympus_Mons')).toBe(false);

    // 非字符串输入不进缓存，仍然一律拒绝
    expect(isValidTimezone(undefined)).toBe(false);
    expect(isValidTimezone(null)).toBe(false);
    expect(isValidTimezone(123)).toBe(false);
  });
});

describe('formatDateTimeIn', () => {
  it('同一时刻在不同时区输出不同的本地时间', () => {
    expect(formatDateTimeIn('Asia/Shanghai', FIXED_MS)).toBe(
      '2024-01-01 08:00',
    );
    expect(formatDateTimeIn('Asia/Tokyo', FIXED_MS)).toBe('2024-01-01 09:00');
    expect(formatDateTimeIn('America/New_York', FIXED_MS)).toBe(
      '2023-12-31 19:00',
    );
  });

  it('dateOnly 只输出日期部分', () => {
    expect(
      formatDateTimeIn('Asia/Shanghai', FIXED_MS, { dateOnly: true }),
    ).toBe('2024-01-01');
    expect(
      formatDateTimeIn('America/New_York', FIXED_MS, { dateOnly: true }),
    ).toBe('2023-12-31');
  });

  it('withSeconds 补出秒并将 0 秒补零', () => {
    expect(
      formatDateTimeIn('Asia/Shanghai', FIXED_MS, { withSeconds: true }),
    ).toBe('2024-01-01 08:00:00');
    expect(
      formatDateTimeIn('Asia/Tokyo', FIXED_MS + 5_000, { withSeconds: true }),
    ).toBe('2024-01-01 09:00:05');
  });

  it('dateOnly 优先于 withSeconds', () => {
    expect(
      formatDateTimeIn('Asia/Shanghai', FIXED_MS, {
        dateOnly: true,
        withSeconds: true,
      }),
    ).toBe('2024-01-01');
  });

  it('毫秒时间戳、Date 与 ISO 字符串三种输入结果一致', () => {
    const expected = '2024-01-01 08:00';

    expect(formatDateTimeIn('Asia/Shanghai', new Date(FIXED_MS))).toBe(
      expected,
    );
    expect(formatDateTimeIn('Asia/Shanghai', FIXED_MS)).toBe(expected);
    expect(formatDateTimeIn('Asia/Shanghai', '2024-01-01T00:00:00.000Z')).toBe(
      expected,
    );
  });

  it.each([
    ['null', null],
    ['undefined', undefined],
    ['空串', ''],
    ['非法文本', 'not-a-date'],
    ['NaN', Number.NaN],
    ['Infinity', Number.POSITIVE_INFINITY],
    ['无效 Date', new Date(Number.NaN)],
  ])('非法输入 %s 返回 fallback', (_label, value) => {
    expect(formatDateTimeIn('Asia/Shanghai', value, { fallback: '—' })).toBe(
      '—',
    );
  });

  it('未指定 fallback 时使用默认占位符', () => {
    expect(formatDateTimeIn('Asia/Shanghai', undefined)).toBe('-');
    expect(formatDateTimeIn('Asia/Shanghai', 'not-a-date', {})).toBe('-');
  });

  it('非法时区回落到 Asia/Shanghai 而不是抛错', () => {
    expect(formatDateTimeIn('Mars/Olympus_Mons', FIXED_MS)).toBe(
      '2024-01-01 08:00',
    );
    // 回落路径同样遵守 fallback 与粒度选项。
    expect(formatDateTimeIn('', undefined, { fallback: '—' })).toBe('—');
    expect(
      formatDateTimeIn('Mars/Olympus_Mons', FIXED_MS, { dateOnly: true }),
    ).toBe('2024-01-01');
  });
});

describe('formatter cache', () => {
  it('同一组合重复调用时命中缓存仍输出一致结果', () => {
    const first = formatDateTimeIn('Asia/Shanghai', FIXED_MS);

    // 第二次走缓存路径，结果必须与首次完全一致
    expect(formatDateTimeIn('Asia/Shanghai', FIXED_MS)).toBe(first);
    // 复用同一个格式化器实例时，日期片段仍按传入值重新计算
    expect(formatDateTimeIn('Asia/Shanghai', FIXED_MS + 60_000)).toBe(
      '2024-01-01 08:01',
    );
  });

  it('不同时区之间不串值', () => {
    expect(formatDateTimeIn('Asia/Shanghai', FIXED_MS)).toBe(
      '2024-01-01 08:00',
    );
    expect(formatDateTimeIn('America/New_York', FIXED_MS)).toBe(
      '2023-12-31 19:00',
    );
    expect(formatDateTimeIn('Asia/Tokyo', FIXED_MS)).toBe('2024-01-01 09:00');

    // 回到已缓存的时区仍输出该时区的时间，而不是上一个时区缓存实例的结果
    expect(formatDateTimeIn('Asia/Shanghai', FIXED_MS)).toBe(
      '2024-01-01 08:00',
    );
    expect(formatDateTimeIn('America/New_York', FIXED_MS)).toBe(
      '2023-12-31 19:00',
    );
  });

  it('dateOnly / withSeconds / 默认三种粒度不互相污染', () => {
    const defaultText = formatDateTimeIn('Asia/Tokyo', FIXED_MS);
    const dateOnlyText = formatDateTimeIn('Asia/Tokyo', FIXED_MS, {
      dateOnly: true,
    });
    const withSecondsText = formatDateTimeIn('Asia/Tokyo', FIXED_MS, {
      withSeconds: true,
    });

    expect(defaultText).toBe('2024-01-01 09:00');
    expect(dateOnlyText).toBe('2024-01-01');
    expect(withSecondsText).toBe('2024-01-01 09:00:00');

    // 交叉再调用一遍，全部命中缓存也不能互相串值
    expect(formatDateTimeIn('Asia/Tokyo', FIXED_MS, { dateOnly: true })).toBe(
      dateOnlyText,
    );
    expect(formatDateTimeIn('Asia/Tokyo', FIXED_MS)).toBe(defaultText);
    expect(
      formatDateTimeIn('Asia/Tokyo', FIXED_MS, { withSeconds: true }),
    ).toBe(withSecondsText);

    // dateOnly 优先于 withSeconds：与仅 withSeconds 的组合共用日期格式化器
    expect(
      formatDateTimeIn('Asia/Tokyo', FIXED_MS, {
        dateOnly: true,
        withSeconds: true,
      }),
    ).toBe(dateOnlyText);
  });

  it('fallback 与非法时区回落路径复用缓存后行为不变', () => {
    expect(formatDateTimeIn('Asia/Shanghai', 'not-a-date')).toBe('-');
    expect(formatDateTimeIn('Asia/Shanghai', 'not-a-date')).toBe('-');

    expect(formatDateTimeIn('Mars/Olympus_Mons', FIXED_MS)).toBe(
      '2024-01-01 08:00',
    );
    expect(
      formatDateTimeIn('Mars/Olympus_Mons', FIXED_MS, { dateOnly: true }),
    ).toBe('2024-01-01');
    expect(
      formatDateTimeIn('Mars/Olympus_Mons', FIXED_MS, { withSeconds: true }),
    ).toBe('2024-01-01 08:00:00');
  });
});

describe('formatDateTime', () => {
  it('没有 Pinia（单测环境）时回落到默认时区 Asia/Shanghai', () => {
    expect(formatDateTime(FIXED_MS)).toBe('2024-01-01 08:00');
    expect(formatDateTime(FIXED_MS, { dateOnly: true })).toBe('2024-01-01');
  });

  it('透传 fallback，供业务页保留后端原始文本', () => {
    expect(formatDateTime('not-a-date', { fallback: 'not-a-date' })).toBe(
      'not-a-date',
    );
  });
});
