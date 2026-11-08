import { describe, expect, it } from 'vitest';

import { isValidTimezone, timezoneOptions } from '@/utils/common';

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
});
