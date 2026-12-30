import {
  App,
  applyDocumentTheme,
  applyHostStyleVariables,
} from '@modelcontextprotocol/ext-apps';
import {
  escapeHtml,
  fmtTokens,
  filterAndSortConversations,
  paginateItems,
  parseSettingsFormValues,
  formatLimitMillions,
  extractToolResultPayload,
  serializeConversationsCsv,
  serializeUsageExportJson,
  getDefaultCustomDateRange,
} from './ui-logic.mjs';

const I18N = {
  'zh-TW': {
    title: 'Model 用量監控',
    subtitlePrefix: '最後更新：',
    subtitleZeroToken: '僅讀取本機日誌（零額外 Token 消耗）',
    autoRefresh: '自動更新 (15s)',
    refresh: '重新整理',
    refreshing: '更新中...',
    privacyMode: '隱私模式',
    quotaTitle: '帳戶額度剩餘估算',
    quotaAllSourcesHint: '（含所有來源）',
    includeCache: '含快取總量',
    excludeCache: '不含快取',
    settingsBtn: '⚙ 設定',
    win5h: '每 5 小時滾動視窗',
    win5hSub: '短期限制參考 (Rolling 5h)',
    win7d: '每週 (7 天) 視窗',
    win7dSub: '每週總量參考 (Rolling 7d)',
    remaining: '剩餘',
    used: '已用',
    limit: '上限',
    callsUnit: '次呼叫',
    remEst: '剩餘估算',
    newInput: '新輸入',
    output: '輸出',
    noWinUsage: '目前視窗內尚無用量',
    releasingSoon: '即將釋放最早用量',
    filterTitle: '詳細用量分析區間',
    srcAll: '全部來源',
    r5h: '5 小時',
    r24h: '24 小時',
    r7d: '7 天',
    r30d: '30 天',
    rAll: '全部',
    rCustom: '自訂',
    dateFrom: '開始日期',
    dateTo: '結束日期',
    applyDates: '套用',
    kpiTotal: '總 Token 消耗',
    kpiCache: '快取命中率',
    kpiInput: '新輸入 Tokens',
    kpiOutput: '模型輸出 Tokens',
    convsUnit: '個對話',
    daysUnit: '活躍天數',
    cacheRead: '快取讀取',
    nonCacheInput: '非快取輸入量',
    thinkReply: '思考與回覆總量',
    toolCallsUnit: '次工具呼叫',
    modelDistTitle: '各 Model 用量分布',
    viewCard: '卡片視圖',
    viewList: '列表視圖',
    noModelCalls: '此區間尚無模型呼叫紀錄',
    callsWord: '呼叫',
    cacheShort: '快取',
    dailyTrend: '每日 Token 消耗趨勢',
    showCache: '顯示 Cache Read',
    hideCache: '隱藏 Cache Read',
    noDaily: '此區間尚無每日消耗資料',
    topTools: '常用工具排行',
    noTools: '尚無工具呼叫紀錄',
    convTable: '對話用量明細表',
    searchPlaceholder: '搜尋對話標題或模型... (按 / 聚焦)',
    searchLabel: '搜尋對話標題或模型',
    closeLabel: '關閉視窗',
    exportCsv: '匯出 CSV',
    exportJson: '匯出 JSON',
    exportedMsg: '已匯出資料',
    copiedFallbackMsg: '已複製匯出資料至剪貼簿',
    exportFailedMsg: '匯出失敗，請手動複製或重試',
    connectFailedMsg: '無法連線至 MCP 伺服器',
    toolErrorFallback: '讀取用量資料時發生錯誤',
    colConv: '對話',
    colLastActive: '最後活動',
    colCalls: '呼叫',
    colInput: '新輸入',
    colCache: '快取',
    colOutput: '輸出',
    colTotal: '總計',
    noConvs: '找不到符合的對話紀錄',
    prevPage: '上一頁',
    nextPage: '下一頁',
    perPage: '每頁',
    pageSummary: '第 {page} / {totalPages} 頁 · 顯示 {start}–{end} / 共 {total} 筆',
    settingsTitle: '儀表板設定',
    lbl5hLimit: '5 小時上限 (M)',
    lbl7dLimit: '7 天上限 (M)',
    lblWarnPct: '警告閾值 (%)',
    lblDangerPct: '危險閾值 (%)',
    lblViewMode: '模型顯示模式',
    lblLanguage: '介面語言',
    cancel: '取消',
    save: '儲存設定',
    errInvalidLimits: '5 小時與 7 天上限必須為大於 0 的數字。',
    errInvalidThresholds: '警告閾值須介於 1–99%，危險閾值須介於 0–98%。',
    errDangerGteWarn: '危險閾值必須低於警告閾值。',
    loadingLogs: '正在讀取本機對話紀錄...',
    loadFailedTitle: '無法讀取用量資料',
    retryBtn: '重試',
    refreshErrorPrefix: '更新失敗：',
    loadingDetail: '讀取對話明細中...',
    loadingSteps: '正在讀取步驟紀錄...',
    noDetail: '無法讀取對話明細',
    noSteps: '此對話沒有模型呼叫步驟',
    colModel: '模型',
    colStep: '步驟',
    colTools: '工具',
    sourceFilterLabel: '來源篩選',
    rangeFilterLabel: '時間區間篩選',
    viewModeFilterLabel: '模型顯示模式',
    liveQuotaTitle: '官方即時額度',
    liveSourceDaemon: 'Local Daemon',
    liveSourceCli: 'agy CLI',
    liveSourceCached: '快取',
    liveSourceStale: '暫存舊值',
    liveRefreshBtn: '立即查詢',
    liveLoading: '正在查詢官方即時額度...',
    liveResetSoon: '即將重設',
    liveResetUnknown: '未提供重設時間',
    liveUnavailableHint: '目前未偵測到活躍的本機 Antigravity Daemon 或已登入 CLI，下方仍持續顯示本機日誌估算。',
    liveBackoffPrefix: 'CLI 冷卻中，預計於',
    liveBackoffSuffix: '後自動重試',
    lblLiveQuota: '官方即時額度檢查',
    lblLiveStrategy: '查詢優先策略',
    stratDaemonFirst: 'Daemon 優先（CLI 備援）',
    stratCliFirst: 'CLI 優先（Daemon 備援）',
    stratDaemonOnly: '僅 Local Daemon',
    stratCliOnly: '僅 agy CLI',
    enabledText: '啟用',
    disabledText: '停用',
    warnMissingTokens: '格式相容提示：偵測到 {missing} / {total} 筆模型步驟缺少 Token 欄位（input_tokens / output_tokens）。Antigravity 日誌格式可能已變更，統計數字可能不完整。',
    warnUnrecognizedFormat: '格式相容提示：找到 {files} 份 transcript.jsonl，但無法辨識任何模型呼叫事件。Antigravity 內部日誌格式可能已變更。',
    kbdHint: '快捷鍵：/ 搜尋 · r 重新整理 · Esc 關閉視窗',
  },
  en: {
    title: 'Model Usage Monitor',
    subtitlePrefix: 'Updated: ',
    subtitleZeroToken: 'Local logs only (zero extra token cost)',
    autoRefresh: 'Auto-refresh (15s)',
    refresh: 'Refresh',
    refreshing: 'Refreshing...',
    privacyMode: 'Privacy',
    quotaTitle: 'Account Quota Estimation',
    quotaAllSourcesHint: '(All Sources)',
    includeCache: 'Include Cache',
    excludeCache: 'Exclude Cache',
    settingsBtn: '⚙ Settings',
    win5h: 'Rolling 5-Hour Window',
    win5hSub: 'Short-term limit reference (Rolling 5h)',
    win7d: 'Weekly (7-Day) Window',
    win7dSub: 'Weekly total reference (Rolling 7d)',
    remaining: 'Left',
    used: 'Used',
    limit: 'Limit',
    callsUnit: 'calls',
    remEst: 'Est. remaining',
    newInput: 'Input',
    output: 'Output',
    noWinUsage: 'No usage in current window',
    releasingSoon: 'Releasing earliest usage soon',
    filterTitle: 'Detailed Usage Analytics',
    srcAll: 'All Sources',
    r5h: '5 Hours',
    r24h: '24 Hours',
    r7d: '7 Days',
    r30d: '30 Days',
    rAll: 'All',
    rCustom: 'Custom',
    dateFrom: 'From',
    dateTo: 'To',
    applyDates: 'Apply',
    kpiTotal: 'Total Tokens',
    kpiCache: 'Cache Hit Rate',
    kpiInput: 'New Input Tokens',
    kpiOutput: 'Output Tokens',
    convsUnit: 'conversations',
    daysUnit: 'active days',
    cacheRead: 'Cache read',
    nonCacheInput: 'Non-cached input',
    thinkReply: 'Thinking & output',
    toolCallsUnit: 'tool calls',
    modelDistTitle: 'Model Usage Distribution',
    viewCard: 'Card View',
    viewList: 'List View',
    noModelCalls: 'No model calls in this range',
    callsWord: 'Calls',
    cacheShort: 'Cache',
    dailyTrend: 'Daily Token Trend',
    showCache: 'Show Cache Read',
    hideCache: 'Hide Cache Read',
    noDaily: 'No daily data in this range',
    topTools: 'Top Tools',
    noTools: 'No tool calls recorded',
    convTable: 'Conversations',
    searchPlaceholder: 'Search title or model... (press /)',
    searchLabel: 'Search conversation title or model',
    closeLabel: 'Close modal',
    exportCsv: 'Export CSV',
    exportJson: 'Export JSON',
    exportedMsg: 'Export downloaded',
    copiedFallbackMsg: 'Export copied to clipboard',
    exportFailedMsg: 'Export failed (download and clipboard unavailable)',
    connectFailedMsg: 'Failed to connect to MCP server',
    toolErrorFallback: 'Failed to load usage data',
    colConv: 'Conversation',
    colLastActive: 'Last Active',
    colCalls: 'Calls',
    colInput: 'Input',
    colCache: 'Cache',
    colOutput: 'Output',
    colTotal: 'Total',
    noConvs: 'No matching conversations',
    prevPage: 'Prev',
    nextPage: 'Next',
    perPage: 'Per page',
    pageSummary: 'Page {page} / {totalPages} · Showing {start}–{end} of {total}',
    settingsTitle: 'Dashboard Settings',
    lbl5hLimit: '5h Limit (M Tokens)',
    lbl7dLimit: '7d Limit (M Tokens)',
    lblWarnPct: 'Warning Threshold (%)',
    lblDangerPct: 'Danger Threshold (%)',
    lblViewMode: 'Model Display Mode',
    lblLanguage: 'Language',
    cancel: 'Cancel',
    save: 'Save',
    errInvalidLimits: '5h and 7d limits must be positive numbers.',
    errInvalidThresholds: 'Warning threshold must be 1–99% and danger threshold 0–98%.',
    errDangerGteWarn: 'Danger threshold must be lower than warning threshold.',
    loadingLogs: 'Scanning local transcripts...',
    loadFailedTitle: 'Failed to load usage data',
    retryBtn: 'Retry',
    refreshErrorPrefix: 'Refresh failed: ',
    loadingDetail: 'Loading conversation details...',
    loadingSteps: 'Loading step breakdown...',
    noDetail: 'Failed to load conversation details',
    noSteps: 'No model calls in this conversation',
    colModel: 'Model',
    colStep: 'Step',
    colTools: 'Tools',
    sourceFilterLabel: 'Source filter',
    rangeFilterLabel: 'Time range filter',
    viewModeFilterLabel: 'Model view mode',
    liveQuotaTitle: 'Live Account Quota',
    liveSourceDaemon: 'Local Daemon',
    liveSourceCli: 'agy CLI',
    liveSourceCached: 'Cached',
    liveSourceStale: 'Stale Cache',
    liveRefreshBtn: 'Check Now',
    liveLoading: 'Checking live account quota...',
    liveResetSoon: 'Resetting soon',
    liveResetUnknown: 'No reset time reported',
    liveUnavailableHint: 'No active local Antigravity daemon or signed-in CLI detected. Local transcript estimates remain active below.',
    liveBackoffPrefix: 'CLI cooling down until',
    liveBackoffSuffix: '',
    lblLiveQuota: 'Live Quota Check',
    lblLiveStrategy: 'Query Strategy',
    stratDaemonFirst: 'Daemon first (CLI fallback)',
    stratCliFirst: 'CLI first (Daemon fallback)',
    stratDaemonOnly: 'Local Daemon only',
    stratCliOnly: 'agy CLI only',
    enabledText: 'Enabled',
    disabledText: 'Disabled',
    warnMissingTokens: 'Format compatibility warning: {missing} of {total} model steps are missing token fields (input_tokens / output_tokens). Antigravity\'s transcript schema may have changed.',
    warnUnrecognizedFormat: 'Format compatibility warning: found {files} transcript.jsonl file(s) with no recognized model events. Antigravity\'s internal log format may have changed.',
    kbdHint: 'Shortcuts: / search · r refresh · Esc close modal',
  },
  'zh-CN': {
    title: 'Model 用量监控',
    subtitlePrefix: '最后更新：',
    subtitleZeroToken: '仅读取本地日志（零额外 Token 消耗）',
    autoRefresh: '自动刷新 (15s)',
    refresh: '刷新',
    refreshing: '刷新中...',
    privacyMode: '隐私模式',
    quotaTitle: '账户额度剩余估算',
    quotaAllSourcesHint: '（含全部来源）',
    includeCache: '含缓存总量',
    excludeCache: '不含缓存',
    settingsBtn: '⚙ 设置',
    win5h: '每 5 小时滚动窗口',
    win5hSub: '短期限制参考 (Rolling 5h)',
    win7d: '每周 (7 天) 窗口',
    win7dSub: '每周总量参考 (Rolling 7d)',
    remaining: '剩余',
    used: '已用',
    limit: '上限',
    callsUnit: '次调用',
    remEst: '剩余估算',
    newInput: '新输入',
    output: '输出',
    noWinUsage: '当前窗口内暂无用量',
    releasingSoon: '即将释放最早用量',
    filterTitle: '详细用量分析区间',
    srcAll: '全部来源',
    r5h: '5 小时',
    r24h: '24 小时',
    r7d: '7 天',
    r30d: '30 天',
    rAll: '全部',
    rCustom: '自定义',
    dateFrom: '开始日期',
    dateTo: '结束日期',
    applyDates: '应用',
    kpiTotal: '总 Token 消耗',
    kpiCache: '缓存命中率',
    kpiInput: '新输入 Tokens',
    kpiOutput: '模型输出 Tokens',
    convsUnit: '个对话',
    daysUnit: '活跃天数',
    cacheRead: '缓存读取',
    nonCacheInput: '非缓存输入量',
    thinkReply: '思考与回复总量',
    toolCallsUnit: '次工具调用',
    modelDistTitle: '各 Model 用量分布',
    viewCard: '卡片视图',
    viewList: '列表视图',
    noModelCalls: '此区间暂无模型调用记录',
    callsWord: '调用',
    cacheShort: '缓存',
    dailyTrend: '每日 Token 消耗趋势',
    showCache: '显示 Cache Read',
    hideCache: '隐藏 Cache Read',
    noDaily: '此区间暂无每日消耗数据',
    topTools: '常用工具排行',
    noTools: '暂无工具调用记录',
    convTable: '对话用量明细表',
    searchPlaceholder: '搜索对话标题或模型... (按 / 聚焦)',
    searchLabel: '搜索对话标题或模型',
    closeLabel: '关闭弹窗',
    exportCsv: '导出 CSV',
    exportJson: '导出 JSON',
    exportedMsg: '已导出数据',
    copiedFallbackMsg: '已复制导出数据到剪贴板',
    exportFailedMsg: '导出失败，请重试',
    connectFailedMsg: '无法连接至 MCP 服务器',
    toolErrorFallback: '读取用量数据时发生错误',
    colConv: '对话',
    colLastActive: '最后活动',
    colCalls: '调用',
    colInput: '新输入',
    colCache: '缓存',
    colOutput: '输出',
    colTotal: '总计',
    noConvs: '找不到匹配的对话记录',
    prevPage: '上一页',
    nextPage: '下一页',
    perPage: '每页',
    pageSummary: '第 {page} / {totalPages} 页 · 显示 {start}–{end} / 共 {total} 条',
    settingsTitle: '仪表板设置',
    lbl5hLimit: '5 小时上限 (M)',
    lbl7dLimit: '7 天上限 (M)',
    lblWarnPct: '警告阈值 (%)',
    lblDangerPct: '危险阈值 (%)',
    lblViewMode: '模型显示模式',
    lblLanguage: '界面语言',
    cancel: '取消',
    save: '保存设置',
    errInvalidLimits: '5 小时与 7 天上限必须为大于 0 的数字。',
    errInvalidThresholds: '警告阈值需在 1–99% 之间，危险阈值需在 0–98% 之间。',
    errDangerGteWarn: '危险阈值必须低于警告阈值。',
    loadingLogs: '正在读取本地对话记录...',
    loadFailedTitle: '无法读取用量数据',
    retryBtn: '重试',
    refreshErrorPrefix: '刷新失败：',
    loadingDetail: '读取对话明细中...',
    loadingSteps: '正在读取步骤记录...',
    noDetail: '无法读取对话明细',
    noSteps: '此对话没有模型调用步骤',
    colModel: '模型',
    colStep: '步骤',
    colTools: '工具',
    sourceFilterLabel: '来源筛选',
    rangeFilterLabel: '时间区间筛选',
    viewModeFilterLabel: '模型显示模式',
    liveQuotaTitle: '官方实时额度',
    liveSourceDaemon: 'Local Daemon',
    liveSourceCli: 'agy CLI',
    liveSourceCached: '缓存',
    liveSourceStale: '暂存旧值',
    liveRefreshBtn: '立即查询',
    liveLoading: '正在查询官方实时额度...',
    liveResetSoon: '即将重置',
    liveResetUnknown: '未提供重置时间',
    liveUnavailableHint: '当前未检测到活跃的本地 Antigravity Daemon 或已登录 CLI，下方仍持续显示本地日志估算。',
    liveBackoffPrefix: 'CLI 冷却中，预计于',
    liveBackoffSuffix: '后自动重试',
    lblLiveQuota: '官方实时额度检查',
    lblLiveStrategy: '查询优先策略',
    stratDaemonFirst: 'Daemon 优先（CLI 备用）',
    stratCliFirst: 'CLI 优先（Daemon 备用）',
    stratDaemonOnly: '仅 Local Daemon',
    stratCliOnly: '仅 agy CLI',
    enabledText: '启用',
    disabledText: '停用',
    warnMissingTokens: '格式兼容提示：检测到 {missing} / {total} 条模型步骤缺少 Token 字段（input_tokens / output_tokens）。Antigravity 日志格式可能已变更，统计数字可能不完整。',
    warnUnrecognizedFormat: '格式兼容提示：找到 {files} 份 transcript.jsonl，但未能识别任何模型调用事件。Antigravity 内部日志格式可能已变更。',
    kbdHint: '快捷键：/ 搜索 · r 刷新 · Esc 关闭弹窗',
  },
};

