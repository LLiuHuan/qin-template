import { computed } from 'vue';

import { useAccessStore } from '@/store/modules/access';
import { useSessionStore } from '@/store/modules/session';

type AccessStrategy = 'all' | 'any';
type AccessValues = readonly string[] | string;

interface AccessRequirement {
  codes?: AccessValues;
  roles?: AccessValues;
  strategy?: AccessStrategy;
}

function normalizeAccessValues(values: AccessValues | undefined): string[] {
  const list = typeof values === 'string' ? [values] : (values ?? []);
  return [...new Set(list.map((value) => value.trim()).filter(Boolean))];
}

function matchesAccess(
  required: AccessValues | undefined,
  granted: readonly string[],
  strategy: AccessStrategy,
): boolean {
  const values = normalizeAccessValues(required);
  if (!values.length) return true;
  const grantedSet = new Set(granted);
  return strategy === 'all'
    ? values.every((value) => grantedSet.has(value))
    : values.some((value) => grantedSet.has(value));
}

/**
 * 页面内细粒度权限判断。
 *
 * 该能力仅控制前端展示，不能替代服务端对每个业务接口的权限校验。
 */
function useAccess() {
  const accessStore = useAccessStore();
  const sessionStore = useSessionStore();
  const accessCodes = computed(() => accessStore.accessCodes);
  const userRoles = computed(() => sessionStore.user?.roles ?? []);

  function hasAccessByCodes(
    codes: AccessValues,
    strategy: AccessStrategy = 'any',
  ): boolean {
    return matchesAccess(codes, accessCodes.value, strategy);
  }

  function hasAccessByRoles(
    roles: AccessValues,
    strategy: AccessStrategy = 'any',
  ): boolean {
    return matchesAccess(roles, userRoles.value, strategy);
  }

  /** 同时传角色和权限码时，两组条件都必须满足。 */
  function hasAccess(requirement: AccessRequirement): boolean {
    const strategy = requirement.strategy ?? 'any';
    return (
      matchesAccess(requirement.roles, userRoles.value, strategy) &&
      matchesAccess(requirement.codes, accessCodes.value, strategy)
    );
  }

  return {
    accessCodes,
    hasAccess,
    hasAccessByCodes,
    hasAccessByRoles,
    userRoles,
  };
}

export { useAccess };
export type { AccessRequirement, AccessStrategy, AccessValues };
