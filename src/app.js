import Chart from 'chart.js/auto';
import '@fontsource-variable/inter';
import '@fontsource-variable/plus-jakarta-sans';
import { ASSETS, getDefaultState } from './data/demo.js';
import { refreshIcons } from './icons.js';
import './styles/main.css';

const STORAGE_KEY = 'heroes_workspace_state_v1';

// Defensive state loader
function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return getDefaultState();
    const parsed = JSON.parse(raw);
    const def = getDefaultState();
    if (!parsed || typeof parsed !== 'object' || !Array.isArray(parsed.chats) || !Array.isArray(parsed.studioProjects)) {
      return def;
    }
    return Object.assign(def, parsed);
  } catch (e) {
    return getDefaultState();
  }
}

function saveState() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch (e) {
    // Ignore quota errors in private browsing
  }
}

let state = loadState();
let currentRoute = 'home';
let activeChatId = null;
let selectedChatIds = new Set();
let chartInstances = {};
let timeframeState = '30d';

// Per-table UI state (search, filter, sort, page, pageSize, selectedIds, chartFilter)
const tableStates = {};
function getTableState(key) {
  if (!tableStates[key]) {
    tableStates[key] = {
      search: '',
      filter: 'ALL',
      chartFilter: null,
      sortBy: 'id',
      sortDir: 'desc',
      page: 1,
      pageSize: 5,
      selected: new Set(),
    };
  }
  return tableStates[key];
}