const defaultDates = getDefaultCustomDateRange();

const state = {
  data: null,
  liveQuota: null,
  liveLoading: false,
  error: null,
  range: '24h',
  source: 'all',
  startDate: defaultDates.startDate,
  endDate: defaultDates.endDate,
  draftStartDate: defaultDates.startDate,
  draftEndDate: defaultDates.endDate,
  customDatesDirty: false,
  autoRefresh: true,
  showCacheInChart: true,
  searchQuery: '',
  sortBy: 'lastTs',
  sortDir: 'desc',
  convPage: 1,
  convPageSize: 25,
  usageInFlight: 0,
  usageSeq: 0,
  liveSeq: 0,
  detailSeq: 0,
  timerId: null,
  isComposing: false,
  isChartHovered: false,
  connected: false,
  connecting: false,
  shellMounted: false,
  lastModalTrigger: null,
  toastTimer: null,
};

function t(key, vars = null) {
  const lang = state.data?.config?.language || 'en';
  let str = I18N[lang]?.[key] || I18N.en[key] || key;
  if (vars) {
    for (const [k, v] of Object.entries(vars)) {
      str = str.replaceAll(`{${k}}`, String(v));
    }
  }
  return str;
}

function fmtTime(ts) {
  if (!ts) return '--:--:--';
  return new Date(ts).toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}

