# 更新日志

本插件更新日志遵循 Keep a Changelog 风格，版本号遵循语义化版本。

## [0.7.17] - 2027-01-01

### 修复

- **与 dsh-easyrewrite 共存时历史会话区图片不显示**：dsh-easyrewrite 以 `priority: -1` 注册 `conversation.chat.node` 的 `user` shadow 行（slot 语义 lowest wins），遮蔽了官方用户行；本插件仅链式包装官方 entry（`priority === 0`），包装对象不再被渲染，历史消息里的 `@图片路径` 退化为 easyrewrite 纯文本气泡（`.dsh-easyrewrite-bubble`）里的原始路径文本，缩略图消失。现新增对该气泡的 DOM 补偿（与 0.7.3 steering 补偿同款手法）：扫描气泡文本节点，`@图片路径` 就地替换为缩略图（`/api/file?path=` + 点击 Lightbox，`stopPropagation` 避免误触发气泡的点击编辑）。幂等标记随文本长度失效，编辑态气泡（含 `textarea`/`input`/`contenteditable`）自动跳过、退出后补回。与 easyrewrite 的渲染方式彻底解耦，两种插件任意加载顺序均兼容。

## [0.7.14] - 2026-12-20

### 内部

- 抽离纯 Node 配置模块 `lib/config.js`（`normalizeTypeList` / `dedupeTypes` / `normalizeVlm` / `readConfig` / `writeConfig`），`readConfig()` 读取时也执行跨分类去重与 `log` 迁移，老配置无需先保存即可在设置页正确显示。
- 新增 `npm test` 回归测试（`test/config.test.mjs`，7 项，覆盖 0.7.11 清空视觉模型、0.7.12 保存、0.7.13 `log` 迁移）和 `npm run check` 语法检查；发布工作流在打 tag / npm publish 前强制运行，避免未验证代码直接发布。

## [0.7.13] - 2026-12-20

### 修复

- **「其它」分类里的 `log` 保存后被去重丢弃**：0.7.10 起默认把 `log` 从「代码」迁到「其它」，但老配置 `code` 里仍残留 `log`，跨分类去重按 code→other 顺序把 `log` 判给 code，导致「其它」中新增的 `log` 在下次打开时不显示。`dedupeTypes()`（服务端与客户端）现先把残留的 `log` 从 `code` 迁到 `other` 再去重，保存后「其它」可正常保留并显示 `log`。

## [0.7.12] - 2026-12-20

### 修复

- **修复设置页保存必报「保存失败」**：服务端 `dedupeTypes()` 误写 `return out`（未定义变量）导致 `POST /dsh-file-attachment/config` 抛 `ReferenceError: out is not defined`，任何保存都无法落盘（0.7.10 引入）。改为 `return typed` 后保存恢复正常，与视觉模型是否填写无关。

## [0.7.11] - 2026-12-20

### 变更

- **未填写 Base URL 即视为不使用视觉模型**：设置页保存时若视觉模型 Base URL 为空，不再做连通性检验，并同步清空 API Key 与模型名称（客户端表单、客户端配置规范化与服务端 `normalizeVlm` 三处一致生效）；Base URL 非空时仍先检验再保存。
- **视觉模型保存失败不再阻断后缀名保存**：保存时若视觉模型检验失败（接口报错或网络异常），后缀名等其它配置照常写入并生效，视觉模型配置保留原值不变，界面提示具体失败原因。

## [0.7.10] - 2026-12-19

### 新增

- **新增「压缩文件 / 安装包 / 其它」三类可上传文件类型**（响应 issue #2）：在原有「文档 / 代码 / 配置文件」之外，设置页新增三组扩展名编辑器，默认值分别为 压缩文件 `zip rar 7z tar gz bz2 xz iso`、安装包 `exe msi apk ipk deb rpm dmg pkg`、其它 `bin log dat`（`log` 由「代码」移入「其它」）。
- **老配置跨分类自动去重**：升级后若用户此前在旧分类里手动加过与新分类默认值重叠的扩展名（如在「代码」里加过 `zip`、`log`），加载与保存时按「文档→代码→配置→压缩→安装包→其它」顺序保留首次出现、剔除后续重复，设置页不再重复显示、配置不再冗余。完全向后兼容，无需迁移脚本。

