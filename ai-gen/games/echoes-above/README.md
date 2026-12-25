# 云海回响 · Echoes Above

**直接双击 [dist/index.html](dist/index.html) 开始。** 这一个文件包含完整游戏、图形、界面和声音，可以单独复制到其他电脑，在支持 WebGL 2 的桌面浏览器中离线运行。项目根目录的 [index.html](index.html) 在双击打开时也会转到该文件。

![云海回响标题画面](review/title.jpg)

## 第一次飞荡

按住鼠标左键或 E，角色会抓住前方金环。绳索变青时松手能加速并记录一次精准松手。持续按住也可以安全飞出，连续换钩处要一直按住。落到第一座岛后，光种会指引接下来的路线。

| 操作 | 用途 |
| --- | --- |
| WASD、空格 | 移动和跳跃。在金色箭头处保持向前并按空格 |
| 鼠标、方向键 | 调整视角。若浏览器未锁定鼠标，可按住右键拖动 |
| Q | 面向当前目标 |
| F | 在祭坛上开启星盘，金针经过青色区域时再次按下 |
| F · 可选 | 每区第二枚光种附近可进入风羽支路，在支路落地后可返回 |
| Esc 或 P | 暂停、继续。暂停后按 R 可重开 |
| M | 切换音效 |

在 15 分钟内收集 15 枚光种、点亮五座风印。每次坠落扣 6 秒，在最近的安全岛继续。可选的五片记忆之羽讲述巨像守望云海的缘由，集齐后结局字幕会变化。

## 开发

项目使用 Three.js、TypeScript 与 Vite。开发环境已用 Node.js 24 验证。进入 `game` 目录执行以下命令。

```sh
npm ci
npm run dev
```

`npm test` 运行七项确定性模拟测试，`npm run build` 进行严格类型检查并重新生成离线文件。依赖版本由 `package-lock.json` 固定。

| 文件 | 职责 |
| --- | --- |
| `src/config.ts` | 重力、速度、响应时间、钩爪范围、星盘难度、镜头及画质参数 |
| `src/route.ts`、`src/trails.ts` | 主路线、换钩点、短跳间距和风羽支路 |
| `src/input.ts`、`src/motion.ts`、`src/session.ts` | 输入、固定步长物理、关卡和胜负状态 |
| `src/actors.ts`、`src/island.ts`、`src/relics.ts` | 角色、巨像、地形、光种和祭坛 |
| `src/view.ts`、`src/sky.ts`、`src/finish.ts`、`src/effects.ts` | 视角、光照、云海、后期处理和粒子 |
| `src/ui.ts`、`src/dial.ts`、`src/style.css` | 菜单、引导、操作提示与星盘 |
| `src/sound.ts`、`src/audio/` | Web Audio 播放、切片、速度变化、混音及两份本地 MP3 |
| `tests/journey.test.mjs` | 跳跃、计时、回退和四种通关路线验证 |

## 素材

模型、贴图、图标和特效均由代码生成，文字使用系统字体。环境风声与石料、金属、玻璃及巨像声响由 Sound 生成，经过裁剪、音量处理以及风声循环交叠后内嵌。单独的动作拟音下载链接过期，起跳、落地和钩爪使用已取得的风声及遗迹声切片组合。无背景音乐。Three.js 的 MIT 许可随 HTML 一起分发。

[一页设计与里程碑](DESIGN.md)　·　[实测记录、自评与限制](REVIEW.md)