// Utility: HTML Escape
function escapeHtml(str) {
  if (str === null || str === undefined) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

// Utility: Image Fallback SVG Data URI
function imgFallback(el, initials) {
  if (!el || el.dataset.fallbackApplied) return;
  el.dataset.fallbackApplied = '1';
  const label = encodeURIComponent((initials || 'HR').slice(0, 2).toUpperCase());
  el.src = `data:image/svg+xml;charset=UTF-8,<svg xmlns="http://www.w3.org/2000/svg" width="120" height="120" viewBox="0 0 120 120"><rect width="120" height="120" fill="%234F46E5"/><text x="50%" y="54%" dominant-baseline="middle" text-anchor="middle" fill="%23FFFFFF" font-family="Inter,sans-serif" font-weight="700" font-size="40">${label}</text></svg>`;
}

// Utility: Toast Notification
function showToast(message, type = 'success') {
  const container = document.getElementById('toastContainer');
  if (!container) return;
  const colors = {
    success: 'bg-slate-900 text-white border-slate-800',
    info: 'bg-brand-600 text-white border-brand-500',
    warning: 'bg-accent-500 text-white border-accent-400',
    error: 'bg-rose-600 text-white border-rose-500',
  };
  const icons = {
    success: 'check-circle-2',
    info: 'info',
    warning: 'alert-circle',
    error: 'x-circle',
  };
  const toast = document.createElement('div');
  toast.className = `pointer-events-auto flex items-center gap-2.5 px-4 py-2.5 rounded-xl border shadow-xl text-xs font-medium animate-scale ${colors[type] || colors.success}`;
  toast.innerHTML = `<i data-lucide="${icons[type] || 'check-circle-2'}" class="w-4 h-4 shrink-0"></i><span>${escapeHtml(message)}</span>`;
  container.appendChild(toast);
  refreshIcons();
  setTimeout(() => {
    toast.style.opacity = '0';
    toast.style.transform = 'translateY(6px)';
    toast.style.transition = 'all 0.2s ease';
    setTimeout(() => toast.remove(), 220);
  }, 2800);
}

function destroyCharts() {
  Object.keys(chartInstances).forEach((key) => {
    try {
      if (chartInstances[key]) chartInstances[key].destroy();
    } catch (e) {}
    delete chartInstances[key];
  });
}

// Count-up animation for KPI numbers
function animateCountUps() {
  const els = document.querySelectorAll('[data-countup]');
  els.forEach((el) => {
    const target = parseFloat(el.dataset.countup);
    const suffix = el.dataset.suffix || '';
    const decimals = parseInt(el.dataset.decimals || '0', 10);
    if (isNaN(target)) return;
    const duration = 520;
    const start = performance.now();
    function step(now) {
      const p = Math.min((now - start) / duration, 1);
      const eased = 1 - Math.pow(1 - p, 3);
      const val = target * eased;
      el.textContent = (decimals > 0 ? val.toFixed(decimals) : Math.round(val).toLocaleString('id-ID')) + suffix;
      if (p < 1) requestAnimationFrame(step);
    }
    requestAnimationFrame(step);
  });
}

// Crosshair vertical line plugin for Chart.js
const crosshairPlugin = {
  id: 'heroesCrosshair',
  afterDraw(chart) {
    if (chart.tooltip && chart.tooltip._active && chart.tooltip._active.length) {
      const ctx = chart.ctx;
      const activePoint = chart.tooltip._active[0];
      const x = activePoint.element.x;
      const topY = chart.scales.y ? chart.scales.y.top : chart.chartArea.top;
      const bottomY = chart.scales.y ? chart.scales.y.bottom : chart.chartArea.bottom;
      if (chart.config.type === 'doughnut' || chart.config.type === 'pie') return;
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(x, topY);
      ctx.lineTo(x, bottomY);
      ctx.lineWidth = 1;
      ctx.setLineDash([4, 4]);
      ctx.strokeStyle = 'rgba(79, 70, 229, 0.38)';
      ctx.stroke();
      ctx.restore();
    }
  }
};

// Status badge helper
function statusBadgeClass(status) {
  const map = {
    Published: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    Active: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    Featured: 'bg-brand-50 text-brand-700 border-brand-200',
    Approved: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    Ready: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    Read: 'bg-slate-100 text-slate-600 border-slate-200',
    'In Review': 'bg-accent-50 text-accent-600 border-accent-200',
    Review: 'bg-accent-50 text-accent-600 border-accent-200',
    Pending: 'bg-accent-50 text-accent-600 border-accent-200',
    Processing: 'bg-sky-50 text-sky-700 border-sky-200',
    Unread: 'bg-brand-50 text-brand-700 border-brand-200',
    Draft: 'bg-slate-100 text-slate-600 border-slate-200',
    Archived: 'bg-slate-100 text-slate-500 border-slate-200',
  };
  return map[status] || 'bg-slate-100 text-slate-600 border-slate-200';
}

// Navigation Config (1:1 matching screenshot sidebar)
const PRIMARY_MENU = [
  { id: 'home', label: 'Home', icon: 'home' },
  { id: 'studio', label: 'Studio', icon: 'sparkles' },
  { id: 'community', label: 'Community', icon: 'users' },
  { id: 'collections', label: 'Collections', icon: 'folder' },
  { id: 'library', label: 'Library', icon: 'layout-grid' },
  { id: 'notifications', label: 'Notifications', icon: 'bell', hasBadge: true },
  { id: 'settings', label: 'Settings', icon: 'settings' },
];

const AI_TOOLS_MENU = [
  { id: 'style-builder', label: 'Style builder', icon: 'image' },
  { id: 'prompt-assist', label: 'Prompt assist', icon: 'bot' },
];

function getUnreadNotifCount() {
  return state.notifications.filter((n) => n.status === 'Unread').length;
}

function renderSidebar() {
  const primaryEl = document.getElementById('primaryNav');
  const subEl = document.getElementById('aiToolsSubmenu');
  const unread = getUnreadNotifCount();

  if (primaryEl) {
    primaryEl.innerHTML = PRIMARY_MENU.map((item) => {
      const active = currentRoute === item.id;
      const badge = item.hasBadge && unread > 0
        ? `<span class="ml-auto min-w-[20px] h-5 px-1.5 rounded-full ${active ? 'bg-brand-600 text-white' : 'bg-[#1E1B4B] text-white'} text-[10.5px] font-bold flex items-center justify-center">${unread}</span>`
        : '';
      return `
        <button type="button" onclick="HeroesApp.navigate('${item.id}')" class="nav-item w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-[13px] ${active ? 'nav-item-active' : 'text-slate-500 hover:text-slate-900 hover:bg-white/60'}">
          <i data-lucide="${item.icon}" class="w-4 h-4 ${active ? 'text-brand-600' : 'text-slate-400'}"></i>
          <span class="truncate">${escapeHtml(item.label)}</span>
          ${badge}
        </button>
      `;
    }).join('');
  }

  if (subEl) {
    subEl.style.display = state.aiToolsExpanded ? 'block' : 'none';
    const chev = document.getElementById('aiToolsChevron');
    if (chev) chev.style.transform = state.aiToolsExpanded ? 'rotate(0deg)' : 'rotate(180deg)';
    subEl.innerHTML = AI_TOOLS_MENU.map((item) => {
      const active = currentRoute === item.id;
      return `
        <button type="button" onclick="HeroesApp.navigate('${item.id}')" class="nav-item w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-[13px] ${active ? 'nav-item-active' : 'text-slate-500 hover:text-slate-900 hover:bg-white/60'}">
          <i data-lucide="${item.icon}" class="w-4 h-4 ${active ? 'text-brand-600' : 'text-slate-400'}"></i>
          <span class="truncate">${escapeHtml(item.label)}</span>
        </button>
      `;
    }).join('');
  }

  // Sync topbar notification badge & dropdown
  const topBadge = document.getElementById('topbarNotifBadge');
  if (topBadge) {
    topBadge.textContent = unread;
    topBadge.style.display = unread > 0 ? 'flex' : 'none';
  }
  const dropCount = document.getElementById('notifDropdownCount');
  if (dropCount) dropCount.textContent = `${unread} baru`;
  const dropList = document.getElementById('notifDropdownList');
  if (dropList) {
    dropList.innerHTML = state.notifications.slice(0, 6).map((n) => `
      <div onclick="HeroesApp.toggleNotificationRead('${n.id}')" class="px-4 py-3 hover:bg-slate-50 cursor-pointer flex items-start gap-3 transition-colors ${n.status === 'Unread' ? 'bg-brand-50/35' : ''}">
        <span class="mt-1.5 w-2 h-2 rounded-full shrink-0 ${n.status === 'Unread' ? 'bg-brand-600' : 'bg-slate-300'}"></span>
        <div class="min-w-0 flex-1">
          <div class="flex items-center justify-between gap-2">
            <p class="text-xs font-semibold text-slate-900 truncate">${escapeHtml(n.title)}</p>
            <span class="text-[10px] text-slate-400 shrink-0">${escapeHtml(n.time)}</span>
          </div>
          <p class="text-[11px] text-slate-500 mt-0.5 line-clamp-2">${escapeHtml(n.message)}</p>
        </div>
      </div>
    `).join('');
  }

  // Sync profile card name
  const uName = document.getElementById('sidebarUserName');
  const uHandle = document.getElementById('sidebarUserHandle');
  if (uName) uName.textContent = state.settings.displayName;
  if (uHandle) uHandle.textContent = state.settings.handle;

  refreshIcons();
}

// Render Right Panel Chat History (1:1 Clone of Screenshot)
function renderChatHistory() {
  const listEl = document.getElementById('chatHistoryList');
  const searchEl = document.getElementById('chatHistorySearch');
  const bulkBar = document.getElementById('chatBulkBar');
  const bulkCount = document.getElementById('chatBulkCount');
  if (!listEl) return;

  const q = (searchEl ? searchEl.value : '').trim().toLowerCase();
  const filtered = state.chats.filter((c) =>
    !q || c.title.toLowerCase().includes(q) || c.preview.toLowerCase().includes(q)
  );

  if (bulkBar && bulkCount) {
    if (selectedChatIds.size > 0) {
      bulkBar.classList.remove('hidden');
      bulkCount.textContent = `${selectedChatIds.size} dipilih`;
    } else {
      bulkBar.classList.add('hidden');
    }
  }

  if (filtered.length === 0) {
    listEl.innerHTML = `
      <div class="py-10 text-center">
        <i data-lucide="message-square-off" class="w-8 h-8 text-slate-300 mx-auto mb-2"></i>
        <p class="text-xs font-medium text-slate-500">Tidak ada riwayat chat cocok.</p>
      </div>
    `;
    refreshIcons();
    return;
  }

  listEl.innerHTML = filtered.map((chat) => {
    const isActive = activeChatId === chat.id && currentRoute === 'home';
    const isChecked = selectedChatIds.has(chat.id);
    const avatarsHtml = (chat.avatars || []).map((src, idx) => `
      <img src="${src}" alt="Kolaborator" class="w-6 h-6 rounded-full object-cover ring-2 ring-white ${idx > 0 ? '-ml-1.5' : ''}" onerror="HeroesApp.imgFallback(this,'HR')" />
    `).join('');
    const previewImgHtml = chat.image ? `
      <div class="mt-2.5 mb-2 rounded-[14px] overflow-hidden border border-slate-100 shadow-xs aspect-[16/10] bg-slate-100">
        <img src="${chat.image}" alt="${escapeHtml(chat.title)}" class="w-full h-full object-cover hover:scale-105 transition-transform duration-300" onerror="HeroesApp.imgFallback(this,'AI')" />
      </div>
    ` : '';

    return `
      <div class="group rounded-2xl p-2.5 transition-all cursor-pointer border ${isActive ? 'bg-brand-50/55 border-brand-200/80' : 'border-transparent hover:bg-slate-50/90 hover:border-slate-200/60'}" onclick="HeroesApp.openChat('${chat.id}')">
        <div class="flex items-start gap-2.5">
          <input type="checkbox" class="heroes-checkbox mt-0.5" ${isChecked ? 'checked' : ''} onclick="event.stopPropagation(); HeroesApp.toggleChatCheckbox('${chat.id}')" aria-label="Pilih ${escapeHtml(chat.title)}" />
          <div class="min-w-0 flex-1">
            <p class="text-[12.5px] font-semibold text-slate-900 truncate leading-snug group-hover:text-brand-600 transition-colors">${escapeHtml(chat.title)}</p>
            <p class="text-[11px] text-slate-400 truncate mt-0.5">${escapeHtml(chat.preview)}</p>
            ${previewImgHtml}
            <div class="mt-2.5 flex items-center justify-between">
              <div class="flex items-center">${avatarsHtml}</div>
              <span class="text-[10.5px] text-slate-400 font-medium">${escapeHtml(chat.timeAgo)}</span>
            </div>
          </div>
        </div>
      </div>
    `;
  }).join('');

  refreshIcons();
}

// ==========================================
// VIEW 1: HOME (1:1 Visual Clone of Screenshot)
// ==========================================
function renderHomeView() {
  const activeChat = activeChatId ? state.chats.find((c) => c.id === activeChatId) : null;
  const firstName = (state.settings.displayName || 'Nadia').split(' ')[0];
  const attachedChip = state.composerConfig.attachedAsset ? `
    <div class="inline-flex items-center gap-1.5 px-2.5 py-1 mb-2 rounded-full bg-brand-50 border border-brand-200 text-[11px] font-medium text-brand-700">
      <i data-lucide="image" class="w-3 h-3"></i>
      <span>Lampiran: ${escapeHtml(state.composerConfig.attachedAsset.label)}</span>
      <button type="button" onclick="HeroesApp.clearAttachment()" class="hover:text-rose-600 ml-0.5"><i data-lucide="x" class="w-3 h-3"></i></button>
    </div>
  ` : '';

  const centerHeroOrChat = activeChat ? `
    <div class="w-full max-w-[700px] mx-auto flex-1 flex flex-col justify-start py-2 animate-enter">
      <div class="flex items-center justify-between pb-3 mb-4 border-b border-slate-200/70">
        <div class="flex items-center gap-2.5">
          <button type="button" onclick="HeroesApp.backToWelcome()" class="p-1.5 rounded-xl bg-white border border-slate-200 text-slate-600 hover:text-brand-600 shadow-xs" title="Kembali ke Welcome">
            <i data-lucide="arrow-left" class="w-4 h-4"></i>
          </button>
          <div>
            <h2 class="font-display font-bold text-sm text-slate-900">${escapeHtml(activeChat.title)}</h2>
            <p class="text-[11px] text-slate-400">Model: ${escapeHtml(state.composerConfig.model)} · ${escapeHtml(activeChat.timeAgo)}</p>
          </div>
        </div>
        <button type="button" onclick="HeroesApp.navigate('studio')" class="px-3 py-1.5 rounded-xl bg-brand-50 text-brand-600 hover:bg-brand-100 text-xs font-semibold transition-colors">Buka di Studio</button>
      </div>
      <div id="chatMessagesStream" class="space-y-4 pb-6">
        ${activeChat.messages.map((m) => `
          <div class="flex ${m.role === 'user' ? 'justify-end' : 'justify-start'} gap-2.5">
            ${m.role === 'ai' ? `<div class="w-7 h-7 rounded-full bg-brand-600 text-white flex items-center justify-center shrink-0 mt-0.5 shadow-sm"><i data-lucide="sparkles" class="w-3.5 h-3.5"></i></div>` : ''}
            <div class="max-w-[82%] rounded-2xl px-4 py-3 text-[13px] leading-relaxed ${m.role === 'user' ? 'bg-[#1E1B4B] text-white rounded-br-md shadow-sm' : 'bg-white border border-slate-200/80 text-slate-700 rounded-bl-md shadow-xs'}">
              <p>${escapeHtml(m.text)}</p>
              ${m.image ? `<div class="mt-3 rounded-xl overflow-hidden border border-slate-100 aspect-[4/3] max-w-xs"><img src="${m.image}" alt="AI Visual" class="w-full h-full object-cover" onerror="HeroesApp.imgFallback(this,'AI')" /></div>` : ''}
            </div>
          </div>
        `).join('')}
      </div>
    </div>
  ` : `
    <div class="w-full max-w-[660px] mx-auto flex-1 flex flex-col items-center justify-center py-4 sm:py-6">
      <!-- Translucent Glowing 4-Point Star Emblem (Recolored to Indigo/Amber) -->
      <div class="animate-float-emblem mb-5 select-none">
        <svg width="104" height="104" viewBox="0 0 120 120" fill="none" xmlns="http://www.w3.org/2000/svg">
          <defs>
            <radialGradient id="emblemCore" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stop-color="#F59E0B" stop-opacity="0.95"/>
              <stop offset="42%" stop-color="#818CF8" stop-opacity="0.72"/>
              <stop offset="100%" stop-color="#4F46E5" stop-opacity="0.06"/>
            </radialGradient>
            <linearGradient id="petalV" x1="60" y1="6" x2="60" y2="114" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stop-color="#818CF8" stop-opacity="0.25"/>
              <stop offset="48%" stop-color="#4F46E5" stop-opacity="0.65"/>
              <stop offset="100%" stop-color="#F59E0B" stop-opacity="0.22"/>
            </linearGradient>
            <linearGradient id="petalH" x1="6" y1="60" x2="114" y2="60" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stop-color="#6366F1" stop-opacity="0.25"/>
              <stop offset="50%" stop-color="#F59E0B" stop-opacity="0.7"/>
              <stop offset="100%" stop-color="#4F46E5" stop-opacity="0.25"/>
            </linearGradient>
          </defs>
          <!-- Soft halo -->
          <circle cx="60" cy="60" r="34" fill="url(#emblemCore)" opacity="0.55"/>
          <!-- Diagonal translucent shards -->
          <path d="M60 18 C64 46, 74 56, 102 60 C74 64, 64 74, 60 102 C56 74, 46 64, 18 60 C46 56, 56 46, 60 18 Z" fill="url(#petalV)" opacity="0.55" transform="rotate(45 60 60)"/>
          <!-- Primary 4-point crystalline star -->
          <path d="M60 6 C63 45, 75 57, 114 60 C75 63, 63 75, 60 114 C57 75, 45 63, 6 60 C45 57, 57 45, 60 6 Z" fill="url(#petalH)" stroke="rgba(255,255,255,0.78)" stroke-width="1.2"/>
          <path d="M60 22 C62 49, 71 58, 98 60 C71 62, 62 71, 60 98 C58 71, 49 62, 22 60 C49 58, 58 49, 60 22 Z" fill="url(#emblemCore)"/>
          <circle cx="60" cy="60" r="4.5" fill="#FFFFFF" opacity="0.95"/>
        </svg>
      </div>

      <!-- Welcome Headline -->
      <h1 class="font-display font-bold text-[30px] sm:text-[36px] tracking-tight text-slate-900 text-center leading-tight animate-enter">
        Welcome, ${escapeHtml(firstName)}!
      </h1>
      <p class="text-[13.5px] text-slate-500 mt-1.5 text-center animate-enter stagger-1">
        How can I help you today?
      </p>

      <!-- 3 Quick Action Cards (1:1 Exact Layout from Screenshot) -->
      <div class="grid grid-cols-1 sm:grid-cols-3 gap-4 w-full mt-9">
        <button type="button" onclick="HeroesApp.quickAction('generate')" class="action-card animate-enter stagger-1 text-left bg-white rounded-[18px] p-4 border border-slate-200/75 shadow-[0_4px_20px_rgba(15,23,42,0.03)] flex flex-col justify-between min-h-[146px]">
          <div class="w-10 h-10 rounded-xl bg-gradient-to-br from-brand-100 via-indigo-50 to-accent-100 flex items-center justify-center shadow-inner">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none">
              <path d="M12 2.5L14.8 8.6L21.5 9.4L16.5 14L17.9 20.6L12 17.3L6.1 20.6L7.5 14L2.5 9.4L9.2 8.6L12 2.5Z" fill="url(#starCardGrad)" stroke="#4F46E5" stroke-opacity="0.35" stroke-width="1.2"/>
              <defs><linearGradient id="starCardGrad" x1="3" y1="3" x2="21" y2="21"><stop stop-color="#818CF8"/><stop offset="1" stop-color="#F59E0B"/></linearGradient></defs>
            </svg>
          </div>
          <div class="mt-5">
            <p class="font-display font-semibold text-[13.5px] text-slate-900">Generate visual</p>
            <p class="text-[11.5px] text-slate-500 mt-1 leading-relaxed">Create images from text prompts instantly</p>
          </div>
        </button>

        <button type="button" onclick="HeroesApp.quickAction('improve')" class="action-card animate-enter stagger-2 text-left bg-white rounded-[18px] p-4 border border-slate-200/75 shadow-[0_4px_20px_rgba(15,23,42,0.03)] flex flex-col justify-between min-h-[146px]">
          <div class="w-10 h-10 rounded-xl bg-gradient-to-br from-violet-100 via-brand-50 to-amber-100 flex items-center justify-center shadow-inner">
            <svg width="21" height="21" viewBox="0 0 24 24" fill="none">
              <path d="M16.5 3.5L20.5 7.5L8.5 19.5L3.5 20.5L4.5 15.5L16.5 3.5Z" fill="url(#penCardGrad)" stroke="#6366F1" stroke-opacity="0.4" stroke-width="1.2"/>
              <defs><linearGradient id="penCardGrad" x1="4" y1="4" x2="20" y2="20"><stop stop-color="#A5B4FC"/><stop offset="1" stop-color="#FBBF24"/></linearGradient></defs>
            </svg>
          </div>
          <div class="mt-5">
            <p class="font-display font-semibold text-[13.5px] text-slate-900">Improve prompt</p>
            <p class="text-[11.5px] text-slate-500 mt-1 leading-relaxed">Enhance your prompt automatically</p>
          </div>
        </button>

        <button type="button" onclick="HeroesApp.quickAction('styles')" class="action-card animate-enter stagger-3 text-left bg-white rounded-[18px] p-4 border border-slate-200/75 shadow-[0_4px_20px_rgba(15,23,42,0.03)] flex flex-col justify-between min-h-[146px]">
          <div class="w-10 h-10 rounded-xl bg-gradient-to-br from-indigo-100 via-purple-50 to-accent-100 flex items-center justify-center shadow-inner">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none">
              <path d="M12 3C7 3 3 6.8 3 11.5C3 16.2 6.8 20 11.5 20H13C14.1 20 15 19.1 15 18C15 17.5 14.8 17 14.5 16.7C14.2 16.3 14 15.9 14 15.4C14 14.3 14.9 13.4 16 13.4H17.5C19.9 13.4 21 11.7 21 9.8C21 6 17 3 12 3Z" fill="url(#palCardGrad)" stroke="#4F46E5" stroke-opacity="0.35" stroke-width="1.2"/>
              <circle cx="8" cy="10" r="1.3" fill="#4F46E5"/><circle cx="11.5" cy="7.5" r="1.3" fill="#F59E0B"/><circle cx="15.5" cy="8.5" r="1.3" fill="#8B5CF6"/>
              <defs><linearGradient id="palCardGrad" x1="3" y1="3" x2="21" y2="20"><stop stop-color="#C7D2FE"/><stop offset="1" stop-color="#FDE68A"/></linearGradient></defs>
            </svg>
          </div>
          <div class="mt-5">
            <p class="font-display font-semibold text-[13.5px] text-slate-900">Explore styles</p>
            <p class="text-[11.5px] text-slate-500 mt-1 leading-relaxed">Apply curated visual aesthetics and styles</p>
          </div>
        </button>
      </div>
    </div>
  `;

  return `
    <div class="min-h-full flex flex-col justify-between">
      ${centerHeroOrChat}

      <!-- Bottom AI Prompt Composer Box (1:1 Exact Proportions from Screenshot) -->
      <div class="w-full max-w-[700px] mx-auto pt-4 pb-1 shrink-0 relative">
        <!-- Composer Settings Popover -->
        <div id="composerSettingsPopover" class="hidden absolute bottom-[108px] left-24 w-64 bg-white rounded-2xl shadow-xl border border-slate-200 p-3.5 z-40 animate-scale">
          <p class="text-[11px] font-bold text-slate-800 mb-2">Pengaturan Model & Rasio</p>
          <label class="block text-[11px] text-slate-500 mb-1">Model AI</label>
          <select onchange="HeroesApp.setComposerConfig('model', this.value)" class="w-full px-2.5 py-1.5 text-xs rounded-xl border border-slate-200 mb-2.5 focus:outline-none focus:border-brand-500">
            <option ${state.composerConfig.model === 'Heroes v4.2 Ultra' ? 'selected' : ''}>Heroes v4.2 Ultra</option>
            <option ${state.composerConfig.model === 'Heroes v4.0 Fast' ? 'selected' : ''}>Heroes v4.0 Fast</option>
            <option ${state.composerConfig.model === 'Heroes Editorial Pro' ? 'selected' : ''}>Heroes Editorial Pro</option>
          </select>
          <label class="block text-[11px] text-slate-500 mb-1">Rasio Aspek</label>
          <div class="grid grid-cols-3 gap-1.5">
            ${['1:1', '4:3', '16:9'].map((r) => `
              <button type="button" onclick="HeroesApp.setComposerConfig('ratio', '${r}')" class="py-1 rounded-lg text-xs font-medium border ${state.composerConfig.ratio === r ? 'bg-brand-600 text-white border-brand-600' : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'}">${r}</button>
            `).join('')}
          </div>
        </div>

        <!-- Composer Options Popover -->
        <div id="composerOptionsPopover" class="hidden absolute bottom-[108px] left-48 w-60 bg-white rounded-2xl shadow-xl border border-slate-200 p-3.5 z-40 animate-scale">
          <p class="text-[11px] font-bold text-slate-800 mb-2">Gaya Estetika</p>
          <div class="space-y-1">
            ${['Editorial Indigo', 'Iridescent 3D Glass', 'Golden Hour Arch', 'Futuristic Portrait'].map((st) => `
              <button type="button" onclick="HeroesApp.setComposerConfig('style', '${st}')" class="w-full px-2.5 py-1.5 rounded-lg text-left text-xs flex items-center justify-between ${state.composerConfig.style === st ? 'bg-brand-50 text-brand-700 font-semibold' : 'text-slate-600 hover:bg-slate-50'}">
                <span>${st}</span>
                ${state.composerConfig.style === st ? '<i data-lucide="check" class="w-3.5 h-3.5"></i>' : ''}
              </button>
            `).join('')}
          </div>
        </div>

        <form onsubmit="HeroesApp.sendHomePrompt(event)" class="bg-white/95 rounded-[20px] border border-slate-200/90 shadow-[0_6px_30px_rgba(15,23,42,0.05)] p-3.5 transition-all focus-within:border-brand-400 focus-within:ring-4 focus-within:ring-brand-500/10">
          ${attachedChip}
          <div class="flex items-center gap-2.5 px-1 pb-3">
            <i data-lucide="sparkles" class="w-4 h-4 text-brand-500 shrink-0"></i>
            <input id="homePromptInput" type="text" aria-label="Prompt demo" placeholder="Coba tulis prompt visual..." autocomplete="off" class="w-full text-[13px] text-slate-800 placeholder:text-slate-400 bg-transparent focus:outline-none" />
          </div>

          <div class="flex items-center justify-between gap-2 pt-1">
            <div class="flex items-center gap-2 flex-wrap">
              <button type="button" onclick="HeroesApp.cycleAttachment()" class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#F8FAFC] hover:bg-brand-50 hover:text-brand-600 border border-slate-200/80 text-[12px] font-medium text-slate-600 transition-colors">
                <i data-lucide="paperclip" class="w-3.5 h-3.5"></i>
                <span>Attach</span>
              </button>
              <button type="button" onclick="HeroesApp.toggleDropdown('composerSettingsPopover')" class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#F8FAFC] hover:bg-brand-50 hover:text-brand-600 border border-slate-200/80 text-[12px] font-medium text-slate-600 transition-colors">
                <i data-lucide="settings" class="w-3.5 h-3.5"></i>
                <span>Settings</span>
              </button>
              <button type="button" onclick="HeroesApp.toggleDropdown('composerOptionsPopover')" class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#F8FAFC] hover:bg-brand-50 hover:text-brand-600 border border-slate-200/80 text-[12px] font-medium text-slate-600 transition-colors">
                <i data-lucide="sliders-horizontal" class="w-3.5 h-3.5"></i>
                <span>Options</span>
              </button>
            </div>

            <div class="flex items-center gap-2 shrink-0">
              <button type="button" onclick="HeroesApp.simulateVoiceInput()" class="has-tooltip w-9 h-9 rounded-full bg-[#F4F5F9] hover:bg-brand-50 text-slate-600 hover:text-brand-600 flex items-center justify-center transition-colors" data-tooltip="Input Suara" aria-label="Input suara">
                <i data-lucide="mic" class="w-4 h-4"></i>
              </button>
              <button type="submit" class="btn-obsidian w-9 h-9 rounded-full text-white flex items-center justify-center" aria-label="Kirim prompt">
                <i data-lucide="arrow-up" class="w-4 h-4"></i>
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  `;
}

// ==========================================
// REUSABLE INTERACTIVE TABLE RENDERER
// ==========================================
function renderInteractiveTable(config) {
  const ts = getTableState(config.key);
  const allItems = config.items;

  // Filter
  let filtered = allItems.filter((item) => {
    const matchesSearch = !ts.search || config.searchFields.some((f) => String(item[f] || '').toLowerCase().includes(ts.search.toLowerCase()));
    const matchesFilter = ts.filter === 'ALL' || item[config.filterField] === ts.filter;
    const matchesChart = !ts.chartFilter || String(item[config.chartFilterField] || '').toLowerCase() === String(ts.chartFilter).toLowerCase();
    return matchesSearch && matchesFilter && matchesChart;
  });

  // Sort
  filtered.sort((a, b) => {
    const va = a[ts.sortBy];
    const vb = b[ts.sortBy];
    let cmp = 0;
    if (typeof va === 'number' && typeof vb === 'number') cmp = va - vb;
    else cmp = String(va || '').localeCompare(String(vb || ''));
    return ts.sortDir === 'asc' ? cmp : -cmp;
  });

  // Pagination
  const total = filtered.length;
  const totalPages = Math.max(1, Math.ceil(total / ts.pageSize));
  if (ts.page > totalPages) ts.page = totalPages;
  const startIdx = (ts.page - 1) * ts.pageSize;
  const pageItems = filtered.slice(startIdx, startIdx + ts.pageSize);
  const allPageSelected = pageItems.length > 0 && pageItems.every((it) => ts.selected.has(it.id));

  const filterOptions = ['ALL', ...Array.from(new Set(allItems.map((i) => i[config.filterField]).filter(Boolean)))];

  const bulkBarHtml = ts.selected.size > 0 ? `
    <div class="mb-3 px-4 py-2.5 rounded-xl bg-brand-50 border border-brand-200 flex flex-wrap items-center justify-between gap-2 animate-scale">
      <div class="flex items-center gap-2 text-xs font-semibold text-brand-800">
        <i data-lucide="check-square" class="w-4 h-4 text-brand-600"></i>
        <span>${ts.selected.size} baris terpilih</span>
      </div>
      <div class="flex items-center gap-2">
        <button type="button" onclick="HeroesApp.bulkCycleStatus('${config.key}')" class="px-3 py-1.5 rounded-lg bg-white border border-brand-200 text-brand-700 hover:bg-brand-100 text-xs font-semibold transition-colors">Ubah Status Masal</button>
        <button type="button" onclick="HeroesApp.confirmBulkDelete('${config.key}')" class="px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold transition-colors">Hapus Terpilih</button>
        <button type="button" onclick="HeroesApp.clearTableSelection('${config.key}')" class="px-2.5 py-1.5 rounded-lg text-slate-500 hover:text-slate-800 text-xs font-medium">Batal</button>
      </div>
    </div>
  ` : '';

  const chartFilterBanner = ts.chartFilter ? `
    <div class="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-accent-50 border border-accent-200 text-accent-700 text-xs font-semibold">
      <i data-lucide="filter" class="w-3 h-3"></i>
      <span>Filter Grafik: ${escapeHtml(ts.chartFilter)}</span>
      <button type="button" onclick="HeroesApp.clearChartFilter('${config.key}')" class="ml-1 hover:text-rose-600"><i data-lucide="x" class="w-3 h-3"></i></button>
    </div>
  ` : '';

  const rowsHtml = pageItems.length === 0 ? `
    <tr>
      <td colspan="${config.columns.length + 2}" class="py-12 text-center">
        <div class="inline-flex flex-col items-center">
          <div class="w-12 h-12 rounded-2xl bg-slate-100 text-slate-400 flex items-center justify-center mb-2.5">
            <i data-lucide="search-x" class="w-6 h-6"></i>
          </div>
          <p class="text-sm font-semibold text-slate-800">Tidak ada data ditemukan</p>
          <p class="text-xs text-slate-500 mt-1">Coba ubah kata kunci pencarian atau reset filter aktif.</p>
          <button type="button" onclick="HeroesApp.resetTableFilters('${config.key}')" class="mt-3 px-3.5 py-1.5 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-xs font-semibold transition-colors">Reset Filter</button>
        </div>
      </td>
    </tr>
  ` : pageItems.map((item) => {
    const checked = ts.selected.has(item.id);
    return `
      <tr class="border-b border-slate-100 hover:bg-brand-50/30 transition-colors ${checked ? 'bg-brand-50/40' : ''}">
        <td class="py-3 pl-4 pr-2 w-10">
          <input type="checkbox" class="heroes-checkbox" ${checked ? 'checked' : ''} onchange="HeroesApp.toggleRowSelect('${config.key}', '${escapeHtml(item.id)}')" aria-label="Pilih baris" />
        </td>
        ${config.columns.map((col) => `<td class="py-3 px-3 text-xs text-slate-700 whitespace-nowrap">${col.render(item)}</td>`).join('')}
        <td class="py-3 pl-2 pr-4 text-right whitespace-nowrap">
          <div class="inline-flex items-center gap-1">
            <button type="button" onclick="HeroesApp.openDetailDrawer('${config.key}', '${escapeHtml(item.id)}')" class="has-tooltip p-1.5 rounded-lg text-slate-400 hover:text-brand-600 hover:bg-brand-50 transition-colors" data-tooltip="Lihat Detail" aria-label="Lihat detail">
              <i data-lucide="eye" class="w-3.5 h-3.5"></i>
            </button>
            <button type="button" onclick="HeroesApp.openCrudModal('${config.key}', '${escapeHtml(item.id)}')" class="has-tooltip p-1.5 rounded-lg text-slate-400 hover:text-amber-600 hover:bg-amber-50 transition-colors" data-tooltip="Edit Data" aria-label="Edit">
              <i data-lucide="pencil" class="w-3.5 h-3.5"></i>
            </button>
            <button type="button" onclick="HeroesApp.confirmDeleteRow('${config.key}', '${escapeHtml(item.id)}')" class="has-tooltip p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors" data-tooltip="Hapus Data" aria-label="Hapus">
              <i data-lucide="trash-2" class="w-3.5 h-3.5"></i>
            </button>
          </div>
        </td>
      </tr>
    `;
  }).join('');

  // Page buttons
  let pageBtns = '';
  for (let p = 1; p <= totalPages; p++) {
    pageBtns += `<button type="button" onclick="HeroesApp.setTablePage('${config.key}', ${p})" class="w-7 h-7 rounded-lg text-xs font-semibold transition-colors ${p === ts.page ? 'bg-brand-600 text-white shadow-xs' : 'text-slate-600 hover:bg-slate-100'}">${p}</button>`;
  }

  return `
    <section class="bg-white rounded-[20px] border border-slate-200/80 shadow-[0_4px_20px_rgba(15,23,42,0.03)] p-4 sm:p-5 animate-enter">
      <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
        <div>
          <h3 class="font-display font-bold text-[15px] text-slate-900">${escapeHtml(config.title)}</h3>
          <p class="text-xs text-slate-500 mt-0.5">${escapeHtml(config.subtitle)}</p>
        </div>
        <div class="flex items-center gap-2 flex-wrap">
          ${chartFilterBanner}
          <button type="button" onclick="HeroesApp.openCrudModal('${config.key}', null)" class="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-xs font-semibold shadow-sm transition-colors">
            <i data-lucide="plus" class="w-3.5 h-3.5"></i>
            <span>${escapeHtml(config.addLabel)}</span>
          </button>
        </div>
      </div>

      <!-- Controls Bar: Search, Filter, Rows per page -->
      <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 mb-3.5">
        <div class="flex items-center gap-2 flex-1 flex-wrap">
          <div class="relative flex-1 min-w-[180px] max-w-xs">
            <i data-lucide="search" class="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"></i>
            <input type="text" value="${escapeHtml(ts.search)}" placeholder="Cari di tabel..." oninput="HeroesApp.setTableSearch('${config.key}', this.value)" class="w-full pl-8 pr-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:bg-white focus:border-brand-500" />
          </div>
          <select onchange="HeroesApp.setTableFilter('${config.key}', this.value)" class="px-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-xl text-slate-700 focus:outline-none focus:border-brand-500">
            ${filterOptions.map((opt) => `<option value="${escapeHtml(opt)}" ${ts.filter === opt ? 'selected' : ''}>${opt === 'ALL' ? 'Semua Status/Kategori' : escapeHtml(opt)}</option>`).join('')}
          </select>
        </div>
        <div class="flex items-center gap-2 text-xs text-slate-500">
          <span>Baris:</span>
          <select onchange="HeroesApp.setTablePageSize('${config.key}', this.value)" class="px-2 py-1 text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-700 focus:outline-none">
            ${[5, 10, 20].map((sz) => `<option value="${sz}" ${ts.pageSize === sz ? 'selected' : ''}>${sz}</option>`).join('')}
          </select>
        </div>
      </div>

      ${bulkBarHtml}

      <!-- Responsive Horizontal Scroll Table -->
      <div class="overflow-x-auto rounded-xl border border-slate-100">
        <table class="w-full text-left border-collapse">
          <thead>
            <tr class="bg-slate-50/90 border-b border-slate-200/80 text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
              <th class="py-2.5 pl-4 pr-2 w-10">
                <input type="checkbox" class="heroes-checkbox" ${allPageSelected ? 'checked' : ''} onchange="HeroesApp.toggleSelectAllPage('${config.key}', this.checked)" aria-label="Pilih semua baris" />
              </th>
              ${config.columns.map((col) => {
                const isSorted = ts.sortBy === col.key;
                const sortIcon = isSorted ? (ts.sortDir === 'asc' ? 'arrow-up' : 'arrow-down') : 'chevrons-up-down';
                return `
                  <th class="py-2.5 px-3 whitespace-nowrap ${col.sortable ? 'cursor-pointer hover:text-brand-600 select-none' : ''}" ${col.sortable ? `onclick="HeroesApp.toggleTableSort('${config.key}', '${col.key}')"` : ''}>
                    <div class="inline-flex items-center gap-1">
                      <span>${escapeHtml(col.label)}</span>
                      ${col.sortable ? `<i data-lucide="${sortIcon}" class="w-3 h-3 ${isSorted ? 'text-brand-600' : 'text-slate-300'}"></i>` : ''}
                    </div>
                  </th>
                `;
              }).join('')}
              <th class="py-2.5 pl-2 pr-4 text-right">Aksi</th>
            </tr>
          </thead>
          <tbody class="bg-white divide-y divide-slate-100">${rowsHtml}</tbody>
        </table>
      </div>

      <!-- Pagination Footer -->
      <div class="mt-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-slate-500">
        <p>Menampilkan <span class="font-semibold text-slate-800">${total === 0 ? 0 : startIdx + 1}–${Math.min(startIdx + ts.pageSize, total)}</span> dari <span class="font-semibold text-slate-800">${total}</span> data</p>
        <div class="flex items-center gap-1">
          <button type="button" onclick="HeroesApp.setTablePage('${config.key}', ${Math.max(1, ts.page - 1)})" ${ts.page <= 1 ? 'disabled' : ''} class="px-2.5 py-1 rounded-lg border border-slate-200 text-xs font-medium hover:bg-slate-50 disabled:opacity-40">Prev</button>
          ${pageBtns}
          <button type="button" onclick="HeroesApp.setTablePage('${config.key}', ${Math.min(totalPages, ts.page + 1)})" ${ts.page >= totalPages ? 'disabled' : ''} class="px-2.5 py-1 rounded-lg border border-slate-200 text-xs font-medium hover:bg-slate-50 disabled:opacity-40">Next</button>
        </div>
      </div>
    </section>
  `;
}

// Reusable KPI Grid Renderer
function renderKpiCards(cards) {
  return `
    <div class="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3.5 mb-5">
      ${cards.map((c, idx) => `
        <div class="bg-white rounded-[18px] p-4 border border-slate-200/80 shadow-[0_4px_18px_rgba(15,23,42,0.03)] animate-enter stagger-${idx + 1}">
          <div class="flex items-center justify-between">
            <span class="text-xs font-medium text-slate-500">${escapeHtml(c.label)}</span>
            <div class="w-8 h-8 rounded-xl ${c.bg} ${c.color} flex items-center justify-center">
              <i data-lucide="${c.icon}" class="w-4 h-4"></i>
            </div>
          </div>
          <div class="mt-2.5 flex items-baseline justify-between gap-2">
            <span class="font-display text-2xl font-extrabold text-slate-900" data-countup="${c.value}" data-suffix="${escapeHtml(c.suffix || '')}" data-decimals="${c.decimals || 0}">0</span>
            <span class="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full text-[10.5px] font-semibold ${c.deltaPositive ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-700'}">${escapeHtml(c.delta)}</span>
          </div>
        </div>
      `).join('')}
    </div>
  `;
}

// Reusable Chart Card Header
function renderChartCard(id, title, subtitle, showTimeframe = true) {
  return `
    <div class="bg-white rounded-[20px] border border-slate-200/80 shadow-[0_4px_20px_rgba(15,23,42,0.03)] p-4 sm:p-5 mb-5 animate-enter">
      <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4">
        <div>
          <h3 class="font-display font-bold text-[15px] text-slate-900">${escapeHtml(title)}</h3>
          <p class="text-xs text-slate-500 mt-0.5">${escapeHtml(subtitle)} · <span class="text-brand-600 font-medium">Klik grafik untuk filter tabel</span></p>
        </div>
        ${showTimeframe ? `
          <div class="inline-flex items-center bg-slate-100 p-1 rounded-xl self-start">
            ${[{k:'7d',l:'7 Hari'},{k:'30d',l:'30 Hari'},{k:'1y',l:'1 Tahun'}].map((tf) => `
              <button type="button" onclick="HeroesApp.setTimeframe('${tf.k}')" class="px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-all ${timeframeState === tf.k ? 'bg-white text-brand-600 shadow-xs' : 'text-slate-500 hover:text-slate-800'}">${tf.l}</button>
            `).join('')}
          </div>
        ` : ''}
      </div>
      <div class="relative h-64 w-full">
        <canvas id="${id}"></canvas>
      </div>
    </div>
  `;
}

// ==========================================
// ENTITY CONFIGURATIONS FOR CRUD & TABLES
// ==========================================
function getEntityConfig(key) {
  const configs = {
    studioProjects: {
      key: 'studioProjects',
      title: 'Daftar Proyek Visual Studio',
      subtitle: 'Kelola seluruh hasil generasi AI, status publikasi, dan kredit render',
      addLabel: 'Proyek Baru',
      items: state.studioProjects,
      searchFields: ['id', 'title', 'category', 'author', 'model'],
      filterField: 'status',
      chartFilterField: 'category',
      statusCycle: ['Draft', 'In Review', 'Published'],
      columns: [
        { key: 'title', label: 'Proyek Visual', sortable: true, render: (i) => `
          <div class="flex items-center gap-2.5">
            <img src="${i.image}" alt="${escapeHtml(i.title)}" class="w-9 h-7 rounded-lg object-cover border border-slate-200 shrink-0" onerror="HeroesApp.imgFallback(this,'ST')" />
            <div><p class="font-semibold text-slate-900">${escapeHtml(i.title)}</p><p class="text-[10.5px] text-slate-400">${escapeHtml(i.id)} · ${escapeHtml(i.model)}</p></div>
          </div>` },
        { key: 'category', label: 'Kategori', sortable: true, render: (i) => `<span class="px-2 py-0.5 rounded-lg bg-slate-100 text-slate-700 font-medium text-[11px]">${escapeHtml(i.category)}</span>` },
        { key: 'score', label: 'Skor Kualitas', sortable: true, render: (i) => `<span class="font-semibold text-brand-600">${i.score}/100</span>` },
        { key: 'credits', label: 'Kredit', sortable: true, render: (i) => `<span>${i.credits} cr</span>` },
        { key: 'status', label: 'Status', sortable: true, render: (i) => `<button type="button" onclick="HeroesApp.quickCycleStatus('studioProjects','${escapeHtml(i.id)}')" class="px-2.5 py-0.5 rounded-full border text-[11px] font-semibold cursor-pointer hover:opacity-80 ${statusBadgeClass(i.status)}">${escapeHtml(i.status)}</button>` },
        { key: 'date', label: 'Tanggal', sortable: true, render: (i) => `<span class="text-slate-500">${escapeHtml(i.date)}</span>` },
      ],
      fields: [
        { name: 'title', label: 'Judul Proyek', type: 'text', required: true },
        { name: 'category', label: 'Kategori', type: 'select', options: ['Portrait', '3D Render', 'Architecture'], required: true },
        { name: 'model', label: 'Model AI', type: 'select', options: ['Heroes v4.2', 'Heroes v4.0', 'Heroes Editorial'], required: true },
        { name: 'status', label: 'Status', type: 'select', options: ['Draft', 'In Review', 'Published'], required: true },
        { name: 'score', label: 'Skor Kualitas (1-100)', type: 'number', min: 1, max: 100, required: true },
        { name: 'credits', label: 'Kredit Render', type: 'number', min: 1, max: 100, required: true },
        { name: 'image', label: 'Aset Gambar', type: 'asset', required: true },
        { name: 'prompt', label: 'Prompt Visual', type: 'textarea', required: false },
      ]
    },
    communityPosts: {
      key: 'communityPosts',
      title: 'Karya Komunitas Heroes',
      subtitle: 'Kurasi kiriman kreator, jumlah suka, dan status kurasi galeri',
      addLabel: 'Publikasi Karya',
      items: state.communityPosts,
      searchFields: ['id', 'title', 'creator', 'category'],
      filterField: 'status',
      chartFilterField: 'category',
      statusCycle: ['Pending', 'Approved', 'Featured'],
      columns: [
        { key: 'title', label: 'Karya', sortable: true, render: (i) => `
          <div class="flex items-center gap-2.5">
            <img src="${i.image}" alt="${escapeHtml(i.title)}" class="w-9 h-7 rounded-lg object-cover border border-slate-200 shrink-0" onerror="HeroesApp.imgFallback(this,'CM')" />
            <div><p class="font-semibold text-slate-900">${escapeHtml(i.title)}</p><p class="text-[10.5px] text-slate-400">oleh ${escapeHtml(i.creator)}</p></div>
          </div>` },
        { key: 'category', label: 'Kategori', sortable: true, render: (i) => `<span class="px-2 py-0.5 rounded-lg bg-slate-100 text-slate-700 font-medium text-[11px]">${escapeHtml(i.category)}</span>` },
        { key: 'likes', label: 'Suka', sortable: true, render: (i) => `<button type="button" onclick="HeroesApp.toggleLikePost('${escapeHtml(i.id)}')" class="inline-flex items-center gap-1 font-semibold ${i.liked ? 'text-rose-600' : 'text-slate-600 hover:text-rose-600'}"><i data-lucide="heart" class="w-3.5 h-3.5 ${i.liked ? 'fill-rose-500' : ''}"></i>${i.likes}</button>` },
        { key: 'views', label: 'Tayangan', sortable: true, render: (i) => `<span>${Number(i.views).toLocaleString('id-ID')}</span>` },
        { key: 'status', label: 'Kurasi', sortable: true, render: (i) => `<button type="button" onclick="HeroesApp.quickCycleStatus('communityPosts','${escapeHtml(i.id)}')" class="px-2.5 py-0.5 rounded-full border text-[11px] font-semibold ${statusBadgeClass(i.status)}">${escapeHtml(i.status)}</button>` },
      ],
      fields: [
        { name: 'title', label: 'Judul Karya', type: 'text', required: true },
        { name: 'creator', label: 'Nama Kreator', type: 'text', required: true },
        { name: 'category', label: 'Kategori', type: 'select', options: ['Portrait', '3D Art', 'Architecture'], required: true },
        { name: 'likes', label: 'Jumlah Suka', type: 'number', min: 0, max: 99999, required: true },
        { name: 'views', label: 'Tayangan', type: 'number', min: 0, max: 999999, required: true },
        { name: 'status', label: 'Status Kurasi', type: 'select', options: ['Pending', 'Approved', 'Featured'], required: true },
        { name: 'image', label: 'Thumbnail Karya', type: 'asset', required: true },
      ]
    },
    collections: {
      key: 'collections',
      title: 'Manajemen Koleksi & Folder',
      subtitle: 'Kelompokkan aset visual berdasarkan kampanye, visibilitas, dan pemilik',
      addLabel: 'Koleksi Baru',
      items: state.collections,
      searchFields: ['id', 'title', 'category', 'owner'],
      filterField: 'status',
      chartFilterField: 'category',
      statusCycle: ['Review', 'Active', 'Archived'],
      columns: [
        { key: 'title', label: 'Koleksi', sortable: true, render: (i) => `
          <div class="flex items-center gap-2.5">
            <img src="${i.image}" alt="${escapeHtml(i.title)}" class="w-9 h-7 rounded-lg object-cover border border-slate-200 shrink-0" onerror="HeroesApp.imgFallback(this,'CL')" />
            <div><p class="font-semibold text-slate-900">${escapeHtml(i.title)}</p><p class="text-[10.5px] text-slate-400">${escapeHtml(i.owner)}</p></div>
          </div>` },
        { key: 'category', label: 'Kategori', sortable: true, render: (i) => `<span class="px-2 py-0.5 rounded-lg bg-slate-100 text-slate-700 font-medium text-[11px]">${escapeHtml(i.category)}</span>` },
        { key: 'itemCount', label: 'Total Aset', sortable: true, render: (i) => `<span class="font-semibold text-slate-900">${i.itemCount} item</span>` },
        { key: 'visibility', label: 'Akses', sortable: true, render: (i) => `<span class="text-slate-600">${escapeHtml(i.visibility)}</span>` },
        { key: 'status', label: 'Status', sortable: true, render: (i) => `<button type="button" onclick="HeroesApp.quickCycleStatus('collections','${escapeHtml(i.id)}')" class="px-2.5 py-0.5 rounded-full border text-[11px] font-semibold ${statusBadgeClass(i.status)}">${escapeHtml(i.status)}</button>` },
      ],
      fields: [
        { name: 'title', label: 'Nama Koleksi', type: 'text', required: true },
        { name: 'category', label: 'Kategori', type: 'select', options: ['Marketing', '3D Assets', 'Architecture', 'Portrait', 'Product'], required: true },
        { name: 'itemCount', label: 'Jumlah Item', type: 'number', min: 0, max: 1000, required: true },
        { name: 'visibility', label: 'Visibilitas', type: 'select', options: ['Public', 'Team', 'Private'], required: true },
        { name: 'owner', label: 'Pemilik', type: 'text', required: true },
        { name: 'status', label: 'Status', type: 'select', options: ['Active', 'Review', 'Archived'], required: true },
        { name: 'image', label: 'Sampul Koleksi', type: 'asset', required: true },
      ]
    },
    libraryAssets: {
      key: 'libraryAssets',
      title: 'Pustaka Media & Aset HD',
      subtitle: 'Seluruh file gambar dan hasil render resolusi tinggi yang tersimpan',
      addLabel: 'Unggah Aset',
      items: state.libraryAssets,
      searchFields: ['id', 'title', 'category', 'resolution'],
      filterField: 'status',
      chartFilterField: 'category',
      statusCycle: ['Processing', 'Ready', 'Archived'],
      columns: [
        { key: 'title', label: 'Nama File', sortable: true, render: (i) => `
          <div class="flex items-center gap-2.5">
            <img src="${i.image}" alt="${escapeHtml(i.title)}" class="w-9 h-7 rounded-lg object-cover border border-slate-200 shrink-0" onerror="HeroesApp.imgFallback(this,'LB')" />
            <span class="font-semibold text-slate-900">${escapeHtml(i.title)}</span>
          </div>` },
        { key: 'category', label: 'Tipe', sortable: true, render: (i) => `<span class="px-2 py-0.5 rounded-lg bg-slate-100 text-slate-700 text-[11px] font-medium">${escapeHtml(i.category)}</span>` },
        { key: 'resolution', label: 'Resolusi', sortable: true, render: (i) => `<span class="font-mono text-[11px] text-slate-600">${escapeHtml(i.resolution)}</span>` },
        { key: 'sizeMB', label: 'Ukuran', sortable: true, render: (i) => `<span>${i.sizeMB} MB</span>` },
        { key: 'status', label: 'Status', sortable: true, render: (i) => `<button type="button" onclick="HeroesApp.quickCycleStatus('libraryAssets','${escapeHtml(i.id)}')" class="px-2.5 py-0.5 rounded-full border text-[11px] font-semibold ${statusBadgeClass(i.status)}">${escapeHtml(i.status)}</button>` },
      ],
      fields: [
        { name: 'title', label: 'Nama File Aset', type: 'text', required: true },
        { name: 'category', label: 'Kategori', type: 'select', options: ['Portrait', '3D Render', 'Architecture', 'Avatar'], required: true },
        { name: 'resolution', label: 'Resolusi', type: 'select', options: ['3840x2880', '4096x3072', '2560x1920', '1024x1024'], required: true },
        { name: 'sizeMB', label: 'Ukuran (MB)', type: 'number', min: 0.1, max: 500, step: 0.1, required: true },
        { name: 'status', label: 'Status', type: 'select', options: ['Ready', 'Processing', 'Archived'], required: true },
        { name: 'image', label: 'Preview Gambar', type: 'asset', required: true },
      ]
    },
    notifications: {
      key: 'notifications',
      title: 'Log Notifikasi Workspace',
      subtitle: 'Tandai dibaca, tambah pengumuman internal, atau hapus notifikasi masal',
      addLabel: 'Buat Pengumuman',
      items: state.notifications,
      searchFields: ['id', 'title', 'message', 'category'],
      filterField: 'status',
      chartFilterField: 'category',
      statusCycle: ['Unread', 'Read'],
      columns: [
        { key: 'title', label: 'Notifikasi', sortable: true, render: (i) => `
          <div><p class="font-semibold text-slate-900">${escapeHtml(i.title)}</p><p class="text-[11px] text-slate-500 max-w-xs truncate">${escapeHtml(i.message)}</p></div>` },
        { key: 'category', label: 'Kategori', sortable: true, render: (i) => `<span class="px-2 py-0.5 rounded-lg bg-slate-100 text-slate-700 text-[11px] font-medium">${escapeHtml(i.category)}</span>` },
        { key: 'time', label: 'Waktu', sortable: false, render: (i) => `<span class="text-slate-500">${escapeHtml(i.time)}</span>` },
        { key: 'status', label: 'Status', sortable: true, render: (i) => `<button type="button" onclick="HeroesApp.quickCycleStatus('notifications','${escapeHtml(i.id)}')" class="px-2.5 py-0.5 rounded-full border text-[11px] font-semibold ${statusBadgeClass(i.status)}">${escapeHtml(i.status)}</button>` },
      ],
      fields: [
        { name: 'title', label: 'Judul Notifikasi', type: 'text', required: true },
        { name: 'message', label: 'Pesan', type: 'textarea', required: true },
        { name: 'category', label: 'Kategori', type: 'select', options: ['Studio', 'Team', 'Community', 'AI Tools', 'Collections', 'System'], required: true },
        { name: 'status', label: 'Status', type: 'select', options: ['Unread', 'Read'], required: true },
      ]
    },
    teamMembers: {
      key: 'teamMembers',
      title: 'Anggota Tim & Hak Akses',
      subtitle: 'Kelola kolaborator workspace Heroes Anda',
      addLabel: 'Undang Anggota',
      items: state.teamMembers,
      searchFields: ['name', 'email', 'role'],
      filterField: 'status',
      chartFilterField: 'role',
      statusCycle: ['Pending', 'Active'],
      columns: [
        { key: 'name', label: 'Anggota', sortable: true, render: (i) => `
          <div class="flex items-center gap-2.5">
            <img src="${i.avatar}" alt="${escapeHtml(i.name)}" class="w-8 h-8 rounded-full object-cover border border-slate-200 shrink-0" onerror="HeroesApp.imgFallback(this,'TM')" />
            <div><p class="font-semibold text-slate-900">${escapeHtml(i.name)}</p><p class="text-[10.5px] text-slate-400">${escapeHtml(i.email)}</p></div>
          </div>` },
        { key: 'role', label: 'Peran', sortable: true, render: (i) => `<span class="px-2 py-0.5 rounded-lg bg-brand-50 text-brand-700 text-[11px] font-semibold">${escapeHtml(i.role)}</span>` },
        { key: 'projects', label: 'Proyek', sortable: true, render: (i) => `<span class="font-semibold">${i.projects}</span>` },
        { key: 'status', label: 'Status', sortable: true, render: (i) => `<button type="button" onclick="HeroesApp.quickCycleStatus('teamMembers','${escapeHtml(i.id)}')" class="px-2.5 py-0.5 rounded-full border text-[11px] font-semibold ${statusBadgeClass(i.status)}">${escapeHtml(i.status)}</button>` },
      ],
      fields: [
        { name: 'name', label: 'Nama Lengkap', type: 'text', required: true },
        { name: 'email', label: 'Email', type: 'email', required: true },
        { name: 'role', label: 'Peran', type: 'select', options: ['Admin', 'Art Director', 'Product Designer', 'Prompt Engineer', 'Visual Editor'], required: true },
        { name: 'projects', label: 'Jumlah Proyek', type: 'number', min: 0, max: 500, required: true },
        { name: 'status', label: 'Status', type: 'select', options: ['Active', 'Pending'], required: true },
        { name: 'avatar', label: 'Avatar', type: 'avatar', required: true },
      ]
    },
    stylePresets: {
      key: 'stylePresets',
      title: 'Preset Gaya Visual (Style Builder)',
      subtitle: 'Buat, uji, dan kelola preset warna & pencahayaan kustom',
      addLabel: 'Buat Style Preset',
      items: state.stylePresets,
      searchFields: ['id', 'title', 'category'],
      filterField: 'status',
      chartFilterField: 'category',
      statusCycle: ['Draft', 'Active'],
      columns: [
        { key: 'title', label: 'Nama Preset', sortable: true, render: (i) => `
          <div class="flex items-center gap-2.5">
            <img src="${i.image}" alt="${escapeHtml(i.title)}" class="w-9 h-7 rounded-lg object-cover border border-slate-200 shrink-0" onerror="HeroesApp.imgFallback(this,'SY')" />
            <span class="font-semibold text-slate-900">${escapeHtml(i.title)}</span>
          </div>` },
        { key: 'category', label: 'Kategori', sortable: true, render: (i) => `<span class="px-2 py-0.5 rounded-lg bg-slate-100 text-slate-700 text-[11px] font-medium">${escapeHtml(i.category)}</span>` },
        { key: 'primaryHex', label: 'Palet', sortable: false, render: (i) => `
          <div class="inline-flex items-center gap-1.5">
            <span class="w-4 h-4 rounded-full border border-slate-200 inline-block" style="background:${escapeHtml(i.primaryHex)}"></span>
            <span class="w-4 h-4 rounded-full border border-slate-200 inline-block" style="background:${escapeHtml(i.accentHex)}"></span>
          </div>` },
        { key: 'usage', label: 'Pemakaian', sortable: true, render: (i) => `<span class="font-semibold text-brand-600">${i.usage}x</span>` },
        { key: 'status', label: 'Status', sortable: true, render: (i) => `<button type="button" onclick="HeroesApp.quickCycleStatus('stylePresets','${escapeHtml(i.id)}')" class="px-2.5 py-0.5 rounded-full border text-[11px] font-semibold ${statusBadgeClass(i.status)}">${escapeHtml(i.status)}</button>` },
      ],
      fields: [
        { name: 'title', label: 'Nama Style Preset', type: 'text', required: true },
        { name: 'category', label: 'Kategori', type: 'select', options: ['Lighting', 'Material', 'Architecture', 'Editorial'], required: true },
        { name: 'primaryHex', label: 'Warna Utama (HEX)', type: 'color', required: true },
        { name: 'accentHex', label: 'Warna Aksen (HEX)', type: 'color', required: true },
        { name: 'usage', label: 'Jumlah Pemakaian', type: 'number', min: 0, max: 9999, required: true },
        { name: 'status', label: 'Status', type: 'select', options: ['Active', 'Draft'], required: true },
        { name: 'image', label: 'Preview Style', type: 'asset', required: true },
      ]
    },
    promptTemplates: {
      key: 'promptTemplates',
      title: 'Pustaka Template Prompt',
      subtitle: 'Simpan dan optimalkan struktur prompt berperforma tinggi',
      addLabel: 'Tambah Template',
      items: state.promptTemplates,
      searchFields: ['id', 'title', 'category', 'template'],
      filterField: 'status',
      chartFilterField: 'category',
      statusCycle: ['Draft', 'Active'],
      columns: [
        { key: 'title', label: 'Nama Template', sortable: true, render: (i) => `
          <div><p class="font-semibold text-slate-900">${escapeHtml(i.title)}</p><p class="text-[11px] text-slate-400 max-w-xs truncate">${escapeHtml(i.template)}</p></div>` },
        { key: 'category', label: 'Kategori', sortable: true, render: (i) => `<span class="px-2 py-0.5 rounded-lg bg-slate-100 text-slate-700 text-[11px] font-medium">${escapeHtml(i.category)}</span>` },
        { key: 'score', label: 'Skor Akurasi', sortable: true, render: (i) => `<span class="font-semibold text-brand-600">${i.score}%</span>` },
        { key: 'uses', label: 'Dipakai', sortable: true, render: (i) => `<span>${i.uses}x</span>` },
        { key: 'status', label: 'Status', sortable: true, render: (i) => `<button type="button" onclick="HeroesApp.quickCycleStatus('promptTemplates','${escapeHtml(i.id)}')" class="px-2.5 py-0.5 rounded-full border text-[11px] font-semibold ${statusBadgeClass(i.status)}">${escapeHtml(i.status)}</button>` },
      ],
      fields: [
        { name: 'title', label: 'Nama Template Prompt', type: 'text', required: true },
        { name: 'category', label: 'Kategori', type: 'select', options: ['Portrait', '3D Render', 'Architecture', 'Marketing'], required: true },
        { name: 'score', label: 'Skor Akurasi (%)', type: 'number', min: 1, max: 100, required: true },
        { name: 'uses', label: 'Total Penggunaan', type: 'number', min: 0, max: 9999, required: true },
        { name: 'status', label: 'Status', type: 'select', options: ['Active', 'Draft'], required: true },
        { name: 'template', label: 'Isi Prompt', type: 'textarea', required: true },
      ]
    }
  };
  return configs[key];
}

// ==========================================
// ROUTE VIEWS (Studio, Community, Collections, Library, Notifications, Settings, Style Builder, Prompt Assist)
// ==========================================
function renderStudioView() {
  const total = state.studioProjects.length;
  const published = state.studioProjects.filter((p) => p.status === 'Published').length;
  const avgScore = total ? (state.studioProjects.reduce((s, p) => s + Number(p.score || 0), 0) / total) : 0;
  const totalCredits = state.studioProjects.reduce((s, p) => s + Number(p.credits || 0), 0);

  return `
    <div class="max-w-6xl mx-auto space-y-5">
      <!-- Quick Live Generator Banner -->
      <div class="bg-gradient-to-r from-[#1E1B4B] via-[#312E81] to-[#4F46E5] rounded-[20px] p-5 text-white shadow-md animate-enter">
        <div class="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <span class="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-white/15 text-[11px] font-semibold text-accent-400">
              <i data-lucide="sparkles" class="w-3 h-3"></i> Heroes Visual Engine v4.2
            </span>
            <h1 class="font-display text-xl font-bold mt-2">Studio Generasi Visual Instan</h1>
            <p class="text-xs text-indigo-100/90 mt-1">Ketik deskripsi visual Anda untuk langsung menambahkan hasil render HD ke proyek & grafik analitik.</p>
          </div>
          <form onsubmit="HeroesApp.quickGenerateStudio(event)" class="flex flex-col sm:flex-row gap-2 w-full md:w-auto">
            <input id="quickStudioPrompt" type="text" placeholder="Misal: Potret editorial kaca indigo..." class="px-3.5 py-2 rounded-xl bg-white/15 border border-white/25 text-xs text-white placeholder:text-indigo-200 focus:outline-none focus:bg-white/20 sm:w-64" />
            <select id="quickStudioCategory" class="px-3 py-2 rounded-xl bg-[#1E1B4B]/80 border border-white/25 text-xs text-white focus:outline-none">
              <option value="Portrait">Portrait</option>
              <option value="3D Render">3D Render</option>
              <option value="Architecture">Architecture</option>
            </select>
            <button type="submit" class="px-4 py-2 rounded-xl bg-accent-500 hover:bg-accent-600 text-slate-950 text-xs font-bold shadow-sm transition-colors whitespace-nowrap">Generate Visual</button>
          </form>
        </div>
      </div>

      ${renderKpiCards([
        { label: 'Total Proyek Visual', value: total, delta: '+18%', deltaPositive: true, icon: 'layers', bg: 'bg-brand-50', color: 'text-brand-600' },
        { label: 'Sudah Dipublikasi', value: published, delta: `${Math.round((published / Math.max(1, total)) * 100)}% rasio`, deltaPositive: true, icon: 'check-circle-2', bg: 'bg-emerald-50', color: 'text-emerald-600' },
        { label: 'Rata-rata Skor AI', value: avgScore, decimals: 1, suffix: '/100', delta: '+2.4 pt', deltaPositive: true, icon: 'award', bg: 'bg-accent-50', color: 'text-accent-600' },
        { label: 'Kredit Terpakai', value: totalCredits, suffix: ' cr', delta: 'Optimal', deltaPositive: true, icon: 'zap', bg: 'bg-violet-50', color: 'text-violet-600' },
      ])}

      ${renderChartCard('studioChart', 'Tren Generasi & Skor Kualitas Visual', 'Data tersinkronisasi real-time dengan proyek Studio Anda')}
      ${renderInteractiveTable(getEntityConfig('studioProjects'))}
    </div>
  `;
}

function renderCommunityView() {
  const totalPosts = state.communityPosts.length;
  const totalLikes = state.communityPosts.reduce((s, p) => s + Number(p.likes || 0), 0);
  const totalViews = state.communityPosts.reduce((s, p) => s + Number(p.views || 0), 0);
  const featured = state.communityPosts.filter((p) => p.status === 'Featured').length;

  return `
    <div class="max-w-6xl mx-auto space-y-5">
      ${renderKpiCards([
        { label: 'Total Karya Komunitas', value: totalPosts, delta: '+6 minggu ini', deltaPositive: true, icon: 'users', bg: 'bg-brand-50', color: 'text-brand-600' },
        { label: 'Total Apresiasi (Suka)', value: totalLikes, delta: '+24%', deltaPositive: true, icon: 'heart', bg: 'bg-rose-50', color: 'text-rose-600' },
        { label: 'Total Tayangan', value: totalViews, delta: '+31%', deltaPositive: true, icon: 'eye', bg: 'bg-sky-50', color: 'text-sky-600' },
        { label: 'Karya Featured', value: featured, delta: 'Kurasi Editor', deltaPositive: true, icon: 'star', bg: 'bg-accent-50', color: 'text-accent-600' },
      ])}

      <!-- HD Showcase Cards -->
      <div class="grid grid-cols-1 sm:grid-cols-3 gap-4 animate-enter">
        ${state.communityPosts.slice(0, 3).map((post) => `
          <div class="bg-white rounded-[18px] border border-slate-200/80 overflow-hidden shadow-xs hover:shadow-md transition-all group">
            <div class="relative aspect-[4/3] overflow-hidden bg-slate-100">
              <img src="${post.image}" alt="${escapeHtml(post.title)}" class="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300" onerror="HeroesApp.imgFallback(this,'CM')" />
              <span class="absolute top-2.5 left-2.5 px-2.5 py-0.5 rounded-full bg-white/90 backdrop-blur-xs text-[10.5px] font-semibold text-slate-800">${escapeHtml(post.category)}</span>
            </div>
            <div class="p-3.5 flex items-center justify-between gap-2">
              <div class="flex items-center gap-2 min-w-0">
                <img src="${post.avatar}" alt="${escapeHtml(post.creator)}" class="w-7 h-7 rounded-full object-cover shrink-0" onerror="HeroesApp.imgFallback(this,'CR')" />
                <div class="min-w-0">
                  <p class="text-xs font-bold text-slate-900 truncate">${escapeHtml(post.title)}</p>
                  <p class="text-[10.5px] text-slate-500 truncate">${escapeHtml(post.creator)}</p>
                </div>
              </div>
              <button type="button" onclick="HeroesApp.toggleLikePost('${escapeHtml(post.id)}')" class="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold transition-colors ${post.liked ? 'bg-rose-50 text-rose-600' : 'bg-slate-100 text-slate-600 hover:bg-rose-50 hover:text-rose-600'}">
                <i data-lucide="heart" class="w-3.5 h-3.5 ${post.liked ? 'fill-rose-500' : ''}"></i>
                <span>${post.likes}</span>
              </button>
            </div>
          </div>
        `).join('')}
      </div>

      ${renderChartCard('communityChart', 'Analitik Interaksi & Apresiasi per Kategori', 'Perbandingan jumlah suka dan tayangan komunitas')}
      ${renderInteractiveTable(getEntityConfig('communityPosts'))}
    </div>
  `;
}

function renderCollectionsView() {
  const totalCol = state.collections.length;
  const totalItems = state.collections.reduce((s, c) => s + Number(c.itemCount || 0), 0);
  const activeCol = state.collections.filter((c) => c.status === 'Active').length;
  const publicCol = state.collections.filter((c) => c.visibility === 'Public').length;

  return `
    <div class="max-w-6xl mx-auto space-y-5">
      ${renderKpiCards([
        { label: 'Total Koleksi', value: totalCol, delta: 'Terorganisir', deltaPositive: true, icon: 'folder', bg: 'bg-brand-50', color: 'text-brand-600' },
        { label: 'Total Aset Terkurasi', value: totalItems, suffix: ' item', delta: '+14 baru', deltaPositive: true, icon: 'images', bg: 'bg-accent-50', color: 'text-accent-600' },
        { label: 'Koleksi Aktif', value: activeCol, delta: 'Siap pakai', deltaPositive: true, icon: 'check-circle', bg: 'bg-emerald-50', color: 'text-emerald-600' },
        { label: 'Koleksi Publik', value: publicCol, delta: 'Dibagikan', deltaPositive: true, icon: 'globe', bg: 'bg-sky-50', color: 'text-sky-600' },
      ])}

      ${renderChartCard('collectionsChart', 'Distribusi Aset Berdasarkan Kategori Koleksi', 'Proporsi item tersimpan di setiap kategori koleksi', false)}
      ${renderInteractiveTable(getEntityConfig('collections'))}
    </div>
  `;
}

function renderLibraryView() {
  const totalAssets = state.libraryAssets.length;
  const totalSize = state.libraryAssets.reduce((s, a) => s + Number(a.sizeMB || 0), 0);
  const readyAssets = state.libraryAssets.filter((a) => a.status === 'Ready').length;
  const avgSize = totalAssets ? totalSize / totalAssets : 0;

  return `
    <div class="max-w-6xl mx-auto space-y-5">
      ${renderKpiCards([
        { label: 'Total File Media', value: totalAssets, delta: 'HD 4K', deltaPositive: true, icon: 'layout-grid', bg: 'bg-brand-50', color: 'text-brand-600' },
        { label: 'Kapasitas Terpakai', value: totalSize, decimals: 1, suffix: ' MB', delta: 'Dari 10 GB', deltaPositive: true, icon: 'hard-drive', bg: 'bg-violet-50', color: 'text-violet-600' },
        { label: 'Aset Siap Pakai', value: readyAssets, delta: 'Terverifikasi', deltaPositive: true, icon: 'check-circle-2', bg: 'bg-emerald-50', color: 'text-emerald-600' },
        { label: 'Rata-rata Ukuran', value: avgSize, decimals: 1, suffix: ' MB', delta: 'Terkompresi', deltaPositive: true, icon: 'gauge', bg: 'bg-accent-50', color: 'text-accent-600' },
      ])}

      ${renderChartCard('libraryChart', 'Volume Penyimpanan Media per Tipe Aset', 'Total ukuran file (MB) di setiap kategori pustaka')}
      ${renderInteractiveTable(getEntityConfig('libraryAssets'))}
    </div>
  `;
}

function renderNotificationsView() {
  const total = state.notifications.length;
  const unread = getUnreadNotifCount();
  const read = total - unread;
  const teamNotifs = state.notifications.filter((n) => n.category === 'Team' || n.category === 'Studio').length;

  return `
    <div class="max-w-6xl mx-auto space-y-5">
      <div class="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 class="font-display font-bold text-xl text-slate-900">Pusat Notifikasi</h1>
          <p class="text-xs text-slate-500 mt-0.5">Tersinkronisasi langsung dengan badge sidebar & lonceng topbar.</p>
        </div>
        <button type="button" onclick="HeroesApp.markAllNotificationsRead()" class="px-3.5 py-2 rounded-xl bg-white border border-slate-200 hover:border-brand-300 text-xs font-semibold text-brand-600 shadow-xs transition-colors">Tandai Semua Sudah Dibaca</button>
      </div>

      ${renderKpiCards([
        { label: 'Total Notifikasi', value: total, delta: 'Tersimpan', deltaPositive: true, icon: 'bell', bg: 'bg-brand-50', color: 'text-brand-600' },
        { label: 'Belum Dibaca', value: unread, delta: unread > 0 ? 'Perlu dicek' : 'Bersih', deltaPositive: unread === 0, icon: 'mail-warning', bg: 'bg-accent-50', color: 'text-accent-600' },
        { label: 'Sudah Dibaca', value: read, delta: 'Selesai', deltaPositive: true, icon: 'mail-check', bg: 'bg-emerald-50', color: 'text-emerald-600' },
        { label: 'Aktivitas Studio & Tim', value: teamNotifs, delta: 'Prioritas', deltaPositive: true, icon: 'activity', bg: 'bg-violet-50', color: 'text-violet-600' },
      ])}

      ${renderChartCard('notificationsChart', 'Distribusi Notifikasi per Kategori', 'Klik batang kategori untuk memfilter log notifikasi', false)}
      ${renderInteractiveTable(getEntityConfig('notifications'))}
    </div>
  `;
}

function renderSettingsView() {
  const totalTeam = state.teamMembers.length;
  const activeTeam = state.teamMembers.filter((m) => m.status === 'Active').length;
  const totalProj = state.teamMembers.reduce((s, m) => s + Number(m.projects || 0), 0);

  return `
    <div class="max-w-6xl mx-auto space-y-5">
      ${renderKpiCards([
        { label: 'Paket Aktif', value: state.plan === 'Pro Unlimited' ? 100 : 75, suffix: '% kuota', delta: state.plan, deltaPositive: true, icon: 'crown', bg: 'bg-accent-50', color: 'text-accent-600' },
        { label: 'Anggota Tim', value: totalTeam, delta: `${activeTeam} aktif`, deltaPositive: true, icon: 'users', bg: 'bg-brand-50', color: 'text-brand-600' },
        { label: 'Total Kontribusi Proyek', value: totalProj, delta: 'Kolaboratif', deltaPositive: true, icon: 'briefcase', bg: 'bg-emerald-50', color: 'text-emerald-600' },
        { label: 'Uptime Mesin AI', value: 99.9, decimals: 1, suffix: '%', delta: 'Stabil', deltaPositive: true, icon: 'shield-check', bg: 'bg-sky-50', color: 'text-sky-600' },
      ])}

      <!-- Workspace Preferences Form -->
      <div class="bg-white rounded-[20px] border border-slate-200/80 shadow-[0_4px_20px_rgba(15,23,42,0.03)] p-5 animate-enter">
        <div class="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div>
            <h3 class="font-display font-bold text-[15px] text-slate-900">Pengaturan Profil & Workspace</h3>
            <p class="text-xs text-slate-500 mt-0.5">Perubahan otomatis tersimpan ke localStorage dan memperbarui sidebar.</p>
          </div>
          <button type="button" onclick="HeroesApp.confirmResetDefault()" class="px-3.5 py-2 rounded-xl border border-rose-200 bg-rose-50/70 hover:bg-rose-100 text-rose-700 text-xs font-semibold flex items-center gap-1.5 transition-colors">
            <i data-lucide="rotate-ccw" class="w-3.5 h-3.5"></i> Reset Data Default
          </button>
        </div>
        <form onsubmit="HeroesApp.saveSettingsForm(event)" class="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label class="block text-xs font-semibold text-slate-700 mb-1">Nama Tampilan</label>
            <input name="displayName" type="text" required value="${escapeHtml(state.settings.displayName)}" class="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 focus:outline-none focus:border-brand-500" />
          </div>
          <div>
            <label class="block text-xs font-semibold text-slate-700 mb-1">Username Handle</label>
            <input name="handle" type="text" required value="${escapeHtml(state.settings.handle)}" class="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 focus:outline-none focus:border-brand-500" />
          </div>
          <div>
            <label class="block text-xs font-semibold text-slate-700 mb-1">Nama Workspace</label>
            <input name="workspaceName" type="text" required value="${escapeHtml(state.settings.workspaceName)}" class="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 focus:outline-none focus:border-brand-500" />
          </div>
          <div>
            <label class="block text-xs font-semibold text-slate-700 mb-1">Model Default AI</label>
            <select name="defaultModel" class="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 focus:outline-none focus:border-brand-500">
              <option ${state.settings.defaultModel === 'Heroes v4.2 Ultra' ? 'selected' : ''}>Heroes v4.2 Ultra</option>
              <option ${state.settings.defaultModel === 'Heroes v4.0 Fast' ? 'selected' : ''}>Heroes v4.0 Fast</option>
              <option ${state.settings.defaultModel === 'Heroes Editorial Pro' ? 'selected' : ''}>Heroes Editorial Pro</option>
            </select>
          </div>
          <div class="sm:col-span-2 flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100">
            <div class="flex flex-wrap items-center gap-4 text-xs text-slate-600">
              <label class="inline-flex items-center gap-2 cursor-pointer"><input type="checkbox" name="autoEnhance" class="heroes-checkbox" ${state.settings.autoEnhance ? 'checked' : ''} /> Auto-Enhance Prompt</label>
              <label class="inline-flex items-center gap-2 cursor-pointer"><input type="checkbox" name="hdUpscale" class="heroes-checkbox" ${state.settings.hdUpscale ? 'checked' : ''} /> Upscale 4K Otomatis</label>
            </div>
            <button type="submit" class="px-4 py-2 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-xs font-semibold shadow-sm transition-colors">Simpan Pengaturan</button>
          </div>
        </form>
      </div>

      ${renderChartCard('settingsChart', 'Kontribusi Proyek per Peran Tim', 'Sinkron real-time dengan tabel anggota tim di bawah', false)}
      ${renderInteractiveTable(getEntityConfig('teamMembers'))}
    </div>
  `;
}

function renderStyleBuilderView() {
  const total = state.stylePresets.length;
  const active = state.stylePresets.filter((s) => s.status === 'Active').length;
  const totalUsage = state.stylePresets.reduce((acc, s) => acc + Number(s.usage || 0), 0);

  return `
    <div class="max-w-6xl mx-auto space-y-5">
      ${renderKpiCards([
        { label: 'Total Style Preset', value: total, delta: 'Kustom', deltaPositive: true, icon: 'palette', bg: 'bg-brand-50', color: 'text-brand-600' },
        { label: 'Preset Aktif', value: active, delta: 'Siap diterapkan', deltaPositive: true, icon: 'check-circle', bg: 'bg-emerald-50', color: 'text-emerald-600' },
        { label: 'Total Penerapan', value: totalUsage, suffix: 'x', delta: '+34%', deltaPositive: true, icon: 'sparkles', bg: 'bg-accent-50', color: 'text-accent-600' },
        { label: 'Akurasi Konsistensi', value: 96.4, decimals: 1, suffix: '%', delta: 'Tinggi', deltaPositive: true, icon: 'sliders', bg: 'bg-violet-50', color: 'text-violet-600' },
      ])}

      ${renderChartCard('styleChart', 'Popularitas Penerapan Style Preset', 'Jumlah penggunaan preset berdasarkan kategori estetika', false)}
      ${renderInteractiveTable(getEntityConfig('stylePresets'))}
    </div>
  `;
}

function renderPromptAssistView() {
  const total = state.promptTemplates.length;
  const totalUses = state.promptTemplates.reduce((a, p) => a + Number(p.uses || 0), 0);
  const avgScore = total ? state.promptTemplates.reduce((a, p) => a + Number(p.score || 0), 0) / total : 0;

  return `
    <div class="max-w-6xl mx-auto space-y-5">
      <!-- Live Interactive Prompt Enhancer Tool -->
      <div class="bg-white rounded-[20px] border border-slate-200/80 shadow-[0_4px_20px_rgba(15,23,42,0.03)] p-5 animate-enter">
        <div class="flex items-center gap-2 mb-3">
          <div class="w-8 h-8 rounded-xl bg-brand-50 text-brand-600 flex items-center justify-center"><i data-lucide="wand-2" class="w-4 h-4"></i></div>
          <div>
            <h2 class="font-display font-bold text-[15px] text-slate-900">Live Prompt Enhancer</h2>
            <p class="text-xs text-slate-500">Masukkan ide singkat, lalu ubah menjadi prompt produksi berstandar studio.</p>
          </div>
        </div>
        <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label class="block text-xs font-semibold text-slate-700 mb-1.5">Ide Prompt Singkat</label>
            <textarea id="rawPromptInput" rows="3" placeholder="Misal: potret futuristik dengan pencahayaan studio indigo dan emas" class="w-full p-3 text-xs rounded-xl border border-slate-200 focus:outline-none focus:border-brand-500">potret futuristik minimalis dengan pencahayaan studio indigo dan amber</textarea>
            <div class="mt-2.5 flex items-center gap-2">
              <button type="button" onclick="HeroesApp.enhancePromptNow()" class="px-4 py-2 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-xs font-semibold shadow-sm transition-colors">Enhance Prompt</button>
              <button type="button" onclick="HeroesApp.saveEnhancedToLibrary()" class="px-3.5 py-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-xs font-semibold text-slate-700 transition-colors">Simpan ke Template</button>
            </div>
          </div>
          <div>
            <div class="flex items-center justify-between mb-1.5">
              <label class="text-xs font-semibold text-slate-700">Hasil Optimasi Studio</label>
              <button type="button" onclick="HeroesApp.copyEnhancedPrompt()" class="text-[11px] font-semibold text-brand-600 hover:text-brand-700">Salin Prompt</button>
            </div>
            <textarea id="enhancedPromptOutput" rows="3" readonly class="w-full p-3 text-xs rounded-xl bg-brand-50/40 border border-brand-200/80 text-slate-800 focus:outline-none">Minimalist futuristic side-profile portrait, obsidian rim lighting, smooth warm amber gold to royal indigo studio gradient backdrop, 85mm editorial lens, crisp micro-contrast, ultra-clean 8K studio photography.</textarea>
          </div>
        </div>
      </div>

      ${renderKpiCards([
        { label: 'Template Prompt', value: total, delta: 'Teruji', deltaPositive: true, icon: 'bot', bg: 'bg-brand-50', color: 'text-brand-600' },
        { label: 'Total Penggunaan', value: totalUses, suffix: 'x', delta: '+28%', deltaPositive: true, icon: 'repeat', bg: 'bg-emerald-50', color: 'text-emerald-600' },
        { label: 'Rata-rata Akurasi', value: avgScore, decimals: 1, suffix: '%', delta: 'Sangat Baik', deltaPositive: true, icon: 'target', bg: 'bg-accent-50', color: 'text-accent-600' },
        { label: 'Waktu Hemat', value: 14.5, decimals: 1, suffix: ' jam', delta: 'Bulan ini', deltaPositive: true, icon: 'clock', bg: 'bg-violet-50', color: 'text-violet-600' },
      ])}

      ${renderChartCard('promptChart', 'Performa Akurasi & Frekuensi Template Prompt', 'Klik batang kategori untuk memfilter daftar template di bawah', false)}
      ${renderInteractiveTable(getEntityConfig('promptTemplates'))}
    </div>
  `;
}

// ==========================================
// CHART INITIALIZATION (Safe Lifecycle + Real-time Sync + Click Cross-Filtering)
// ==========================================
function initRouteCharts() {
  destroyCharts();

  const scaleFactor = timeframeState === '7d' ? 0.45 : (timeframeState === '1y' ? 3.8 : 1);

  const commonOptions = (onClickCategory, isDoughnut = false) => ({
    responsive: true,
    maintainAspectRatio: false,
    animation: { duration: 550, easing: 'easeOutQuart' },
    interaction: { mode: 'index', intersect: false },
    onClick: (evt, elements, chart) => {
      if (elements && elements.length > 0 && onClickCategory) {
        const idx = elements[0].index;
        const label = chart.data.labels[idx];
        if (label) onClickCategory(label);
      }
    },
    plugins: {
      legend: {
        display: true,
        position: 'top',
        align: 'end',
        labels: {
          usePointStyle: true,
          boxWidth: 8,
          font: { family: 'Inter', size: 11, weight: '600' },
          color: '#475569',
        }
      },
      tooltip: {
        backgroundColor: '#0F172A',
        titleColor: '#F8FAFC',
        bodyColor: '#E2E8F0',
        borderColor: 'rgba(99, 102, 241, 0.35)',
        borderWidth: 1,
        padding: 10,
        cornerRadius: 10,
        titleFont: { family: 'Plus Jakarta Sans', size: 12, weight: '700' },
        bodyFont: { family: 'Inter', size: 11 },
        displayColors: true,
      }
    },
    scales: isDoughnut ? {} : {
      x: {
        grid: { display: false },
        ticks: { color: '#64748B', font: { size: 11 } },
      },
      y: {
        beginAtZero: true,
        border: { display: false },
        grid: { color: 'rgba(148, 163, 184, 0.18)', tickBorderDash: [4, 4] },
        ticks: { color: '#64748B', font: { size: 11 } },
      }
    }
  });

  function applyChartFilter(tableKey, label) {
    const ts = getTableState(tableKey);
    ts.chartFilter = ts.chartFilter === label ? null : label;
    ts.page = 1;
    renderCurrentView(false);
    showToast(ts.chartFilter ? `Tabel difilter ke: ${label}` : 'Filter grafik dihapus', 'info');
  }

  if (currentRoute === 'studio') {
    const ctx = document.getElementById('studioChart');
    if (!ctx) return;
    const cats = ['Portrait', '3D Render', 'Architecture'];
    const counts = cats.map((c) => Math.round(state.studioProjects.filter((p) => p.category === c).length * scaleFactor * 10) / 10);
    const avgScores = cats.map((c) => {
      const arr = state.studioProjects.filter((p) => p.category === c);
      return arr.length ? Math.round(arr.reduce((s, p) => s + Number(p.score), 0) / arr.length) : 0;
    });
    const g = ctx.getContext('2d').createLinearGradient(0, 0, 0, 240);
    g.addColorStop(0, 'rgba(79, 70, 229, 0.28)');
    g.addColorStop(1, 'rgba(79, 70, 229, 0.01)');

    chartInstances.studio = new Chart(ctx, {
      type: 'bar',
      data: {
        labels: cats,
        datasets: [
          {
            type: 'bar',
            label: 'Volume Proyek',
            data: counts,
            backgroundColor: '#4F46E5',
            borderRadius: 10,
            barThickness: 34,
          },
          {
            type: 'line',
            label: 'Rata-rata Skor AI',
            data: avgScores,
            borderColor: '#F59E0B',
            backgroundColor: g,
            fill: true,
            tension: 0.4,
            pointRadius: 5,
            pointBackgroundColor: '#F59E0B',
            pointBorderColor: '#FFFFFF',
            pointBorderWidth: 2,
          }
        ]
      },
      options: commonOptions((label) => applyChartFilter('studioProjects', label)),
      plugins: [crosshairPlugin],
    });
  } else if (currentRoute === 'community') {
    const ctx = document.getElementById('communityChart');
    if (!ctx) return;
    const cats = ['Portrait', '3D Art', 'Architecture'];
    const likes = cats.map((c) => Math.round(state.communityPosts.filter((p) => p.category === c).reduce((s, p) => s + Number(p.likes), 0) * scaleFactor));
    const views = cats.map((c) => Math.round(state.communityPosts.filter((p) => p.category === c).reduce((s, p) => s + Number(p.views), 0) * scaleFactor / 10));
    const grad = ctx.getContext('2d').createLinearGradient(0, 0, 0, 240);
    grad.addColorStop(0, 'rgba(79, 70, 229, 0.30)');
    grad.addColorStop(1, 'rgba(79, 70, 229, 0.01)');

    chartInstances.community = new Chart(ctx, {
      type: 'line',
      data: {
        labels: cats,
        datasets: [
          { label: 'Total Suka', data: likes, borderColor: '#4F46E5', backgroundColor: grad, fill: true, tension: 0.42, pointRadius: 5, pointBackgroundColor: '#4F46E5', pointBorderColor: '#FFF', pointBorderWidth: 2 },
          { label: 'Tayangan (x10)', data: views, borderColor: '#F59E0B', backgroundColor: 'transparent', tension: 0.42, borderDash: [5, 4], pointRadius: 5, pointBackgroundColor: '#F59E0B', pointBorderColor: '#FFF', pointBorderWidth: 2 }
        ]
      },
      options: commonOptions((label) => applyChartFilter('communityPosts', label)),
      plugins: [crosshairPlugin],
    });
  } else if (currentRoute === 'collections') {
    const ctx = document.getElementById('collectionsChart');
    if (!ctx) return;
    const cats = Array.from(new Set(state.collections.map((c) => c.category)));
    const data = cats.map((c) => state.collections.filter((i) => i.category === c).reduce((s, i) => s + Number(i.itemCount), 0));
    chartInstances.collections = new Chart(ctx, {
      type: 'doughnut',
      data: {
        labels: cats,
        datasets: [{
          data,
          backgroundColor: ['#4F46E5', '#F59E0B', '#8B5CF6', '#0EA5E9', '#10B981'],
          borderWidth: 3,
          borderColor: '#FFFFFF',
          hoverOffset: 8,
        }]
      },
      options: {
        ...commonOptions((label) => applyChartFilter('collections', label), true),
        cutout: '66%',
      }
    });
  } else if (currentRoute === 'library') {
    const ctx = document.getElementById('libraryChart');
    if (!ctx) return;
    const cats = ['Portrait', '3D Render', 'Architecture', 'Avatar'];
    const sizes = cats.map((c) => Math.round(state.libraryAssets.filter((a) => a.category === c).reduce((s, a) => s + Number(a.sizeMB), 0) * scaleFactor * 10) / 10);
    chartInstances.library = new Chart(ctx, {
      type: 'bar',
      data: {
        labels: cats,
        datasets: [{
          label: 'Ukuran Total (MB)',
          data: sizes,
          backgroundColor: ['#4F46E5', '#7C3AED', '#F59E0B', '#0EA5E9'],
          borderRadius: 10,
          barThickness: 36,
        }]
      },
      options: commonOptions((label) => applyChartFilter('libraryAssets', label)),
      plugins: [crosshairPlugin],
    });
  } else if (currentRoute === 'notifications') {
    const ctx = document.getElementById('notificationsChart');
    if (!ctx) return;
    const cats = ['Studio', 'Team', 'Community', 'AI Tools', 'Collections', 'System'];
    const unreadData = cats.map((c) => state.notifications.filter((n) => n.category === c && n.status === 'Unread').length);
    const readData = cats.map((c) => state.notifications.filter((n) => n.category === c && n.status === 'Read').length);
    chartInstances.notifications = new Chart(ctx, {
      type: 'bar',
      data: {
        labels: cats,
        datasets: [
          { label: 'Belum Dibaca', data: unreadData, backgroundColor: '#4F46E5', borderRadius: 6, barThickness: 24 },
          { label: 'Sudah Dibaca', data: readData, backgroundColor: '#CBD5E1', borderRadius: 6, barThickness: 24 },
        ]
      },
      options: commonOptions((label) => applyChartFilter('notifications', label)),
      plugins: [crosshairPlugin],
    });
  } else if (currentRoute === 'settings') {
    const ctx = document.getElementById('settingsChart');
    if (!ctx) return;
    const roles = Array.from(new Set(state.teamMembers.map((m) => m.role)));
    const projData = roles.map((r) => state.teamMembers.filter((m) => m.role === r).reduce((s, m) => s + Number(m.projects), 0));
    chartInstances.settings = new Chart(ctx, {
      type: 'bar',
      data: {
        labels: roles,
        datasets: [{
          label: 'Total Proyek Diselesaikan',
          data: projData,
          backgroundColor: '#4F46E5',
          borderRadius: 10,
          barThickness: 32,
        }]
      },
      options: commonOptions((label) => applyChartFilter('teamMembers', label)),
      plugins: [crosshairPlugin],
    });
  } else if (currentRoute === 'style-builder') {
    const ctx = document.getElementById('styleChart');
    if (!ctx) return;
    const cats = Array.from(new Set(state.stylePresets.map((s) => s.category)));
    const usage = cats.map((c) => state.stylePresets.filter((s) => s.category === c).reduce((a, b) => a + Number(b.usage), 0));
    chartInstances.style = new Chart(ctx, {
      type: 'bar',
      data: {
        labels: cats,
        datasets: [{
          label: 'Total Pemakaian Style',
          data: usage,
          backgroundColor: ['#4F46E5', '#8B5CF6', '#F59E0B', '#1E1B4B'],
          borderRadius: 10,
          barThickness: 38,
        }]
      },
      options: commonOptions((label) => applyChartFilter('stylePresets', label)),
      plugins: [crosshairPlugin],
    });
  } else if (currentRoute === 'prompt-assist') {
    const ctx = document.getElementById('promptChart');
    if (!ctx) return;
    const cats = Array.from(new Set(state.promptTemplates.map((p) => p.category)));
    const uses = cats.map((c) => state.promptTemplates.filter((p) => p.category === c).reduce((a, b) => a + Number(b.uses), 0));
    const scores = cats.map((c) => {
      const arr = state.promptTemplates.filter((p) => p.category === c);
      return arr.length ? Math.round(arr.reduce((a, b) => a + Number(b.score), 0) / arr.length) : 0;
    });
    chartInstances.prompt = new Chart(ctx, {
      type: 'bar',
      data: {
        labels: cats,
        datasets: [
          { type: 'bar', label: 'Total Penggunaan', data: uses, backgroundColor: '#4F46E5', borderRadius: 10, barThickness: 34 },
          { type: 'line', label: 'Skor Akurasi (%)', data: scores, borderColor: '#F59E0B', tension: 0.4, pointRadius: 5, pointBackgroundColor: '#F59E0B' }
        ]
      },
      options: commonOptions((label) => applyChartFilter('promptTemplates', label)),
      plugins: [crosshairPlugin],
    });
  }
}

// ==========================================
// MASTER VIEW RENDERER
// ==========================================
function renderCurrentView(withCountUp = true) {
  const main = document.getElementById('mainContent');
  const crumb = document.getElementById('breadcrumbCurrent');
  const rightPanel = document.getElementById('rightPanel');
  if (!main) return;

  const allMenus = [...PRIMARY_MENU, ...AI_TOOLS_MENU];
  const meta = allMenus.find((m) => m.id === currentRoute);
  if (crumb) crumb.textContent = meta ? meta.label : 'Home';

  // On desktop, show right Chat History panel automatically on Home; allow toggle on other views
  if (rightPanel && window.innerWidth >= 1280) {
    if (currentRoute === 'home' && state.rightPanelOpen) {
      rightPanel.classList.remove('xl:hidden');
    } else if (currentRoute !== 'home' && !state.rightPanelOpen) {
      rightPanel.classList.add('xl:hidden');
    }
  }

  let html = '';
  if (currentRoute === 'home') html = renderHomeView();
  else if (currentRoute === 'studio') html = renderStudioView();
  else if (currentRoute === 'community') html = renderCommunityView();
  else if (currentRoute === 'collections') html = renderCollectionsView();
  else if (currentRoute === 'library') html = renderLibraryView();
  else if (currentRoute === 'notifications') html = renderNotificationsView();
  else if (currentRoute === 'settings') html = renderSettingsView();
  else if (currentRoute === 'style-builder') html = renderStyleBuilderView();
  else if (currentRoute === 'prompt-assist') html = renderPromptAssistView();

  main.innerHTML = html;
  renderSidebar();
  renderChatHistory();
  refreshIcons();
  initRouteCharts();
  if (withCountUp) animateCountUps();
}

// ==========================================
// CRUD MODAL & DETAIL DRAWER LOGIC
// ==========================================
let activeCrudContext = null;

function openCrudModal(entityKey, itemId) {
  const config = getEntityConfig(entityKey);
  if (!config) return;
  const item = itemId ? config.items.find((i) => i.id === itemId) : null;
  activeCrudContext = { entityKey, itemId };

  document.getElementById('crudModalTitle').textContent = item ? `Edit ${config.title}` : `Tambah ${config.addLabel}`;
  document.getElementById('crudModalSubtitle').textContent = item ? `ID: ${item.id} · Perubahan langsung menyinkronkan grafik & KPI.` : 'Isi semua kolom wajib di bawah ini.';
  document.getElementById('crudSubmitBtn').textContent = item ? 'Simpan Perubahan' : 'Tambahkan Data';

  const fieldsEl = document.getElementById('crudFormFields');
  const assetChoices = [
    { label: 'Futuristic Silhouette', val: ASSETS.portrait },
    { label: 'Prismatic 3D Glass', val: ASSETS.prism },
    { label: 'Golden Hour Pavilion', val: ASSETS.pavilion },
  ];
  const avatarChoices = [
    { label: 'Nadia Pratama', val: ASSETS.avatarNadia },
    { label: 'Bima Mahendra', val: ASSETS.avatarBima },
    { label: 'Sinta Wijaya', val: ASSETS.avatarSinta },
  ];

  fieldsEl.innerHTML = config.fields.map((f) => {
    const val = item ? (item[f.name] ?? '') : (f.type === 'color' ? '#4F46E5' : (f.type === 'asset' ? ASSETS.portrait : (f.type === 'avatar' ? ASSETS.avatarNadia : '')));
    let inputHtml = '';
    if (f.type === 'select') {
      inputHtml = `<select name="${f.name}" class="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 focus:outline-none focus:border-brand-500">
        ${f.options.map((o) => `<option value="${escapeHtml(o)}" ${val === o ? 'selected' : ''}>${escapeHtml(o)}</option>`).join('')}
      </select>`;
    } else if (f.type === 'textarea') {
      inputHtml = `<textarea name="${f.name}" rows="3" class="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 focus:outline-none focus:border-brand-500">${escapeHtml(val)}</textarea>`;
    } else if (f.type === 'asset' || f.type === 'avatar') {
      const choices = f.type === 'avatar' ? avatarChoices : assetChoices;
      inputHtml = `
        <div class="flex items-center gap-3">
          <img id="crudPreviewImg" src="${escapeHtml(val)}" alt="Preview" class="w-14 h-12 rounded-xl object-cover border border-slate-200 shrink-0" onerror="HeroesApp.imgFallback(this,'HR')" />
          <select name="${f.name}" onchange="document.getElementById('crudPreviewImg').src=this.value" class="flex-1 px-3 py-2 text-xs rounded-xl border border-slate-200 focus:outline-none focus:border-brand-500">
            ${choices.map((c) => `<option value="${escapeHtml(c.val)}" ${val === c.val ? 'selected' : ''}>${escapeHtml(c.label)}</option>`).join('')}
          </select>
        </div>
      `;
    } else if (f.type === 'color') {
      inputHtml = `<div class="flex items-center gap-2"><input name="${f.name}" type="color" value="${escapeHtml(val || '#4F46E5')}" class="w-10 h-9 rounded-lg border border-slate-200 cursor-pointer" /><span class="text-xs text-slate-500">Pilih warna palet</span></div>`;
    } else {
      inputHtml = `<input name="${f.name}" type="${f.type}" ${f.min !== undefined ? `min="${f.min}"` : ''} ${f.max !== undefined ? `max="${f.max}"` : ''} ${f.step ? `step="${f.step}"` : ''} value="${escapeHtml(val)}" class="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 focus:outline-none focus:border-brand-500" />`;
    }
    return `
      <div>
        <label class="block text-xs font-semibold text-slate-700 mb-1">${escapeHtml(f.label)} ${f.required ? '<span class="text-rose-500">*</span>' : ''}</label>
        ${inputHtml}
        <p class="hidden text-[11px] text-rose-600 mt-1" data-err="${f.name}"></p>
      </div>
    `;
  }).join('');

  openModal('crudModal');
}

function submitCrudForm(evt) {
  evt.preventDefault();
  if (!activeCrudContext) return;
  const { entityKey, itemId } = activeCrudContext;
  const config = getEntityConfig(entityKey);
  const form = evt.target;
  const fd = new FormData(form);

  // Inline validation
  let valid = true;
  config.fields.forEach((f) => {
    const errEl = form.querySelector(`[data-err="${f.name}"]`);
    const rawVal = (fd.get(f.name) || '').toString().trim();
    let msg = '';
    if (f.required && !rawVal) msg = `${f.label} wajib diisi.`;
    else if (f.type === 'email' && rawVal && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(rawVal)) msg = 'Format email tidak valid.';
    else if (f.type === 'number' && rawVal !== '' && isNaN(Number(rawVal))) msg = 'Harus berupa angka valid.';
    if (msg) {
      valid = false;
      if (errEl) { errEl.textContent = msg; errEl.classList.remove('hidden'); }
    } else if (errEl) {
      errEl.classList.add('hidden');
    }
  });
  if (!valid) return;

  const payload = {};
  config.fields.forEach((f) => {
    const v = (fd.get(f.name) || '').toString().trim();
    payload[f.name] = f.type === 'number' ? Number(v) : v;
  });

  const today = '2026-12-25';
  if (itemId) {
    const idx = state[entityKey].findIndex((i) => i.id === itemId);
    if (idx !== -1) {
      state[entityKey][idx] = Object.assign({}, state[entityKey][idx], payload);
    }
    showToast('Data berhasil diperbarui dan grafik disinkronkan!', 'success');
  } else {
    const prefix = entityKey.slice(0, 2).toUpperCase();
    const newId = `${prefix}-${Math.floor(700 + Math.random() * 299)}`;
    const extra = {
      id: newId,
      date: today,
      updated: today,
      joined: today,
      time: 'Baru saja',
      author: state.settings.displayName,
      avatar: payload.avatar || ASSETS.avatarNadia,
      liked: false,
    };
    state[entityKey].unshift(Object.assign(extra, payload));
    showToast('Data baru berhasil ditambahkan!', 'success');
  }

  saveState();
  closeModal('crudModal');
  renderCurrentView(true);
}

function openDetailDrawer(entityKey, itemId) {
  const config = getEntityConfig(entityKey);
  const item = config ? config.items.find((i) => i.id === itemId) : null;
  if (!item) return;

  document.getElementById('detailDrawerTitle').textContent = item.title || item.name || item.id;
  const body = document.getElementById('detailDrawerBody');
  const footer = document.getElementById('detailDrawerFooter');

  const imgSrc = item.image || item.avatar;
  const imgBlock = imgSrc ? `
    <div class="rounded-2xl overflow-hidden border border-slate-200 aspect-[4/3] bg-slate-100">
      <img src="${imgSrc}" alt="${escapeHtml(item.title || item.name)}" class="w-full h-full object-cover" onerror="HeroesApp.imgFallback(this,'HR')" />
    </div>
  ` : '';

  const rows = Object.entries(item)
    .filter(([k]) => !['image', 'avatar', 'liked'].includes(k))
    .map(([k, v]) => `
      <div class="flex items-start justify-between gap-3 py-2 border-b border-slate-100 text-xs">
        <span class="text-slate-400 font-medium capitalize">${escapeHtml(k)}</span>
        <span class="text-slate-800 font-semibold text-right break-words max-w-[65%]">${escapeHtml(v)}</span>
      </div>
    `).join('');

  body.innerHTML = `${imgBlock}<div class="mt-2">${rows}</div>`;
  footer.innerHTML = `
    <button type="button" onclick="HeroesApp.closeModal('detailDrawer'); HeroesApp.openCrudModal('${entityKey}','${escapeHtml(item.id)}')" class="px-3.5 py-2 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-xs font-semibold">Edit Item</button>
    <button type="button" onclick="HeroesApp.closeModal('detailDrawer')" class="px-3.5 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-600 hover:bg-slate-100">Tutup</button>
  `;

  openModal('detailDrawer', 'flex');
}

// Confirmation modal helper
let pendingConfirmAction = null;
function openConfirm(title, desc, onConfirm) {
  document.getElementById('confirmModalTitle').textContent = title;
  document.getElementById('confirmModalDesc').textContent = desc;
  pendingConfirmAction = onConfirm;
  const btn = document.getElementById('confirmModalActionBtn');
  btn.onclick = () => {
    closeModal('confirmModal');
    if (typeof pendingConfirmAction === 'function') pendingConfirmAction();
    pendingConfirmAction = null;
  };
  openModal('confirmModal');
}

function openModal(id, displayMode = 'flex') {
  const el = document.getElementById(id);
  if (!el) return;
  el.classList.remove('hidden');
  el.classList.add(displayMode);
  refreshIcons();
}

function closeModal(id) {
  const el = document.getElementById(id);
  if (!el) return;
  el.classList.add('hidden');
  el.classList.remove('flex');
}

function closeAllDropdowns() {
  ['notifDropdown', 'topbarProfileMenu', 'sidebarProfileMenu', 'globalSearchDropdown', 'composerSettingsPopover', 'composerOptionsPopover'].forEach((id) => {
    const el = document.getElementById(id);
    if (el) el.classList.add('hidden');
  });
}

// ==========================================
// PUBLIC GLOBAL CONTROLLER (window.HeroesApp)
// ==========================================
const HeroesApp = window.HeroesApp = {
  imgFallback,
  closeModal,
  closeAllDropdowns,

  navigate(route) {
    currentRoute = route;
    if (route !== 'home') activeChatId = null;
    this.toggleMobileSidebar(false);
    closeAllDropdowns();
    renderCurrentView(true);
  },

  toggleMobileSidebar(open) {
    const sb = document.getElementById('leftSidebar');
    const bd = document.getElementById('mobileSidebarBackdrop');
    if (!sb || !bd) return;
    if (open) {
      sb.classList.remove('-translate-x-full');
      bd.classList.remove('hidden');
    } else {
      sb.classList.add('-translate-x-full');
      bd.classList.add('hidden');
    }
  },

  toggleRightPanel(forceState) {
    const rp = document.getElementById('rightPanel');
    const bd = document.getElementById('rightPanelBackdrop');
    if (!rp) return;
    if (window.innerWidth >= 1280) {
      state.rightPanelOpen = typeof forceState === 'boolean' ? forceState : !state.rightPanelOpen;
      rp.classList.toggle('xl:hidden', !state.rightPanelOpen);
      saveState();
    } else {
      const isHidden = rp.classList.contains('translate-x-full');
      const shouldOpen = typeof forceState === 'boolean' ? forceState : isHidden;
      rp.classList.toggle('translate-x-full', !shouldOpen);
      if (bd) bd.classList.toggle('hidden', !shouldOpen);
    }
  },

  toggleAiTools() {
    state.aiToolsExpanded = !state.aiToolsExpanded;
    saveState();
    renderSidebar();
  },

  toggleDropdown(id) {
    const target = document.getElementById(id);
    if (!target) return;
    const wasHidden = target.classList.contains('hidden');
    closeAllDropdowns();
    if (wasHidden) target.classList.remove('hidden');
    refreshIcons();
  },

  handleGlobalSearch(query) {
    const dd = document.getElementById('globalSearchDropdown');
    const res = document.getElementById('globalSearchResults');
    if (!dd || !res) return;
    const q = (query || '').trim().toLowerCase();
    if (!q) {
      dd.classList.add('hidden');
      return;
    }
    const hits = [];
    state.chats.forEach((c) => {
      if (c.title.toLowerCase().includes(q) || c.preview.toLowerCase().includes(q)) {
        hits.push({ type: 'Chat', title: c.title, sub: c.preview, action: `HeroesApp.openChat('${c.id}')` });
      }
    });
    state.studioProjects.forEach((p) => {
      if (p.title.toLowerCase().includes(q) || p.category.toLowerCase().includes(q)) {
        hits.push({ type: 'Studio', title: p.title, sub: `${p.category} · ${p.status}`, action: `HeroesApp.navigate('studio')` });
      }
    });
    state.collections.forEach((c) => {
      if (c.title.toLowerCase().includes(q)) {
        hits.push({ type: 'Collection', title: c.title, sub: `${c.itemCount} item`, action: `HeroesApp.navigate('collections')` });
      }
    });
    state.libraryAssets.forEach((a) => {
      if (a.title.toLowerCase().includes(q)) {
        hits.push({ type: 'Library', title: a.title, sub: a.resolution, action: `HeroesApp.navigate('library')` });
      }
    });

    if (hits.length === 0) {
      res.innerHTML = `<div class="p-4 text-center text-xs text-slate-500">Tidak ada hasil untuk "${escapeHtml(query)}"</div>`;
    } else {
      res.innerHTML = hits.slice(0, 6).map((h) => `
        <button type="button" onclick="${h.action}; HeroesApp.closeAllDropdowns();" class="w-full px-4 py-2.5 text-left hover:bg-brand-50/60 flex items-center justify-between gap-2 transition-colors">
          <div class="min-w-0">
            <p class="text-xs font-semibold text-slate-900 truncate">${escapeHtml(h.title)}</p>
            <p class="text-[11px] text-slate-400 truncate">${escapeHtml(h.sub)}</p>
          </div>
          <span class="px-2 py-0.5 rounded-full bg-slate-100 text-[10px] font-semibold text-slate-600 shrink-0">${escapeHtml(h.type)}</span>
        </button>
      `).join('');
    }
    dd.classList.remove('hidden');
  },

  // Home Quick Actions & Composer
  quickAction(type) {
    if (type === 'generate') {
      const input = document.getElementById('homePromptInput');
      if (input) {
        input.value = 'Buatkan potret siluet futuristik dengan gradien Royal Indigo dan Amber Gold';
        input.focus();
      }
      showToast('Prompt siap dikirim — tekan Enter atau klik tombol ↑', 'info');
    } else if (type === 'improve') {
      this.navigate('prompt-assist');
    } else if (type === 'styles') {
      this.navigate('style-builder');
    }
  },

  setComposerConfig(key, val) {
    state.composerConfig[key] = val;
    saveState();
    closeAllDropdowns();
    showToast(`Pengaturan ${key} diubah ke ${val}`, 'info');
  },

  cycleAttachment() {
    const list = [
      { label: 'futuristic_portrait.jpg', src: ASSETS.portrait },
      { label: 'prism_glass_3d.jpg', src: ASSETS.prism },
      { label: 'golden_pavilion.jpg', src: ASSETS.pavilion },
    ];
    const curIdx = state.composerConfig.attachedAsset ? list.findIndex((i) => i.label === state.composerConfig.attachedAsset.label) : -1;
    state.composerConfig.attachedAsset = list[(curIdx + 1) % list.length];
    saveState();
    renderCurrentView(false);
    showToast(`Referensi terlampir: ${state.composerConfig.attachedAsset.label}`, 'info');
  },

  clearAttachment() {
    state.composerConfig.attachedAsset = null;
    saveState();
    renderCurrentView(false);
  },

  simulateVoiceInput() {
    const input = document.getElementById('homePromptInput');
    if (input) {
      input.value = 'Buat visual 3D kaca prismatik bercahaya indigo untuk landing page Heroes';
      input.focus();
    }
    showToast('Contoh teks dimasukkan. Mikrofon tidak digunakan.', 'info');
  },

  sendHomePrompt(evt) {
    evt.preventDefault();
    const input = document.getElementById('homePromptInput');
    const text = input ? input.value.trim() : '';
    if (!text) {
      showToast('Masukkan prompt atau perintah terlebih dahulu', 'warning');
      return;
    }

    const visualPool = [ASSETS.portrait, ASSETS.prism, ASSETS.pavilion];
    const chosenImg = state.composerConfig.attachedAsset ? state.composerConfig.attachedAsset.src : visualPool[state.chats.length % visualPool.length];

    let chat = activeChatId ? state.chats.find((c) => c.id === activeChatId) : null;
    if (!chat) {
      chat = {
        id: 'chat-' + Date.now(),
        title: text.length > 26 ? text.slice(0, 26) + '...' : text,
        preview: text,
        image: chosenImg,
        avatars: [ASSETS.avatarNadia],
        timeAgo: 'Just now',
        messages: []
      };
      state.chats.unshift(chat);
      activeChatId = chat.id;
    }

    chat.messages.push({ role: 'user', text });
    chat.messages.push({
      role: 'ai',
      text: `Ini gambar contoh, bukan hasil generasi AI. Pengaturan simulasi: ${state.composerConfig.model} (rasio ${state.composerConfig.ratio}, gaya ${state.composerConfig.style}).`,
      image: chosenImg
    });
    chat.preview = text;
    chat.timeAgo = 'Just now';
    state.composerConfig.attachedAsset = null;
    saveState();
    renderCurrentView(false);
    showToast('Respons demo dan gambar contoh ditambahkan.', 'success');
  },

  openChat(chatId) {
    activeChatId = chatId;
    currentRoute = 'home';
    if (window.innerWidth < 1280) this.toggleRightPanel(false);
    renderCurrentView(false);
  },

  backToWelcome() {
    activeChatId = null;
    renderCurrentView(false);
  },

  createNewChat() {
    activeChatId = null;
    currentRoute = 'home';
    if (window.innerWidth < 1280) this.toggleRightPanel(false);
    renderCurrentView(false);
    setTimeout(() => {
      const inp = document.getElementById('homePromptInput');
      if (inp) inp.focus();
    }, 80);
    showToast('Sesi chat baru siap dimulai', 'info');
  },

  toggleChatCheckbox(chatId) {
    if (selectedChatIds.has(chatId)) selectedChatIds.delete(chatId);
    else selectedChatIds.add(chatId);
    renderChatHistory();
  },

  toggleChatSelectMode() {
    if (selectedChatIds.size > 0) {
      selectedChatIds.clear();
    } else if (state.chats.length > 0) {
      selectedChatIds.add(state.chats[0].id);
    }
    renderChatHistory();
  },

  clearChatSelection() {
    selectedChatIds.clear();
    renderChatHistory();
  },

  deleteSelectedChats() {
    const count = selectedChatIds.size;
    if (!count) return;
    openConfirm('Hapus Riwayat Chat?', `${count} sesi chat terpilih akan dihapus dari panel Chat history.`, () => {
      state.chats = state.chats.filter((c) => !selectedChatIds.has(c.id));
      if (activeChatId && selectedChatIds.has(activeChatId)) activeChatId = null;
      selectedChatIds.clear();
      saveState();
      renderCurrentView(false);
      showToast(`${count} riwayat chat dihapus`, 'success');
    });
  },

  // Studio Quick Generate
  quickGenerateStudio(evt) {
    evt.preventDefault();
    const inp = document.getElementById('quickStudioPrompt');
    const cat = document.getElementById('quickStudioCategory');
    const promptText = inp ? inp.value.trim() : '';
    if (!promptText) {
      showToast('Masukkan deskripsi visual terlebih dahulu', 'warning');
      return;
    }
    const category = cat ? cat.value : 'Portrait';
    const imgMap = { Portrait: ASSETS.portrait, '3D Render': ASSETS.prism, Architecture: ASSETS.pavilion };
    state.studioProjects.unshift({
      id: 'ST-' + Math.floor(200 + Math.random() * 799),
      title: promptText.length > 32 ? promptText.slice(0, 32) + '...' : promptText,
      category,
      model: 'Heroes v4.2',
      status: 'Published',
      score: Math.floor(91 + Math.random() * 9),
      credits: Math.floor(10 + Math.random() * 10),
      date: '2026-12-25',
      author: state.settings.displayName,
      image: imgMap[category] || ASSETS.portrait,
      prompt: promptText,
    });
    saveState();
    renderCurrentView(true);
    showToast('Proyek demo dengan gambar contoh ditambahkan.', 'success');
  },

  // Community Like Toggle
  toggleLikePost(id) {
    const post = state.communityPosts.find((p) => p.id === id);
    if (!post) return;
    post.liked = !post.liked;
    post.likes += post.liked ? 1 : -1;
    saveState();
    renderCurrentView(false);
  },

  // Notifications
  toggleNotificationRead(id) {
    const n = state.notifications.find((x) => x.id === id);
    if (!n) return;
    n.status = n.status === 'Unread' ? 'Read' : 'Unread';
    saveState();
    renderSidebar();
    if (currentRoute === 'notifications') renderCurrentView(false);
  },

  markAllNotificationsRead() {
    state.notifications.forEach((n) => { n.status = 'Read'; });
    saveState();
    renderSidebar();
    if (currentRoute === 'notifications') renderCurrentView(false);
    showToast('Seluruh notifikasi ditandai sudah dibaca', 'success');
  },

  // Settings Form
  saveSettingsForm(evt) {
    evt.preventDefault();
    const fd = new FormData(evt.target);
    state.settings.displayName = (fd.get('displayName') || 'Nadia Pratama').toString().trim();
    state.settings.handle = (fd.get('handle') || '@nadia_pr').toString().trim();
    state.settings.workspaceName = (fd.get('workspaceName') || 'Heroes Creative Studio').toString().trim();
    state.settings.defaultModel = (fd.get('defaultModel') || 'Heroes v4.2 Ultra').toString();
    state.settings.autoEnhance = !!fd.get('autoEnhance');
    state.settings.hdUpscale = !!fd.get('hdUpscale');
    saveState();
    renderSidebar();
    showToast('Pengaturan workspace berhasil disimpan!', 'success');
  },

  // Prompt Assist Enhancer
  enhancePromptNow() {
    const raw = (document.getElementById('rawPromptInput')?.value || '').trim();
    if (!raw) {
      showToast('Masukkan ide prompt singkat terlebih dahulu', 'warning');
      return;
    }
    const enhanced = `${raw}, minimalist editorial art direction, balanced royal indigo (#4F46E5) and warm amber gold (#F59E0B) rim lighting, crisp studio composition, 85mm prime lens, photorealistic micro-textures, ultra-clean 8K render.`;
    const out = document.getElementById('enhancedPromptOutput');
    if (out) out.value = enhanced;
    showToast('Prompt berhasil dioptimalkan dengan standar studio!', 'success');
  },

  copyEnhancedPrompt() {
    const out = document.getElementById('enhancedPromptOutput');
    if (!out) return;
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(out.value).catch(() => {});
    } else {
      out.select();
      document.execCommand('copy');
    }
    showToast('Prompt disalin ke clipboard', 'info');
  },

  saveEnhancedToLibrary() {
    const out = (document.getElementById('enhancedPromptOutput')?.value || '').trim();
    if (!out) return;
    state.promptTemplates.unshift({
      id: 'PR-' + Math.floor(700 + Math.random() * 299),
      title: 'Optimized Studio Prompt',
      category: 'Portrait',
      score: 96,
      uses: 1,
      status: 'Active',
      template: out,
    });
    saveState();
    renderCurrentView(true);
    showToast('Prompt disimpan ke Pustaka Template!', 'success');
  },

  // Upgrade & Reset
  openUpgradeModal() { openModal('upgradeModal'); },
  activateProPlan() {
    state.plan = 'Pro Unlimited';
    saveState();
    closeModal('upgradeModal');
    if (currentRoute === 'settings') renderCurrentView(true);
    showToast('Selamat! Paket Heroes Pro Unlimited kini aktif.', 'success');
  },

  confirmResetDefault() {
    openConfirm('Reset ke Data Default?', 'Seluruh perubahan CRUD, riwayat chat, dan pengaturan akan dikembalikan ke data awal Heroes.', () => {
      state = getDefaultState();
      activeChatId = null;
      selectedChatIds.clear();
      Object.keys(tableStates).forEach((k) => delete tableStates[k]);
      saveState();
      renderCurrentView(true);
      showToast('Seluruh data workspace berhasil direset ke default', 'info');
    });
  },

  // Chart Timeframe
  setTimeframe(tf) {
    timeframeState = tf;
    renderCurrentView(false);
  },

  // Table Interactions
  setTableSearch(key, val) {
    const ts = getTableState(key);
    ts.search = val;
    ts.page = 1;
    renderCurrentView(false);
  },
  setTableFilter(key, val) {
    const ts = getTableState(key);
    ts.filter = val;
    ts.page = 1;
    renderCurrentView(false);
  },
  clearChartFilter(key) {
    const ts = getTableState(key);
    ts.chartFilter = null;
    ts.page = 1;
    renderCurrentView(false);
  },
  resetTableFilters(key) {
    const ts = getTableState(key);
    ts.search = '';
    ts.filter = 'ALL';
    ts.chartFilter = null;
    ts.page = 1;
    renderCurrentView(false);
  },
  toggleTableSort(key, colKey) {
    const ts = getTableState(key);
    if (ts.sortBy === colKey) ts.sortDir = ts.sortDir === 'asc' ? 'desc' : 'asc';
    else { ts.sortBy = colKey; ts.sortDir = 'asc'; }
    renderCurrentView(false);
  },
  setTablePage(key, page) {
    const ts = getTableState(key);
    ts.page = page;
    renderCurrentView(false);
  },
  setTablePageSize(key, sz) {
    const ts = getTableState(key);
    ts.pageSize = Number(sz) || 5;
    ts.page = 1;
    renderCurrentView(false);
  },
  toggleRowSelect(key, id) {
    const ts = getTableState(key);
    if (ts.selected.has(id)) ts.selected.delete(id);
    else ts.selected.add(id);
    renderCurrentView(false);
  },
  toggleSelectAllPage(key, checked) {
    const ts = getTableState(key);
    const config = getEntityConfig(key);
    if (!config) return;
    const items = config.items.filter((item) => {
      const mS = !ts.search || config.searchFields.some((f) => String(item[f] || '').toLowerCase().includes(ts.search.toLowerCase()));
      const mF = ts.filter === 'ALL' || item[config.filterField] === ts.filter;
      const mC = !ts.chartFilter || String(item[config.chartFilterField] || '').toLowerCase() === String(ts.chartFilter).toLowerCase();
      return mS && mF && mC;
    });
    const start = (ts.page - 1) * ts.pageSize;
    items.slice(start, start + ts.pageSize).forEach((it) => {
      if (checked) ts.selected.add(it.id);
      else ts.selected.delete(it.id);
    });
    renderCurrentView(false);
  },
  clearTableSelection(key) {
    getTableState(key).selected.clear();
    renderCurrentView(false);
  },
  quickCycleStatus(key, id) {
    const config = getEntityConfig(key);
    const item = state[key].find((i) => i.id === id);
    if (!config || !item) return;
    const cycle = config.statusCycle || ['Draft', 'Active'];
    const next = cycle[(cycle.indexOf(item.status) + 1) % cycle.length];
    item.status = next;
    saveState();
    renderCurrentView(false);
    showToast(`Status diubah ke ${next}`, 'info');
  },
  bulkCycleStatus(key) {
    const ts = getTableState(key);
    const config = getEntityConfig(key);
    const cycle = config.statusCycle || ['Draft', 'Active'];
    state[key].forEach((item) => {
      if (ts.selected.has(item.id)) {
        item.status = cycle[(cycle.indexOf(item.status) + 1) % cycle.length];
      }
    });
    ts.selected.clear();
    saveState();
    renderCurrentView(false);
    showToast('Status baris terpilih berhasil diperbarui!', 'success');
  },
  confirmDeleteRow(key, id) {
    openConfirm('Hapus Data Ini?', 'Data yang dihapus akan langsung memperbarui KPI dan grafik terkait.', () => {
      state[key] = state[key].filter((i) => i.id !== id);
      getTableState(key).selected.delete(id);
      saveState();
      renderCurrentView(true);
      showToast('Data berhasil dihapus', 'success');
    });
  },
  confirmBulkDelete(key) {
    const ts = getTableState(key);
    const count = ts.selected.size;
    if (!count) return;
    openConfirm(`Hapus ${count} Data Terpilih?`, 'Seluruh baris yang dicentang akan dihapus secara permanen.', () => {
      state[key] = state[key].filter((i) => !ts.selected.has(i.id));
      ts.selected.clear();
      saveState();
      renderCurrentView(true);
      showToast(`${count} data berhasil dihapus`, 'success');
    });
  },

  openCrudModal,
  submitCrudForm,
  openDetailDrawer,
  renderChatHistory,
};

// Global Keyboard Esc & Outside Click Handlers
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    closeAllDropdowns();
    closeModal('crudModal');
    closeModal('detailDrawer');
    closeModal('confirmModal');
    closeModal('upgradeModal');
    HeroesApp.toggleMobileSidebar(false);
  }
});

document.addEventListener('click', (e) => {
  const insideDropdown = e.target.closest('#notifDropdown, #topbarProfileMenu, #sidebarProfileMenu, #globalSearchDropdown, #composerSettingsPopover, #composerOptionsPopover, #globalSearchInput, button[onclick*="toggleDropdown"]');
  if (!insideDropdown) closeAllDropdowns();
});

// Boot App
window.addEventListener('DOMContentLoaded', () => {
  renderCurrentView(true);
});