function fmtDateTime(ts) {
  if (!ts) return '-';
  return new Date(ts).toLocaleString([], {
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function fmtRelease(releaseAt, is7d) {
  if (!releaseAt) return t('noWinUsage');
  const diffMs = releaseAt - Date.now();
  if (diffMs <= 0) return t('releasingSoon');
  const totalMins = Math.floor(diffMs / 60_000);
  const days = Math.floor(totalMins / (60 * 24));
  const hours = Math.floor((totalMins % (60 * 24)) / 60);
  const mins = totalMins % 60;
  const timeStr = new Date(releaseAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  const lang = state.data?.config?.language || 'en';

  if (lang === 'en') {
    return is7d
      ? `Earliest usage releases in ${days}d ${hours}h`
      : `Earliest usage releases in ${hours}h ${mins}m (${timeStr})`;
  }
  if (lang === 'zh-CN') {
    return is7d
      ? `最早用量将于 ${days}d ${hours}h 后开始释放`
      : `最早用量将于 ${hours}h ${mins}m 后释放 (${timeStr})`;
  }
  return is7d
    ? `最早用量將於 ${days}d ${hours}h 後開始釋放`
    : `最早用量將於 ${hours}h ${mins}m 後釋放 (${timeStr})`;
}

function pctClass(pct) {
  const warn = state.data?.config?.warningThreshold ?? 35;
  const danger = state.data?.config?.dangerThreshold ?? 15;
  if (pct <= danger) return 'danger';
  if (pct <= warn) return 'warn';
  return '';
}

function fmtLiveReset(resetAt, isWeekly) {
  if (!resetAt) return t('liveResetUnknown');
  const diffMs = resetAt - Date.now();
  if (diffMs <= 0) return t('liveResetSoon');
  const totalMins = Math.floor(diffMs / 60_000);
  const days = Math.floor(totalMins / (60 * 24));
  const hours = Math.floor((totalMins % (60 * 24)) / 60);
  const mins = totalMins % 60;
  const timeStr = new Date(resetAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  const dateStr = new Date(resetAt).toLocaleDateString([], { month: '2-digit', day: '2-digit' });
  const lang = state.data?.config?.language || 'en';

  if (lang === 'en') {
    return isWeekly
      ? `Resets in ${days}d ${hours}h (${dateStr} ${timeStr})`
      : `Resets in ${hours}h ${mins}m (${timeStr})`;
  }
  if (lang === 'zh-CN') {
    return isWeekly
      ? `将于 ${days}d ${hours}h 后重置 (${dateStr} ${timeStr})`
      : `将于 ${hours}h ${mins}m 后重置 (${timeStr})`;
  }
  return isWeekly
    ? `將於 ${days}d ${hours}h 後重設 (${dateStr} ${timeStr})`
    : `將於 ${hours}h ${mins}m 後重設 (${timeStr})`;
}

function showToast(msg) {
  const el = document.getElementById('toastBanner');
  if (!el) return;
  el.textContent = msg;
  el.classList.add('show');
  if (state.toastTimer) clearTimeout(state.toastTimer);
  state.toastTimer = setTimeout(() => {
    el.classList.remove('show');
  }, 2400);
}

function isAnyModalOpen() {
  return Boolean(
    document.getElementById('limitModal')?.classList.contains('open') ||
    document.getElementById('detailModal')?.classList.contains('open')
  );
}

function closeOpenModals() {
  const limitModal = document.getElementById('limitModal');
  const detailModal = document.getElementById('detailModal');
  let closed = false;
  if (limitModal?.classList.contains('open')) {
    limitModal.classList.remove('open');
    closed = true;
  }
  if (detailModal?.classList.contains('open')) {
    detailModal.classList.remove('open');
    closed = true;
  }
  if (closed && state.lastModalTrigger && typeof state.lastModalTrigger.focus === 'function') {
    state.lastModalTrigger.focus();
    state.lastModalTrigger = null;
  }
}

function ensureShell() {
  if (state.shellMounted) return;
  const root = document.getElementById('app');
  if (!root) return;

  root.innerHTML = `
    <div id="initialStateSlot" class="container"></div>
    <div id="dashboardContainer" class="container hidden">
      <div id="headerSlot"></div>
      <div id="errorBannerSlot"></div>
      <div id="formatWarningSlot"></div>
      <div id="liveQuotaSlot"></div>
      <div id="quotaSlot"></div>
      <div id="filterSlot"></div>
      <div id="kpiSlot"></div>
      <div id="modelDistSlot"></div>
      <div id="analyticsSlot"></div>

      <div class="card" id="convCard">
        <div class="card-header">
          <div class="card-title-row" id="convCardTitle"></div>
          <div class="table-controls">
            <input type="text" class="search-input" id="convSearchInput" autocomplete="off" />
            <button class="btn btn-sm" id="exportCsvBtn" type="button"></button>
            <button class="btn btn-sm" id="exportJsonBtn" type="button"></button>
          </div>
        </div>
        <div id="convTableSlot"></div>
        <div id="convPaginationSlot"></div>
        <div class="kbd-hint" id="kbdHintText"></div>
      </div>
    </div>

    <div id="modalsRoot">
      <div class="modal-backdrop" id="limitModal" role="dialog" aria-modal="true" aria-labelledby="limitModalTitle">
        <div class="modal modal-sm">
          <div class="modal-header">
            <span id="limitModalTitle"></span>
            <button class="btn btn-sm" id="closeLimitModalBtn" type="button" aria-label="Close">✕</button>
          </div>
          <div class="modal-body">
            <div class="form-row">
              <div class="form-group">
                <label for="limit5hInput" id="lbl5hLimit"></label>
                <input type="number" step="any" min="0.001" class="form-input" id="limit5hInput" />
              </div>
              <div class="form-group">
                <label for="limit7dInput" id="lbl7dLimit"></label>
                <input type="number" step="any" min="0.001" class="form-input" id="limit7dInput" />
              </div>
            </div>
            <div class="form-row">
              <div class="form-group">
                <label for="warnPctInput" id="lblWarnPct"></label>
                <input type="number" step="1" min="1" max="99" class="form-input" id="warnPctInput" />
              </div>
              <div class="form-group">
                <label for="dangerPctInput" id="lblDangerPct"></label>
                <input type="number" step="1" min="0" max="98" class="form-input" id="dangerPctInput" />
              </div>
            </div>
            <div class="form-row">
              <div class="form-group">
                <label for="viewModeSelect" id="lblViewMode"></label>
                <select class="form-input" id="viewModeSelect">
                  <option value="card" id="optViewCard"></option>
                  <option value="list" id="optViewList"></option>
                </select>
              </div>
              <div class="form-group">
                <label for="languageSelect" id="lblLanguage"></label>
                <select class="form-input" id="languageSelect">
                  <option value="zh-TW">繁體中文</option>
                  <option value="en">English</option>
                  <option value="zh-CN">简体中文</option>
                </select>
              </div>
            </div>
            <div class="form-row">
              <div class="form-group">
                <label for="liveQuotaEnableSelect" id="lblLiveQuota"></label>
                <select class="form-input" id="liveQuotaEnableSelect">
                  <option value="true" id="optLiveEnabled"></option>
                  <option value="false" id="optLiveDisabled"></option>
                </select>
              </div>
              <div class="form-group">
                <label for="liveQuotaStrategySelect" id="lblLiveStrategy"></label>
                <select class="form-input" id="liveQuotaStrategySelect">
                  <option value="daemon-first" id="optStratDaemonFirst"></option>
                  <option value="cli-first" id="optStratCliFirst"></option>
                  <option value="daemon-only" id="optStratDaemonOnly"></option>
                  <option value="cli-only" id="optStratCliOnly"></option>
                </select>
              </div>
            </div>
            <div class="form-error hidden" id="settingsFormError" role="alert"></div>
          </div>
          <div class="modal-footer">
            <button class="btn" id="cancelLimitBtn" type="button"></button>
            <button class="btn btn-primary" id="saveLimitBtn" type="button"></button>
          </div>
        </div>
      </div>

      <div class="modal-backdrop" id="detailModal" role="dialog" aria-modal="true" aria-labelledby="detailModalTitle">
        <div class="modal">
          <div class="modal-header">
            <span id="detailModalTitle"></span>
            <button class="btn btn-sm" id="closeDetailModalBtn" type="button" aria-label="Close">✕</button>
          </div>
          <div class="modal-body" id="detailModalBody"></div>
        </div>
      </div>
    </div>

    <div class="toast" id="toastBanner" role="status" aria-live="polite"></div>
  `;

  bindPersistentEvents();
  state.shellMounted = true;
}

function bindPersistentEvents() {
  // Search input with proper CJK IME composition support (never re-created on input)
  const searchInput = document.getElementById('convSearchInput');
  searchInput?.addEventListener('compositionstart', () => {
    state.isComposing = true;
  });
  searchInput?.addEventListener('compositionend', (e) => {
    state.isComposing = false;
    state.searchQuery = e.target.value;
    state.convPage = 1;
    renderConversationsSection();
  });
  searchInput?.addEventListener('input', (e) => {
    if (state.isComposing || e.isComposing) return;
    state.searchQuery = e.target.value;
    state.convPage = 1;
    renderConversationsSection();
  });

  // Export buttons
  document.getElementById('exportCsvBtn')?.addEventListener('click', () => handleExport('csv'));
  document.getElementById('exportJsonBtn')?.addEventListener('click', () => handleExport('json'));

  // Settings modal persistent listeners
  const limitModal = document.getElementById('limitModal');
  document.getElementById('closeLimitModalBtn')?.addEventListener('click', closeOpenModals);
  document.getElementById('cancelLimitBtn')?.addEventListener('click', closeOpenModals);
  limitModal?.addEventListener('click', (e) => {
    if (e.target === limitModal) closeOpenModals();
  });
  document.getElementById('saveLimitBtn')?.addEventListener('click', handleSaveSettings);

  // Detail modal persistent listeners
  const detailModal = document.getElementById('detailModal');
  document.getElementById('closeDetailModalBtn')?.addEventListener('click', closeOpenModals);
  detailModal?.addEventListener('click', (e) => {
    if (e.target === detailModal) closeOpenModals();
  });

  // Global keyboard shortcuts & modal focus trap
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && isAnyModalOpen()) {
      e.preventDefault();
      closeOpenModals();
      return;
    }

    if (e.key === 'Tab' && isAnyModalOpen()) {
      const openModal = document.querySelector('.modal-backdrop.open .modal');
      if (openModal) {
        const focusables = Array.from(
          openModal.querySelectorAll('button:not(:disabled), input:not(:disabled), select:not(:disabled), textarea:not(:disabled), [tabindex]:not([tabindex="-1"])')
        ).filter((el) => el.offsetParent !== null);
        if (focusables.length > 0) {
          const first = focusables[0];
          const last = focusables[focusables.length - 1];
          if (e.shiftKey && (document.activeElement === first || !openModal.contains(document.activeElement))) {
            e.preventDefault();
            last.focus();
            return;
          }
          if (!e.shiftKey && (document.activeElement === last || !openModal.contains(document.activeElement))) {
            e.preventDefault();
            first.focus();
            return;
          }
        }
      }
    }

    const activeTag = document.activeElement?.tagName?.toLowerCase();
    const isTyping = activeTag === 'input' || activeTag === 'textarea' || activeTag === 'select' || document.activeElement?.isContentEditable;
    if (isTyping || isAnyModalOpen() || e.ctrlKey || e.metaKey || e.altKey) {
      return;
    }

    if (e.key === '/') {
      const input = document.getElementById('convSearchInput');
      if (input && state.data) {
        e.preventDefault();
        input.focus();
        input.select();
      }
    } else if (e.key === 'r' || e.key === 'R') {
      if (state.data) {
        e.preventDefault();
        refreshAll(true);
      }
    }
  });
}

function syncStaticModalLabels() {
  const setText = (id, text) => {
    const el = document.getElementById(id);
    if (el) el.textContent = text;
  };
  setText('limitModalTitle', t('settingsTitle'));
  setText('lbl5hLimit', t('lbl5hLimit'));
  setText('lbl7dLimit', t('lbl7dLimit'));
  setText('lblWarnPct', t('lblWarnPct'));
  setText('lblDangerPct', t('lblDangerPct'));
  setText('lblViewMode', t('lblViewMode'));
  setText('optViewCard', t('viewCard'));
  setText('optViewList', t('viewList'));
  setText('lblLanguage', t('lblLanguage'));
  setText('lblLiveQuota', t('lblLiveQuota'));
  setText('optLiveEnabled', t('enabledText'));
  setText('optLiveDisabled', t('disabledText'));
  setText('lblLiveStrategy', t('lblLiveStrategy'));
  setText('optStratDaemonFirst', t('stratDaemonFirst'));
  setText('optStratCliFirst', t('stratCliFirst'));
  setText('optStratDaemonOnly', t('stratDaemonOnly'));
  setText('optStratCliOnly', t('stratCliOnly'));
  setText('cancelLimitBtn', t('cancel'));
  setText('saveLimitBtn', t('save'));

  const searchInput = document.getElementById('convSearchInput');
  if (searchInput) {
    searchInput.placeholder = t('searchPlaceholder');
    searchInput.setAttribute('aria-label', t('searchLabel'));
  }
  const closeLabel = t('closeLabel');
  document.getElementById('closeLimitModalBtn')?.setAttribute('aria-label', closeLabel);
  document.getElementById('closeDetailModalBtn')?.setAttribute('aria-label', closeLabel);
  setText('exportCsvBtn', t('exportCsv'));
  setText('exportJsonBtn', t('exportJson'));
  setText('kbdHintText', t('kbdHint'));
}

function openSettingsModal(triggerEl) {
  if (!state.data) return;
  syncStaticModalLabels();
  const cfg = state.data.config;
  const setVal = (id, val) => {
    const el = document.getElementById(id);
    if (el) el.value = String(val);
  };
  setVal('limit5hInput', formatLimitMillions(cfg.rolling5hLimit, '20'));
  setVal('limit7dInput', formatLimitMillions(cfg.rolling7dLimit, '100'));
  setVal('warnPctInput', cfg.warningThreshold);
  setVal('dangerPctInput', cfg.dangerThreshold);
  setVal('viewModeSelect', cfg.viewMode || 'card');
  setVal('languageSelect', cfg.language || 'en');
  setVal('liveQuotaEnableSelect', cfg.enableLiveQuota !== false ? 'true' : 'false');
  setVal('liveQuotaStrategySelect', cfg.liveQuotaStrategy || 'daemon-first');

  const errEl = document.getElementById('settingsFormError');
  if (errEl) {
    errEl.textContent = '';
    errEl.classList.add('hidden');
  }

  state.lastModalTrigger = triggerEl || document.activeElement;
  const modal = document.getElementById('limitModal');
  modal?.classList.add('open');
  document.getElementById('limit5hInput')?.focus();
}

async function handleSaveSettings() {
  if (!state.data) return;
  const parsed = parseSettingsFormValues(
    {
      limit5h: document.getElementById('limit5hInput')?.value,
      limit7d: document.getElementById('limit7dInput')?.value,
      warningThreshold: document.getElementById('warnPctInput')?.value,
      dangerThreshold: document.getElementById('dangerPctInput')?.value,
      viewMode: document.getElementById('viewModeSelect')?.value,
      language: document.getElementById('languageSelect')?.value,
      enableLiveQuota: document.getElementById('liveQuotaEnableSelect')?.value,
      liveQuotaStrategy: document.getElementById('liveQuotaStrategySelect')?.value,
    },
    state.data.config
  );

  const errEl = document.getElementById('settingsFormError');
  if (!parsed.ok) {
    const errKey = parsed.errorCode === 'danger_gte_warning'
      ? 'errDangerGteWarn'
      : parsed.errorCode === 'invalid_thresholds'
        ? 'errInvalidThresholds'
        : 'errInvalidLimits';
    if (errEl) {
      errEl.textContent = t(errKey);
      errEl.classList.remove('hidden');
    }
    return;
  }

  if (errEl) errEl.classList.add('hidden');

  const prevLiveEnabled = state.data.config.enableLiveQuota;
  const prevStrategy = state.data.config.liveQuotaStrategy;
  const saveBtn = document.getElementById('saveLimitBtn');
  if (saveBtn) saveBtn.disabled = true;
  const saveStatus = await saveQuotaConfig(parsed.values);
  if (saveBtn) saveBtn.disabled = false;

  if (saveStatus === 'error') {
    if (errEl) {
      errEl.textContent = state.error || t('toolErrorFallback');
      errEl.classList.remove('hidden');
    }
    return;
  }

  closeOpenModals();

  if (
    saveStatus === 'ok' &&
    (parsed.values.enableLiveQuota !== prevLiveEnabled ||
      parsed.values.liveQuotaStrategy !== prevStrategy)
  ) {
    if (parsed.values.enableLiveQuota) {
      fetchLiveQuota({ forceLiveRefresh: false });
    } else {
      state.liveQuota = null;
      renderLiveQuotaSlot();
    }
  }
}

async function handleExport(format) {
  if (!state.data) return;
  const convs = filterAndSortConversations(state.data.conversations || [], {
    searchQuery: state.searchQuery,
    sortBy: state.sortBy,
    sortDir: state.sortDir,
  });
  const stamp = new Date().toISOString().slice(0, 10);
  const filename = `antigravity-usage-${state.range}-${stamp}.${format}`;
  const mimeType = format === 'csv' ? 'text/csv;charset=utf-8' : 'application/json;charset=utf-8';
  const content = format === 'csv'
    ? serializeConversationsCsv(convs, { privacyMode: Boolean(state.data.config?.privacyMode) })
    : serializeUsageExportJson(state.data, convs);

  try {
    const hostCaps = app.getHostCapabilities?.();
    if (hostCaps?.downloadFile) {
      await app.downloadFile({
        contents: [
          {
            type: 'resource',
            resource: {
              uri: `file:///${filename}`,
              mimeType,
              text: content,
            },
          },
        ],
      });
      showToast(t('exportedMsg'));
      return;
    }
  } catch {
    // Fall through to browser download
  }

  try {
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    showToast(t('exportedMsg'));
  } catch {
    try {
      await navigator.clipboard.writeText(content);
      showToast(t('copiedFallbackMsg'));
    } catch {
      showToast(t('exportFailedMsg'));
    }
  }
}

function renderInitialState() {
  const initialSlot = document.getElementById('initialStateSlot');
  const dashboard = document.getElementById('dashboardContainer');
  if (!initialSlot || !dashboard) return;

  if (state.data) {
    initialSlot.classList.add('hidden');
    dashboard.classList.remove('hidden');
    return;
  }

  dashboard.classList.add('hidden');
  initialSlot.classList.remove('hidden');

  if (state.error) {
    const busy = state.usageInFlight > 0 || state.connecting;
    initialSlot.innerHTML = `
      <div class="card initial-error-card">
        <div><strong>${t('loadFailedTitle')}</strong></div>
        <div class="initial-error-msg">${escapeHtml(state.error)}</div>
        <button class="btn btn-primary" id="retryInitialBtn" type="button" ${busy ? 'disabled' : ''}>
          ${busy ? t('refreshing') : t('retryBtn')}
        </button>
      </div>
    `;
    document.getElementById('retryInitialBtn')?.addEventListener('click', () => {
      if (!state.connected) initApp();
      else refreshAll(false);
    });
  } else {
    initialSlot.innerHTML = `<div class="empty-state">${t('loadingLogs')}</div>`;
  }
}

function renderHeaderSlot() {
  const slot = document.getElementById('headerSlot');
  if (!slot || !state.data) return;
  const d = state.data;
  const cfg = d.config;
  const isBusy = state.usageInFlight > 0;

  slot.innerHTML = `
    <div class="header">
      <div class="header-left">
        <h1>${t('title')}</h1>
        <div class="subtitle">${t('subtitlePrefix')}${fmtTime(d.generatedAt)} · ${t('subtitleZeroToken')}</div>
      </div>
      <div class="header-actions">
        <button class="btn ${cfg.privacyMode ? 'btn-active' : ''}" id="privacyToggleBtn" type="button" aria-pressed="${cfg.privacyMode ? 'true' : 'false'}">
          ${cfg.privacyMode ? '🙈' : '👁'} ${t('privacyMode')}
        </button>
        <label class="checkbox-label">
          <input type="checkbox" id="autoRefreshChk" ${state.autoRefresh ? 'checked' : ''} />
          ${t('autoRefresh')}
        </label>
        <button class="btn" id="refreshBtn" type="button" ${isBusy ? 'disabled' : ''}>
          ${isBusy ? t('refreshing') : t('refresh')}
        </button>
      </div>
    </div>
  `;

  document.getElementById('refreshBtn')?.addEventListener('click', () => refreshAll(true));
  document.getElementById('privacyToggleBtn')?.addEventListener('click', async () => {
    if (!state.data) return;
    await saveQuotaConfig({ privacyMode: !state.data.config.privacyMode });
  });
  document.getElementById('autoRefreshChk')?.addEventListener('change', (e) => {
    state.autoRefresh = e.target.checked;
    setupAutoRefresh();
  });
}

function renderErrorBannerSlot() {
  const slot = document.getElementById('errorBannerSlot');
  if (!slot) return;
  if (!state.error || !state.data) {
    slot.innerHTML = '';
    return;
  }
  slot.innerHTML = `
    <div class="status-banner status-banner-error" role="alert">
      <span>${t('refreshErrorPrefix')}${escapeHtml(state.error)}</span>
      <button class="btn btn-sm" id="retryBannerBtn" type="button">${t('retryBtn')}</button>
    </div>
  `;
  document.getElementById('retryBannerBtn')?.addEventListener('click', () => refreshAll(false));
}

function renderFormatWarningSlot() {
  const slot = document.getElementById('formatWarningSlot');
  if (!slot || !state.data) return;
  const diag = state.data.diagnostics;
  if (!diag?.formatWarningCode) {
    slot.innerHTML = '';
    return;
  }
  const msg = diag.formatWarningCode === 'missing_token_fields'
    ? t('warnMissingTokens', {
        missing: diag.plannerStepsMissingTokens,
        total: diag.plannerSteps,
      })
    : t('warnUnrecognizedFormat', { files: diag.unrecognizedFiles });

  slot.innerHTML = `
    <div class="status-banner status-banner-warn" role="status">
      <span>⚠ ${escapeHtml(msg)}</span>
    </div>
  `;
}

function renderLiveQuotaSlot() {
  const slot = document.getElementById('liveQuotaSlot');
  if (!slot || !state.data) return;
  if (state.data.config?.enableLiveQuota === false) {
    slot.innerHTML = '';
    return;
  }

  const live = state.liveQuota;
  if (!live) {
    if (state.liveLoading) {
      slot.innerHTML = `
        <div class="card live-quota-card">
          <div class="card-header">
            <div class="card-title-row"><span>${t('liveQuotaTitle')}</span></div>
          </div>
          <div class="live-status-banner">${t('liveLoading')}</div>
        </div>
      `;
    } else {
      slot.innerHTML = '';
    }
    return;
  }

  if (live.status === 'disabled') {
    slot.innerHTML = '';
    return;
  }

  const sourceLabel = live.source === 'local-daemon'
    ? t('liveSourceDaemon')
    : live.source === 'agy-cli'
      ? t('liveSourceCli')
      : null;

  const badges = [];
  if (live.planName && live.planName !== 'Antigravity') {
    badges.push(`<span class="live-badge live-badge-plan">${escapeHtml(live.planName)}</span>`);
  }
  if (sourceLabel) {
    badges.push(`<span class="live-badge live-badge-source">${escapeHtml(sourceLabel)}</span>`);
  }
  if (live.status === 'cached') {
    badges.push(`<span class="live-badge">${t('liveSourceCached')}</span>`);
  } else if (live.stale) {
    badges.push(`<span class="live-badge live-badge-warn">${t('liveSourceStale')}</span>`);
  }

  const limits = Array.isArray(live.limits) ? live.limits : [];
  const cardsHtml = limits.length > 0
    ? `
      <div class="live-quota-grid">
        ${limits
          .map((item) => {
            const remainingPct = Math.max(0, Math.min(100, Number(item.remainingPct) || 0));
            const cls = pctClass(remainingPct);
            const usedPct = Math.max(0, Math.min(100, Number(item.usedPct) || 0));
            return `
              <div class="quota-box live-quota-box">
                <div class="quota-top">
                  <div>
                    <div class="quota-name" style="display:flex;align-items:center;gap:6px;">
                      <span class="status-dot ${cls}"></span>
                      <span>${escapeHtml(item.label)}</span>
                    </div>
                    <div class="quota-sub">${escapeHtml(item.group)} · ${t('used')} ${usedPct}%</div>
                  </div>
                  <div class="quota-pct ${cls}">${t('remaining')} ${remainingPct}%</div>
                </div>
                <div class="progress-track">
                  <div class="progress-fill ${cls}" style="width: ${usedPct}%"></div>
                </div>
                <div class="quota-release">⏱ ${escapeHtml(fmtLiveReset(item.resetAt, item.windowType === 'weekly'))}</div>
              </div>
            `;
          })
          .join('')}
      </div>
    `
    : '';

  let bannerHtml = '';
  if (live.error || limits.length === 0) {
    const backoffText = live.cliBackoffUntil && live.cliBackoffUntil > Date.now()
      ? ` · ${t('liveBackoffPrefix')} ${fmtTime(live.cliBackoffUntil)} ${t('liveBackoffSuffix')}`.trim()
      : '';
    const msg = live.error
      ? `${escapeHtml(live.error)}${escapeHtml(backoffText)}`
      : escapeHtml(t('liveUnavailableHint'));
    bannerHtml = `<div class="live-status-banner ${limits.length > 0 ? 'live-status-banner-sub' : ''}">${msg}</div>`;
  }

  slot.innerHTML = `
    <div class="card live-quota-card">
      <div class="card-header">
        <div class="card-title-row">
          <span>${t('liveQuotaTitle')}</span>
          ${badges.join('')}
        </div>
        <div class="live-header-right">
          ${live.fetchedAt ? `<span class="live-updated">${fmtTime(live.fetchedAt)}</span>` : ''}
          <button class="btn" id="refreshLiveQuotaBtn" type="button" ${state.liveLoading ? 'disabled' : ''}>
            ${state.liveLoading ? t('refreshing') : t('liveRefreshBtn')}
          </button>
        </div>
      </div>
      ${cardsHtml}
      ${bannerHtml}
    </div>
  `;

  document.getElementById('refreshLiveQuotaBtn')?.addEventListener('click', () => {
    fetchLiveQuota({ forceLiveRefresh: true });
  });
}

function renderQuotaBox(title, sub, win, is7d) {
  const cls = pctClass(win.remainingPct);
  const usedPct = Math.max(0, Math.min(100, 100 - win.remainingPct));
  return `
    <div class="quota-box">
      <div class="quota-top">
        <div>
          <div class="quota-name" style="display:flex;align-items:center;gap:6px;">
            <span class="status-dot ${cls}"></span>
            <span>${title}</span>
          </div>
          <div class="quota-sub">${sub}</div>
        </div>
        <div class="quota-pct ${cls}">${t('remaining')} ${win.remainingPct}%</div>
      </div>
      <div class="progress-track">
        <div class="progress-fill ${cls}" style="width: ${usedPct}%"></div>
      </div>
      <div class="quota-stats">
        <div><strong>${t('used')} ${fmtTokens(win.used)}</strong> / ${t('limit')} ${fmtTokens(win.limit)}</div>
        <div>${win.calls} ${t('callsUnit')}</div>
      </div>
      <div class="quota-meta">
        <span>${t('remEst')} ${fmtTokens(win.remaining)}</span>
        <span>${t('newInput')} ${fmtTokens(win.inputTokens)} · ${t('output')} ${fmtTokens(win.outputTokens)}</span>
      </div>
      <div class="quota-release">⏱ ${fmtRelease(win.releaseAt, is7d)}</div>
    </div>
  `;
}

function renderQuotaSlot() {
  const slot = document.getElementById('quotaSlot');
  if (!slot || !state.data) return;
  const d = state.data;
  const cfg = d.config;

  slot.innerHTML = `
    <div class="card">
      <div class="card-header">
        <div class="card-title-row">
          <span>${t('quotaTitle')}</span>
          <span class="live-updated">${t('quotaAllSourcesHint')}</span>
          <button class="pill-toggle ${cfg.includeCacheInQuota ? 'active' : ''}" id="toggleCacheQuotaBtn" type="button" aria-pressed="${cfg.includeCacheInQuota ? 'true' : 'false'}">
            ${cfg.includeCacheInQuota ? t('includeCache') : t('excludeCache')}
          </button>
        </div>
        <button class="btn" id="openLimitModalBtn" type="button">${t('settingsBtn')}</button>
      </div>
      <div class="quota-grid">
        ${renderQuotaBox(t('win5h'), t('win5hSub'), d.quota.window5h, false)}
        ${renderQuotaBox(t('win7d'), t('win7dSub'), d.quota.window7d, true)}
      </div>
    </div>
  `;

  document.getElementById('toggleCacheQuotaBtn')?.addEventListener('click', async () => {
    if (!state.data) return;
    await saveQuotaConfig({ includeCacheInQuota: !state.data.config.includeCacheInQuota });
  });
  document.getElementById('openLimitModalBtn')?.addEventListener('click', (e) => {
    openSettingsModal(e.currentTarget);
  });
}

function renderFilterSlot({ isAuto = false } = {}) {
  const slot = document.getElementById('filterSlot');
  if (!slot || !state.data) return;
  const activeEl = document.activeElement;
  const focusInCustomBar = Boolean(
    activeEl &&
    (activeEl.id === 'customStartDate' || activeEl.id === 'customEndDate' || activeEl.id === 'applyCustomDatesBtn')
  );
  if (isAuto && (focusInCustomBar || state.customDatesDirty)) return;

  const shownStart = state.customDatesDirty ? state.draftStartDate : state.startDate;
  const shownEnd = state.customDatesDirty ? state.draftEndDate : state.endDate;

  const customBar = state.range === 'custom'
    ? `
      <div class="custom-date-bar">
        <label for="customStartDate">${t('dateFrom')}</label>
        <input type="date" class="date-input" id="customStartDate" value="${escapeHtml(shownStart || '')}" />
        <label for="customEndDate">${t('dateTo')}</label>
        <input type="date" class="date-input" id="customEndDate" value="${escapeHtml(shownEnd || '')}" />
        <button class="btn btn-sm btn-primary" id="applyCustomDatesBtn" type="button">${t('applyDates')}</button>
      </div>
    `
    : '';

  slot.innerHTML = `
    <div style="display:flex;flex-direction:column;gap:8px;">
      <div class="filter-bar">
        <div class="filter-title">${t('filterTitle')}</div>
        <div class="filter-groups">
          <div class="tabs" role="tablist" aria-label="${escapeHtml(t('sourceFilterLabel'))}">
            ${[
              ['all', t('srcAll')],
              ['app', 'App'],
              ['cli', 'CLI'],
            ]
              .map(
                ([val, label]) =>
                  `<button class="tab-btn source-tab ${state.source === val ? 'active' : ''}" type="button" role="tab" aria-selected="${state.source === val ? 'true' : 'false'}" data-source="${val}">${label}</button>`
              )
              .join('')}
          </div>
          <div class="tabs" role="tablist" aria-label="${escapeHtml(t('rangeFilterLabel'))}">
            ${[
              ['5h', t('r5h')],
              ['24h', t('r24h')],
              ['7d', t('r7d')],
              ['30d', t('r30d')],
              ['all', t('rAll')],
              ['custom', t('rCustom')],
            ]
              .map(
                ([val, label]) =>
                  `<button class="tab-btn range-tab ${state.range === val ? 'active' : ''}" type="button" role="tab" aria-selected="${state.range === val ? 'true' : 'false'}" data-range="${val}">${label}</button>`
              )
              .join('')}
          </div>
        </div>
      </div>
      ${customBar}
    </div>
  `;

  slot.querySelectorAll('.source-tab').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.source = btn.dataset.source;
      state.convPage = 1;
      renderFilterSlot();
      fetchUsage({ isAuto: false });
    });
  });

  slot.querySelectorAll('.range-tab').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.range = btn.dataset.range;
      state.convPage = 1;
      state.customDatesDirty = false;
      if (state.range === 'custom' && (!state.startDate || !state.endDate)) {
        const def = getDefaultCustomDateRange();
        state.startDate = def.startDate;
        state.endDate = def.endDate;
      }
      state.draftStartDate = state.startDate;
      state.draftEndDate = state.endDate;
      renderFilterSlot();
      fetchUsage({ isAuto: false });
    });
  });

  const startInput = document.getElementById('customStartDate');
  const endInput = document.getElementById('customEndDate');
  const markDirty = () => {
    state.draftStartDate = startInput?.value || '';
    state.draftEndDate = endInput?.value || '';
    state.customDatesDirty = true;
  };
  startInput?.addEventListener('input', markDirty);
  startInput?.addEventListener('change', markDirty);
  endInput?.addEventListener('input', markDirty);
  endInput?.addEventListener('change', markDirty);

  const applyDates = () => {
    const startVal = startInput?.value || '';
    const endVal = endInput?.value || '';
    state.startDate = startVal || null;
    state.endDate = endVal || null;
    state.draftStartDate = state.startDate;
    state.draftEndDate = state.endDate;
    state.customDatesDirty = false;
    state.convPage = 1;
    fetchUsage({ isAuto: false });
  };

  document.getElementById('applyCustomDatesBtn')?.addEventListener('click', applyDates);
  startInput?.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') applyDates();
  });
  endInput?.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') applyDates();
  });
}

