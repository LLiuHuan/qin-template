import { describe, expect, it } from 'vitest';

import {
  clearDirtyPages,
  confirmPageLeave,
  resolvePageLeaveConfirmation,
  setPageDirty,
} from '@/composables/use-page-leave-guard';

describe('page leave guard', () => {
  it('clears confirmed dirty pages and does not ask twice', async () => {
    setPageDirty('/form', true);
    const confirmation = confirmPageLeave(['/form']);
    await Promise.resolve();
    resolvePageLeaveConfirmation(true);

    await expect(confirmation).resolves.toBe(true);
    await expect(confirmPageLeave(['/form'])).resolves.toBe(true);
  });

  it('keeps dirty state when the user cancels', async () => {
    setPageDirty('/form', true);
    const firstConfirmation = confirmPageLeave(['/form']);
    await Promise.resolve();
    resolvePageLeaveConfirmation(false);
    await expect(firstConfirmation).resolves.toBe(false);

    const secondConfirmation = confirmPageLeave(['/form']);
    await Promise.resolve();
    resolvePageLeaveConfirmation(true);
    await expect(secondConfirmation).resolves.toBe(true);
  });

  it('skips confirmation when closing unrelated pages', async () => {
    setPageDirty('/form', true);
    await expect(confirmPageLeave(['/dashboard'])).resolves.toBe(true);
    clearDirtyPages();
  });
});
