# Dot Manager

轻量的 ChatGPT 任务链接管理扩展，适用于桌面 Chrome 和 Edge。独立开源项目，采用 MIT 许可证，与 OpenAI 无隶属关系，未获官方授权。无需构建或安装运行依赖。

## 安装

1. 把安装包解压到固定位置。使用源码时直接选用 extension 目录。
2. 打开 chrome://extensions 或 edge://extensions，启用开发者模式。点击「加载已解压的扩展程序」，选择直接包含 manifest.json 的目录。
3. 刷新 https://chatgpt.com/ 页面，建议固定扩展图标。在侧栏展开 Dot Manager。侧栏不可用或窗口较窄时使用左下角浮动入口。点击 × 隐藏，点击扩展图标恢复。

## 创建与管理任务

1. 点击「新建任务」，选择「自动」、Instant、GPT-6 Pro、GPT-6.3 Astra 或「自定义」。每次新建默认自动，模型和档位名称仅用于提示词，不检测账号权限。自定义名称应以自己的官方界面为准。
2. 写下要求并核对预览。点击「复制提示词」，再点「打开 Dot」。无法写入剪贴板时手动复制预览。粘贴到官方输入框，检查授权范围和敏感信息后自行发送。提示词会进入系统剪贴板，换页或收起面板可能丢失草稿。
3. 在 Dot 返回的结果中手动打开独立 ChatGPT 任务，点击「加入当前」，核对地址、填名称和分组、保存。若未产生独立对话，请在官方界面继续确认。扩展无法强制建线程、指定执行模型、核实任务来源或自动获取链接。
4. 点击名称在本标签打开原生对话，按 Ctrl 或 Cmd 点击可另开标签。星标用于收藏，搜索框旁的星标筛选收藏。「···」可改名、改组、组内排序和移除。相同组名自动归组，分组按首次出现顺序排列。移除仅删除本地记录。
5. 「导入与导出」支持 JSON 备份。导入会在确认后覆盖现有列表并展开面板。最多 1000 项，文件不超过 4 MB。名称限 80 个 UTF-16 码元，组名限 40 个。不同账号共用同一浏览器配置中的列表，建议分开使用浏览器配置文件。导出文件未加密，卸载前请自行备份。

仅接受 chatgpt.com 的 HTTPS 对话路径 /c/ID 和 /g/项目标识/c/ID，移除查询参数和片段，按 ID 去重。不收录分享页、Dot 主页、外部站点或无法确认格式的地址。原生模型、附件、回复与工具以官方对话页实际提供为准。

## 快捷键

| 默认组合 | 操作 |
| --- | --- |
| Alt + Shift + D | 显示或隐藏 |
| Alt + Shift + N | 新建任务 |
| Alt + Shift + S | 加入当前 |

可在 chrome://extensions/shortcuts 或 edge://extensions/shortcuts 查看和修改。浏览器或系统快捷键冲突时请改键。

## 开发与验证

extension 目录包含全部运行代码。model.js 校验配置和链接，worker.js 负责本地存储、版本冲突检查与浏览器命令，panel.js 和 style.js 提供封闭 Shadow DOM 界面。无远程脚本、遥测或运行时第三方依赖。

运行 `node tests/model.cjs` 执行无依赖校验。浏览器测试需单独安装测试依赖 `npm install --no-save playwright-core@1.66.1` 和 `node node_modules/playwright-core/cli.js install chromium --no-shell`，再运行 `node tests/browser.cjs chromium msedge chrome`。后两个参数要求已安装对应浏览器。测试只在临时配置内使用合成页面。测试程序的浏览器调试选项不可用于日常配置。

参考 [GPTKit](https://github.com/yunwuee/gptkit) 的任务管理思路和 [ChromeSideBar](https://github.com/monemone-org/ChromeSideBar) 的侧栏组织方式。未引入其代码、自动化桥接或回复提取。