function renderKpiSlot() {
  const slot = document.getElementById('kpiSlot');
  if (!slot || !state.data) return;
  const s = state.data.summary;

  slot.innerHTML = `
    <div class="kpi-grid">
      <div class="kpi-card">
        <div class="kpi-label">${t('kpiTotal')}</div>
        <div class="kpi-value">${fmtTokens(s.totalTokens)}</div>
        <div class="kpi-sub">${s.calls} ${t('callsUnit')} · ${s.conversations} ${t('convsUnit')} · ${s.activeDays} ${t('daysUnit')}</div>
      </div>
      <div class="kpi-card">
        <div class="kpi-label">${t('kpiCache')}</div>
        <div class="kpi-value">${s.cacheHitRate}%</div>
        <div class="kpi-sub">${t('cacheRead')} ${fmtTokens(s.cacheReadTokens)}</div>
      </div>
      <div class="kpi-card">
        <div class="kpi-label">${t('kpiInput')}</div>
        <div class="kpi-value">${fmtTokens(s.inputTokens)}</div>
        <div class="kpi-sub">${t('nonCacheInput')}</div>
      </div>
      <div class="kpi-card">
        <div class="kpi-label">${t('kpiOutput')}</div>
        <div class="kpi-value">${fmtTokens(s.outputTokens)}</div>
        <div class="kpi-sub">${t('thinkReply')} · ${s.toolCalls} ${t('toolCallsUnit')}</div>
      </div>
    </div>
  `;
}

