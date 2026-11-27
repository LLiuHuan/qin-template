# create-qin-admin

用 [`qin-admin-template`](https://github.com/LLiuHuan/qin-template) 生成一个中后台项目，业务页面可选 6 种 UI 库。

```bash
npm create qin-admin@latest my-admin -- --ui naive
pnpm create qin-admin my-admin --ui naive
yarn create qin-admin my-admin -- --ui naive

# 可选：shadcn（默认）/ naive / element / antd / antdv-next / tdesign
npm create qin-admin@latest my-admin -- --ui element --pm pnpm
```

生成出来的项目自带 git 基线（两个提交：模板快照 + 剪枝后的项目），之后可以用 `pnpm run upgrade` 跟模板更新。

这个包只有几十行：它找到已安装的 `qin-admin-template`，把参数转交给模板自带的生成器。生成逻辑只有一份。

## 模板版本自动对齐

`npm create` 会把 CLI 包及其依赖装进 npx 缓存：CLI 版本不变时，它依赖的 `qin-admin-template` 会被一直复用，即使模板已经发了新版。为避免「模板修了 bug、用户仍用缓存里的旧版生成」，CLI 启动前会问一次 registry 的 `latest`，发现本地不是最新就把该版本 tarball 下到临时目录直接用（模板包无运行时依赖，解包即可）。离线环境可设 `QIN_SKIP_TEMPLATE_UPDATE=1` 跳过。
