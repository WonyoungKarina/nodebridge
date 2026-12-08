// Language + local preference cache. Chinese is the default; English is switchable.
const ZH = {
  // common
  cancel: "取消", confirm: "确认", close: "关闭", done: "完成", save: "保存", saved: "已保存", create: "创建", copy: "复制", copied: "已复制", delete: "删除", download: "下载", back: "返回",
  retry: "重试", refresh: "刷新", menu: "打开菜单", never: "从不", today: "今天", name: "名称", role: "角色", user: "用户", status: "状态", size: "大小", time: "时间", who: "操作者", action: "操作", detail: "详情", by: "创建者",
  admin: "管理员", member: "成员", on: "开", off: "关", enable: "启用", disable: "停用", active: "正常", disabled: "已停用", link: "链接", clear: "清空", unsupported: "不支持的消息类型",
  you: "（我）", language: "语言", settings: "设置", signOut: "退出登录", toggleTheme: "切换主题", backToChat: "返回聊天", backToSignIn: "返回登录", cantReach: "无法连接服务器", instance: "实例",
  // auth
  loginTitle: "登录", loginSub: "进入你的私密传输空间。", setupTitle: "初始化管理员", setupSub: "创建第一个管理员账号。此步骤只能执行一次。", registerTitle: "加入", registerSub: "使用邀请码创建账号。",
  inviteCode: "邀请码", inviteCodePh: "粘贴邀请码", setupToken: "初始化令牌", setupTokenPh: "一次性初始化令牌", username: "用户名", displayName: "显示名称", displayNamePh: "你的名字", password: "密码", pwPh: "至少 10 个字符",
  code2fa: "两步验证码", code2faPh: "6 位验证码", signIn: "登录", createAdmin: "创建管理员", createAccount: "创建账号", haveInvite: "有邀请码？",
  pitchHead: "在你的设备和其他人之间，安全地传送消息、文件、图片和代码。", pitch1: "消息与文件在浏览器中加密，服务器只存密文。", pitch2: "文件直传对象存储，分块上传，支持大文件。", pitch3: "仅限邀请注册，管理员可审计、限额、清理。",
  e2eNote: "端到端加密。服务器看不到你的消息和文件。", langDefault: "跟随实例默认", langAuto: "自动检测",
  // shell
  rooms: "房间", newRoom: "新建房间", join: "加入", joinRoom: "加入房间", myDevices: "我的设备", yourDevices: "你自己的设备", noHistory: "不保留历史", adminConsole: "管理控制台",
  emptyTitle: "安全地传送任何东西", emptyText: "创建房间，分享邀请链接，然后拖入文件、代码或图片。所有内容先在浏览器里加密。", createRoom: "创建房间",
  invite: "邀请", devices: "设备", roomSettings: "房间设置", e2eOn: "端到端加密", historyOn: "保留历史", joinedRoom: "已加入房间",
  passNeeded: "需要设备口令", enterPass: "输入口令", missingKey: "缺少房间密钥", missingKeyText: "这台设备没有该房间的密钥。请打开完整的邀请链接，或粘贴密钥。", enterKey: "输入密钥",
  selfTitle: "你的设备频道", selfInfo: "这个私密频道在你自己的设备之间同步（笔记本、远程 Windows 开发机）。密钥由你设置的口令生成，所有设备请使用同一口令。服务器永远看不到它。", passphrase: "口令", notNow: "稍后", unlock: "解锁", pass8: "口令至少 8 个字符",
  roomKey: "房间密钥", inviteOrKey: "邀请链接或密钥", pasteKeyPh: "粘贴邀请链接或密钥", useKey: "使用密钥", notAKey: "这不像是一个密钥",
  nothingYet: "还没有内容", nothingYetText: "发送消息、粘贴截图或拖入文件。", cantDecrypt: "无法用你的密钥解密这条消息。", disappears: "将于", copyCode: "复制代码", codeCopied: "代码已复制", lines: "{n} 行",
  newMessage: "新消息", sentCode: "发来一段代码", sentFile: "发来文件：",
  // files
  preparing: "准备中…", encUploading: "加密并上传", sent: "已发送", uploadFailed: "上传失败", uploadNet: "上传网络错误，请检查存储桶 CORS 设置。", downloadFailed: "下载失败，文件可能已过期。", downloaded: "已下载",
  decryptingImage: "正在解密图片…", preview: "预览", encrypted: "已加密",
  // composer
  composerPh: "输入消息，粘贴截图，或拖入文件…", composerCode: "粘贴代码。Ctrl+Enter 发送。", composerAria: "消息输入框", message: "消息", code: "代码", attach: "添加附件", send: "发送", autoDetect: "自动识别", codeLang: "代码语言", filenameOpt: "文件名（可选）",
  selfDestruct: "自动销毁", keep: "永久保留", ttl1h: "1 小时后", ttl1d: "1 天后", ttl7d: "7 天后", dropHere: "松开以添加到待发送", pendingFiles: "待发送附件", collapseSide: "收起侧边栏", expandSide: "展开侧边栏", selectMode: "多选", selectAll: "全选", selectNone: "取消选择", copiedN: "已复制所选内容", cantDeleteOthers: "只能删除你自己的消息。", deleteSelected: "删除所选消息", selCount: "已选 {n} 条", deleteSelectedConfirm: "为所有人删除选中的 {n} 条消息？此操作无法撤销。", deletedN: "已删除 {n} 条", removeAttachment: "移除附件", allBadHint: "此频道的消息都无法解密。这台设备上的口令可能与发送消息的设备不同。", reenterPass: "重新输入口令",
  // dialogs
  roomName: "房间名称", roomNamePh: "例如：Windows 开发机", keepHistory: "保留消息历史", keepHistoryHint: "加密消息会被保存，新成员可以查看。", inviteLink: "邀请链接", pasteInvitePh: "粘贴邀请链接", notInvite: "这不是房间邀请链接",
  useOtherDevice: "在其他设备上使用", useOtherDeviceText: "在另一台机器上登录同一账号，打开“我的设备”并输入相同口令。Windows 命令行工具的用法相同。", inviteTo: "邀请加入", inviteNote: "任何持有此链接且有账号的人都能阅读该房间。密钥位于 # 之后，服务器不会收到。请通过可信渠道分享。", inviteCopied: "邀请链接已复制", noKeyHere: "这台设备没有该房间的密钥。",
  members: "成员", clearMessages: "清空消息", clearConfirm: "为所有人删除此房间里的全部消息？此操作无法撤销。", cleared: "已清空", leaveRoom: "退出房间", leaveConfirm: "退出此房间？之后需要邀请链接才能重新加入。",
  // settings nav + sections
  sProfile: "个人资料", sAppearance: "外观与语言", sSecurity: "安全", sSessions: "登录会话", sMessaging: "消息与历史", sNotifications: "通知与声音", sDevices: "设备与密钥", sFiles: "文件与存储", sData: "数据导出", sInstance: "实例设置",
  pProfile: "个人资料", pProfileDesc: "其他成员看到的名称。", displayNameHint: "最多 60 个字符。", profileSaved: "资料已更新", username_: "", usernameHint: "用户名用于登录，不能修改。", tfaOn: "两步验证已开启", tfaOff: "两步验证未开启",
  pLanguage: "语言", pLanguageDesc: "默认语言为中文，随时可以切换到 English。", languageHint: "“自动检测”根据浏览器语言选择。",
  pTheme: "主题与配色", theme: "主题", themeSystem: "跟随系统", themeLight: "浅色", themeDark: "深色", accent: "强调色", accentHint: "用于主要按钮和当前选中项。", accent_signal: "信号橙", accent_teal: "青绿", accent_blue: "靛蓝", accent_green: "草绿", accent_rose: "玫红",
  pLayout: "界面", density: "密度", densityHint: "紧凑模式在列表中显示更多内容。", densityComfortable: "舒适", densityCompact: "紧凑", fontSize: "字号", fsSmall: "小", fsMedium: "标准", fsLarge: "大", timeFormat: "时间格式", hourShort: "小时制", reduceMotion: "减少动画", reduceMotionHint: "关闭过渡动画。系统已开启“减少动态效果”时自动生效。",
  previewMsg: "这是一条示例消息，用来预览当前外观。", previewCode: "你好，NodeBridge",
  pPassword: "修改密码", pPasswordDesc: "修改后，其他设备上的登录会被退出。", currentPw: "当前密码", newPw: "新密码", repeatPw: "重复新密码", changePw: "修改密码", pwMismatch: "两次输入的新密码不一致", pwChanged: "密码已修改，其他会话已退出",
  pTfa: "两步验证（TOTP）", pTfaDesc: "登录时除密码外，还需要验证器 App 生成的 6 位验证码。", tfaOnText: "你的账号已受两步验证保护。", tfaOffText: "建议开启。可使用 Google Authenticator、1Password、Authy 等应用。", tfaSetup: "设置两步验证", tfaScan: "用验证器 App 扫描二维码，或手动输入密钥，然后输入生成的验证码。", tfaEnable: "开启", tfaEnabled: "两步验证已开启", tfaDisable: "关闭两步验证", tfaDisablePrompt: "输入密码以关闭两步验证", tfaDisabled: "两步验证已关闭",
  pSessions: "登录会话", pSessionsDesc: "查看所有已登录的设备，可随时让某个会话下线。", thisDevice: "当前设备", lastActive: "最近活动", signedIn: "登录于", revoke: "下线", revokeOthers: "退出其他所有会话", revokeOthersConfirm: "除当前设备外，其他设备都将退出登录。", sessionRevoked: "会话已下线", noOtherSessions: "没有其他登录会话。",
  pHistory: "历史与自动销毁", pHistoryDesc: "新建房间和发送消息时的默认策略。", historyDefault: "新房间默认保留历史", historyDefaultHint: "关闭后，新房间只转发消息，不存储。", defaultTtl: "消息默认销毁时间", defaultTtlHint: "发送消息时的初始选项，可在输入框里单独更改。",
  pComposer: "输入与显示", enterToSend: "按 Enter 发送", enterToSendOn: "Shift+Enter 换行，Ctrl+Enter 也可发送。", enterToSendOff: "Enter 换行，Ctrl+Enter 发送。", showPresence: "显示在线成员", showPresenceHint: "在房间顶部显示当前在线的人。",
  pSound: "声音", soundOn: "新消息提示音", soundHint: "收到他人消息时播放短促的提示音。", soundTest: "试听",
  pDesktop: "桌面通知", pDesktopDesc: "页面在后台时，通过系统通知提醒你。", notifyOn: "桌面通知", notifyPreview: "在通知中显示内容", notifyPreviewHint: "内容在你的浏览器里解密。关闭后只显示“新消息”。",
  permGranted: "已授权", permDenied: "已被浏览器拒绝", permAsk: "尚未授权", permUnsupported: "浏览器不支持", permDeniedToast: "浏览器拒绝了通知权限，请在地址栏的站点设置中允许。",
  pThisDevice: "这台设备", origin: "服务地址", originHint: "命令行工具登录时使用。", keysHere: "{n} 个房间密钥", pKeys: "房间密钥", pKeysDesc: "密钥只保存在这台设备的浏览器里。丢失密钥就无法读取该房间的历史消息。", room: "房间", keyStatus: "密钥", keyHere: "已保存", keyMissing: "缺失", removeKey: "移除密钥", removeKeyConfirm: "从这台设备移除该密钥？没有备份的话，你将无法再读取这个房间。", copyKeys: "复制全部密钥", keysCopied: "密钥已复制，请妥善保管",
  pImportKeys: "导入密钥", pImportKeysDesc: "粘贴从另一台设备复制的密钥（JSON）。", importKeys: "导入", keysImported: "已导入 {n} 个密钥", badKeysJson: "无法识别这些密钥，请检查格式",
  pCli: "命令行工具", pCliDesc: "在远程 Windows 或 Linux 开发机上发送和接收。需要 Node.js 18 以上。",
  pUsage: "我的存储用量", filesCount: "{n} 个文件", maxFile: "单文件上限", pFileExpiry: "文件过期策略", pFileExpiryDesc: "你上传的文件在多少天后自动删除。", fileRetention: "文件保留天数", fileRetentionHint: "0 表示使用实例默认值。", days: "天", daysMax: "实例最长 {n} 天。", noInstanceCap: "实例未设上限。",
  pPreview: "预览", autoPreview: "自动预览图片", autoPreviewHint: "图片在浏览器里解密后直接显示在消息中。", autoPreviewMax: "自动预览的图片大小上限", pTransfer: "传输", pTransferDesc: "调整大文件的上传和下载方式。", uploadConc: "并发上传数", uploadConcHint: "网络好时调高，不稳定时调低。", chunkSize: "分块大小", chunkSizeHint: "每个加密分块的大小。", askSave: "大文件直接写入磁盘", askSaveHint: "下载超过 100 MB 的文件时，选择保存位置并边解密边写入，避免占用内存（需要 Chrome 或 Edge）。",
  pMyFiles: "我上传的文件", pMyFilesDesc: "删除后，消息里的文件将无法再下载。", noFiles: "没有文件。", deleteFile: "删除文件", deleteFileConfirm: "从存储中删除这个文件？消息会保留，但文件无法再下载。", deleteFileAdminConfirm: "从存储桶中删除这个文件？", size_: "", uploaded: "上传时间", expires: "过期时间",
  pExport: "导出我的数据", pExportDesc: "下载一份 JSON 文件，包含资料、偏好、房间、文件记录和最近的账号活动。", includeKeys: "同时包含房间密钥", includeKeysHint: "密钥可以解密你的全部消息，只在你信任的地方保存这份文件。", exportData: "导出数据", exported: "已导出",
  pWhatExport: "导出内容", exp1: "个人资料和偏好设置", exp2: "你所在的房间（名称与加入时间）", exp3: "你上传的文件记录（大小、过期时间）", exp4: "与你账号有关的最近 200 条审计记录。消息内容在服务器上是加密的，不包含在内。",
  pLocal: "清除本机数据", pLocalDesc: "从这台设备删除房间密钥和偏好，并退出登录。服务器上的数据不受影响。", clearLocal: "清除本机数据", clearLocalConfirm: "这会删除这台设备上的全部房间密钥。如果没有备份，将无法再读取这些房间。",
  pInstance: "实例", pInstanceDesc: "只有管理员能看到并修改这些设置。", instanceName: "实例名称", instanceNameHint: "显示在登录页、侧栏和浏览器标题中。", defaultLang: "默认语言", defaultLangHint: "新用户和未登录访客看到的语言。", storage: "文件存储", connected: "已连接", notConfigured: "未配置",
  pAccess: "访问与会话", openReg: "开放注册", openRegHint: "任何人无需邀请即可注册。不建议开启。", sessionHours: "会话有效期", sessionHoursHint: "登录后多久需要重新登录。", hours: "小时", historyDefaultNew: "新房间默认保留历史", historyDefaultNewHint: "创建房间时的初始选项。",
  pLimits: "限额与保留", pLimitsDesc: "避免超出 Filebase 免费额度（5 GB）。", maxFileSize: "单文件大小上限", maxFileSizeHint: "每次上传。", userQuota: "每人存储配额", userQuotaHint: "每个账号可存储的总量。", bucketCap: "存储桶总上限", bucketCapHint: "请低于你的 Filebase 套餐额度。", retention: "文件保留天数", retentionHint: "0 表示文件一直保留，直到被删除。", maxMessages: "每个房间保留的消息数", maxMessagesHint: "更早的消息会被丢弃。",
  saveSettings: "保存设置", settingsSaved: "设置已保存", clearLockouts: "清除所有登录锁定", lockoutsCleared: "已清除所有锁定",
  // admin
  aOverview: "概览", aUsers: "用户", aInvites: "邀请", aRooms: "房间", aFiles: "文件", aAudit: "审计日志", aSettings: "实例设置", aOverviewSub: "服务状态、用量与限额", aInvitesSub: "默认仅限邀请注册，可在实例设置中开放。", aSettingsSub: "限额、访问策略和默认语言",
  stUsers: "用户", stRooms: "房间", stFiles: "已存文件", stLogins: "24 小时内登录", stFailed: "24 小时内登录失败", stLocked: "当前被锁定", storageBucket: "存储桶（Filebase）", limitsInForce: "当前限额",
  limitsLine: "单文件 {file} MB · 每人配额 {quota} MB · 文件 {days} 天后删除 · 每房间保留 {msgs} 条消息 · {reg}", regOpen: "开放注册", regInvite: "仅限邀请", editLimits: "修改限额",
  accounts: "{n} 个账号", newUser: "新建用户", tempPw: "临时密码", sessionsCol: "会话", storageCol: "存储", lastLogin: "最近登录", makeMember: "设为成员", makeAdmin: "设为管理员", resetPw: "重置密码", pwReset: "密码已重置", newPw_: "", signOutAll: "全部下线", reset2fa: "重置两步验证", deleteUser: "删除用户", deleteUserConfirm: "删除 {u} 及其所有文件？此操作无法撤销。",
  newInvite: "新建邀请", maxUses: "最多使用次数", validDays: "有效天数", inviteReady: "邀请已生成", inviteReadyText: "把这个链接发给对方，可使用 {n} 次。", linkCopied: "链接已复制", uses: "已用", noInvites: "没有有效的邀请。",
  roomsCount: "{n} 个房间。", metaOnly: "管理员只能看到元数据，看不到消息内容。", owner: "所有者", filesCol: "文件", history: "历史", created: "创建时间", noRooms: "还没有房间。", deleteRoom: "删除房间", deleteRoomConfirm: "删除房间“{r}”及其文件？此操作无法撤销。",
  filesNote: "文件名和内容都已加密，只能看到大小和上传者。", fileId: "文件 ID", uploader: "上传者", ready: "可用", pending: "未完成",
  filterPh: "筛选（用户、操作、详情）", auditSub: "最近 300 条符合条件的记录", noMatches: "没有匹配的记录。",
};
const EN = {
  cancel: "Cancel", confirm: "Confirm", close: "Close", done: "Done", save: "Save", saved: "Saved", create: "Create", copy: "Copy", copied: "Copied", delete: "Delete", download: "Download", back: "Back",
  retry: "Retry", refresh: "Refresh", menu: "Open menu", never: "never", today: "Today", name: "Name", role: "Role", user: "User", status: "Status", size: "Size", time: "Time", who: "Who", action: "Action", detail: "Detail", by: "By",
  admin: "Admin", member: "Member", on: "on", off: "off", enable: "Enable", disable: "Disable", active: "active", disabled: "disabled", link: "Link", clear: "Clear", unsupported: "Unsupported message",
  you: "(you)", language: "Language", settings: "Settings", signOut: "Sign out", toggleTheme: "Toggle theme", backToChat: "Back to chat", backToSignIn: "Back to sign in", cantReach: "Can't reach the server", instance: "Instance",
  loginTitle: "Sign in", loginSub: "Open your private transfer space.", setupTitle: "Set up the admin", setupSub: "Create the first admin account. This only works once.", registerTitle: "Join", registerSub: "Create your account with an invite code.",
  inviteCode: "Invite code", inviteCodePh: "Paste your invite code", setupToken: "Setup token", setupTokenPh: "One-time setup token", username: "Username", displayName: "Display name", displayNamePh: "Your name", password: "Password", pwPh: "At least 10 characters",
  code2fa: "2FA code", code2faPh: "6-digit code", signIn: "Sign in", createAdmin: "Create admin", createAccount: "Create account", haveInvite: "Have an invite?",
  pitchHead: "Move messages, files, images and code between your devices and other people, privately.", pitch1: "Messages and files are encrypted in your browser. The server only stores ciphertext.", pitch2: "Files go straight to object storage in chunks, so large files work.", pitch3: "Invite-only sign-up. Admins can audit, set quotas and clean up.",
  e2eNote: "End-to-end encrypted. The server never sees your messages or files.", langDefault: "Instance default", langAuto: "Detect automatically",
  rooms: "Rooms", newRoom: "New room", join: "Join", joinRoom: "Join a room", myDevices: "My devices", yourDevices: "Your own devices", noHistory: "No history", adminConsole: "Admin console",
  emptyTitle: "Move anything, privately", emptyText: "Create a room, share the invite link, and drop files, code or images. Everything is encrypted in your browser first.", createRoom: "Create a room",
  invite: "Invite", devices: "Devices", roomSettings: "Room settings", e2eOn: "E2E encrypted", historyOn: "History on", joinedRoom: "Joined room",
  passNeeded: "Device passphrase needed", enterPass: "Enter passphrase", missingKey: "Missing room key", missingKeyText: "This device doesn't have the key for this room. Open the full invite link, or paste the key.", enterKey: "Enter key",
  selfTitle: "Your devices channel", selfInfo: "This private channel syncs between your own devices (laptop, remote Windows machine). Its key comes from a passphrase you choose. Use the same passphrase on every device. The server never sees it.", passphrase: "Passphrase", notNow: "Not now", unlock: "Unlock", pass8: "Use at least 8 characters",
  roomKey: "Room key", inviteOrKey: "Invite link or key", pasteKeyPh: "Paste invite link or key", useKey: "Use key", notAKey: "That doesn't look like a key",
  nothingYet: "Nothing here yet", nothingYetText: "Send a message, paste a screenshot or drop a file.", cantDecrypt: "Can't decrypt this message with your key.", disappears: "disappears", copyCode: "Copy code", codeCopied: "Code copied", lines: ["{n} line", "{n} lines"],
  newMessage: "New message", sentCode: "sent a code snippet", sentFile: "sent a file: ",
  preparing: "Preparing…", encUploading: "Encrypting & uploading", sent: "Sent", uploadFailed: "Upload failed", uploadNet: "Upload network error. Check bucket CORS.", downloadFailed: "Download failed. The file may have expired.", downloaded: "Downloaded",
  decryptingImage: "Decrypting image…", preview: "Preview", encrypted: "encrypted",
  composerPh: "Message, paste a screenshot, or drop files…", composerCode: "Paste code. Ctrl+Enter to send.", composerAria: "Message input", message: "Message", code: "Code", attach: "Attach files", send: "Send", autoDetect: "auto-detect", codeLang: "Code language", filenameOpt: "filename (optional)",
  selfDestruct: "Self-destruct", keep: "Keep", ttl1h: "1 hour", ttl1d: "1 day", ttl7d: "7 days", dropHere: "Drop to add to this message", pendingFiles: "Attachments to send", collapseSide: "Collapse sidebar", expandSide: "Expand sidebar", selectMode: "Select messages", selectAll: "Select all", selectNone: "Clear selection", copiedN: "Copied selection", cantDeleteOthers: "You can only delete your own messages.", deleteSelected: "Delete selected messages", selCount: ["{n} selected", "{n} selected"], deleteSelectedConfirm: ["Delete {n} message for everyone? This can't be undone.", "Delete {n} messages for everyone? This can't be undone."], deletedN: ["Deleted {n} message", "Deleted {n} messages"], removeAttachment: "Remove attachment", allBadHint: "None of the messages in this channel can be decrypted. The passphrase on this device may differ from the one used when they were sent.", reenterPass: "Re-enter passphrase",
  roomName: "Room name", roomNamePh: "e.g. Windows dev box", keepHistory: "Keep message history", keepHistoryHint: "Encrypted messages are stored so newcomers can catch up.", inviteLink: "Invite link", pasteInvitePh: "Paste an invite link", notInvite: "That isn't a room invite link",
  useOtherDevice: "Use on another device", useOtherDeviceText: "Sign in with your account on the other machine, open My devices and enter the same passphrase. The Windows CLI works the same way.", inviteTo: "Invite to", inviteNote: "Anyone with this link who has an account can read this room. The key is in the link after the #, so the server never receives it. Share it over a trusted channel.", inviteCopied: "Invite link copied", noKeyHere: "This device has no key for the room.",
  members: "Members", clearMessages: "Clear messages", clearConfirm: "Delete all messages in this room for everyone? This can't be undone.", cleared: "Cleared", leaveRoom: "Leave room", leaveConfirm: "Leave this room? You will need the invite link to return.",
  sProfile: "Profile", sAppearance: "Appearance & language", sSecurity: "Security", sSessions: "Active sessions", sMessaging: "Messages & history", sNotifications: "Notifications & sound", sDevices: "Devices & keys", sFiles: "Files & storage", sData: "Data export", sInstance: "Instance settings",
  pProfile: "Profile", pProfileDesc: "The name other members see.", displayNameHint: "Up to 60 characters.", usernameHint: "Your username is used to sign in and can't be changed.", tfaOn: "2FA is on", tfaOff: "2FA is off", profileSaved: "Profile updated",
  pLanguage: "Language", pLanguageDesc: "Chinese is the default. Switch to English any time.", languageHint: "“Detect automatically” follows your browser language.",
  pTheme: "Theme & color", theme: "Theme", themeSystem: "System", themeLight: "Light", themeDark: "Dark", accent: "Accent color", accentHint: "Used for primary buttons and the current selection.", accent_signal: "Signal orange", accent_teal: "Teal", accent_blue: "Blue", accent_green: "Green", accent_rose: "Rose",
  pLayout: "Interface", density: "Density", densityHint: "Compact shows more in lists.", densityComfortable: "Comfortable", densityCompact: "Compact", fontSize: "Text size", fsSmall: "Small", fsMedium: "Default", fsLarge: "Large", timeFormat: "Time format", hourShort: "h", reduceMotion: "Reduce motion", reduceMotionHint: "Turn off transitions. Applies automatically when your system asks for reduced motion.",
  previewMsg: "This is a sample message so you can preview the current look.", previewCode: "hello, NodeBridge",
  pPassword: "Change password", pPasswordDesc: "Other devices will be signed out after the change.", currentPw: "Current password", newPw: "New password", repeatPw: "Repeat new password", changePw: "Change password", pwMismatch: "The new passwords don't match", pwChanged: "Password changed. Other sessions were signed out.",
  pTfa: "Two-factor authentication (TOTP)", pTfaDesc: "Sign-in also needs a 6-digit code from an authenticator app.", tfaOnText: "Your account is protected by two-factor authentication.", tfaOffText: "Recommended. Works with Google Authenticator, 1Password, Authy and others.", tfaSetup: "Set up 2FA", tfaScan: "Scan the QR code with your authenticator app, or enter the key by hand, then type the code it shows.", tfaEnable: "Turn on", tfaEnabled: "2FA enabled", tfaDisable: "Turn off 2FA", tfaDisablePrompt: "Enter your password to turn off 2FA", tfaDisabled: "2FA turned off",
  pSessions: "Active sessions", pSessionsDesc: "Every device signed in to your account. Sign any of them out.", thisDevice: "This device", lastActive: "last active", signedIn: "signed in", revoke: "Sign out", revokeOthers: "Sign out all other sessions", revokeOthersConfirm: "Every device except this one will be signed out.", sessionRevoked: "Session signed out", noOtherSessions: "No other active sessions.",
  pHistory: "History & self-destruct", pHistoryDesc: "Defaults for new rooms and new messages.", historyDefault: "Keep history in new rooms", historyDefaultHint: "When off, new rooms relay messages without storing them.", defaultTtl: "Default self-destruct", defaultTtlHint: "The starting choice when you send. You can change it per message.",
  pComposer: "Typing & display", enterToSend: "Press Enter to send", enterToSendOn: "Shift+Enter adds a line. Ctrl+Enter also sends.", enterToSendOff: "Enter adds a line. Ctrl+Enter sends.", showPresence: "Show who is online", showPresenceHint: "Display the people currently in the room at the top.",
  pSound: "Sound", soundOn: "New message sound", soundHint: "Play a short tone when someone else sends a message.", soundTest: "Test",
  pDesktop: "Desktop notifications", pDesktopDesc: "Get a system notification while the tab is in the background.", notifyOn: "Desktop notifications", notifyPreview: "Show content in notifications", notifyPreviewHint: "Decrypted in your browser. When off, notifications only say “New message”.",
  permGranted: "Allowed", permDenied: "Blocked by browser", permAsk: "Not asked yet", permUnsupported: "Not supported", permDeniedToast: "The browser blocked notifications. Allow them in the site settings next to the address bar.",
  pThisDevice: "This device", origin: "Server address", originHint: "Used when signing in from the command line.", keysHere: "{n} room keys", pKeys: "Room keys", pKeysDesc: "Keys are stored only in this device's browser. Without a key you can't read that room's history.", room: "Room", keyStatus: "Key", keyHere: "Stored", keyMissing: "Missing", removeKey: "Remove key", removeKeyConfirm: "Remove this key from this device? Without a backup you won't be able to read this room again.", copyKeys: "Copy all keys", keysCopied: "Keys copied. Keep them safe.",
  pImportKeys: "Import keys", pImportKeysDesc: "Paste keys (JSON) copied from another device.", importKeys: "Import", keysImported: ["Imported {n} key", "Imported {n} keys"], badKeysJson: "Couldn't read those keys. Check the format.",
  pCli: "Command-line tool", pCliDesc: "Send and receive from a remote Windows or Linux machine. Needs Node.js 18 or newer.",
  pUsage: "My storage", filesCount: ["{n} file", "{n} files"], maxFile: "max file", pFileExpiry: "File expiry", pFileExpiryDesc: "How many days until your uploaded files are deleted automatically.", fileRetention: "Keep files for", fileRetentionHint: "0 uses the instance default.", days: "days", daysMax: "Instance maximum is {n} days.", noInstanceCap: "The instance sets no cap.",
  pPreview: "Preview", autoPreview: "Preview images automatically", autoPreviewHint: "Images are decrypted in your browser and shown in the message.", autoPreviewMax: "Largest image to preview", pTransfer: "Transfers", pTransferDesc: "Tune how large files upload and download.", uploadConc: "Parallel uploads", uploadConcHint: "Raise on fast networks, lower on unstable ones.", chunkSize: "Chunk size", chunkSizeHint: "Size of each encrypted chunk.", askSave: "Write large downloads to disk", askSaveHint: "For files over 100 MB, pick a save location and decrypt straight to disk so memory stays low (Chrome or Edge).",
  pMyFiles: "My uploaded files", pMyFilesDesc: "Once deleted, the file in the message can't be downloaded.", noFiles: "No files.", deleteFile: "Delete file", deleteFileConfirm: "Delete this file from storage? The message stays, but the file can't be downloaded.", deleteFileAdminConfirm: "Delete this file from the bucket?", uploaded: "Uploaded", expires: "Expires",
  pExport: "Export my data", pExportDesc: "Download a JSON file with your profile, preferences, rooms, file records and recent account activity.", includeKeys: "Include room keys", includeKeysHint: "Keys can decrypt all your messages. Keep this file somewhere you trust.", exportData: "Export data", exported: "Exported",
  pWhatExport: "What's included", exp1: "Profile and preferences", exp2: "Rooms you belong to (name and join date)", exp3: "Records of files you uploaded (size, expiry)", exp4: "Your last 200 audit entries. Message contents are encrypted on the server and aren't included.",
  pLocal: "Clear data on this device", pLocalDesc: "Remove room keys and preferences from this device and sign out. Data on the server is not affected.", clearLocal: "Clear local data", clearLocalConfirm: "This removes every room key on this device. Without a backup you won't be able to read those rooms again.",
  pInstance: "Instance", pInstanceDesc: "Only admins can see and change these.", instanceName: "Instance name", instanceNameHint: "Shown on the sign-in page, the sidebar and the browser title.", defaultLang: "Default language", defaultLangHint: "What new users and signed-out visitors see.", storage: "File storage", connected: "connected", notConfigured: "not configured",
  pAccess: "Access & sessions", openReg: "Open registration", openRegHint: "Anyone can sign up without an invite. Not recommended.", sessionHours: "Session length", sessionHoursHint: "How long before people must sign in again.", hours: "hours", historyDefaultNew: "History on by default", historyDefaultNewHint: "The starting choice when creating a room.",
  pLimits: "Limits & retention", pLimitsDesc: "Keep below the Filebase free tier (5 GB).", maxFileSize: "Max file size", maxFileSizeHint: "Per upload.", userQuota: "Per-user quota", userQuotaHint: "Total stored per account.", bucketCap: "Bucket cap", bucketCapHint: "Keep below your Filebase plan.", retention: "File retention", retentionHint: "0 keeps files until deleted.", maxMessages: "Messages kept per room", maxMessagesHint: "Older ones are dropped.",
  saveSettings: "Save settings", settingsSaved: "Settings saved", clearLockouts: "Clear all lockouts", lockoutsCleared: "All lockouts cleared",
  aOverview: "Overview", aUsers: "Users", aInvites: "Invites", aRooms: "Rooms", aFiles: "Files", aAudit: "Audit log", aSettings: "Instance settings", aOverviewSub: "Service health, usage and limits", aInvitesSub: "Registration is invite-only unless you open it in instance settings.", aSettingsSub: "Limits, access policy and default language",
  stUsers: "Users", stRooms: "Rooms", stFiles: "Files stored", stLogins: "Logins (24h)", stFailed: "Failed logins (24h)", stLocked: "Locked out now", storageBucket: "Storage (Filebase bucket)", limitsInForce: "Limits in force",
  limitsLine: "Max file {file} MB · per-user quota {quota} MB · files auto-delete after {days} days · {msgs} messages kept per room · registration {reg}", regOpen: "open", regInvite: "invite-only", editLimits: "Edit limits",
  accounts: ["{n} account", "{n} accounts"], newUser: "New user", tempPw: "Temporary password", sessionsCol: "Sessions", storageCol: "Storage", lastLogin: "Last login", makeMember: "Make member", makeAdmin: "Make admin", resetPw: "Reset password", pwReset: "Password reset", signOutAll: "Sign out everywhere", reset2fa: "Reset 2FA", deleteUser: "Delete user", deleteUserConfirm: "Delete {u} and their files? This can't be undone.",
  newInvite: "New invite", maxUses: "Max uses", validDays: "Valid for (days)", inviteReady: "Invite ready", inviteReadyText: "Send this link to the person. It can be used {n} time(s).", linkCopied: "Link copied", uses: "Uses", noInvites: "No active invites.",
  roomsCount: ["{n} room.", "{n} rooms."], metaOnly: "Admins see metadata only, never message content.", owner: "Owner", filesCol: "Files", history: "History", created: "Created", noRooms: "No rooms yet.", deleteRoom: "Delete room", deleteRoomConfirm: "Delete room \"{r}\" and its files? This can't be undone.",
  filesNote: "Names and contents are encrypted. Only size and uploader are visible.", fileId: "File ID", uploader: "Uploader", ready: "ready", pending: "pending",
  filterPh: "Filter (user, action, detail)", auditSub: "Last 300 matching events", noMatches: "No matching entries.",
};
// plural forms for zh are single strings
ZH.members = "{n} 位成员"; EN.members = ["{n} member", "{n} members"];
ZH.online = "{n} 人在线"; EN.online = ["{n} online", "{n} online"];
const DICT = { zh: ZH, en: EN };