## [0.7.9] - 2026-12-14

### 修复

- **修复卸载/禁用插件后重装报 `duplicate prefix route "/dsh-file-attachment"`**：`registerRoutes` 此前丢弃了 `webServer.register()` 返回的注销函数，路由注册不随插件 scope 回收而注销；插件被卸载/禁用后路由残留在宿主 webServer 路由表里，重新安装时再次注册同前缀即抛该异常（须重启 dsh 进程清掉路由表才能恢复）。现将注册包进 `ctx.effect`，回收时调用 `dispose()` 注销路由，与 `dsh-simplessh`、`dsh-skill-mcp`、`dsh-sessiondel` 的注册写法对齐。

## [0.7.7] - 2026-12-13

### 变更

- **peer 依赖范围补齐 dsh 0.3.x**：由五段并集精简为三段 `>=0.1.0-rc.1 <0.2.0-0 || >=0.2.0-rc.1 <0.3.0-0 || >=0.3.0-rc.1 <0.4.0-0`，覆盖 0.1/0.2/0.3 全部稳定版与各 0.0 位的 rc/alpha/beta。此前发布的 0.7.6 上界止于 `<0.3.0-0`，宿主升到 0.3.0-rc.1 后 `pnpm install` 会报 peer 冲突警告——本版修复。（说明：semver 的预发布门槛使得「单段 `>=0.1.0-rc.1 <0.4.0-0`」无法匹配 `0.3.0-rc.1`，故必须按 minor 分段。）已在 0.3.0-rc.1 上抽查 `@deepseek-ai/dsh-tools` 的 `defineTool`、`@deepseek-ai/dsh-client-ui-primitives` 的 `FileTypeIcon`、宿主事件 `agent/created` 与 `session/event`、`webServer` 服务，均未变化。
- **插件图标**：补充 `icon.svg`（随 0.7.6 发布，此前更新日志遗漏）。

## [0.7.5] - 2026-11-18

### 变更

- **图片落盘前最大分辨率上限 900 → 1920**：上传/粘贴图片在落盘前的等比缩小阈值由「宽或高任一边 >900」调整为「>1920」——两边都不超过 1920 时原样保留，更大的图也只缩到 1920，高清截图与照片的文字细节、放大查看清晰度明显提升。GIF 仍原样保动画、PNG 仍保透明、其余格式缩放后按 JPEG 0.85 输出，处理逻辑不变；代价是单张图片体积变大（约 4.5 倍像素）。

## [0.7.4] - 2026-11-11

### 新增

- **点击文件芯片/文件卡片在右侧边栏打开**：聊天区用户消息中的 `@文件` 芯片与文件附件卡片现在可点击，点击后调用宿主内置的右侧边栏服务（`sidebarRight.openResource`，与原生引用芯片同一入口）打开对应文件标签页——文本/代码走内置文档预览，音频（如 wav）走 audio 子插件。文件夹芯片与无磁盘路径的临时上传附件不可点击；宿主服务缺失或地址非法时静默降级为不可点，不报错。不依赖 dsh-better-sidebar 插件。

### 修复

- **与 dsh-rewind-plugin 的渲染冲突（用户消息回退箭头消失）**：本插件不再以负优先级 shadow 官方用户消息行，改为包装官方渲染 entry（`priority === 0`）的 `actions` 属性注入自身 UI，与 rewind 的行内按钮劫持协议兼容——两种插件加载顺序均不再互相覆盖，回退箭头与文件预览同时正常。

## [0.7.3] - 2026-11-10

### 修复

- **队列/插队消息图片预览丢失**：消息经排队后点「插队」发送时，聊天区该条用户消息中的 `@图片路径` 退化为无预览的文件芯片（此前仅直接发送有缩略图）。根因是宿主的 steering（转向批次）渲染路径绕过插件接管的用户消息渲染器，文本改由宿主原生 slot 输出为原生引用芯片。插件侧新增显示层补偿：扫描该 slot 内的引用芯片，识别 `title` 中的图片路径后就地替换为缩略图（与正常消息同款样式，支持点击放大）；随既有 MutationObserver + 1.5 秒重扫自动生效，幂等处理，宿主重渲染后自动补回。

