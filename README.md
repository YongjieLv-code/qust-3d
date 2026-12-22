# QUST-3D

高密、崂山和四方校区各有独立的离线 HTML，并支持顶部一键切换跳转。使用支持 WebGL 2 的浏览器打开即可漫游。

## 漫游首页

使用 Node.js 24，在项目根目录首次运行 `npm ci`、`npm run build`，然后用 `npm start` 启动服务，访问[三校区首页](http://127.0.0.1:3310/)。使用 Windows PowerShell 时可用 `npm.cmd`。日常只需启动服务，重新安装依赖前请先停服。

首页展示三校区的模型截图和已审核公开的照片数量。选择校区后才加载对应的三维模型。上次访问的校区会显示「继续漫游」，重新进入时从校区默认视角开始。在线漫游可点顶部房屋图标返回首页。离线使用请保留目录结构，直接打开 [index.html](index.html)，离线模式不显示在线照片数量。

首页使用 `gaomi/shots/scene11.jpg`、`laoshan/崂山校区·正门视角.jpg`、`sifang/shots/phase-2-noon.jpg` 作为卡片原图。`home/` 下的三张背景分别为现有模型的日间、黄昏、夜景航拍截图。运行 `npm run test:home` 可用 Chrome 检查首页、手机布局和三校区往返。

| 校区 | 离线入口 | 项目说明 |
| --- | --- | --- |
| 高密 | [高密校区·实景比例版](gaomi/高密校区·实景比例版.html) | [gaomi](gaomi/README.md) |
| 崂山 | [青岛科技大学崂山校区](laoshan/青岛科技大学崂山校区.html) | [laoshan](laoshan/README.md) |
| 四方 | [青岛科技大学四方校区](sifang/青岛科技大学四方校区.html) | [sifang](sifang/README.md) |

高密校区的[早期版本](gaomi/classic/青岛科技大学高密校区.html)保存在 gaomi/classic。校徽、天空、树冠和通用界面文件位于 shared。

## 三校区实景相册

在线版支持游客选点、投稿和补图。

[高密](http://127.0.0.1:3310/gaomi)、[崂山](http://127.0.0.1:3310/laoshan)、[四方](http://127.0.0.1:3310/sifang)各自展示本校区的相册。[统一审核后台](http://127.0.0.1:3310/admin)可以查看全部投稿，或按校区筛选待审照片、反馈和已公开地点。

服务默认仅本机可访问。首次启动自动创建本机管理员口令文件 `photo-data/admin-key.txt`。详见[使用、备份和测试说明](docs/三校区实景相册.md)。离线 HTML 仍可独立漫游。

## 构建

在项目根目录运行 `npm ci` 安装依赖，`npm run build` 构建三校区。单独构建可用 `npm run build:gaomi`、`npm run build:laoshan`、`npm run build:sifang` 或 `npm run build:classic`。

## 加载与画质

使用 `npm start` 时，高密校区按设备加载 4096 或 2048 像素的地面贴图。远处行人使用简化模型，进入近景后才请求对应的学生模型。按 `H` 可切换行人显示。直接打开高密离线 HTML 时，模型和贴图均来自文件内部，学生模型同样按需解码。

三个校区使用 [shared/render-quality.mjs](shared/render-quality.mjs) 统一控制绘制分辨率和阴影尺寸。普通模式最多绘制 340 万像素，轻量模式最多 220 万像素。触屏拖动、缩放和摇杆移动时，像素比上限暂时降至 1.25，松手后恢复自适应分辨率。

## 验证

修改场景源码后先运行 `npm run build`。除模型检查和单独运行的服务端测试外，以下测试需要安装 Chrome。

| 命令 | 检查内容 |
| --- | --- |
| `npm test` | 高密校区普通模式与轻量模式的模型几何和碰撞 |
| `npm run test:home` | 首页布局、三校区往返和浏览器报错 |
| `npm run test:resources` | 动态画质、首屏传输量、高密学生模型按需加载与离线解码 |
| `npm run test:gestures` | 三校区的鼠标操作、地图、触屏手势和步行摇杆 |
| `npm run test:photos` | 相册接口、压缩缓存、投稿审核和分享链接。仅测试服务端可运行 `node server/test.mjs` |

单独检查各校区可运行 `npm run test:gaomi`、`npm run test:laoshan`、`npm run test:sifang` 或 `npm run test:classic`。这些命令会更新对应目录中的截图。

## 更新日志与公网部署

- [版本更新日志](CHANGELOG.md)
- [公网部署指南](docs/公网部署指南.md)
