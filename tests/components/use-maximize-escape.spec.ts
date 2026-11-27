import { describe, expect, it } from 'vitest';

import {
  isEscapeOwnedByOverlay,
  shouldConsumeMaximizeEscape,
} from '@/components/core/layouts/hooks/use-maximize-escape';

describe('shouldConsumeMaximizeEscape', () => {
  it('未最大化时不消费 Esc', () => {
    expect(
      shouldConsumeMaximizeEscape(
        { defaultPrevented: false, key: 'Escape' },
        { enabled: false },
      ),
    ).toBe(false);
  });

  it('最大化状态下 Esc 被消费', () => {
    expect(
      shouldConsumeMaximizeEscape(
        { defaultPrevented: false, key: 'Escape' },
        { enabled: true },
      ),
    ).toBe(true);
  });

  it('非 Esc 按键不消费', () => {
    expect(
      shouldConsumeMaximizeEscape(
        { defaultPrevented: false, key: 'Enter' },
        { enabled: true },
      ),
    ).toBe(false);
  });

  it('已被其它逻辑 preventDefault 的 Esc 不再抢', () => {
    expect(
      shouldConsumeMaximizeEscape(
        { defaultPrevented: true, key: 'Escape' },
        { enabled: true },
      ),
    ).toBe(false);
  });

  it('事件源头不是元素时照常消费', () => {
    expect(
      shouldConsumeMaximizeEscape(
        { defaultPrevented: false, key: 'Escape' },
        { enabled: true, origin: null },
      ),
    ).toBe(true);
  });
});

describe('isEscapeOwnedByOverlay', () => {
  it('node 环境没有 DOM 时不认领', () => {
    expect(isEscapeOwnedByOverlay({})).toBe(false);
  });
});
