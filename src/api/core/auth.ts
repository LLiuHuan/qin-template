import { requestClient } from '@/api/request.ts';

const AUTH_BASE_URL = '/auth';

const AuthAPI = {
  /**
   * 登录
   */
  async loginApi(data: LoginParams) {
    return requestClient.post<LoginResult>(`${AUTH_BASE_URL}/login`, data);
  },
};

/** 登录接口参数 */
export interface LoginParams {
  password?: string;
  username?: string;
}

/** 登录接口返回值 */
export interface LoginResult {
  accessToken: string;
}

export default AuthAPI;