## [0.7.2] - 2026-11-05

### 变更

- **聊天区文件图标升级为真实类型图标**：文件引用芯片与文件卡片改用宿主共享组件库 `@deepseek-ai/dsh-client-ui-primitives` 的 `FileTypeIcon`（按扩展名渲染，与 dsh 内置附件展示同款），替换原先的通用自绘图标；宿主模块不可用时自动降级回原图标。
- **文件芯片防超宽**：长文件名不再撑破消息气泡——芯片最大宽度限制为容器宽度，文件名超出部分显示省略号，悬停仍显示完整路径。
- **芯片垂直对齐修复**：图标与文件名在同一水平线居中，芯片与气泡文字垂直居中对齐，消除错位。

## [0.7.1] - 2026-10-26

### 新增

- **视觉模型配置校验**：兜底 VLM 的 Base URL / API Key / 模型名称三项任一缺失时，`describe_image` 工具与 `/describe` 路由统一提示「请正确配置视觉模型（设置→文件附件填写 Base URL、API Key 与模型名称）」，不再静默回退默认端点后报晦涩的连接错误。
- **设置页保存前连通性检验**：点「保存」先以表单参数调 `POST /dsh-file-attachment/test`（最小文本请求，30 秒超时），检验通过才写入配置；失败时配置保持原样，原因红字内联显示在按钮旁。检验期间显示「正在检验视觉模型，请稍候…」。三项全空视为不使用 VLM 兜底（只用文件上传功能），跳过检验直接保存。

### 变更

- `normalizeVlm` 不再对 baseURL / model 回退默认值（空即未配置，可被检测）；Base URL 与模型名的原默认值仅作设置页输入框 placeholder 示例。

## [0.7.0] - 2026-10-22

### 新增

- **附件去重（文件名 + 大小）**：上传前客户端先调 `POST /dsh-file-attachment/precheck` 查重，命中直接复用已有文件路径、零字节上传（`@路径` 与芯片指向旧文件）。`/save` 侧对绕过预检的直连上传做同名同大小兜底后检，并发竞态下后到者自动收敛为先者路径。索引持久化于 `.dsh-file-attachment/.index.json`（懒加载、原子落盘、损坏自动备份重建），旧文件被手动删除后条目自动失效。精度说明：同名同大小即判重（元数据级），同名同大小但内容不同的文件会被复用——已确认可接受。

### 变更

- **落盘不再按日期分子目录**：由 `.dsh-file-attachment/<YYYY-MM-DD>/<文件名>` 改为平铺 `.dsh-file-attachment/<文件名>`；同名不同内容以 `-N` 序号共存。历史日期子目录不迁移，旧 `@路径` 引用保持有效。

## [0.6.4] - 2026-10-15

### 性能

- **上传链路改为原始字节流直传**：`/save` 协议由「JSON + base64」改为「元数据走查询参数（name/sessionId URL 编码）+ 请求体即文件字节流」。客户端 `saveFileToHost` 直接提交 File/Blob，由浏览器原生分块流式上传，删除手写 `bytesToBase64`；大文件上传明显更快、界面不再因整文件转码卡顿。服务端流式落盘：先以独占方式写临时文件，边收边计数，超过 50MB 立即中断并清理残留（返回 413），完成后原子占用最终文件名。
- **附件条缩略图改由 canvas 生成**：输入框内联预览不再把整张原图的 base64 常驻内存，而是绘制 ≤256px 缩略图（PNG 保透明、其余输出 JPEG），解码失败自动回退类型图标；GIF 显示首帧静态图属预期。

### 修复

- **同名并发保存不再互相覆盖**：落盘由「先探测存在再写入」改为 `open('wx')` 独占创建 + `EEXIST` 递增序号重试，消除竞态——同一天重复拖入同一文件稳定得到 `a.png` / `a-1.png` / `a-2.png`，原件绝不被顶掉。
- **`describe_image` 错误提示中文化**：文件不存在 / 无读取权限 / 指向目录 / 空文件等情况给出明确中文提示（如「图片文件不存在：<路径>」），不再向模型抛出 Node 原始报错（`ENOENT: no such file or directory…`）。
- **`describe_image` 增加大小前置拦截**：识别前先 `stat`，非普通文件、空文件、超过 20MB 的图片在读取之前直接拒绝，避免超大文件整体读入内存转 base64。

