import type { RouterScrollBehavior } from 'vue-router';

/** 安全解析锚点；非法 URI 编码不应中断整次路由导航。 */
function findHashTarget(hash: string): HTMLElement | null {
  const rawId = hash.slice(1);
  try {
    return document.getElementById(decodeURIComponent(rawId));
  } catch {
    return document.getElementById(rawId);
  }
}

/**
 * 浏览器前进/后退优先恢复历史位置，其余导航回到页面顶部。
 * 只有目标元素真实存在时才返回锚点，避免 Vue Router 输出无效锚点警告。
 */
const scrollBehavior: RouterScrollBehavior = (to, _from, savedPosition) => {
  if (savedPosition) return savedPosition;
  if (to.hash) {
    const target = findHashTarget(to.hash);
    if (target) return { behavior: 'smooth', el: target };
  }
  return { left: 0, top: 0 };
};

export { scrollBehavior };
