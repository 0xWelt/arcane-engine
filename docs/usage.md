# Arcane Engine · 使用指引 / Usage

## 桌面和对话 / Desk and chat

在静态网页完成一次，点「复制给 AI 解读」，把内容粘贴到你选择的 AI。未勾选问题时，可在对话中另补背景。复制保留当前语言的提示、时间、方法、卦爻或牌位、当读和参照。选择「导出 JSON」保存原始语言的记录。需要无损保存时请勾选问题。从「本机记录」选「导入 JSON」。导入成功会用新的本机 ID 打开，历史已满 40 条时仅在本页展示。损坏、版本未知或过大的文件不会覆盖记录。历史不可写或另一标签页已修改时，先导出再刷新。

Use **Copy for AI interpretation** on the static desk. The question is omitted by default. You can add context yourself when pasting. Copy uses the current language. Export preserves the original language. Include the question for a full round trip. Open **On this browser** and choose **Import JSON** to open a fresh local entry. At 40 entries it opens in memory only. If history is unavailable or changed in another tab, export before refreshing. A failed import leaves the current result intact.

未连接时，网页不会访问本机服务。手动复制、下载和主动选择的 AI 各有自己的隐私边界。传统解读不能替代医疗、法律或财务意见。历史损坏时可以导出可读的记录。删除单项保留其他条目，确认清空则连同损坏条目一起删除。若无法确认写入，界面会提示核对。

The desk does not contact local services until you submit a pairing code. Check your clipboard, downloads and AI privacy settings. Seek qualified advice for medical, legal and financial decisions. Export readable history before clearing a damaged store. Confirming clear removes unreadable entries too. A failed deletion is reported.

## 连接本机 Agent / Connect an agent