// ---------- preferences cache (mirrors the server-side prefs) ----------
const DEFAULTS = { lang: "default", theme: "system", accent: "signal", density: "comfortable", fontSize: "m", timeFormat: "24", reduceMotion: false, historyDefault: true, enterToSend: true, sound: false, notify: false, notifyPreview: false, autoPreviewImages: true, askSavePath: true, showPresence: true, sidebarCollapsed: false, defaultTtl: 0, fileRetentionDays: 0, autoPreviewMaxMB: 25, uploadConcurrency: 3, chunkMB: 8 };
let P = { ...DEFAULTS };
let serverLang = "zh";
let resolved = "zh";
export const prefs = () => P;
export const getLangPref = () => P.lang;
export const locale = () => (resolved === "zh" ? "zh-CN" : "en");
export const setServerDefaultLang = (l) => { serverLang = l === "en" ? "en" : "zh"; resolveLang(); };
function resolveLang() {
  const l = P.lang === "auto" ? (/^zh/i.test(navigator.language || "") ? "zh" : "en") : P.lang === "default" ? serverLang : P.lang;
  resolved = l === "en" ? "en" : "zh";
  document.documentElement.lang = resolved === "zh" ? "zh-CN" : "en";
}
const mq = matchMedia("(prefers-color-scheme: dark)");
export function applyAppearance() {
  const el = document.documentElement;
  el.dataset.theme = P.theme === "system" ? (mq.matches ? "dark" : "light") : P.theme;
  el.dataset.accent = P.accent; el.dataset.density = P.density; el.dataset.fs = P.fontSize;
  el.dataset.motion = P.reduceMotion ? "reduce" : "";
  const meta = document.querySelector('meta[name="theme-color"]'); if (meta) meta.content = el.dataset.theme === "dark" ? "#15191d" : "#f4f6f7";
}
mq.addEventListener?.("change", () => { if (P.theme === "system") applyAppearance(); });
export function initPrefs() {
  try { P = { ...DEFAULTS, ...JSON.parse(localStorage.getItem("nb.prefs") || "{}") }; } catch { P = { ...DEFAULTS }; }
  resolveLang(); applyAppearance();
}
export function setPrefs(patch, fromServer = false) {
  P = { ...P, ...patch };
  try { localStorage.setItem("nb.prefs", JSON.stringify(P)); } catch {}
  resolveLang(); applyAppearance();
}