function renderModelDistribution(d) {
  if (!d.models || d.models.length === 0) {
    return `<div class="empty-state">${t('noModelCalls')}</div>`;
  }
  if (d.config.viewMode === 'card' && d.modelGroups?.length) {
    return `
      <div class="group-grid">
        ${d.modelGroups
          .map(
            (g) => `
          <div class="group-card">
            <div class="group-card-head">
              <div class="group-title">
                <span class="dot" style="background: ${g.color}"></span>
                <span>${escapeHtml(g.groupName)}</span>
              </div>
              <span class="badge">${fmtTokens(g.totalTokens)} (${g.pct}%)</span>
            </div>
            <div class="model-track">
              <div class="model-fill" style="width: ${Math.max(2, g.pct)}%; background: ${g.color}"></div>
            </div>
            <div class="group-sub">
              ${t('callsWord')} ${g.calls} · ${t('newInput')} ${fmtTokens(g.inputTokens)} · ${t('cacheShort')} ${fmtTokens(g.cacheReadTokens)} · ${t('output')} ${fmtTokens(g.outputTokens)}
            </div>
            <div class="group-models">
              ${g.models
                .map(
                  (m) => `
                <div class="group-model-item">
                  <div class="group-model-top">
                    <span>${escapeHtml(m.modelName)}</span>
                    <span>${fmtTokens(m.totalTokens)} (${m.pct}%)</span>
                  </div>
                  <div class="model-track" style="height:5px;">
                    <div class="model-fill" style="width: ${Math.max(2, m.pct)}%; background: ${m.color}"></div>
                  </div>
                </div>
              `
                )
                .join('')}
            </div>
          </div>
        `
          )
          .join('')}
      </div>
    `;
  }

  return `
    <div class="model-list">
      ${d.models
        .map(
          (m) => `
        <div class="model-row">
          <div class="model-row-top">
            <div class="model-name-wrap">
              <span class="dot" style="background: ${m.color}"></span>
              <span>${escapeHtml(m.modelName)}</span>
            </div>
            <span>${fmtTokens(m.totalTokens)} (${m.pct}%)</span>
          </div>
          <div class="model-track">
            <div class="model-fill" style="width: ${Math.max(1, m.pct)}%; background: ${m.color}"></div>
          </div>
          <div class="model-row-sub">
            ${t('callsWord')} ${m.calls} · ${t('newInput')} ${fmtTokens(m.inputTokens)} · ${t('cacheShort')} ${fmtTokens(m.cacheReadTokens)} · ${t('output')} ${fmtTokens(m.outputTokens)}
          </div>
        </div>
      `
        )
        .join('')}
    </div>
  `;
}

