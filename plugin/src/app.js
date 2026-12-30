import {
  App,
  applyDocumentTheme,
  applyHostStyleVariables,
} from '@modelcontextprotocol/ext-apps';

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
    searchPlaceholder: '搜尋對話標題或模型...',
    colConv: '對話',
    colLastActive: '最後活動',
    colCalls: '呼叫',
    colInput: '新輸入',
    colCache: '快取',
    colOutput: '輸出',
    colTotal: '總計',
    noConvs: '找不到符合的對話紀錄',
    settingsTitle: '儀表板設定',
    lbl5hLimit: '5 小時上限 (M)',
    lbl7dLimit: '7 天上限 (M)',
    lblWarnPct: '警告閾值 (%)',
    lblDangerPct: '危險閾值 (%)',
    lblViewMode: '模型顯示模式',
    lblLanguage: '介面語言',
    cancel: '取消',
    save: '儲存設定',
    loadingLogs: '正在讀取本機對話紀錄...',
    loadingDetail: '讀取對話明細中...',
    loadingSteps: '正在讀取步驟紀錄...',
    noDetail: '無法讀取對話明細',
    noSteps: '此對話沒有模型呼叫步驟',
    colModel: '模型',
    colTools: '工具',
    liveQuotaTitle: '官方即時額度',
    liveSourceDaemon: 'Local Daemon',
    liveSourceCli: 'agy CLI',
    liveSourceCached: '快取',
    liveSourceStale: '暫存舊值',
    liveRefreshBtn: '立即查詢',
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
    searchPlaceholder: 'Search title or model...',
    colConv: 'Conversation',
    colLastActive: 'Last Active',
    colCalls: 'Calls',
    colInput: 'Input',
    colCache: 'Cache',
    colOutput: 'Output',
    colTotal: 'Total',
    noConvs: 'No matching conversations',
    settingsTitle: 'Dashboard Settings',
    lbl5hLimit: '5h Limit (M Tokens)',
    lbl7dLimit: '7d Limit (M Tokens)',
    lblWarnPct: 'Warning Threshold (%)',
    lblDangerPct: 'Danger Threshold (%)',
    lblViewMode: 'Model Display Mode',
    lblLanguage: 'Language',
    cancel: 'Cancel',
    save: 'Save',
    loadingLogs: 'Scanning local transcripts...',
    loadingDetail: 'Loading conversation details...',
    loadingSteps: 'Loading step breakdown...',
    noDetail: 'Failed to load conversation details',
    noSteps: 'No model calls in this conversation',
    colModel: 'Model',
    colTools: 'Tools',
    liveQuotaTitle: 'Live Account Quota',
    liveSourceDaemon: 'Local Daemon',
    liveSourceCli: 'agy CLI',
    liveSourceCached: 'Cached',
    liveSourceStale: 'Stale Cache',
    liveRefreshBtn: 'Check Now',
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
    searchPlaceholder: '搜索对话标题或模型...',
    colConv: '对话',
    colLastActive: '最后活动',
    colCalls: '调用',
    colInput: '新输入',
    colCache: '缓存',
    colOutput: '输出',
    colTotal: '总计',
    noConvs: '找不到匹配的对话记录',
    settingsTitle: '仪表板设置',
    lbl5hLimit: '5 小时上限 (M)',
    lbl7dLimit: '7 天上限 (M)',
    lblWarnPct: '警告阈值 (%)',
    lblDangerPct: '危险阈值 (%)',
    lblViewMode: '模型显示模式',
    lblLanguage: '界面语言',
    cancel: '取消',
    save: '保存设置',
    loadingLogs: '正在读取本地对话记录...',
    loadingDetail: '读取对话明细中...',
    loadingSteps: '正在读取步骤记录...',
    noDetail: '无法读取对话明细',
    noSteps: '此对话没有模型调用步骤',
    colModel: '模型',
    colTools: '工具',
    liveQuotaTitle: '官方实时额度',
    liveSourceDaemon: 'Local Daemon',
    liveSourceCli: 'agy CLI',
    liveSourceCached: '缓存',
    liveSourceStale: '暂存旧值',
    liveRefreshBtn: '立即查询',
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
  },
};