### 变更

- 内部重构：图片与文档两条入口共用的 chip 插入逻辑收敛为单一函数，消除约百行逐字重复代码，行为不变。

## [0.6.3] - 2026-10-11

### 变更

- **图片落盘前最大分辨率上限 640 → 900**：上传/粘贴图片在落盘前的等比缩小阈值由「宽或高任一边 >640」调整为「>900」——两边都不超过 900 时原样保留，更大的图也只缩到 900，聊天预览与放大查看时更清晰。GIF 仍原样保动画、PNG 仍保透明、其余格式缩放后按 JPEG 输出，处理逻辑不变。

## [0.6.2] - 2026-10-10

### 修复

- **模型切换后门控仍按旧模型判定**：`agent.options` 只是创建时的快照，不会随 `model/selection` 更新（实际选择是经 waterfall listener 注入请求的可变 selection）。上一版 `evaluate()` 只读 options，导致会话默认多模态模型时 deny 了 `describe_image`，切到纯文本模型后仍按旧值维持隐藏。现 `evaluate(agent, sel?)` 按三级优先级取权威路由：durable `model/selection` 事件的 data > `session.requestHeader().config`（最近一次请求的实际路由）> `agent.options`（仅创建兜底）；并新增 `[dsh-file-attachment] vision-gate: <model> cap=<…> deny=[…]` 诊断日志，能力判定过程可直接在运行日志核对。

## [0.6.1] - 2026-10-10

### 修复

- **纯文本模型不再出现 `read_image` 报错**：0.6.0 的门控只隐藏了多模态会话的 `describe_image`，但纯文本会话里 host 原生 `read_image` 仍然可见——模型误调它必然抛「model does not declare image input」错。现改为对称双向门控：明确声明不含 `image` 输入的会话同时对该 agent `restrict({ deny: ['read_image'] })`（该工具对其毫无用处），仅留 `describe_image` 作 VLM 兜底；支持图片的会话仍隐藏 `describe_image`；能力未知（catalog absent / 查询失败）时两边都不动。deny 集随模型切换原子互换，disposer 幂等管理。设置页提示文案同步更新。

## [0.6.0] - 2026-10-10

### 新增

- **describe_image 多模态能力门控**：会话开始（`agent/created`）与模型切换（session 事件 `model/selection`）时，经 `llm.resolveModelInfo()` 读取所选模型的 `inputModalities`；声明支持 `image` 输入的会话通过 `agent.ctx.tools.restrict({ deny: ['describe_image'] })` 仅对该 agent 隐藏该工具（模型改用原生 `read_image` 直接看图，不再中转 VLM），纯文本或能力未知的会话保留该工具作 VLM 兜底。隐藏为 scoped 操作，不影响其他会话；disposer 幂等管理，agent 销毁随 scoped world 回退。设置页提示文案同步更新。

## [0.5.13] - 2026-09-28

### 变更

- **支持 DSH 0.2.0-rc.1**：`peerDependencies` 中 `@deepseek-ai/dsh` 的版本范围新增 `>=0.2.0-rc.1 <0.3.0-0`，DSH 0.2.0-rc.x 用户可直接安装本插件，无需再手动跳过 peer 依赖校验。

## [0.5.12] - 2026-09-28

### 变更

- **npm 搜索优化**：扩充 `keywords` 与 `description`（file-upload、drag-drop、image-preview、thumbnail、lightbox、vlm、multimodal、openai-compatible 等检索词），在 npm 中搜索相关关键词时更容易命中。
- **README 双语化**：补充英文说明，方便非中文用户了解功能与安装方式。

## [0.5.11] - 2026-09-28

### 新增

- **历史消息操作行（时间 + 复制）**：用户消息（FaUserMessage）下方新增 actions 行，显示消息发送时间与复制按钮，便于查看时间戳与一键复制消息文本。