function renderModelDistSlot() {
  const slot = document.getElementById('modelDistSlot');
  if (!slot || !state.data) return;
  const d = state.data;
  const cfg = d.config;

  slot.innerHTML = `
    <div class="card">
      <div class="card-header">
        <div class="card-title-row">${t('modelDistTitle')}</div>
        <div class="tabs" role="tablist" aria-label="${escapeHtml(t('viewModeFilterLabel'))}">
          <button class="tab-btn view-tab ${cfg.viewMode === 'card' ? 'active' : ''}" type="button" role="tab" aria-selected="${cfg.viewMode === 'card' ? 'true' : 'false'}" data-view="card">${t('viewCard')}</button>
          <button class="tab-btn view-tab ${cfg.viewMode === 'list' ? 'active' : ''}" type="button" role="tab" aria-selected="${cfg.viewMode === 'list' ? 'true' : 'false'}" data-view="list">${t('viewList')}</button>
        </div>
      </div>
      ${renderModelDistribution(d)}
    </div>
  `;

  slot.querySelectorAll('.view-tab').forEach((btn) => {
    btn.addEventListener('click', async () => {
      await saveQuotaConfig({ viewMode: btn.dataset.view });
    });
  });
}

function renderDailyChart(daily) {
  if (!daily || daily.length === 0) {
    return `<div class="empty-state">${t('noDaily')}</div>`;
  }
  const width = 640;
  const height = 175;
  const padL = 42;
  const padR = 10;
  const padT = 12;
  const padB = 26;
  const plotW = width - padL - padR;
  const plotH = height - padT - padB;

  const values = daily.map((d) =>
    state.showCacheInChart ? d.total : d.input + d.output
  );
  const maxVal = Math.max(1, ...values);
  const barSlot = plotW / daily.length;
  const barW = Math.max(1, Math.min(34, barSlot * 0.62));

  const bars = daily
    .map((d, idx) => {
      const x = padL + idx * barSlot + (barSlot - barW) / 2;
      const inputH = (d.input / maxVal) * plotH;
      const outputH = (d.output / maxVal) * plotH;
      const cacheH = state.showCacheInChart ? (d.cacheRead / maxVal) * plotH : 0;

      const yOutput = padT + plotH - outputH;
      const yInput = yOutput - inputH;
      const yCache = yInput - cacheH;

      const labelStep = Math.ceil(daily.length / 8);
      const showLabel = idx % labelStep === 0 || idx === daily.length - 1;
      const label = showLabel ? d.date.slice(5) : '';

      return `
        <g class="chart-bar-group" data-idx="${idx}" style="cursor:pointer">
          <rect x="${x}" y="${padT}" width="${barW}" height="${plotH}" fill="transparent"></rect>
          ${cacheH > 0 ? `<rect x="${x}" y="${yCache}" width="${barW}" height="${cacheH}" fill="#3b82f6" opacity="0.45" rx="2"></rect>` : ''}
          ${inputH > 0 ? `<rect x="${x}" y="${yInput}" width="${barW}" height="${inputH}" fill="#10b981" rx="2"></rect>` : ''}
          ${outputH > 0 ? `<rect x="${x}" y="${yOutput}" width="${barW}" height="${outputH}" fill="#f59e0b" rx="2"></rect>` : ''}
          ${label ? `<text x="${x + barW / 2}" y="${height - 6}" text-anchor="middle" fill="var(--chart-label)" font-size="10">${label}</text>` : ''}
        </g>
      `;
    })
    .join('');

  return `
    <div class="chart-wrap" id="dailyChartWrap">
      <svg viewBox="0 0 ${width} ${height}" width="100%" height="100%" preserveAspectRatio="xMidYMid meet">
        <line x1="${padL}" y1="${padT}" x2="${width - padR}" y2="${padT}" stroke="var(--chart-grid)" />
        <line x1="${padL}" y1="${padT + plotH / 2}" x2="${width - padR}" y2="${padT + plotH / 2}" stroke="var(--chart-grid)" />
        <line x1="${padL}" y1="${padT + plotH}" x2="${width - padR}" y2="${padT + plotH}" stroke="var(--chart-axis)" />
        <text x="${padL - 6}" y="${padT + 8}" text-anchor="end" fill="var(--chart-label)" font-size="10">${fmtTokens(maxVal)}</text>
        <text x="${padL - 6}" y="${padT + plotH / 2 + 4}" text-anchor="end" fill="var(--chart-label)" font-size="10">${fmtTokens(maxVal / 2)}</text>
        <text x="${padL - 6}" y="${padT + plotH}" text-anchor="end" fill="var(--chart-label)" font-size="10">0</text>
        ${bars}
      </svg>
      <div class="chart-tooltip" id="chartTooltip"></div>
    </div>
  `;
}