// ---------- translate ----------
const fill = (s, v) => String(s).replace(/\{(\w+)\}/g, (_, k) => (v && v[k] != null ? v[k] : ""));
export function t(key, vars) {
  const v = DICT[resolved][key] ?? DICT.en[key] ?? key;
  return fill(Array.isArray(v) ? v[0] : v, vars);
}
export function tn(key, n) {
  const v = DICT[resolved][key] ?? DICT.en[key] ?? key;
  const s = Array.isArray(v) ? (n === 1 ? v[0] : v[1]) : v;
  return fill(s, { n });
}
const ERR_ZH = { unauthorized: "请先登录", forbidden: "没有权限执行此操作", bad_credentials: "用户名或密码错误", bad_code: "验证码错误", bad_invite: "邀请码无效或已过期", invalid: "输入内容不符合要求（用户名 3-32 位，密码至少 10 位）", taken: "用户名已被占用", last_admin: "不能停用或降级最后一个管理员", self: "不能删除你自己", no_room: "找不到该房间", no_file: "找不到文件，或文件已过期", too_big: "文件超过大小上限", quota: "存储配额已满", no_storage: "尚未配置文件存储", already_setup: "已经完成初始化", no_user: "找不到该用户", network: "网络错误，请检查连接", too_large: "内容过大", locked: "尝试次数过多，请稍后再试", not_found: "未知的接口", bad_json: "请求格式错误", method: "请求方式不被允许" };
const ERR_EN = { network: "Network error. Check your connection." };
export function tErr(code, message) {
  if (code === "locked" && message) { const m = String(message).match(/(\d+)s/); if (resolved === "zh") return "尝试次数过多，请 " + (m ? m[1] : "稍后") + " 秒后再试"; }
  if (resolved === "zh" && ERR_ZH[code]) return ERR_ZH[code];
  if (code === "network") return ERR_EN.network;
  return message || "Error";
}