### 修复

- **修复 dsh 重启后历史消息操作行丢失的问题**：此前重启后历史对话区用户消息的时间 / 复制操作行会丢失，现已恢复正常渲染。

## [0.5.10] - 2026-09-28

### 变更

- **图片识别结果移除「思考模式」后缀**：`describe_image` 在 UI 中的展示由 `图片识别结果：…（思考模式：开启/关闭）` 简化为 `图片识别结果：…`，结果文本更干净，不再附带思考模式状态。

### 修复

- **修复历史对话区复制按钮未显示的问题**。

## [0.5.9] - 2026-09-21

### 修复

- **移动端双📎按钮兼容**：dsh-web-mobile 插件（移动端适配）向 composer 的 `conversation.input.left` 槽注入自己的文件回形针按钮，其设计前提是 host 0.1.6-alpha.2+ 已删除 composer 原生📎；但当前 host（0.1.5-rc.x）仍渲染原生📎按钮，移动端窄屏下于是并排出现两枚回形针（PC 宽屏被 dsh-web-mobile 的 `pointer:fine` 隐藏规则覆盖，故仅移动端可见）。本插件现按 host 原生📎是否存在自动对调：原生📎在（0.1.5-rc.x）→ 内联 `display:none!important` 隐藏 dsh-web-mobile 注入的那枚（保留原生位置）；原生📎不在（0.1.6+，未来 host 移除后）→ 移除内联声明交还 CSS，让 mobile 注入按钮作为唯一入口。两枚按钮点击后都触发 host 的 hidden `input[type=file]`，其 change 事件已被本插件劫持走 runBatch 管线，上传功能不受影响。判断依据：host 原生📎是 card 内 hidden fileInput 的前邻 button，0.1.6+ 删除📎后该前邻不再存在，据此区分 host 代际。

## [0.5.4] - 2026-09-14

### 新增

- **图片识别超时时间配置（默认 60 秒）**：VLM 识别请求带超时控制（AbortController），超时后明确报错「VLM 请求超时（N 秒），可在设置→文件附件调大超时时间」，不再无限挂起（此前 VLM 慢或卡住会导致识图工具长时间占用、会话卡死，只能重启 dsh 恢复）。超时时间可在「设置 → 文件附件 → 多模态识别参数」配置，单位秒，范围 1~600，默认 60（实测 VLM 延迟波动大，12~73 秒，30 秒会误杀多数请求）。

### 变更

- **`describe_image` 工具输出 JSON 附带思考模式状态**：工具返回值新增 `thinkingType` 字段（`enabled`=开启 / `disabled`=关闭，来自 VLM 配置），UI 渲染「图片识别结果：…（思考模式：开启/关闭）」直观可见；`/describe` 路由响应同步附带 `thinkingType`。
- **修复思考模式参数格式（MiMo v2.5）**：请求 VLM 的 payload 由扁平 `thinkingType` 改为 MiMo 官方嵌套格式 `thinking: { type: "enabled"|"disabled" }`。此前扁平参数被 API 静默忽略，而 `mimo-v2.5` **默认开启深度思考**——实测扁平 `thinkingType:"disabled"` 的识别耗时高达 **206 秒**（思考未关闭，reasoning_tokens=167），官方 `thinking:{"type":"disabled"}` 仅约 22 秒（reasoning_tokens=0）。这是「图片识别超时 / 会话卡死」的根因之一，已修复。
- **思考参数适配器：按模型名称适配多家 VLM**：新增 `buildThinkingParams` 按**模型名称**（非 `baseURL` host——中转站/代理转发时 host 不可靠）选择思考开关参数形式：仅思考模型（名含 `-thinking`、`glm-5.3*`、`kimi-k3`、`kimi-k2.7-code`）不传任何参数（服务端默认开思考，传 `disabled` 会报错）；通义千问（名含 `qwen`/`qvq`）用扁平 `enable_thinking`；其余（小米 MiMo / DeepSeek / 智谱 GLM / Kimi 官方）用嵌套 `thinking:{type}`。此前硬编码嵌套格式仅对 MiMo 等嵌套系正确，换 Qwen VL 等会失效，现已覆盖主流多模态模型。

