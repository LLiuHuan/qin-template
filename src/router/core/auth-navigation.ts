type LoginRedirectHandler = () => Promise<void>;

let loginRedirectHandler: LoginRedirectHandler | undefined;

/**
 * 由 Router 启动时注册登录跳转，避免请求层反向导入 Router 形成循环依赖。
 */
function registerLoginRedirectHandler(handler: LoginRedirectHandler): void {
  loginRedirectHandler = handler;
}

/** 请求拦截器只调用抽象导航；极早期异常则回到应用根路径交给守卫接管。 */
async function navigateToLogin(): Promise<void> {
  if (loginRedirectHandler) {
    await loginRedirectHandler();
    return;
  }
  globalThis.location.replace(import.meta.env.BASE_URL);
}

export { navigateToLogin, registerLoginRedirectHandler };
