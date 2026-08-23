import type { App, DirectiveBinding } from 'vue';

import type { AccessStrategy, AccessValues } from '@/composables/use-access';
import { useAccess } from '@/composables/use-access';

type AccessDirectiveBinding = DirectiveBinding<AccessValues>;

interface OriginalVisibilityState {
  ariaHidden: string | null;
  hidden: boolean;
}

const originalVisibilityState = new WeakMap<
  HTMLElement,
  OriginalVisibilityState
>();

function applyAccessWith(
  el: HTMLElement,
  binding: AccessDirectiveBinding,
  access: ReturnType<typeof useAccess>,
): void {
  const strategy: AccessStrategy = binding.modifiers.all ? 'all' : 'any';
  const allowed =
    binding.arg === 'role'
      ? access.hasAccessByRoles(binding.value, strategy)
      : access.hasAccessByCodes(binding.value, strategy);

  const original = originalVisibilityState.get(el);
  el.hidden = Boolean(original?.hidden) || !allowed;
  if (!allowed) {
    el.setAttribute('aria-hidden', 'true');
  } else if (original?.ariaHidden === null) {
    el.removeAttribute('aria-hidden');
  } else if (original) {
    el.setAttribute('aria-hidden', original.ariaHidden);
  }
}

/**
 * v-access:code="'user:create'" / v-access:role.all="['admin', 'auditor']"
 */
function registerAccessDirective(app: App<Element>): void {
  const access = useAccess();
  app.directive<HTMLElement, AccessValues>('access', {
    beforeUnmount(el) {
      originalVisibilityState.delete(el);
    },
    mounted(el, binding) {
      originalVisibilityState.set(el, {
        ariaHidden: el.getAttribute('aria-hidden'),
        hidden: Boolean(el.hidden),
      });
      applyAccessWith(el, binding, access);
    },
    updated(el, binding) {
      applyAccessWith(el, binding, access);
    },
  });
}

export { registerAccessDirective };