## [0.5.3] - 2026-09-12

### 新增

- **图片落盘前最大分辨率限制**：图片落盘前按宽或高任一边 >640 等比缩小；两边都不超过 640 时不处理。GIF 保留原样动画，PNG 保留透明，其他格式缩放后按 JPEG 输出。

## [0.5.2] - 2026-09-11

### 变更

- README 与 0.5.x 功能同步：图片/文档统一落盘 + `@引用`、输入框内联附件条（替代 dock 文件条）、聊天区图片缩略图（Lightbox 放大）、📎 按钮接管、VLM 图片识别与 `describe_image` 工具、设置页 VLM 配置区；运行时代码无变化（文档版）。

## [0.5.1] - 2026-09-11

### 新增

- **输入框内联附件条**：图片上传后直接在输入框内（composer 卡片内部、编辑区上方）显示缩略图预览，替代原输入框上方 dock 浮条（dock 条移除）。文件以类型图标 + 文件名条目显示，不做内容预览；条目可移除（同步清除草稿中对应 `@引用`），发送后自动清空。
  - 实现：shadow dsh 原生 `conversation.input.attachments` 槽（priority -100），渲染自维护的附件登记表（attached map），不依赖 dsh 附件草稿链路，文本模型可正常发送。

- **聊天区图片缩略图预览**：历史对话区中用户消息里的 `@图片路径`（png/jpg/jpeg/gif/webp/bmp）渲染为缩略图（经宿主 `/api/file?path=` 文件服务路由读取落盘图片），点击可放大查看（Lightbox 弹层，点击遮罩/× 关闭）。`@文件路径` 保持原芯片样式，自始至终不做预览。
  - 实现：shadow dsh `conversation.chat.node` keyed `user` 渲染器（priority -100），扫描用户消息文本中的 `@路径` 引用分派渲染；原生 image/file 附件块（多模态模型场景）继续交 dsh 缩略图画廊 / 文件卡片渲染。

### 变更

- 移除 `conversation.input.dock` 上的文件条渲染（FaFileDock），保留 FaBridge（输入机桥，上传链路依赖）。

## [0.5.0] - 2026-09-11

### 新增

- **接管官方文件上传按钮**：插件接管 dsh 原生📎附件上传按钮（hero / composer 两种输入模式共用同一位置：加号右侧、modes 左侧），上传入口与 dsh 本体完全一致。通过 capture 阶段拦截原生 `fileInput` 的 change 事件完成接管，文件随后进入插件自定义处理：
  - 纯图片：不拦截，原样交给既有图片路径，行为零变化；
  - 文档 / 代码 / 配置文件：浏览器端读取全文 → base64 → `POST /dsh-file-attachment/save` 落盘至 `<会话工作区>/.dsh-file-attachment/<日期>/`，并在草稿光标处插入 `@绝对路径` 引用；
  - 目录：拒绝并 toast 提示「不支持拖入目录」；
  - 纯文本粘贴（含路径字符串）：完全原生，不做任何改写。

- **图片自动识别（VLM）**：当前会话模型不支持多模态时，粘贴 / 上传的图片会自动调用可配置的外部 VLM（OpenAI 兼容 `chat/completions` 接口）生成中文描述并回填到草稿；识别结果仅注入模型上下文，不进对话界面、不发给用户。支持多模态的模型则直接读取图片，不触发识别。
  - VLM 参数（Base URL / API Key / 模型 / 思考模式开关）在「设置 → 文件附件」中配置；
  - 默认**关闭思考模式**；未填写 API Key 时识别静默跳过，不影响文件上传。

## [0.4.1] - 2026-09-10

### 新增

- 输入框上传按钮 + 拖拽 / 粘贴文件（支持多文件）；
- 图片走 dsh 原生图片草稿机制（`addImages`），文档落盘到 `.dsh-file-attachment` 并以 `@短名` 引用（发送时还原 `@绝对路径`）；
- 文档 / 代码 / 配置文件可上传类型可在设置页配置；
- 支持 PC 与移动端浏览器。