const state = {
  data: null,
  range: '24h',
  source: 'all',
  autoRefresh: true,
  showCacheInChart: true,
  searchQuery: '',
  sortBy: 'lastTs',
  sortDir: 'desc',
  loading: false,
  timerId: null,
};

function t(key) {
  const lang = state.data?.config?.language || 'en';
  return I18N[lang]?.[key] || I18N.en[key] || key;
}

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function fmtTokens(n) {
  const num = Number(n) || 0;
  if (num >= 1_000_000) return `${(num / 1_000_000).toFixed(2)}M`;
  if (num >= 1_000) return `${(num / 1_000).toFixed(1)}K`;
  return String(num);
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

function renderLiveQuotaSection(d) {
  if (d.config?.enableLiveQuota === false) return '';
  const live = d.liveQuota;
  if (!live || live.status === 'disabled') return '';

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

  return `
    <div class="card live-quota-card">
      <div class="card-header">
        <div class="card-title-row">
          <span>${t('liveQuotaTitle')}</span>
          ${badges.join('')}
        </div>
        <div class="live-header-right">
          ${live.fetchedAt ? `<span class="live-updated">${fmtTime(live.fetchedAt)}</span>` : ''}
          <button class="btn" id="refreshLiveQuotaBtn" ${state.loading ? 'disabled' : ''}>${t('liveRefreshBtn')}</button>
        </div>
      </div>
      ${cardsHtml}
      ${bannerHtml}
    </div>
  `;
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
  const barW = Math.max(6, Math.min(34, barSlot * 0.62));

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
          ${label ? `<text x="${x + barW / 2}" y="${height - 6}" text-anchor="middle" fill="#64748b" font-size="10">${label}</text>` : ''}
        </g>
      `;
    })
    .join('');

  return `
    <div class="chart-wrap" id="dailyChartWrap">
      <svg viewBox="0 0 ${width} ${height}" width="100%" height="100%" preserveAspectRatio="none">
        <line x1="${padL}" y1="${padT}" x2="${width - padR}" y2="${padT}" stroke="rgba(255,255,255,0.06)" />
        <line x1="${padL}" y1="${padT + plotH / 2}" x2="${width - padR}" y2="${padT + plotH / 2}" stroke="rgba(255,255,255,0.06)" />
        <line x1="${padL}" y1="${padT + plotH}" x2="${width - padR}" y2="${padT + plotH}" stroke="rgba(255,255,255,0.12)" />
        <text x="${padL - 6}" y="${padT + 8}" text-anchor="end" fill="#64748b" font-size="10">${fmtTokens(maxVal)}</text>
        <text x="${padL - 6}" y="${padT + plotH / 2 + 4}" text-anchor="end" fill="#64748b" font-size="10">${fmtTokens(maxVal / 2)}</text>
        <text x="${padL - 6}" y="${padT + plotH}" text-anchor="end" fill="#64748b" font-size="10">0</text>
        ${bars}
      </svg>
      <div class="chart-tooltip" id="chartTooltip"></div>
    </div>
  `;
}

function getFilteredConversations(list) {
  const q = state.searchQuery.trim().toLowerCase();
  const filtered = q
    ? list.filter(
        (c) =>
          c.title.toLowerCase().includes(q) ||
          c.convId.toLowerCase().includes(q) ||
          c.models.some((m) => m.toLowerCase().includes(q))
      )
    : [...list];

  filtered.sort((a, b) => {
    const dir = state.sortDir === 'asc' ? 1 : -1;
    if (state.sortBy === 'title') return a.title.localeCompare(b.title) * dir;
    return ((a[state.sortBy] || 0) - (b[state.sortBy] || 0)) * dir;
  });
  return filtered;
}

function render() {
  const root = document.getElementById('app');
  if (!state.data) {
    root.innerHTML = `<div class="container"><div class="empty-state">${t('loadingLogs')}</div></div>`;
    return;
  }

  const d = state.data;
  const s = d.summary;
  const cfg = d.config;
  const convs = getFilteredConversations(d.conversations || []);
  const sortArrow = (col) => (state.sortBy === col ? (state.sortDir === 'asc' ? ' ↑' : ' ↓') : '');
  const privacyCls = cfg.privacyMode ? 'privacy-mask' : '';

  root.innerHTML = `
    <div class="container">
      <div class="header">
        <div class="header-left">
          <h1>${t('title')}</h1>
          <div class="subtitle">${t('subtitlePrefix')}${fmtTime(d.generatedAt)} · ${t('subtitleZeroToken')}</div>
        </div>
        <div class="header-actions">
          <button class="btn ${cfg.privacyMode ? 'btn-active' : ''}" id="privacyToggleBtn">
            ${cfg.privacyMode ? '🙈' : '👁'} ${t('privacyMode')}
          </button>
          <label class="checkbox-label">
            <input type="checkbox" id="autoRefreshChk" ${state.autoRefresh ? 'checked' : ''} />
            ${t('autoRefresh')}
          </label>
          <button class="btn" id="refreshBtn" ${state.loading ? 'disabled' : ''}>
            ${state.loading ? t('refreshing') : t('refresh')}
          </button>
        </div>
      </div>

      ${renderLiveQuotaSection(d)}

      <div class="card">
        <div class="card-header">
          <div class="card-title-row">
            <span>${t('quotaTitle')}</span>
            <button class="pill-toggle ${cfg.includeCacheInQuota ? 'active' : ''}" id="toggleCacheQuotaBtn">
              ${cfg.includeCacheInQuota ? t('includeCache') : t('excludeCache')}
            </button>
          </div>
          <button class="btn" id="openLimitModalBtn">${t('settingsBtn')}</button>
        </div>
        <div class="quota-grid">
          ${renderQuotaBox(t('win5h'), t('win5hSub'), d.quota.window5h, false)}
          ${renderQuotaBox(t('win7d'), t('win7dSub'), d.quota.window7d, true)}
        </div>
      </div>

      <div class="filter-bar">
        <div class="filter-title">${t('filterTitle')}</div>
        <div class="filter-groups">
          <div class="tabs">
            ${[
              ['all', t('srcAll')],
              ['app', 'App'],
              ['cli', 'CLI'],
            ]
              .map(
                ([val, label]) =>
                  `<button class="tab-btn source-tab ${state.source === val ? 'active' : ''}" data-source="${val}">${label}</button>`
              )
              .join('')}
          </div>
          <div class="tabs">
            ${[
              ['5h', t('r5h')],
              ['24h', t('r24h')],
              ['7d', t('r7d')],
              ['30d', t('r30d')],
              ['all', t('rAll')],
            ]
              .map(
                ([val, label]) =>
                  `<button class="tab-btn range-tab ${state.range === val ? 'active' : ''}" data-range="${val}">${label}</button>`
              )
              .join('')}
          </div>
        </div>
      </div>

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

      <div class="card">
        <div class="card-header">
          <div class="card-title-row">${t('modelDistTitle')}</div>
          <div class="tabs">
            <button class="tab-btn view-tab ${cfg.viewMode === 'card' ? 'active' : ''}" data-view="card">${t('viewCard')}</button>
            <button class="tab-btn view-tab ${cfg.viewMode === 'list' ? 'active' : ''}" data-view="list">${t('viewList')}</button>
          </div>
        </div>
        ${renderModelDistribution(d)}
      </div>

      <div class="two-col">
        <div class="card">
          <div class="card-header">
            <div class="card-title-row">${t('dailyTrend')}</div>
            <button class="pill-toggle ${state.showCacheInChart ? 'active' : ''}" id="toggleChartCacheBtn">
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

      <div class="card">
        <div class="card-header">
          <div class="card-title-row">${t('convTable')} (${convs.length})</div>
          <div class="table-controls">
            <input type="text" class="search-input" id="convSearchInput" placeholder="${t('searchPlaceholder')}" value="${escapeHtml(state.searchQuery)}" />
          </div>
        </div>
        <div class="table-wrap">
          <table>
            <thead>
              <tr>
                <th data-sort="title">${t('colConv')}${sortArrow('title')}</th>
                <th data-sort="lastTs">${t('colLastActive')}${sortArrow('lastTs')}</th>
                <th data-sort="calls" class="num">${t('colCalls')}${sortArrow('calls')}</th>
                <th data-sort="inputTokens" class="num">${t('colInput')}${sortArrow('inputTokens')}</th>
                <th data-sort="cacheReadTokens" class="num">${t('colCache')}${sortArrow('cacheReadTokens')}</th>
                <th data-sort="outputTokens" class="num">${t('colOutput')}${sortArrow('outputTokens')}</th>
                <th data-sort="totalTokens" class="num">${t('colTotal')}${sortArrow('totalTokens')}</th>
              </tr>
            </thead>
            <tbody>
              ${
                convs.length === 0
                  ? `<tr><td colspan="7" class="empty-state">${t('noConvs')}</td></tr>`
                  : convs
                      .slice(0, 60)
                      .map(
                        (c) => `
                      <tr class="clickable conv-row" data-conv="${escapeHtml(c.convKey)}">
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
      </div>
    </div>

    <div class="modal-backdrop" id="limitModal">
      <div class="modal modal-sm">
        <div class="modal-header">
          <span>${t('settingsTitle')}</span>
          <button class="btn" id="closeLimitModalBtn">✕</button>
        </div>
        <div class="modal-body">
          <div class="form-row">
            <div class="form-group">
              <label>${t('lbl5hLimit')}</label>
              <input type="number" step="1" min="1" class="form-input" id="limit5hInput" value="${Math.round(cfg.rolling5hLimit / 1_000_000)}" />
            </div>
            <div class="form-group">
              <label>${t('lbl7dLimit')}</label>
              <input type="number" step="1" min="1" class="form-input" id="limit7dInput" value="${Math.round(cfg.rolling7dLimit / 1_000_000)}" />
            </div>
          </div>
          <div class="form-row">
            <div class="form-group">
              <label>${t('lblWarnPct')}</label>
              <input type="number" step="1" min="1" max="99" class="form-input" id="warnPctInput" value="${cfg.warningThreshold}" />
            </div>
            <div class="form-group">
              <label>${t('lblDangerPct')}</label>
              <input type="number" step="1" min="0" max="98" class="form-input" id="dangerPctInput" value="${cfg.dangerThreshold}" />
            </div>
          </div>
          <div class="form-row">
            <div class="form-group">
              <label>${t('lblViewMode')}</label>
              <select class="form-input" id="viewModeSelect">
                <option value="card" ${cfg.viewMode === 'card' ? 'selected' : ''}>${t('viewCard')}</option>
                <option value="list" ${cfg.viewMode === 'list' ? 'selected' : ''}>${t('viewList')}</option>
              </select>
            </div>
            <div class="form-group">
              <label>${t('lblLanguage')}</label>
              <select class="form-input" id="languageSelect">
                <option value="zh-TW" ${cfg.language === 'zh-TW' ? 'selected' : ''}>繁體中文</option>
                <option value="en" ${cfg.language === 'en' ? 'selected' : ''}>English</option>
                <option value="zh-CN" ${cfg.language === 'zh-CN' ? 'selected' : ''}>简体中文</option>
              </select>
            </div>
          </div>
          <div class="form-row">
            <div class="form-group">
              <label>${t('lblLiveQuota')}</label>
              <select class="form-input" id="liveQuotaEnableSelect">
                <option value="true" ${cfg.enableLiveQuota !== false ? 'selected' : ''}>${t('enabledText')}</option>
                <option value="false" ${cfg.enableLiveQuota === false ? 'selected' : ''}>${t('disabledText')}</option>
              </select>
            </div>
            <div class="form-group">
              <label>${t('lblLiveStrategy')}</label>
              <select class="form-input" id="liveQuotaStrategySelect">
                <option value="daemon-first" ${(cfg.liveQuotaStrategy || 'daemon-first') === 'daemon-first' ? 'selected' : ''}>${t('stratDaemonFirst')}</option>
                <option value="cli-first" ${cfg.liveQuotaStrategy === 'cli-first' ? 'selected' : ''}>${t('stratCliFirst')}</option>
                <option value="daemon-only" ${cfg.liveQuotaStrategy === 'daemon-only' ? 'selected' : ''}>${t('stratDaemonOnly')}</option>
                <option value="cli-only" ${cfg.liveQuotaStrategy === 'cli-only' ? 'selected' : ''}>${t('stratCliOnly')}</option>
              </select>
            </div>
          </div>
        </div>
        <div class="modal-footer">
          <button class="btn" id="cancelLimitBtn">${t('cancel')}</button>
          <button class="btn btn-primary" id="saveLimitBtn">${t('save')}</button>
        </div>
      </div>
    </div>

    <div class="modal-backdrop" id="detailModal">
      <div class="modal">
        <div class="modal-header">
          <span id="detailModalTitle">${t('loadingDetail')}</span>
          <button class="btn" id="closeDetailModalBtn">✕</button>
        </div>
        <div class="modal-body" id="detailModalBody">${t('loadingSteps')}</div>
      </div>
    </div>
  `;

  bindEvents();
}

function bindEvents() {
  document.getElementById('refreshBtn')?.addEventListener('click', () => fetchUsage(true));
  document.getElementById('refreshLiveQuotaBtn')?.addEventListener('click', () => fetchUsage(true));

  document.getElementById('privacyToggleBtn')?.addEventListener('click', async () => {
    if (!state.data) return;
    await saveQuotaConfig({ privacyMode: !state.data.config.privacyMode });
  });

  document.getElementById('autoRefreshChk')?.addEventListener('change', (e) => {
    state.autoRefresh = e.target.checked;
    setupAutoRefresh();
  });

  document.getElementById('toggleCacheQuotaBtn')?.addEventListener('click', async () => {
    if (!state.data) return;
    await saveQuotaConfig({ includeCacheInQuota: !state.data.config.includeCacheInQuota });
  });

  document.querySelectorAll('.view-tab').forEach((btn) => {
    btn.addEventListener('click', async () => {
      await saveQuotaConfig({ viewMode: btn.dataset.view });
    });
  });

  document.getElementById('toggleChartCacheBtn')?.addEventListener('click', () => {
    state.showCacheInChart = !state.showCacheInChart;
    render();
  });

  document.querySelectorAll('.range-tab').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.range = btn.dataset.range;
      fetchUsage();
    });
  });

  document.querySelectorAll('.source-tab').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.source = btn.dataset.source;
      fetchUsage();
    });
  });

  const searchInput = document.getElementById('convSearchInput');
  searchInput?.addEventListener('input', (e) => {
    const pos = e.target.selectionStart;
    state.searchQuery = e.target.value;
    render();
    const nextInput = document.getElementById('convSearchInput');
    if (nextInput) {
      nextInput.focus();
      nextInput.setSelectionRange(pos, pos);
    }
  });

  document.querySelectorAll('th[data-sort]').forEach((th) => {
    th.addEventListener('click', () => {
      const col = th.dataset.sort;
      if (state.sortBy === col) {
        state.sortDir = state.sortDir === 'desc' ? 'asc' : 'desc';
      } else {
        state.sortBy = col;
        state.sortDir = 'desc';
      }
      render();
    });
  });

  document.querySelectorAll('.conv-row').forEach((row) => {
    row.addEventListener('click', () => openConversationModal(row.dataset.conv));
  });

  // Chart tooltips
  const wrap = document.getElementById('dailyChartWrap');
  const tooltip = document.getElementById('chartTooltip');
  if (wrap && tooltip && state.data?.daily) {
    wrap.querySelectorAll('.chart-bar-group').forEach((g) => {
      g.addEventListener('mouseenter', (e) => {
        const day = state.data.daily[Number(g.dataset.idx)];
        if (!day) return;
        tooltip.innerHTML = `
          <div><strong>${day.date}</strong> (${day.calls} ${t('callsUnit')})</div>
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

  // Settings modal
  const limitModal = document.getElementById('limitModal');
  document.getElementById('openLimitModalBtn')?.addEventListener('click', () => limitModal?.classList.add('open'));
  document.getElementById('closeLimitModalBtn')?.addEventListener('click', () => limitModal?.classList.remove('open'));
  document.getElementById('cancelLimitBtn')?.addEventListener('click', () => limitModal?.classList.remove('open'));
  document.getElementById('saveLimitBtn')?.addEventListener('click', async () => {
    const h5 = Number(document.getElementById('limit5hInput')?.value) || 20;
    const d7 = Number(document.getElementById('limit7dInput')?.value) || 100;
    const warn = Number(document.getElementById('warnPctInput')?.value) || 35;
    const danger = Number(document.getElementById('dangerPctInput')?.value) ?? 15;
    const viewMode = document.getElementById('viewModeSelect')?.value || 'card';
    const language = document.getElementById('languageSelect')?.value || 'en';
    const enableLiveQuota = document.getElementById('liveQuotaEnableSelect')?.value !== 'false';
    const liveQuotaStrategy = document.getElementById('liveQuotaStrategySelect')?.value || 'daemon-first';
    limitModal?.classList.remove('open');
    await saveQuotaConfig({
      rolling5hLimit: h5 * 1_000_000,
      rolling7dLimit: d7 * 1_000_000,
      warningThreshold: Math.max(1, Math.min(99, warn)),
      dangerThreshold: Math.max(0, Math.min(98, danger)),
      viewMode,
      language,
      enableLiveQuota,
      liveQuotaStrategy,
    });
  });

  // Detail modal
  const detailModal = document.getElementById('detailModal');
  document.getElementById('closeDetailModalBtn')?.addEventListener('click', () => detailModal?.classList.remove('open'));
  detailModal?.addEventListener('click', (e) => {
    if (e.target === detailModal) detailModal.classList.remove('open');
  });
}

const app = new App({ name: 'Usage Dashboard', version: '1.1.0' }, {});

async function fetchUsage(forceLiveRefresh = false) {
  if (state.loading) return;
  state.loading = true;
  try {
    const res = await app.callServerTool({
      name: 'get_usage_data',
      arguments: {
        range: state.range,
        source: state.source,
        forceLiveRefresh,
      },
    });
    if (res?.structuredContent) {
      state.data = res.structuredContent;
    }
  } finally {
    state.loading = false;
    render();
  }
}

async function saveQuotaConfig(updates) {
  const res = await app.callServerTool({
    name: 'save_quota_config',
    arguments: {
      ...updates,
      range: state.range,
      source: state.source,
    },
  });
  if (res?.structuredContent) {
    state.data = res.structuredContent;
    render();
  }
}

async function openConversationModal(convKey) {
  const modal = document.getElementById('detailModal');
  const titleEl = document.getElementById('detailModalTitle');
  const bodyEl = document.getElementById('detailModalBody');
  if (!modal || !bodyEl) return;

  modal.classList.add('open');
  titleEl.textContent = t('loadingDetail');
  bodyEl.innerHTML = `<div class="empty-state">${t('loadingSteps')}</div>`;

  const res = await app.callServerTool({
    name: 'get_conversation_details',
    arguments: { convKey },
  });
  const detail = res?.structuredContent;
  if (!detail || !detail.steps) {
    bodyEl.innerHTML = `<div class="empty-state">${t('noDetail')}</div>`;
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
              <th>Step</th>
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
}

function setupAutoRefresh() {
  if (state.timerId) {
    clearInterval(state.timerId);
    state.timerId = null;
  }
  if (state.autoRefresh) {
    state.timerId = setInterval(() => {
      fetchUsage();
    }, 15_000);
  }
}

// Register handlers BEFORE connect()
app.ontoolinput = ({ arguments: args }) => {
  if (args?.range) state.range = args.range;
  if (args?.source) state.source = args.source;
};

app.ontoolresult = (result) => {
  if (result?.structuredContent) {
    state.data = result.structuredContent;
    state.range = state.data.range || state.range;
    state.source = state.data.source || state.source;
    render();
    setupAutoRefresh();
  }
};

app.onhostcontextchanged = (ctx) => {
  if (ctx?.theme) applyDocumentTheme(ctx.theme);
  if (ctx?.styles?.variables) applyHostStyleVariables(ctx.styles.variables);
};

await app.connect();
const ctx = app.getHostContext();
if (ctx?.theme) applyDocumentTheme(ctx.theme);
if (ctx?.styles?.variables) applyHostStyleVariables(ctx.styles.variables);

if (!state.data) {
  await fetchUsage();
  setupAutoRefresh();
}
