# QUST-3D

高密、崂山和四方校区各有独立的离线 HTML，并支持顶部一键切换跳转。使用支持 WebGL 2 的浏览器打开即可漫游。

| 校区 | 离线入口 | 项目说明 |
| --- | --- | --- |
| 高密 | [高密校区·实景比例版](gaomi/高密校区·实景比例版.html) | [gaomi](gaomi/README.md) |
| 崂山 | [青岛科技大学崂山校区](laoshan/青岛科技大学崂山校区.html) | [laoshan](laoshan/README.md) |
| 四方 | [青岛科技大学四方校区](sifang/青岛科技大学四方校区.html) | [sifang](sifang/README.md) |

高密校区的[早期版本](gaomi/classic/青岛科技大学高密校区.html)保存在 gaomi/classic。校徽、天空、树冠和通用界面文件位于 shared。

## 构建

在项目根目录运行 `npm ci` 安装依赖，`npm run build` 构建三校区。单独构建可用 `npm run build:gaomi`、`npm run build:laoshan`、`npm run build:sifang` 或 `npm run build:classic`。

`npm test` 运行高密校区模型检查。安装 Chrome 后，可使用 `npm run test:gaomi`、`npm run test:laoshan` 和 `npm run test:classic` 分别运行浏览器检查。