function renderAnalyticsSlot({ isAuto = false } = {}) {
  const slot = document.getElementById('analyticsSlot');
  if (!slot || !state.data) return;
  if (isAuto && state.isChartHovered) return;
  const d = state.data;

  slot.innerHTML = `
    <div class="two-col">
      <div class="card">
        <div class="card-header">
          <div class="card-title-row">${t('dailyTrend')}</div>
          <button class="pill-toggle ${state.showCacheInChart ? 'active' : ''}" id="toggleChartCacheBtn" type="button" aria-pressed="${state.showCacheInChart ? 'true' : 'false'}">
            ${state.showCacheInChart ? t('hideCache') : t('showCache')}
          </button>
        </div>
        ${renderDailyChart(d.daily)}
      </div>

      <div class="card">
        <div class="card-header">
          <div class="card-title-row">${t('topTools')}</div>
        </div>
        <div class="tool-list">
          ${
            d.tools.length === 0
              ? `<div class="empty-state">${t('noTools')}</div>`
              : d.tools
                  .map(
                    (tool) => `
                  <div class="tool-row">
                    <span class="tool-name">${escapeHtml(tool.name)}</span>
                    <span class="tool-count">${tool.count}</span>
                  </div>
                `
                  )
                  .join('')
          }
        </div>
      </div>
    </div>
  `;

  document.getElementById('toggleChartCacheBtn')?.addEventListener('click', () => {
    state.showCacheInChart = !state.showCacheInChart;
    renderAnalyticsSlot();
  });

  const wrap = document.getElementById('dailyChartWrap');
  const tooltip = document.getElementById('chartTooltip');
  if (wrap && tooltip && d.daily) {
    wrap.addEventListener('mouseenter', () => {
      state.isChartHovered = true;
    });
    wrap.addEventListener('mouseleave', () => {
      state.isChartHovered = false;
      tooltip.style.display = 'none';
    });
    wrap.querySelectorAll('.chart-bar-group').forEach((g) => {
      g.addEventListener('mouseenter', (e) => {
        const day = d.daily[Number(g.dataset.idx)];
        if (!day) return;
        tooltip.innerHTML = `
          <div><strong>${escapeHtml(day.date)}</strong> (${day.calls} ${t('callsUnit')})</div>
          <div>${t('colTotal')}: ${fmtTokens(day.total)}</div>
          <div>${t('newInput')}: ${fmtTokens(day.input)} · ${t('output')}: ${fmtTokens(day.output)}</div>
          <div>${t('cacheRead')}: ${fmtTokens(day.cacheRead)}</div>
        `;
        tooltip.style.display = 'block';
        const rect = wrap.getBoundingClientRect();
        tooltip.style.left = `${Math.min(rect.width - 170, Math.max(8, e.clientX - rect.left + 10))}px`;
        tooltip.style.top = '8px';
      });
      g.addEventListener('mouseleave', () => {
        tooltip.style.display = 'none';
      });
    });
  }
}

function renderConversationsSection({ isAuto = false } = {}) {
  if (!state.data) return;
  const d = state.data;
  const cfg = d.config;
  const filtered = filterAndSortConversations(d.conversations || [], {
    searchQuery: state.searchQuery,
    sortBy: state.sortBy,
    sortDir: state.sortDir,
  });

  const paged = paginateItems(filtered, state.convPage, state.convPageSize);
  state.convPage = paged.page;

  const titleEl = document.getElementById('convCardTitle');
  if (titleEl) {
    titleEl.textContent = `${t('convTable')} (${paged.totalItems})`;
  }

  const sortArrow = (col) => (state.sortBy === col ? (state.sortDir === 'asc' ? ' ↑' : ' ↓') : '');
  const ariaSort = (col) => (state.sortBy === col ? (state.sortDir === 'asc' ? 'ascending' : 'descending') : 'none');
  const privacyCls = cfg.privacyMode ? 'privacy-mask' : '';

  const tableSlot = document.getElementById('convTableSlot');
  if (tableSlot) {
    tableSlot.innerHTML = `
      <div class="table-wrap">
        <table>
          <thead>
            <tr>
              <th data-sort="title" tabindex="0" aria-sort="${ariaSort('title')}">${t('colConv')}${sortArrow('title')}</th>
              <th data-sort="lastTs" tabindex="0" aria-sort="${ariaSort('lastTs')}">${t('colLastActive')}${sortArrow('lastTs')}</th>
              <th data-sort="calls" class="num" tabindex="0" aria-sort="${ariaSort('calls')}">${t('colCalls')}${sortArrow('calls')}</th>
              <th data-sort="inputTokens" class="num" tabindex="0" aria-sort="${ariaSort('inputTokens')}">${t('colInput')}${sortArrow('inputTokens')}</th>
              <th data-sort="cacheReadTokens" class="num" tabindex="0" aria-sort="${ariaSort('cacheReadTokens')}">${t('colCache')}${sortArrow('cacheReadTokens')}</th>
              <th data-sort="outputTokens" class="num" tabindex="0" aria-sort="${ariaSort('outputTokens')}">${t('colOutput')}${sortArrow('outputTokens')}</th>
              <th data-sort="totalTokens" class="num" tabindex="0" aria-sort="${ariaSort('totalTokens')}">${t('colTotal')}${sortArrow('totalTokens')}</th>
            </tr>
          </thead>
          <tbody>
            ${
              paged.items.length === 0
                ? `<tr><td colspan="7" class="empty-state">${t('noConvs')}</td></tr>`
                : paged.items
                    .map(
                      (c) => `
                    <tr class="clickable conv-row" tabindex="0" role="button" data-conv="${escapeHtml(c.convKey)}">
                      <td>
                        <div class="conv-title ${privacyCls}">${cfg.privacyMode ? '••••••••••••' : escapeHtml(c.title)}</div>
                        <span class="badge">${escapeHtml(c.source.toUpperCase())}</span>
                        <span class="badge">${escapeHtml(c.models[0] || '-')}</span>
                      </td>
                      <td>${fmtDateTime(c.lastTs)}</td>
                      <td class="num">${c.calls}</td>
                      <td class="num">${fmtTokens(c.inputTokens)}</td>
                      <td class="num">${fmtTokens(c.cacheReadTokens)}</td>
                      <td class="num">${fmtTokens(c.outputTokens)}</td>
                      <td class="num"><strong>${fmtTokens(c.totalTokens)}</strong></td>
                    </tr>
                  `
                    )
                    .join('')
            }
          </tbody>
        </table>
      </div>
    `;

    const toggleSort = (col) => {
      if (state.sortBy === col) {
        state.sortDir = state.sortDir === 'desc' ? 'asc' : 'desc';
      } else {
        state.sortBy = col;
        state.sortDir = 'desc';
      }
      state.convPage = 1;
      renderConversationsSection();
    };

    tableSlot.querySelectorAll('th[data-sort]').forEach((th) => {
      th.addEventListener('click', () => toggleSort(th.dataset.sort));
      th.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          toggleSort(th.dataset.sort);
        }
      });
    });

    tableSlot.querySelectorAll('.conv-row').forEach((row) => {
      row.addEventListener('click', () => openConversationModal(row.dataset.conv, row));
      row.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          openConversationModal(row.dataset.conv, row);
        }
      });
    });
  }

  const pagSlot = document.getElementById('convPaginationSlot');
  if (pagSlot && !(isAuto && document.activeElement?.id === 'pageSizeSelect')) {
    if (paged.totalItems === 0) {
      pagSlot.innerHTML = '';
    } else {
      const summary = t('pageSummary', {
        page: paged.page,
        totalPages: paged.totalPages,
        start: paged.startIndex + 1,
        end: paged.endIndex,
        total: paged.totalItems,
      });
      pagSlot.innerHTML = `
        <div class="pagination-bar">
          <span>${escapeHtml(summary)}</span>
          <div class="pagination-controls">
            <label for="pageSizeSelect">${t('perPage')}</label>
            <select class="page-size-select" id="pageSizeSelect">
              ${[25, 50, 100]
                .map((n) => `<option value="${n}" ${state.convPageSize === n ? 'selected' : ''}>${n}</option>`)
                .join('')}
            </select>
            <button class="btn btn-sm" id="prevPageBtn" type="button" ${paged.page <= 1 ? 'disabled' : ''}>${t('prevPage')}</button>
            <button class="btn btn-sm" id="nextPageBtn" type="button" ${paged.page >= paged.totalPages ? 'disabled' : ''}>${t('nextPage')}</button>
          </div>
        </div>
      `;

      document.getElementById('pageSizeSelect')?.addEventListener('change', (e) => {
        state.convPageSize = Number(e.target.value) || 25;
        state.convPage = 1;
        renderConversationsSection();
      });
      document.getElementById('prevPageBtn')?.addEventListener('click', () => {
        if (state.convPage > 1) {
          state.convPage -= 1;
          renderConversationsSection();
        }
      });
      document.getElementById('nextPageBtn')?.addEventListener('click', () => {
        if (state.convPage < paged.totalPages) {
          state.convPage += 1;
          renderConversationsSection();
        }
      });
    }
  }
}

function captureDashboardFocus() {
  const el = document.activeElement;
  const container = document.getElementById('dashboardContainer');
  if (!el || !container || !container.contains(el) || el.id === 'convSearchInput') {
    return null;
  }
  if (el.id) return { type: 'id', value: el.id };
  if (el.dataset?.source) return { type: 'attr', attr: 'data-source', value: el.dataset.source };
  if (el.dataset?.range) return { type: 'attr', attr: 'data-range', value: el.dataset.range };
  if (el.dataset?.view) return { type: 'attr', attr: 'data-view', value: el.dataset.view };
  if (el.dataset?.sort) return { type: 'attr', attr: 'data-sort', value: el.dataset.sort };
  if (el.dataset?.conv) return { type: 'attr', attr: 'data-conv', value: el.dataset.conv };
  return null;
}

