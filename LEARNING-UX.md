# 学习体验分支

解压完整 ZIP 后打开根目录 index.html。双击版依赖同目录的 js、css、vendor 等文件。离线 PWA 请通过 localhost 或 HTTPS 打开，首次联网加载完成后再断网。

| 功能 | 主要文件 |
| --- | --- |
| 三页引导、跳过与重看 | index.html、js/app.js、js/storage.js、css/styles.css |
| 两次机会、直接看答案、分组统计 | js/app.js、js/quiz.js、js/storage.js |
| 三项导航、错题本、错题回炉 | js/app.js、js/levels.js、css/styles.css |
| 谱面和反馈播报 | js/staff.js、js/app.js、index.html |
| 反馈指板 | js/fingerboard.js、css/styles.css |
| 本地每日目标 | js/app.js、js/storage.js、css/styles.css |

提示后答对计正确，每两次升一级。第二次错或看答案计一次错误，按音高去重。达到 3 级且最近一次答对后移出错题本。题组里新出现的复习卡按一次练习计数，同一卡的提示重选不重复计数。延续原队列的 3–5 题间隔，余题不足时提前，最多重做两次。

## 验证

基线 40a6631。将 LEVELS 及所有 11 关的 sharp、flat 题池逐项与基线进行深比较，全部相同。未修改解锁条件。Node 24 下先 npm ci，然后执行以下命令。浏览器检查通过 CHROME_PATH 指定 Chromium 可执行文件。

```sh
npm run build:file
npm run build:static
npm test
npm run test:ui
npm run selfcheck
npm run check:browser
npm run check:file
npm run check:learning
npm run check:progress
npm run check:audio
npm run check:deploy
npm run check:layout
node tests/dev/learning-ux.mjs
```

如需覆盖旧版升级，先将基线 git archive 解压至单独目录，设置 OLD_ROOT 指向该目录后运行最后一项。脚本切换本地服务目录，点击旧版更新提示，再检查新引导和旧进度。移动端使用 Chromium 模拟视口，check:mobile 使用本地回环地址。未验证真实手机、局域网和读屏器语音。
