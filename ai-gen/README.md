# ai-gen

AI 生成的网页与 3D 游戏作品集，用于展示。每个作品都是一个独立文件夹，包含完整源代码和可直接游玩的单文件版。

## 作品

| 作品 | 简介 | 在线游玩 | 源代码 |
| --- | --- | --- | --- |
| 云海回响 · Echoes Above | 在云海孤岛间飞荡，收集光种、点亮五座风印 | [开始游戏](games/echoes-above/dist/index.html) | [games/echoes-above](games/echoes-above) |
| 雪岭速降 · Alpine Descent | 从雪峰之巅骑行速降 9.6 公里到山脚村庄 | [开始游戏](games/alpine-descent/dist/index.html) | [games/alpine-descent](games/alpine-descent) |

打开仓库根目录的 `index.html` 是展示首页。两个游戏的 `dist/index.html` 都是单文件版，包含图形、界面和声音，下载后双击即可在支持 WebGL 2 的桌面浏览器中离线运行。

## 开发

每个游戏独立使用 Three.js、TypeScript 与 Vite。进入对应目录执行：

```sh
npm ci
npm run dev
```

`npm test` 运行测试，`npm run build` 进行类型检查并重新生成单文件版。

## 新增作品

后续新的网页或游戏按同样方式加入：在 `games/` 下新建一个文件夹放入源代码和可玩版，再在根目录 `index.html` 和本文件里各加一条链接。