function restoreDashboardFocus(desc) {
  if (!desc || isAnyModalOpen()) return;
  let target = null;
  if (desc.type === 'id') {
    target = document.getElementById(desc.value);
  } else if (desc.type === 'attr') {
    try {
      const escaped = typeof CSS !== 'undefined' && typeof CSS.escape === 'function'
        ? CSS.escape(String(desc.value))
        : String(desc.value).replace(/\\/g, '\\\\').replace(/"/g, '\\"');
      target = document.querySelector(`#dashboardContainer [${desc.attr}="${escaped}"]`);
    } catch {
      target = null;
    }
  }
  if (target && typeof target.focus === 'function') {
    target.focus({ preventScroll: true });
  }
}

function renderAllSlots({ isAuto = false } = {}) {
  ensureShell();
  renderInitialState();
  if (!state.data) return;

  document.documentElement.lang = state.data.config?.language || 'en';
  const focusDesc = captureDashboardFocus();
  syncStaticModalLabels();
  renderHeaderSlot();
  renderErrorBannerSlot();
  renderFormatWarningSlot();
  renderLiveQuotaSlot();
  renderQuotaSlot();
  renderFilterSlot({ isAuto });
  renderKpiSlot();
  renderModelDistSlot();
  renderAnalyticsSlot({ isAuto });
  renderConversationsSection({ isAuto });
  restoreDashboardFocus(focusDesc);
}

const app = new App({ name: 'Usage Dashboard', version: '1.2.0' }, {});

function buildUsageToolArgs() {
  const args = {
    range: state.range,
    source: state.source,
    includeLiveQuota: false,
  };
  if (state.range === 'custom') {
    if (state.startDate) args.startDate = state.startDate;
    if (state.endDate) args.endDate = state.endDate;
  }
  return args;
}

async function fetchUsage({ isAuto = false } = {}) {
  if (isAuto && state.usageInFlight > 0) return;

  const seq = ++state.usageSeq;
  state.usageInFlight += 1;
  if (state.data) renderHeaderSlot();
  else renderInitialState();

  try {
    const res = await app.callServerTool({
      name: 'get_usage_data',
      arguments: buildUsageToolArgs(),
    });
    if (seq !== state.usageSeq) return;
    const parsed = extractToolResultPayload(res, t('toolErrorFallback'));
    if (parsed.ok) {
      state.data = parsed.data;
      if (parsed.data.liveQuota !== undefined) {
        state.liveQuota = parsed.data.liveQuota;
      }
      if (state.range === 'custom' && !state.customDatesDirty) {
        if (parsed.data.startDate) {
          state.startDate = parsed.data.startDate;
          state.draftStartDate = parsed.data.startDate;
        }
        if (parsed.data.endDate) {
          state.endDate = parsed.data.endDate;
          state.draftEndDate = parsed.data.endDate;
        }
      }
      state.error = null;
    } else {
      state.error = parsed.error;
    }
  } catch (err) {
    if (seq !== state.usageSeq) return;
    state.error = err?.message || String(err);
  } finally {
    state.usageInFlight = Math.max(0, state.usageInFlight - 1);
    if (seq === state.usageSeq || state.usageInFlight === 0) {
      renderAllSlots({ isAuto });
    }
  }
}

async function fetchLiveQuota({ forceLiveRefresh = false, isAuto = false } = {}) {
  if (state.data?.config?.enableLiveQuota === false) return;
  if (isAuto && state.liveLoading) return;

  const seq = ++state.liveSeq;
  state.liveLoading = true;
  renderLiveQuotaSlot();

  try {
    const res = await app.callServerTool({
      name: 'get_live_quota',
      arguments: { forceLiveRefresh },
    });
    if (seq !== state.liveSeq) return;
    if (res?.structuredContent?.liveQuota) {
      state.liveQuota = res.structuredContent.liveQuota;
    }
  } catch {
    // Keep last known live quota if transient RPC error occurs
  } finally {
    if (seq === state.liveSeq) {
      state.liveLoading = false;
      renderLiveQuotaSlot();
    }
  }
}

function refreshAll(forceLiveRefresh = false) {
  fetchUsage({ isAuto: false });
  if (state.data?.config?.enableLiveQuota !== false) {
    fetchLiveQuota({ forceLiveRefresh, isAuto: false });
  }
}

async function saveQuotaConfig(updates) {
  const seq = ++state.usageSeq;
  state.usageInFlight += 1;
  let status = 'error';
  try {
    const args = {
      ...updates,
      range: state.range,
      source: state.source,
      includeLiveQuota: false,
    };
    if (state.range === 'custom') {
      if (state.startDate) args.startDate = state.startDate;
      if (state.endDate) args.endDate = state.endDate;
    }
    const res = await app.callServerTool({
      name: 'save_quota_config',
      arguments: args,
    });
    if (seq !== state.usageSeq) return 'stale';
    const parsed = extractToolResultPayload(res, t('toolErrorFallback'));
    if (parsed.ok) {
      state.data = parsed.data;
      state.error = null;
      status = 'ok';
    } else {
      state.error = parsed.error;
    }
  } catch (err) {
    if (seq !== state.usageSeq) return 'stale';
    state.error = err?.message || String(err);
  } finally {
    state.usageInFlight = Math.max(0, state.usageInFlight - 1);
    if (seq === state.usageSeq) {
      if (status === 'ok') renderAllSlots();
      else {
        renderErrorBannerSlot();
        if (state.usageInFlight === 0) renderHeaderSlot();
      }
    } else if (state.usageInFlight === 0) {
      renderHeaderSlot();
    }
  }
  return status;
}

async function openConversationModal(convKey, triggerEl) {
  const modal = document.getElementById('detailModal');
  const titleEl = document.getElementById('detailModalTitle');
  const bodyEl = document.getElementById('detailModalBody');
  if (!modal || !titleEl || !bodyEl) return;

  const reqSeq = ++state.detailSeq;
  state.lastModalTrigger = triggerEl || document.activeElement;
  modal.classList.add('open');
  titleEl.textContent = t('loadingDetail');
  bodyEl.innerHTML = `<div class="empty-state">${t('loadingSteps')}</div>`;
  document.getElementById('closeDetailModalBtn')?.focus();

  try {
    const res = await app.callServerTool({
      name: 'get_conversation_details',
      arguments: { convKey },
    });
    if (reqSeq !== state.detailSeq || !modal.classList.contains('open')) return;
    const detail = res?.structuredContent;
    if (!detail || detail.error || !Array.isArray(detail.steps)) {
      titleEl.textContent = t('noDetail');
      bodyEl.innerHTML = `<div class="empty-state">${escapeHtml(detail?.error || t('noDetail'))}</div>`;
      return;
    }

    const privacy = state.data?.config?.privacyMode;
    titleEl.textContent = privacy ? '••••••••••••' : (detail.title || detail.convId);
    bodyEl.innerHTML =
      detail.steps.length === 0
        ? `<div class="empty-state">${t('noSteps')}</div>`
        : `
          <table>
            <thead>
              <tr>
                <th>${t('colStep')}</th>
                <th>${t('colModel')}</th>
                <th class="num">${t('colInput')}</th>
                <th class="num">${t('colCache')}</th>
                <th class="num">${t('colOutput')}</th>
                <th>${t('colTools')}</th>
              </tr>
            </thead>
            <tbody>
              ${detail.steps
                .map(
                  (st) => `
                <tr>
                  <td>#${escapeHtml(Number(st.stepIndex) || 0)}</td>
                  <td>${escapeHtml(st.modelName)}</td>
                  <td class="num">${fmtTokens(st.inputTokens)}</td>
                  <td class="num">${fmtTokens(st.cacheReadTokens)}</td>
                  <td class="num">${fmtTokens(st.outputTokens)}</td>
                  <td>${st.tools.length ? st.tools.map((tool) => `<span class="badge">${escapeHtml(tool)}</span>`).join(' ') : '-'}</td>
                </tr>
              `
                )
                .join('')}
            </tbody>
          </table>
        `;
  } catch {
    if (reqSeq !== state.detailSeq || !modal.classList.contains('open')) return;
    bodyEl.innerHTML = `<div class="empty-state">${t('noDetail')}</div>`;
  }
}

function setupAutoRefresh() {
  if (state.timerId) {
    clearInterval(state.timerId);
    state.timerId = null;
  }
  if (state.autoRefresh) {
    state.timerId = setInterval(() => {
      fetchUsage({ isAuto: true });
      if (state.data?.config?.enableLiveQuota !== false) {
        fetchLiveQuota({ forceLiveRefresh: false, isAuto: true });
      }
    }, 15_000);
  }
}

// Register handlers BEFORE connect()
app.ontoolinput = ({ arguments: args }) => {
  if (args?.range) state.range = args.range;
  if (args?.source) state.source = args.source;
  if (args?.startDate) state.startDate = args.startDate;
  if (args?.endDate) state.endDate = args.endDate;
};

app.ontoolresult = (result) => {
  if (!result?.structuredContent) return;
  if (state.usageSeq > 0) {
    if (!state.liveQuota && result.structuredContent.liveQuota !== undefined) {
      state.liveQuota = result.structuredContent.liveQuota;
      renderLiveQuotaSlot();
    }
    return;
  }
  state.data = result.structuredContent;
  if (result.structuredContent.liveQuota !== undefined) {
    state.liveQuota = result.structuredContent.liveQuota;
  }
  state.range = state.data.range || state.range;
  state.source = state.data.source || state.source;
  if (state.data.startDate) {
    state.startDate = state.data.startDate;
    state.draftStartDate = state.data.startDate;
  }
  if (state.data.endDate) {
    state.endDate = state.data.endDate;
    state.draftEndDate = state.data.endDate;
  }
  state.customDatesDirty = false;
  state.error = null;
  renderAllSlots();
  if (state.data?.config?.enableLiveQuota !== false && !state.liveQuota && !state.liveLoading) {
    fetchLiveQuota({ forceLiveRefresh: false, isAuto: false });
  }
  setupAutoRefresh();
};

app.onhostcontextchanged = (ctx) => {
  if (ctx?.theme) applyDocumentTheme(ctx.theme);
  if (ctx?.styles?.variables) applyHostStyleVariables(ctx.styles.variables);
};

async function initApp() {
  if (state.connecting) return;
  state.connecting = true;
  state.error = null;
  ensureShell();
  renderInitialState();

  try {
    await app.connect();
    state.connected = true;
  } catch (err) {
    state.connecting = false;
    state.error = err?.message || t('connectFailedMsg');
    renderInitialState();
    return;
  }

  state.connecting = false;
  const ctx = app.getHostContext();
  if (ctx?.theme) applyDocumentTheme(ctx.theme);
  if (ctx?.styles?.variables) applyHostStyleVariables(ctx.styles.variables);

  if (!state.data) {
    await fetchUsage({ isAuto: false });
    if (state.data?.config?.enableLiveQuota !== false) {
      fetchLiveQuota({ forceLiveRefresh: false, isAuto: false });
    }
    setupAutoRefresh();
  }
}

initApp();