1. 在[官网](https://0xwelt.github.io/arcane-engine/)点「连接本地 Agent」，把启动指令发给能在同机运行命令的 Agent。没安装时请它按下节准备。它可能会用云端模型。
2. 在本机私下取得配对码，粘贴回同一页面。默认不附问题。只有明确勾选才会把这次问题也交给 Agent。点「配对一次」，若地址栏提示访问本机应用，请确认是自己的 Agent 后再允许。也可拒绝并用「复制给 AI 解读」。等到显示已连接再开始。
3. 亲手完成一局。网页自动发送此次结果，等待 Agent 解读并在结果旁显示纯文本。切换历史后可点「回到本次解读」。历史和导入不会发给 Agent。解读只保留在本页内存，刷新前自行保存。
4. 中止演出或在揭晓前离开房间会撤销本局授权。可点「断开连接」或请 Agent 执行 cancel。继续追问请在原对话中进行。新一局需重新配对。

Choose **Connect a local agent** on the official desk. Send the setup message to a command-capable agent on this computer. It may use a cloud model. Paste the private code, choose whether to share your question (off by default) and wait for confirmation. Complete one reading. The page sends that reading alone and shows the agent's reply as text. You can return to the linked reading after browsing history. Save the interpretation before reloading. Stopping an animated cast or leaving its room before completion revokes pairing. Disconnect when done. Continue follow-ups in the original conversation or pair again for a new cast.

浏览器在首次检查状态或送达本局时也可能再次询问。配对、首次状态检查和送达各最多等待 90 秒，不延长会话有效期。可随时中止配对。若超时，重新粘贴尚未使用的配对码，或请 Agent 取消旧连接并新开一次。中途配对只授权下一局。重播、导入和打开历史不会消耗授权。

If the address bar prompts you to allow access to local apps, confirm you are pairing with your own agent before allowing it. You can decline and use **Copy for AI interpretation**. The browser may ask again when checking the connection or delivering the reading. Pairing, the first status check and delivery each wait up to 90 seconds without extending the session. Cancel at any time. After a timeout, retry with an unused code or ask your agent to cancel the previous connection and start a new one. Pairing during a cast applies only to the next new cast. Replays, imports and history do not use it.

## 安装 / Setup

从可信仓库根目录执行。Node.js 26 和 Vite+ 用于源码构建。使用支持项目 Skill 的 Agent 打开仓库，加载 [arcane-engine](../.agents/skills/arcane-engine/SKILL.md)、[zhouyi](../.agents/skills/zhouyi/SKILL.md)、[tarot](../.agents/skills/tarot/SKILL.md)。若需单独安装，将这三个目录一起链接到该 Agent 的技能目录，保留真实路径和 reference。只有 Markdown 文件无法运行引擎。

Build at the root of a trusted checkout using Node.js 26 and Vite+. Open it in a project-skill-aware agent or link the three sibling skill directories into the agent's skill directory. Keep the checkout and references available. The build is separate from the skills.

```bash
vp install --frozen-lockfile --ignore-scripts
vp run build
vp exec node bin/arcane-engine.js --help --locale en
```

本地打包用 `vp pm pack -- --ignore-scripts`，先完成上述构建。包未发布。解包后在 package 目录直接运行 `node bin/arcane-engine.js --help`，无需安装依赖。下文从仓库执行。解包时将 `vp exec node` 换成 `node`。

For a local archive run `vp pm pack -- --ignore-scripts` after building. No registry release is required. Inside the extracted package, use `node bin/arcane-engine.js` in place of `vp exec node bin/arcane-engine.js`. The bundled CLI and UI need no dependency installation.

## 运行命令 / Commands

只有纯对话新起一局才用 cast。从 stdin 传私密问题。stdout 为单个 JSON，诊断写入 stderr。加 `--format text` 可获取含问题的解读文本。

Use cast only for a new reading in chat. Send private questions through stdin. Parse stdout as one JSON object and keep stderr separate. Use `--format text` for pasteable text including the question.

```bash
vp exec node bin/arcane-engine.js cast --question-stdin < question.txt
vp exec node bin/arcane-engine.js cast --numbers 8,4 -q "准备工作如何安排？"
vp exec node bin/arcane-engine.js cast --system tarot --spread single --no-reversals -q "How can I prepare?" --locale en
```

### 官网配对 / Pages pairing

浏览器、命令行和 Agent 需在同一台 Mac 或 Linux 机器、同一个本机账户和临时目录环境。需要启动限时后台进程、监听回环地址和访问本机 Unix socket 的能力。Windows 可用静态网页和独立 cast。无需安装插件、配置 API key 或创建网站账户。

Use the same Mac or Linux host, OS user and temporary directory throughout. The agent needs permission to start a background process, bind loopback and access a local Unix socket. On Windows use the static desk or standalone cast. Pairing requires no API key or website account.

```bash
vp exec node bin/arcane-engine.js connect --timeout 900
vp exec node bin/arcane-engine.js pair SESSION
vp exec node bin/arcane-engine.js wait SESSION
vp exec node bin/arcane-engine.js reply SESSION ID < interpretation.txt
vp exec node bin/arcane-engine.js cancel SESSION
```

- 逐步执行。把 SESSION 换成 connect 输出的 session。pair 仅在用户自己的私密终端显示一次性配对码。不要记录到命令日志、网址、共享剪贴板或聊天。用户已同意且本机剪贴板不跨设备同步时，macOS 可用 `vp exec node bin/arcane-engine.js pair SESSION | pbcopy`。
- Agent 立即执行 wait，保持进程。退出成功后读取 `{id,reading}`。只按本次记录、原典和所附问题解读。语言由网页开始抽取时的选择决定。将 ID 换成收到的 id，通过 stdin 传入真实解读（UTF-8 纯文本，最多 32 KiB）。核对 accepted，等网页收到再断开。
- Run one step at a time. Replace SESSION with the session returned by connect. Only show pair output privately to the user. Keep it out of logs, URLs and chat. Start wait immediately and keep it running. On success read `{id,reading}`. Interpret using the supplied sources and language at cast time. Replace ID with the returned id. Send your interpretation on stdin as UTF-8 plain text up to 32 KiB. Check accepted, then allow the page to retrieve the reply before cancelling.

### 后台等待与恢复 / Waiting and recovery

- 工具单次运行有时限时，保持 wait 的进程句柄，继续读同一进程。也可以在允许后台运行的终端使用下例。Agent 需自行继续等待文件完成，只有后台进程不能唤醒已结束的对话。读取后及时删除私有临时文件。
- Retain the wait process handle across short tool calls. In a persistent POSIX shell the example below creates a private job directory. The agent must stay active to consume the result. A background job alone cannot wake a finished chat. Remove private files after retrieval.

```bash
job=$(mktemp -d)
: "${job:?mktemp failed}"
(
  umask 077
  vp exec node bin/arcane-engine.js wait SESSION > "$job/pending" &&
    mv "$job/pending" "$job/request.json" || touch "$job/failed"
) </dev/null >/dev/null 2>&1 &
```

- 后台取消请执行 `vp exec node bin/arcane-engine.js cancel SESSION`。只杀外层进程无法终止会话。断开失败时重试或等到过期。默认从启动算起 900 秒，可设 1–3600 秒，过期会释放端口、等待者与 socket。
- 演出中状态查询失败时，网页仍保留本局和配对时的隐私选择。「重试」只会交付同一局。慢写入时等待原命令结束，连接关闭前不可并发领取。EPIPE 等异常后没有完整 JSON 时，在原进程退出后用相同 SESSION 重新 wait。
- 有完整 JSON 但 wait 异常退出、出现 ACK_UNKNOWN 或不确定 reply 是否成功时，运行 `vp exec node bin/arcane-engine.js status SESSION ID`。使用原局 ID。answered 为真时无需重复回复。received 为真且尚未回复时，直接用原 JSON 解读并回复。received 为假时重新 wait，确认是原 ID 后再回复。会话已断开或无法核实时，保留原结果手动分享，勿重抽。
- 浏览器若提示本机访问，按意愿选择。EPERM、EACCES 表示系统或沙箱阻止通信，ENOENT 表示找不到会话。先核对同机同账户、时限和构建。若 Agent 无权访问 socket，可由有权限的本机宿主接收 wait，按用户许可将本局 JSON 经 stdin 交给只读 Agent，再把其纯文本原样传给 reply。无法连接或不愿授权时，直接复制结果。不要绕过权限或转发端口。
- Cancel the session explicitly, including background sessions. Killing a runner alone cannot stop a detached service. Timeout is 900 seconds by default, adjustable from 1 to 3600. A failed disconnect can be retried. A status failure during a cast does not transfer consent to another cast. Retry only sends the original reading. Slow output holds the delivery until the socket closes or the session expires. If no complete request was written, retry wait in the same session after the original process exits.
- With a complete JSON object but a failed wait, ACK_UNKNOWN or uncertain reply, run `vp exec node bin/arcane-engine.js status SESSION ID` for that exact ID. If answered, do not reply twice. If received but unanswered, use the original packet. If unreceived, repeat wait and verify the same ID before replying. If status is unavailable, keep the record and share manually. Never redraw.
- If EPERM or EACCES blocks the socket, respect that boundary. For ENOENT check the account, temporary directory and expiry. With user consent an authorized host can pipe wait output to a read-only agent and send its plain text to reply. For denied browser access, remote agents or unsupported environments use the copy button. Do not forward ports.

## 本地调试 / Local development

从根目录运行其中一组命令，在第二个终端运行对应的 connect。开发与预览都使用官网同一套前端。使用 127.0.0.1，不要换成 localhost。开发页的「复制启动指令」会带上当前端口的 `--dev-port`，正式页不带此参数。后续 pair、wait、reply、cancel 与正式站一致。

Choose a mode and start its matching connection in a second terminal. Both serve the same frontend. Use the literal loopback IP. The copied instructions on these two local pages include the matching `--dev-port`. Production instructions omit it. Follow the usual pair, wait, reply and cancel steps.

| 模式 / Mode    | 前端命令 / Frontend                                     | 地址 / URL                              | 配对命令 / Connection                                        |
| -------------- | ------------------------------------------------------- | --------------------------------------- | ------------------------------------------------------------ |
| 开发 / Dev     | `vp dev --host 127.0.0.1 --port 43123 --strictPort`     | `http://127.0.0.1:43123/`               | `vp exec node bin/arcane-engine.js connect --dev-port 43123` |
| 预览 / Preview | `vp preview --host 127.0.0.1 --port 43817 --strictPort` | `http://127.0.0.1:43817/arcane-engine/` | `vp exec node bin/arcane-engine.js connect --dev-port 43817` |

```bash
vp check
vp test
vp run build
vp run verify:agent
```

构建后运行预览和通信验收。自动测试用合成数据检查前端客户端与实际 CLI 的传输、拒绝路径和回收。浏览器权限与模型解读另做实测。

Build before previewing or verifying. The verification script tests the frontend client with real CLI processes and synthetic data. Test browser permissions and actual model interpretation separately.

## 信任边界 / Trust boundary

正式会话只接受 `https://0xwelt.github.io`。开发会话改为指定的唯一回环来源。Origin 不区分 Pages 项目路径。只在官方项目页面粘贴自己的配对码，单凭 Origin 无法授权。信任同源脚本、本机帐号、浏览器和扩展。配对码单次使用，换得的浏览器凭证只在内存里。解读写入需要独立的本机私有 socket。服务只接收固定通信请求，不托管页面、不调用模型。

Production accepts only the official Pages origin. Development replaces it with exactly one loopback origin. Pages projects share an origin. Use only the trusted project page and your own one-time code. Origin alone cannot authorize access. Trust includes same-origin scripts, local user, browser and extensions. The browser capability stays in memory. Reply access requires a separate local socket. The service serves no UI and calls no models.

## JSON v1

单份 UTF-8 JSON，最大 128 KiB。顶层 `schemaVersion: 1`，`detail.version: 1`。保留 `systemId`、`locale`、`question`（省略问题时为空字符串，最长 4096 个 UTF-16 单元）、`castAt`（UTC ISO 毫秒）和 `detail`。六爻从下到上，牌按位置排列。校验原始数据，用随附原典重建派生字段并核对整份 v1。兼容没有 schemaVersion 的旧 CLI 和本机历史记录。不要手工改写问题或原文。

One UTF-8 object up to 128 KiB. Both schemaVersion and detail.version are 1. Preserve systemId, locale, question (empty if omitted, up to 4096 UTF-16 units), castAt (ISO UTC milliseconds) and detail. Lines run bottom to top and cards follow spread order. Derived fields including citations and plainText are rebuilt and checked against the bundled edition. Older CLI and history records without schemaVersion are also accepted. Consistency checks cannot establish authorship.
