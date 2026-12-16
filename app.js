/**
 * Sistem Kutipan Yuran Kelab Staf - Frontend Logic, Layout Toggle, Magic Link, Overpayment, Data Protection & Multi-Year Support
 */

const STORAGE_KEY = 'kelab_staf_yuran_v1';
const LAYOUT_KEY = 'kelab_staf_layout_mode';
const MONTHS_SHORT = ['J', 'F', 'M', 'A', 'M', 'J', 'J', 'O', 'S', 'O', 'N', 'D'];
const MONTHS_FULL = [
  'Januari', 'Februari', 'Mac', 'April', 'Mei', 'Jun',
  'Julai', 'Ogos', 'September', 'Oktober', 'November', 'Disember'
];
const MONTHS_CODE = ['Jan', 'Feb', 'Mac', 'Apr', 'Mei', 'Jun', 'Jul', 'Ogo', 'Sep', 'Okt', 'Nov', 'Dis'];
const BANK_ICON_BASE = 'icons/Malaysia%20Payment%20Logos/';
const BANK_FOLDERS_CACHE_KEY = 'kelab_staf_bank_folders_v1';
const MALAYSIA_BANKS = [
  { name: 'Maybank', folder: 'Maybank' },
  { name: 'CIMB Bank', folder: 'CIMB Bank' },
  { name: 'Public Bank', folder: 'Public Bank' },
  { name: 'RHB Bank', folder: 'RHB Bank' },
  { name: 'Hong Leong Bank', folder: 'Hong Leong Bank' },
  { name: 'AmBank', folder: 'AmBank' },
  { name: 'Bank Islam', folder: 'Bank Islam' },
  { name: 'Bank Rakyat', folder: 'Bank Rakyat' },
  { name: 'Bank Muamalat', folder: 'Bank Muamalat' },
  { name: 'BSN', folder: 'BSN' },
  { name: 'Affin Bank', folder: 'Affin Bank' },
  { name: 'Alliance Bank', folder: 'Alliance Bank' },
  { name: 'OCBC Bank', folder: 'OCBC Bank' },
  { name: 'UOB', folder: 'UOB' },
  { name: 'HSBC', folder: 'HSBC' },
  { name: 'Standard Chartered', folder: 'Standard Chartered' },
  { name: 'Agrobank', folder: 'Agrobank' },
  { name: 'Al Rajhi Bank', folder: 'Al Rajhi Bank' },
  { name: 'Kuwait Finance House', folder: 'Kuwait Finance House' },
  { name: 'MBSB Bank', folder: 'MBSB Bank' },
  { name: 'Citibank', folder: 'Citibank' },
  { name: 'GXBank', folder: 'GXBank' },
  { name: 'AEON Bank', folder: 'AEON Bank' },
  { name: 'Boost', folder: 'Boost' },
  { name: "Touch 'n Go eWallet", folder: "Touch 'n Go eWallet" },
  { name: 'DuitNow', folder: 'DuitNow' },
  { name: 'GrabPay', folder: 'GrabPay' }
];

let state = {
  settings: {
    schoolName: '',
    clubName: '',
    year: new Date().getFullYear(),
    monthlyFee: 10,
    openingBalance: 0,
    openingBalances: {},
    treasurerName: '',
    auditorName: '',
    gasUrl: ''
  },
  members: [],
  payments: [],
  expenses: [],
  donations: []
};

let selectedMemberId = null;
let selectedPaymentMethod = 'Tunai';
let selectedBankName = '';
let activeReceipt = null;
let editingMemberId = null;
let memberTabStatus = 'aktif';
let jadualFilter = 'all';
let finFilter = 'all';
let currentLayoutMode = 'mobile';
let pendingDangerAction = null;

// ==================== INITIALIZATION ====================
document.addEventListener('DOMContentLoaded', () => {
  initLayoutMode();
  loadLocalState();
  checkMagicLinkParam();
  populateMonthSelects();
  bindEvents();
  renderAll();
  loadBankFoldersFromGitHub();

  if (state.settings.gasUrl) {
    pullFromGas();
  }
});

// ==================== 1. LAPTOP vs MOBILE LAYOUT TOGGLE ====================
function initLayoutMode() {
  const savedMode = localStorage.getItem(LAYOUT_KEY);
  if (savedMode === 'laptop' || savedMode === 'mobile') {
    currentLayoutMode = savedMode;
  } else {
    currentLayoutMode = window.innerWidth >= 768 ? 'laptop' : 'mobile';
  }
  applyLayoutMode(currentLayoutMode, false);
}

function applyLayoutMode(mode, save = true) {
  currentLayoutMode = mode;
  const shell = document.getElementById('app-shell');
  const toggleBtn = document.getElementById('btn-toggle-layout');

  if (mode === 'laptop') {
    shell.classList.remove('mode-mobile');
    shell.classList.add('mode-laptop');
    document.body.classList.add('desktop-modal');
    toggleBtn.textContent = '📱 Mobile';
    toggleBtn.title = 'Tukar ke Paparan Mobile';
  } else {
    shell.classList.remove('mode-laptop');
    shell.classList.add('mode-mobile');
    document.body.classList.remove('desktop-modal');
    toggleBtn.textContent = '💻 Laptop';
    toggleBtn.title = 'Tukar ke Paparan Laptop';
  }

  if (save) {
    localStorage.setItem(LAYOUT_KEY, mode);
  }
}

// ==================== 2. MAGIC LINK (?gas=...) AUTO-CONNECT ====================
function checkMagicLinkParam() {
  const params = new URLSearchParams(window.location.search);
  const gasParam = params.get('gas');
  if (gasParam && gasParam.trim().startsWith('https://script.google.com/')) {
    state.settings.gasUrl = gasParam.trim();
    saveLocalState();
    showToast('Pautan Google Sheets disambungkan secara automatik!');
  }
}

function getMagicLinkUrl() {
  if (!state.settings.gasUrl) return '';
  const baseUrl = window.location.origin + window.location.pathname;
  return `${baseUrl}?gas=${encodeURIComponent(state.settings.gasUrl)}`;
}

// ==================== STORAGE & DEMO SEED ====================
function loadLocalState() {
  const saved = localStorage.getItem(STORAGE_KEY);
  if (saved) {
    try {
      const parsed = JSON.parse(saved);
      state = {
        ...state,
        ...parsed,
        settings: { ...state.settings, ...(parsed.settings || {}) }
      };
      if (!state.settings.openingBalances || typeof state.settings.openingBalances !== 'object') {
        state.settings.openingBalances = {};
      }
      const initYr = String(state.settings.year || new Date().getFullYear());
      if (state.settings.openingBalances[initYr] === undefined && Number(state.settings.openingBalance) > 0) {
        state.settings.openingBalances[initYr] = Number(state.settings.openingBalance);
      }
    } catch (e) {
      console.error('Gagal baca localStorage:', e);
    }
  } else {
    // Aplikasi baharu bermula kosong (0 rekod) bagi mengelakkan data contoh bercampur
    saveLocalState();
  }
}

function saveLocalState() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

function hasRealRecords() {
  return (
    state.members.length > 0 ||
    state.payments.length > 0 ||
    state.expenses.length > 0 ||
    state.donations.length > 0
  );
}

function seedDemoData() {
  const yr = new Date().getFullYear();
  state.settings.schoolName = 'SK Taman Contoh';
  state.settings.clubName = 'Kelab Staf';
  state.settings.year = yr;
  state.settings.monthlyFee = 10;
  state.settings.openingBalance = 2350;
  state.settings.openingBalances = { [yr]: 2350 };
  state.settings.treasurerName = 'Puan Rohana';
  state.settings.auditorName = 'Encik Ahmad bin Salleh';
  state.members = [
    { id: 'M001', name: 'Amirul Ashraf Bin Yusof', phone: '0123456789', joinYear: yr, startMonth: 1, endMonth: 12, status: 'aktif', archiveReason: '' },
    { id: 'M002', name: 'Luqman Hakim Bin Ariff', phone: '0198765432', joinYear: yr, startMonth: 1, endMonth: 12, status: 'aktif', archiveReason: '' },
    { id: 'M003', name: 'Ahmad Afdzal Bin Dzulqarnain', phone: '0112233445', joinYear: yr, startMonth: 1, endMonth: 12, status: 'aktif', archiveReason: '' },
    { id: 'M004', name: 'Abrisham Bin Tumpat', phone: '0134455667', joinYear: yr, startMonth: 1, endMonth: 12, status: 'aktif', archiveReason: '' },
    { id: 'M005', name: 'Mohd Rizal bin Ahmad', phone: '0175566778', joinYear: yr, startMonth: 1, endMonth: 12, status: 'aktif', archiveReason: '' },
    { id: 'M006', name: 'Maria Kuan', phone: '0167788990', joinYear: yr, startMonth: 1, endMonth: 12, status: 'aktif', archiveReason: '' },
    { id: 'M007', name: 'Hafiz bin Rahman', phone: '0148899001', joinYear: yr, startMonth: 1, endMonth: 5, status: 'arkib', archiveReason: 'Pindah keluar' }
  ];
  state.payments = [
    { sessionYear: yr, receiptNo: `R-${yr}-0001`, date: `${yr}-01-15`, time: '09:15 AM', memberId: 'M001', memberName: 'Amirul Ashraf Bin Yusof', amount: 120, method: 'Pindahan Bank', monthsCovered: `Jan - Dis ${yr}`, notes: '' },
    { sessionYear: yr, receiptNo: `R-${yr}-0002`, date: `${yr}-02-10`, time: '10:30 AM', memberId: 'M002', memberName: 'Luqman Hakim Bin Ariff', amount: 120, method: 'Tunai', monthsCovered: `Jan - Dis ${yr}`, notes: '' },
    { sessionYear: yr, receiptNo: `R-${yr}-0003`, date: `${yr}-03-05`, time: '11:05 AM', memberId: 'M003', memberName: 'Ahmad Afdzal Bin Dzulqarnain', amount: 80, method: 'DuitNow QR', monthsCovered: `Jan - Ogo ${yr}`, notes: '' },
    { sessionYear: yr, receiptNo: `R-${yr}-0004`, date: `${yr}-03-20`, time: '02:10 PM', memberId: 'M004', memberName: 'Abrisham Bin Tumpat', amount: 120, method: 'Tunai', monthsCovered: `Jan - Dis ${yr}`, notes: '' },
    { sessionYear: yr, receiptNo: `R-${yr}-0005`, date: `${yr}-04-02`, time: '08:45 AM', memberId: 'M005', memberName: 'Mohd Rizal bin Ahmad', amount: 30, method: 'Tunai', monthsCovered: `Jan - Mac ${yr}`, notes: '' },
    { sessionYear: yr, receiptNo: `R-${yr}-0006`, date: `${yr}-05-12`, time: '01:20 PM', memberId: 'M006', memberName: 'Maria Kuan', amount: 120, method: 'DuitNow QR', monthsCovered: `Jan - Dis ${yr}`, notes: '' },
    { sessionYear: yr, receiptNo: `R-${yr}-0007`, date: `${yr}-05-25`, time: '04:00 PM', memberId: 'M007', memberName: 'Hafiz bin Rahman', amount: 50, method: 'Tunai', monthsCovered: `Jan - Mei ${yr}`, notes: 'Pindah sekolah' }
  ];
  state.expenses = [
    { sessionYear: yr, voucherNo: `B-${yr}-0001`, date: `${yr}-02-18`, category: 'Jamuan / Mesyuarat', reason: 'Jamuan Mesyuarat Agung Kelab Staf', payee: 'Katering Sri Melati', amount: 350, notes: '' },
    { sessionYear: yr, voucherNo: `B-${yr}-0002`, date: `${yr}-05-16`, category: 'Hadiah / Cenderamata', reason: 'Hadiah Sambutan Hari Guru', payee: 'Kedai Cenderamata Maju', amount: 480, notes: '' }
  ];
  state.donations = [
    { sessionYear: yr, receiptNo: `S-${yr}-0001`, date: `${yr}-05-10`, donor: 'PIBG Sekolah', purpose: 'Sumbangan Majlis Hari Guru', amount: 500, method: 'Pindahan Bank', notes: '' }
  ];
  saveLocalState();
}

// ==================== BACKUP & RESTORE (JSON) ====================
function downloadJsonBackup(isAuto = false) {
  const payload = {
    exportedAt: new Date().toISOString(),
    app: 'Sistem Kutipan Yuran Kelab Staf',
    data: state
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  const stamp = todayISO();
  a.href = url;
  a.download = isAuto
    ? `AUTO-BACKUP-kelab-staf-${stamp}.json`
    : `backup-kelab-staf-${stamp}.json`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

function handleRestoreJsonFile(event) {
  const file = event.target.files && event.target.files[0];
  if (!file) return;

  const reader = new FileReader();
  reader.onload = (e) => {
    try {
      const parsed = JSON.parse(e.target.result);
      const restored = parsed.data ? parsed.data : parsed;

      if (!Array.isArray(restored.members) || !Array.isArray(restored.payments)) {
        showToast('Format fail sandaran JSON tidak sah.');
        return;
      }

      const currentGasUrl = state.settings.gasUrl;
      state.members = restored.members || [];
      state.payments = restored.payments || [];
      state.expenses = restored.expenses || [];
      state.donations = restored.donations || [];
      if (restored.settings) {
        state.settings = {
          ...state.settings,
          ...restored.settings,
          gasUrl: restored.settings.gasUrl || currentGasUrl
        };
      }
      if (!state.settings.openingBalances || typeof state.settings.openingBalances !== 'object') {
        state.settings.openingBalances = {};
      }
      const restoredYr = String(state.settings.year || new Date().getFullYear());
      if (state.settings.openingBalances[restoredYr] === undefined && Number(state.settings.openingBalance) > 0) {
        state.settings.openingBalances[restoredYr] = Number(state.settings.openingBalance);
      }

      saveLocalState();
      pushToGas();
      renderAll();
      showToast('Data berjaya dipulihkan daripada fail sandaran!');
    } catch (err) {
      console.error(err);
      showToast('Gagal membaca fail sandaran JSON.');
    } finally {
      event.target.value = '';
    }
  };
  reader.readAsText(file);
}

// ==================== TYPE-TO-CONFIRM DANGER MODAL ====================
function openDangerConfirmModal(actionType) {
  const titleEl = document.getElementById('danger-modal-title');
  const descEl = document.getElementById('danger-modal-desc');
  const backupNoticeEl = document.getElementById('danger-backup-notice');
  const promptEl = document.getElementById('danger-keyword-prompt');
  const inputEl = document.getElementById('danger-confirm-input');
  const execBtn = document.getElementById('btn-execute-danger-action');

  const recordsExist = hasRealRecords();
  backupNoticeEl.classList.toggle('hidden', !recordsExist);

  if (actionType === 'loadDemo') {
    pendingDangerAction = { type: 'loadDemo', keyword: 'CONTOH' };
    titleEl.textContent = '⚠️ Sahkan Muatkan Data Contoh';
    descEl.innerHTML = 'Semua senarai ahli, bayaran yuran, dan kewangan semasa akan <strong>digantikan dengan data contoh</strong> (dan disegerakkan jika Google Sheets aktif).';
    promptEl.innerHTML = 'Taip perkataan <strong>CONTOH</strong> di bawah untuk mengaktifkan butang pengesahan:';
    execBtn.textContent = 'Muatkan Data Contoh';
  } else {
    pendingDangerAction = { type: 'clearData', keyword: 'PADAM' };
    titleEl.textContent = '🚨 Sahkan Kosongkan Semua Data';
    descEl.innerHTML = 'Semua rekod ahli, bayaran yuran, perbelanjaan, dan sumbangan akan <strong>dipadamkan sepenuhnya</strong>.';
    promptEl.innerHTML = 'Taip perkataan <strong>PADAM</strong> di bawah untuk mengaktifkan butang pengesahan:';
    execBtn.textContent = 'Kosongkan Semua Data';
  }

  inputEl.value = '';
  execBtn.disabled = true;
  document.getElementById('modal-danger-confirm').classList.remove('hidden');
  setTimeout(() => inputEl.focus(), 100);
}

function executePendingDangerAction() {
  if (!pendingDangerAction) return;
  const inputVal = document.getElementById('danger-confirm-input').value.trim().toUpperCase();
  if (inputVal !== pendingDangerAction.keyword) return;

  const hadRecords = hasRealRecords();
  if (hadRecords) {
    downloadJsonBackup(true);
  }

  if (pendingDangerAction.type === 'loadDemo') {
    seedDemoData();
    pushToGas();
    renderAll();
    document.getElementById('modal-danger-confirm').classList.add('hidden');
    showToast(hadRecords
      ? 'Sandaran auto dimuat turun & data contoh dimuatkan!'
      : 'Data contoh berjaya dimuatkan!');
  } else if (pendingDangerAction.type === 'clearData') {
    const preservedGasUrl = state.settings.gasUrl || '';
    state.members = [];
    state.payments = [];
    state.expenses = [];
    state.donations = [];
    state.settings = {
      schoolName: '',
      clubName: '',
      year: new Date().getFullYear(),
      monthlyFee: 10,
      openingBalance: 0,
      openingBalances: {},
      treasurerName: '',
      auditorName: '',
      gasUrl: preservedGasUrl
    };
    selectedMemberId = null;
    saveLocalState();
    pushToGas();
    renderAll();
    document.getElementById('modal-danger-confirm').classList.add('hidden');
    showToast(hadRecords
      ? 'Sandaran auto dimuat turun & semua data telah dikosongkan.'
      : 'Semua data & maklumat kelab telah dikosongkan.');
  }

  pendingDangerAction = null;
}

// ==================== MULTI-YEAR HELPERS ====================
function getRecordYear(rec, docNoField) {
  if (rec && rec.sessionYear) return Number(rec.sessionYear);
  const docMatch = String((rec && rec[docNoField]) || '').match(/\b(20\d{2})\b/);
  if (docMatch) return Number(docMatch[1]);
  const dateMatch = String((rec && rec.date) || '').match(/^(20\d{2})-/);
  if (dateMatch) return Number(dateMatch[1]);
  return Number(state.settings.year) || new Date().getFullYear();
}

function getSessionPayments(year = Number(state.settings.year)) {
  return state.payments.filter(p => getRecordYear(p, 'receiptNo') === Number(year));
}

function getSessionExpenses(year = Number(state.settings.year)) {
  return state.expenses.filter(e => getRecordYear(e, 'voucherNo') === Number(year));
}

function getSessionDonations(year = Number(state.settings.year)) {
  return state.donations.filter(d => getRecordYear(d, 'receiptNo') === Number(year));
}

function getOpeningBalanceForYear(year = Number(state.settings.year)) {
  const map = state.settings.openingBalances || {};
  const key = String(year);
  if (map[key] !== undefined && map[key] !== null && map[key] !== '') {
    return Number(map[key]) || 0;
  }
  if (Object.keys(map).length === 0 && Number(year) === Number(state.settings.year)) {
    return Number(state.settings.openingBalance) || 0;
  }
  return 0;
}

function setOpeningBalanceForYear(year, amount) {
  if (!state.settings.openingBalances || typeof state.settings.openingBalances !== 'object') {
    state.settings.openingBalances = {};
  }
  const val = Number(amount) || 0;
  state.settings.openingBalances[String(year)] = val;
  if (Number(year) === Number(state.settings.year)) {
    state.settings.openingBalance = val;
  }
}

function getMemberYearBounds(member, year = Number(state.settings.year)) {
  const yr = Number(year);
  const joinYr = Number(member.joinYear || 0);
  if (joinYr && yr < joinYr) {
    return { start: 13, end: 0 };
  }
  if (member.status === 'aktif' && joinYr && yr > joinYr) {
    return { start: 1, end: 12 };
  }
  return {
    start: Number(member.startMonth) || 1,
    end: Number(member.endMonth) || 12
  };
}

function carryForwardFromPreviousYear() {
  const currentYr = Number(state.settings.year);
  const prevYr = currentYr - 1;
  const prevFin = getFinancialSummary(prevYr);
  const closingPrev = Number(prevFin.currentBalance) || 0;

  const ok = confirm(
    `Bawa baki akhir tahun ${prevYr} (RM ${closingPrev.toFixed(2)}) sebagai Baki Awal tahun ${currentYr}?`
  );
  if (!ok) return;

  setOpeningBalanceForYear(currentYr, closingPrev);
  saveLocalState();
  pushToGas();
  renderAll();
  showToast(`Baki akhir ${prevYr} (RM ${closingPrev.toFixed(2)}) dibawa ke tahun ${currentYr}!`);
}

// ==================== CALCULATIONS ====================
function getMemberStats(member, year = Number(state.settings.year)) {
  const fee = Number(state.settings.monthlyFee) || 10;
  const { start, end } = getMemberYearBounds(member, year);

  const eligibleMonths = [];
  for (let m = start; m <= end; m++) {
    eligibleMonths.push(m);
  }

  const annualDue = eligibleMonths.length * fee;
  const totalPaid = getSessionPayments(year)
    .filter(p => p.memberId === member.id)
    .reduce((sum, p) => sum + Number(p.amount), 0);

  const now = new Date();
  const sysYear = Number(year);
  const cutoffMonth = sysYear < now.getFullYear() ? 12 : (sysYear > now.getFullYear() ? 1 : now.getMonth() + 1);

  const dueToDateMonths = eligibleMonths.filter(m => m <= cutoffMonth);
  const dueToDate = dueToDateMonths.length * fee;
  const arrearsToDate = Math.max(0, dueToDate - totalPaid);
  const arrearsMonthsCount = Math.ceil(arrearsToDate / fee);
  const annualBalance = Math.max(0, annualDue - totalPaid);

  let pool = totalPaid;
  const monthCells = [];
  for (let m = 1; m <= 12; m++) {
    if (m < start || m > end) {
      monthCells.push({ month: m, status: 'inactive', paid: 0 });
    } else if (pool >= fee) {
      monthCells.push({ month: m, status: 'paid', paid: fee });
      pool -= fee;
    } else if (pool > 0) {
      monthCells.push({ month: m, status: 'partial', paid: pool });
      pool = 0;
    } else {
      monthCells.push({ month: m, status: 'unpaid', paid: 0 });
    }
  }

  return {
    annualDue,
    totalPaid,
    arrearsToDate,
    arrearsMonthsCount,
    annualBalance,
    isPaidFull: annualBalance <= 0,
    monthCells
  };
}

function getFinancialSummary(year = Number(state.settings.year)) {
  const opening = getOpeningBalanceForYear(year);
  const totalFees = getSessionPayments(year).reduce((s, p) => s + Number(p.amount), 0);
  const totalDonations = getSessionDonations(year).reduce((s, d) => s + Number(d.amount), 0);
  const totalExpenses = getSessionExpenses(year).reduce((s, e) => s + Number(e.amount), 0);
  const currentBalance = opening + totalFees + totalDonations - totalExpenses;

  return { opening, totalFees, totalDonations, totalExpenses, currentBalance };
}

function calculateMonthsCoveredText(member, prevPaid, addedAmount) {
  const fee = Number(state.settings.monthlyFee) || 10;
  const yr = Number(state.settings.year);
  const { start, end } = getMemberYearBounds(member, yr);

  const eligible = [];
  for (let m = start; m <= end; m++) eligible.push(m);

  const covered = [];
  eligible.forEach((m, idx) => {
    const slotStart = idx * fee;
    const slotEnd = (idx + 1) * fee;
    if (prevPaid < slotEnd && (prevPaid + addedAmount) > slotStart) {
      covered.push(MONTHS_CODE[m - 1]);
    }
  });

  if (covered.length === 0) return `Yuran Kelab Staf ${yr}`;
  if (covered.length === 1) return `${covered[0]} ${yr}`;
  return `${covered[0]} - ${covered[covered.length - 1]} ${yr}`;
}

// ==================== RENDERING ====================
function renderAll() {
  renderHeader();
  renderDashboard();
  renderJadual();
  renderRekodMemberList();
  renderSelectedMemberBox();
  renderBankGrid();
  renderAhliList();
  renderKewangan();
  renderSettingsForm();
}

const SVG_SYNCING = `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-refresh-cw preview-icon"><path d="M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8"/><path d="M21 3v5h-5"/><path d="M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16"/><path d="M8 16H3v5"/></svg>`;

const SVG_SYNCED = `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-cloud-check preview-icon"><path d="m17 15-5.5 5.5L9 18"/><path d="M5.516 16.07A7 7 0 1 1 15.71 8h1.79a4.5 4.5 0 0 1 3.501 7.327"/></svg>`;

const SVG_LOCAL = `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-wifi-off preview-icon"><path d="M12 20h.01"/><path d="M8.5 16.429a5 5 0 0 1 7 0"/><path d="M5 12.859a10 10 0 0 1 5.17-2.69"/><path d="M19 12.859a10 10 0 0 0-2.007-1.523"/><path d="M2 8.82a15 15 0 0 1 4.177-2.643"/><path d="M22 8.82a15 15 0 0 0-11.288-3.764"/><path d="m2 2 20 20"/></svg>`;

const SVG_ERROR = `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-cloud-exclamation-point preview-icon"><path d="M12 12v4"/><path d="M12 20h.01"/><path d="M8.128 16.949A7 7 0 1 1 15.71 8h1.79a1 1 0 0 1 0 9h-1.642"/></svg>`;

function setSyncStatus(status) {
  const pill = document.getElementById('sync-indicator');
  const dot = document.getElementById('sync-dot');
  const lbl = document.getElementById('sync-label');
  const iconWrap = document.getElementById('sync-icon-wrap');
  if (!pill || !lbl || !iconWrap) return;

  pill.classList.remove('is-synced', 'is-syncing', 'is-error');

  if (status === 'syncing') {
    pill.classList.add('is-syncing');
    pill.title = 'Sedang menyegerak data dengan Google Sheets...';
    dot.classList.add('hidden');
    lbl.textContent = 'Syncing...';
    iconWrap.innerHTML = SVG_SYNCING;
    iconWrap.classList.remove('hidden');
  } else if (status === 'synced') {
    pill.classList.add('is-synced');
    pill.title = 'Data disegerakkan. Klik untuk segerak semula sekarang.';
    dot.classList.add('hidden');
    lbl.textContent = 'Synced';
    iconWrap.innerHTML = SVG_SYNCED;
    iconWrap.classList.remove('hidden');
  } else if (status === 'error') {
    pill.classList.add('is-error');
    pill.title = 'Gagal segerak. Klik untuk cuba semula.';
    dot.classList.add('hidden');
    lbl.textContent = 'Sync Failed';
    iconWrap.innerHTML = SVG_ERROR;
    iconWrap.classList.remove('hidden');
  } else {
    // Mod Lokal (tiada URL Google Apps Script)
    pill.title = 'Mod Lokal. Klik untuk sambungkan Google Sheets.';
    dot.classList.add('hidden');
    lbl.textContent = 'Local Mode';
    iconWrap.innerHTML = SVG_LOCAL;
    iconWrap.classList.remove('hidden');
  }
}

function renderHeader() {
  const school = state.settings.schoolName.trim() || 'Nama Sekolah Belum Diisi';
  const club = state.settings.clubName.trim() || 'Kelab Staf';
  const activeYear = Number(state.settings.year) || new Date().getFullYear();

  document.getElementById('hdr-school-name').textContent = school;
  document.getElementById('hdr-club-subtitle').textContent = `${club} · Yuran`;

  const yearSelect = document.getElementById('hdr-year-select');
  if (yearSelect) {
    const nowYr = new Date().getFullYear();
    const yearsSet = new Set([nowYr - 1, nowYr, nowYr + 1, activeYear]);
    state.payments.forEach(p => yearsSet.add(getRecordYear(p, 'receiptNo')));
    state.expenses.forEach(e => yearsSet.add(getRecordYear(e, 'voucherNo')));
    state.donations.forEach(d => yearsSet.add(getRecordYear(d, 'receiptNo')));

    const sortedYears = Array.from(yearsSet).filter(Boolean).sort((a, b) => a - b);
    yearSelect.innerHTML = sortedYears
      .map(y => `<option value="${y}" ${y === activeYear ? 'selected' : ''}>${y}</option>`)
      .join('');
  }

  if (state.settings.gasUrl) {
    setSyncStatus('synced');
  } else {
    setSyncStatus('local');
  }
}

function renderDashboard() {
  const hr = new Date().getHours();
  const greet = hr < 12 ? 'Selamat pagi:' : (hr < 18 ? 'Selamat petang:' : 'Selamat malam:');
  document.getElementById('dash-greeting').textContent = greet;
  document.getElementById('dash-treasurer-name').textContent =
    state.settings.treasurerName.trim() || 'Bendahari (Belum Ditetapkan)';
  document.getElementById('dash-year-label').textContent = `KUTIPAN YURAN ${state.settings.year}`;

  const activeMembers = state.members.filter(m => m.status === 'aktif');
  const allStats = activeMembers.map(m => ({ member: m, stats: getMemberStats(m) }));

  const totalCollected = getSessionPayments(state.settings.year).reduce((s, p) => s + Number(p.amount), 0);
  const annualTarget = state.members.reduce((s, m) => s + getMemberStats(m).annualDue, 0);
  const pct = annualTarget > 0 ? Math.min(100, Math.round((totalCollected / annualTarget) * 100)) : 0;

  const paidFullCount = allStats.filter(x => x.stats.isPaidFull).length;
  const totalArrears = allStats.reduce((s, x) => s + x.stats.arrearsToDate, 0);

  document.getElementById('dash-total-collected').textContent = `RM ${formatNum(totalCollected)}`;
  document.getElementById('dash-progress-bar').style.width = `${pct}%`;
  document.getElementById('dash-progress-pct').textContent = `${pct}% daripada sasaran tahunan`;
  document.getElementById('dash-annual-target').textContent = `RM ${formatNum(annualTarget)}`;

  document.getElementById('dash-active-count').textContent = activeMembers.length;
  document.getElementById('dash-paid-full-count').textContent = `${paidFullCount}/${activeMembers.length}`;
  document.getElementById('dash-total-arrears').textContent = `RM ${formatNum(totalArrears)}`;

  const listEl = document.getElementById('dash-action-list');
  if (activeMembers.length === 0) {
    listEl.innerHTML = `<div class="form-card" style="text-align:center;color:#64748b;">Belum ada ahli didaftarkan. Pergi ke tab <strong>Ahli</strong> untuk menambah atau import senarai guru.</div>`;
    return;
  }

  const needAction = allStats
    .filter(x => x.stats.arrearsToDate > 0)
    .sort((a, b) => b.stats.arrearsToDate - a.stats.arrearsToDate);

  if (needAction.length === 0) {
    listEl.innerHTML = `<div class="form-card" style="text-align:center;color:#16a34a;font-weight:700;">🎉 Semua ahli aktif telah menjelaskan yuran semasa!</div>`;
    return;
  }

  listEl.innerHTML = needAction.slice(0, 8).map(({ member, stats }) => `
    <div class="item-card" onclick="jumpToPayment('${member.id}')">
      <div class="avatar-circle">${getInitials(member.name)}</div>
      <div class="item-main">
        <strong>${escapeHtml(member.name)}</strong>
        <small>${stats.arrearsMonthsCount} bulan tertunggak</small>
      </div>
      <span class="badge-danger">RM ${formatNum(stats.arrearsToDate)}</span>
    </div>
  `).join('');
}

function renderJadual() {
  document.getElementById('jadual-rate-badge').textContent = `RM${state.settings.monthlyFee} / bln`;
  const q = document.getElementById('jadual-search').value.toLowerCase().trim();

  const rows = state.members
    .filter(m => m.name.toLowerCase().includes(q))
    .map(m => ({ member: m, stats: getMemberStats(m) }))
    .filter(({ member, stats }) => {
      if (jadualFilter === 'arrears') return member.status === 'aktif' && stats.arrearsToDate > 0;
      if (jadualFilter === 'paid') return stats.isPaidFull;
      return true;
    });

  const tbody = document.getElementById('jadual-table-body');
  if (rows.length === 0) {
    tbody.innerHTML = `<tr><td colspan="15" style="padding:20px;color:#64748b;">Tiada rekod ahli untuk dipaparkan.</td></tr>`;
    return;
  }

  tbody.innerHTML = rows.map(({ member, stats }) => {
    const cellsHtml = stats.monthCells.map(c => {
      if (c.status === 'paid') return `<td class="cell-paid">✓</td>`;
      if (c.status === 'partial') return `<td class="cell-partial">${c.paid}</td>`;
      if (c.status === 'inactive') return `<td class="cell-unpaid">-</td>`;
      return `<td class="cell-unpaid">•</td>`;
    }).join('');

    return `
      <tr onclick="jumpToPayment('${member.id}')" style="cursor:pointer;">
        <td class="sticky-col">${escapeHtml(member.name)} ${member.status === 'arkib' ? '(Arkib)' : ''}</td>
        ${cellsHtml}
        <td><strong>RM${formatNum(stats.totalPaid)}</strong></td>
        <td class="${stats.annualBalance > 0 ? 'text-danger' : 'text-success'}"><strong>RM${formatNum(stats.annualBalance)}</strong></td>
      </tr>
    `;
  }).join('');
}

function renderRekodMemberList() {
  const q = document.getElementById('rekod-search-member').value.toLowerCase().trim();
  const activeMembers = state.members.filter(m => m.status === 'aktif' && m.name.toLowerCase().includes(q));

  const listEl = document.getElementById('rekod-member-list');
  if (activeMembers.length === 0) {
    listEl.innerHTML = `<div class="locked-placeholder">Tiada ahli aktif dijumpai.</div>`;
    return;
  }

  listEl.innerHTML = activeMembers.map(m => {
    const stats = getMemberStats(m);
    const badge = stats.annualBalance > 0
      ? `<span class="badge-danger">RM${formatNum(stats.annualBalance)}</span>`
      : `<span class="badge-success">Habis bayar</span>`;
    return `
      <div class="item-card" onclick="selectMemberForPayment('${m.id}')">
        <div class="avatar-circle">${getInitials(m.name)}</div>
        <div class="item-main">
          <strong>${escapeHtml(m.name)}</strong>
          <small>${stats.arrearsMonthsCount > 0 ? `${stats.arrearsMonthsCount} bulan tertunggak` : 'Tiada tunggakan semasa'}</small>
        </div>
        ${badge}
      </div>
    `;
  }).join('');
}

function selectMemberForPayment(memberId) {
  selectedMemberId = memberId;
  renderSelectedMemberBox();
}

function renderSelectedMemberBox() {
  const selectBox = document.getElementById('rekod-step-select');
  const selectedBox = document.getElementById('rekod-selected-box');
  const changeBtn = document.getElementById('btn-change-member');
  const lockedMsg = document.getElementById('rekod-locked-msg');
  const unlockedFields = document.getElementById('rekod-unlocked-fields');

  const member = state.members.find(m => m.id === selectedMemberId);
  if (!member) {
    selectBox.classList.remove('hidden');
    selectedBox.classList.add('hidden');
    changeBtn.classList.add('hidden');
    lockedMsg.classList.remove('hidden');
    unlockedFields.classList.add('hidden');
    return;
  }

  selectBox.classList.add('hidden');
  selectedBox.classList.remove('hidden');
  changeBtn.classList.remove('hidden');
  lockedMsg.classList.add('hidden');
  unlockedFields.classList.remove('hidden');

  const stats = getMemberStats(member);
  const fee = Number(state.settings.monthlyFee) || 10;

  document.getElementById('sel-member-avatar').textContent = getInitials(member.name);
  document.getElementById('sel-member-name').textContent = member.name;
  document.getElementById('sel-member-paid-summary').textContent = `Dibayar RM${formatNum(stats.totalPaid)} daripada RM${formatNum(stats.annualDue)}`;

  const badge = document.getElementById('sel-member-arrears-badge');
  if (stats.annualBalance > 0) {
    badge.className = 'badge-danger';
    badge.textContent = `Baki RM${formatNum(stats.annualBalance)}`;
  } else {
    badge.className = 'badge-success';
    badge.textContent = 'Habis bayar';
  }

  document.getElementById('sel-member-months-grid').innerHTML = stats.monthCells.map((c, idx) => `
    <div class="m-pill ${c.status}">${MONTHS_SHORT[idx]}</div>
  `).join('');

  // Quick chips
  const chips = [];
  if (stats.arrearsToDate > 0) {
    chips.push({ label: `Langsai tunggakan RM${formatNum(stats.arrearsToDate)}`, val: stats.arrearsToDate, highlight: true });
  }
  if (stats.annualBalance > 0 && stats.annualBalance !== stats.arrearsToDate) {
    chips.push({ label: `Habis setahun RM${formatNum(stats.annualBalance)}`, val: stats.annualBalance, highlight: true });
  }
  chips.push({ label: `RM${fee}`, val: fee });
  chips.push({ label: `RM${fee * 3}`, val: fee * 3 });
  chips.push({ label: `RM${fee * 6}`, val: fee * 6 });

  document.getElementById('pay-quick-chips').innerHTML = chips.map(ch => `
    <button type="button" class="chip-btn ${ch.highlight ? 'highlight' : ''}" onclick="setPaymentAmount(${ch.val})">${ch.label}</button>
  `).join('');

  document.getElementById('pay-date').value = todayISO();
  updateCoveredPreview();
}

function renderBankGrid() {
  const grid = document.getElementById('bank-grid');
  if (!grid) return;

  const searchInput = document.getElementById('bank-search-input');
  const q = searchInput ? searchInput.value.toLowerCase().trim() : '';

  const filtered = MALAYSIA_BANKS.filter(b => b.name.toLowerCase().includes(q));
  if (filtered.length === 0) {
    grid.innerHTML = `<div style="grid-column:1/-1;text-align:center;color:#64748b;font-size:12px;padding:12px;">Tiada bank dijumpai.</div>`;
    return;
  }

  grid.innerHTML = filtered.map(bank => {
    const isActive = selectedBankName === bank.name ? 'active' : '';
    const imgSrc = `${BANK_ICON_BASE}${encodeURIComponent(bank.folder)}/Square.png`;
    return `
      <button type="button" class="bank-btn ${isActive}" data-bank="${escapeHtml(bank.name)}">
        <img
          src="${imgSrc}"
          alt="${escapeHtml(bank.name)}"
          class="bank-logo"
          loading="lazy"
          onerror="this.style.display='none'"
        />
        <span>${escapeHtml(bank.name)}</span>
      </button>
    `;
  }).join('');
}

async function loadBankFoldersFromGitHub() {
  const cached = localStorage.getItem(BANK_FOLDERS_CACHE_KEY);
  if (cached) {
    try {
      const parsed = JSON.parse(cached);
      if (Array.isArray(parsed) && parsed.length > 0) {
        MALAYSIA_BANKS.splice(0, MALAYSIA_BANKS.length, ...parsed);
        renderBankGrid();
        return;
      }
    } catch (e) {}
  }

  try {
    const res = await fetch(
      'https://api.github.com/repos/bibliophilical/rekod-pembayaran-kewangan/contents/icons/Malaysia%20Payment%20Logos'
    );
    const items = await res.json();
    if (Array.isArray(items)) {
      const dirs = items
        .filter(item => item.type === 'dir')
        .map(item => ({ name: item.name, folder: item.name }))
        .sort((a, b) => a.name.localeCompare(b.name));

      if (dirs.length > 0) {
        MALAYSIA_BANKS.splice(0, MALAYSIA_BANKS.length, ...dirs);
        localStorage.setItem(BANK_FOLDERS_CACHE_KEY, JSON.stringify(dirs));
        renderBankGrid();
      }
    }
  } catch (err) {
    console.warn('Menggunakan senarai bank sandaran:', err);
  }
}

function setPaymentAmount(val) {
  document.getElementById('pay-amount').value = val;
  updateCoveredPreview();
}

// ==================== 3. REAL-TIME OVERPAYMENT DETECTION ====================
function updateCoveredPreview() {
  const member = state.members.find(m => m.id === selectedMemberId);
  const amt = Number(document.getElementById('pay-amount').value) || 0;
  const preview = document.getElementById('pay-covered-preview');
  const overpayBox = document.getElementById('overpayment-alert-box');

  if (!member || amt <= 0) {
    preview.textContent = 'Masukkan jumlah bayaran untuk lihat bulan diliputi.';
    overpayBox.classList.add('hidden');
    return;
  }

  const stats = getMemberStats(member);
  const covered = calculateMonthsCoveredText(member, stats.totalPaid, amt);
  preview.textContent = `Bulan diliputi: ${covered}`;

  const excess = amt - stats.annualBalance;
  if (excess > 0) {
    overpayBox.classList.remove('hidden');
    document.getElementById('overpay-excess-text').textContent = `RM ${excess.toFixed(2)}`;
    document.getElementById('overpay-bal-text').textContent = `RM ${stats.annualBalance.toFixed(2)}`;

    document.getElementById('lbl-overpay-donation').innerHTML =
      `Masukkan lebihan (<strong>RM ${excess.toFixed(2)}</strong>) ke dalam <strong>Sumbangan</strong> (Yuran direkod: RM ${stats.annualBalance.toFixed(2)})`;
    document.getElementById('lbl-overpay-cap').innerHTML =
      `Hadkan bayaran kepada baki yuran (<strong>RM ${stats.annualBalance.toFixed(2)}</strong>) sahaja (baki tunai dipulangkan)`;
    document.getElementById('lbl-overpay-full').innerHTML =
      `Rekodkan jumlah penuh (<strong>RM ${amt.toFixed(2)}</strong>) sebagai bayaran yuran`;
  } else {
    overpayBox.classList.add('hidden');
  }
}

function renderAhliList() {
  const aktif = state.members.filter(m => m.status === 'aktif');
  const arkib = state.members.filter(m => m.status === 'arkib');
  document.getElementById('count-aktif').textContent = aktif.length;
  document.getElementById('count-arkib').textContent = arkib.length;

  const q = document.getElementById('ahli-search').value.toLowerCase().trim();
  const filtered = (memberTabStatus === 'aktif' ? aktif : arkib)
    .filter(m => m.name.toLowerCase().includes(q));

  const listEl = document.getElementById('ahli-list');
  if (filtered.length === 0) {
    listEl.innerHTML = `<div class="locked-placeholder">Tiada ahli dalam kategori ini.</div>`;
    return;
  }

  listEl.innerHTML = filtered.map(m => {
    const stats = getMemberStats(m);
    const bounds = getMemberYearBounds(m, state.settings.year);
    const sub = m.status === 'aktif'
      ? `${m.phone || 'Tiada no. tel'} · Mula ${MONTHS_CODE[(bounds.start || 1) - 1]} ${state.settings.year}`
      : `${m.archiveReason || 'Diarkib'} · Hingga ${MONTHS_CODE[(m.endMonth || 12) - 1]} ${state.settings.year}`;

    const badge = stats.annualBalance <= 0
      ? `<span class="badge-success">✓ Habis bayar</span>`
      : `<span class="badge-danger">RM${formatNum(stats.annualBalance)} baki</span>`;

    return `
      <div class="item-card" onclick="openMemberDetail('${m.id}')">
        <div class="avatar-circle">${getInitials(m.name)}</div>
        <div class="item-main">
          <strong>${escapeHtml(m.name)}</strong>
          <small>${escapeHtml(sub)}</small>
        </div>
        ${badge}
      </div>
    `;
  }).join('');
}

function renderKewangan() {
  const yr = Number(state.settings.year);
  const fin = getFinancialSummary(yr);
  document.getElementById('fin-opening-label').textContent = `Baki awal 1 Jan ${yr}`;
  const cfFinBtn = document.getElementById('btn-carry-forward-fin');
  if (cfFinBtn) cfFinBtn.textContent = `📥 Bawa Baki ${yr - 1}`;

  document.getElementById('fin-current-balance').textContent = `RM ${fin.currentBalance.toFixed(2)}`;
  document.getElementById('fin-opening-balance').textContent = `RM ${fin.opening.toFixed(2)}`;
  document.getElementById('fin-total-fees').textContent = `RM ${fin.totalFees.toFixed(2)}`;
  document.getElementById('fin-total-donations').textContent = `RM ${fin.totalDonations.toFixed(2)}`;
  document.getElementById('fin-total-expenses').textContent = `RM ${fin.totalExpenses.toFixed(2)}`;

  const combined = [
    ...getSessionExpenses(yr).map(e => ({
      type: 'expense',
      id: e.voucherNo,
      date: e.date,
      title: e.reason,
      sub: `${e.category}${e.payee ? ' · ' + e.payee : ''}`,
      amount: Number(e.amount)
    })),
    ...getSessionDonations(yr).map(d => ({
      type: 'donation',
      id: d.receiptNo,
      date: d.date,
      title: `Sumbangan: ${d.donor}`,
      sub: `${d.purpose || 'Sumbangan kelab'} · ${d.method}`,
      amount: Number(d.amount)
    }))
  ]
    .filter(item => finFilter === 'all' || item.type === finFilter)
    .sort((a, b) => b.date.localeCompare(a.date));

  const listEl = document.getElementById('fin-ledger-list');
  if (combined.length === 0) {
    listEl.innerHTML = `<div class="locked-placeholder">Belum ada rekod perbelanjaan atau sumbangan bagi tahun ${yr}.</div>`;
    return;
  }

  listEl.innerHTML = combined.map(item => `
    <div class="item-card" style="cursor:default;">
      <div class="avatar-circle">${item.type === 'expense' ? '📤' : '📥'}</div>
      <div class="item-main">
        <strong>${escapeHtml(item.title)}</strong>
        <small>${item.date} · ${escapeHtml(item.sub)}</small>
      </div>
      <span class="${item.type === 'expense' ? 'badge-danger' : 'badge-success'}">
        ${item.type === 'expense' ? '-' : '+'}RM ${formatNum(item.amount)}
      </span>
    </div>
  `).join('');
}

function renderSettingsForm() {
  document.getElementById('set-school-name').value = state.settings.schoolName;
  document.getElementById('set-club-name').value = state.settings.clubName;
  document.getElementById('set-year').value = state.settings.year;
  document.getElementById('set-monthly-fee').value = state.settings.monthlyFee;
  document.getElementById('set-opening-balance').value = getOpeningBalanceForYear(state.settings.year);

  const cfSetBtn = document.getElementById('btn-carry-forward-set');
  if (cfSetBtn) {
    cfSetBtn.textContent = `📥 Bawa baki akhir ${Number(state.settings.year) - 1}`;
  }

  document.getElementById('set-treasurer-name').value = state.settings.treasurerName;
  document.getElementById('set-auditor-name').value = state.settings.auditorName;
  document.getElementById('set-gas-url').value = state.settings.gasUrl || '';

  // Magic Link & QR display
  const magicSection = document.getElementById('magic-link-section');
  const qrContainer = document.getElementById('magic-link-qr');
  const hasGasUrl = Boolean(state.settings.gasUrl && state.settings.gasUrl.trim());

  if (hasGasUrl) {
    const magicUrl = getMagicLinkUrl();
    magicSection.classList.remove('hidden');
    document.getElementById('magic-link-input').value = magicUrl;
    qrContainer.innerHTML = '';
    if (typeof QRCode !== 'undefined') {
      new QRCode(qrContainer, {
        text: magicUrl,
        width: 96,
        height: 96,
        colorDark: '#0f172a',
        colorLight: '#ffffff'
      });
    }
  } else {
    magicSection.classList.add('hidden');
  }
}

// ==================== ACTIONS & MODALS ====================
function switchView(viewName) {
  if (!viewName) return;
  document.querySelectorAll('.view-section').forEach(el => el.classList.remove('active'));
  const target = document.getElementById(`view-${viewName}`);
  if (target) target.classList.add('active');

  document.querySelectorAll('.nav-btn').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.view === viewName);
  });
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function jumpToPayment(memberId) {
  selectedMemberId = memberId;
  renderSelectedMemberBox();
  switchView('rekod');
}

function handleRecordPayment() {
  const member = state.members.find(m => m.id === selectedMemberId);
  const rawAmount = Number(document.getElementById('pay-amount').value);
  if (!member || !rawAmount || rawAmount <= 0) {
    showToast('Sila masukkan jumlah bayaran yang sah.');
    return;
  }

  const sessionYear = Number(state.settings.year);
  const prevStats = getMemberStats(member, sessionYear);
  const excess = rawAmount - prevStats.annualBalance;
  const dateVal = document.getElementById('pay-date').value || todayISO();
  const timeVal = new Date().toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
  const notes = document.getElementById('pay-notes').value.trim();

  const isBankOrQr = selectedPaymentMethod === 'DuitNow QR' || selectedPaymentMethod === 'Pindahan Bank';
  const bankName = isBankOrQr ? selectedBankName : '';
  const referenceNo = isBankOrQr ? document.getElementById('pay-ref-no').value.trim() : '';

  let feeAmount = rawAmount;
  let donationAmount = 0;
  let customBannerMsg = '✅ Bayaran direkodkan. Jadual dan paparan umum telah dikemas kini.';

  if (excess > 0) {
    const selectedActionEl = document.querySelector('input[name="overpay-action"]:checked');
    const action = selectedActionEl ? selectedActionEl.value : 'donation';

    if (action === 'donation') {
      feeAmount = prevStats.annualBalance;
      donationAmount = excess;
      customBannerMsg = `✅ Yuran RM ${feeAmount.toFixed(2)} direkodkan & lebihan RM ${donationAmount.toFixed(2)} dimasukkan ke Sumbangan!`;
    } else if (action === 'cap') {
      if (prevStats.annualBalance <= 0) {
        showToast('Ahli ini telah selesai membayar keseluruhan yuran tahunan.');
        return;
      }
      feeAmount = prevStats.annualBalance;
      customBannerMsg = `✅ Bayaran dihadkan kepada baki yuran RM ${feeAmount.toFixed(2)} sahaja.`;
    }
  }

  if (donationAmount > 0) {
    const donReceiptNo = `S-${sessionYear}-${String(getSessionDonations(sessionYear).length + 1).padStart(4, '0')}`;
    const refExtra = [bankName, referenceNo ? `Ref: ${referenceNo}` : ''].filter(Boolean).join(' · ');
    state.donations.push({
      sessionYear,
      receiptNo: donReceiptNo,
      date: dateVal,
      donor: member.name,
      purpose: 'Lebihan bayaran yuran kelab',
      amount: donationAmount,
      method: selectedPaymentMethod,
      notes: [notes || 'Dipindahkan daripada lebihan yuran', refExtra].filter(Boolean).join(' | ')
    });
  }

  let createdPayment = null;
  if (feeAmount > 0) {
    const monthsCovered = calculateMonthsCoveredText(member, prevStats.totalPaid, feeAmount);
    const nextNum = String(getSessionPayments(sessionYear).length + 1).padStart(4, '0');
    const receiptNo = `R-${sessionYear}-${nextNum}`;

    createdPayment = {
      sessionYear,
      receiptNo,
      date: dateVal,
      time: timeVal,
      memberId: member.id,
      memberName: member.name,
      amount: feeAmount,
      method: selectedPaymentMethod,
      bankName,
      referenceNo,
      monthsCovered,
      notes
    };
    state.payments.push(createdPayment);
  }

  saveLocalState();
  pushToGas();

  document.getElementById('pay-amount').value = '';
  document.getElementById('pay-notes').value = '';
  document.getElementById('pay-ref-no').value = '';
  selectedBankName = '';
  const bankSearchEl = document.getElementById('bank-search-input');
  if (bankSearchEl) bankSearchEl.value = '';
  document.getElementById('overpayment-alert-box').classList.add('hidden');
  renderAll();

  if (createdPayment) {
    openReceiptModal(createdPayment, customBannerMsg);
  } else if (donationAmount > 0) {
    showToast(`✅ RM ${donationAmount.toFixed(2)} direkodkan sebagai Sumbangan daripada ${member.name}!`);
  }
}

function openReceiptModal(payment, bannerText = '✅ Bayaran direkodkan. Jadual dan paparan umum telah dikemas kini.') {
  activeReceipt = payment;
  const member = state.members.find(m => m.id === payment.memberId);
  const rcpYear = getRecordYear(payment, 'receiptNo');
  const stats = member ? getMemberStats(member, rcpYear) : { annualBalance: 0 };

  document.getElementById('rcp-success-banner').textContent = bannerText;
  document.getElementById('rcp-school').textContent = state.settings.schoolName;
  document.getElementById('rcp-club').textContent = state.settings.clubName;
  document.getElementById('rcp-no').textContent = payment.receiptNo;
  document.getElementById('rcp-datetime').textContent = `${formatDisplayDate(payment.date)}, ${payment.time || ''}`;
  document.getElementById('rcp-member').textContent = payment.memberName;
  document.getElementById('rcp-matter').textContent = `Yuran Kelab Staf (${payment.monthsCovered})`;
  document.getElementById('rcp-method').textContent = payment.method;

  const refRow = document.getElementById('rcp-ref-row');
  const refText = [
    payment.bankName,
    payment.referenceNo ? `Ref: ${payment.referenceNo}` : ''
  ].filter(Boolean).join(' · ');

  if (refText) {
    document.getElementById('rcp-ref').textContent = refText;
    refRow.classList.remove('hidden');
  } else {
    refRow.classList.add('hidden');
  }

  document.getElementById('rcp-amount').textContent = `RM ${Number(payment.amount).toFixed(2)}`;
  document.getElementById('rcp-words').textContent = numberToMalayWords(payment.amount);
  document.getElementById('rcp-balance').textContent = `RM ${Number(stats.annualBalance).toFixed(2)}`;
  document.getElementById('rcp-treasurer').textContent = state.settings.treasurerName;

  document.getElementById('modal-receipt').classList.remove('hidden');
}

function getReceiptPlainText(payment) {
  const member = state.members.find(m => m.id === payment.memberId);
  const rcpYear = getRecordYear(payment, 'receiptNo');
  const stats = member ? getMemberStats(member, rcpYear) : { annualBalance: 0 };
  const refText = [
    payment.bankName,
    payment.referenceNo ? `Ref: ${payment.referenceNo}` : ''
  ].filter(Boolean).join(' · ');

  const lines = [
    `*RESIT RASMI ${payment.receiptNo}*`,
    `${state.settings.schoolName} - ${state.settings.clubName}`,
    ``,
    `Diterima daripada: ${payment.memberName}`,
    `Perkara: Yuran Kelab Staf (${payment.monthsCovered})`,
    `Jumlah: *RM ${Number(payment.amount).toFixed(2)}* (${payment.method})`
  ];

  if (refText) {
    lines.push(`Bank / Rujukan: ${refText}`);
  }

  lines.push(
    `Baki tertunggak: RM ${Number(stats.annualBalance).toFixed(2)}`,
    ``,
    `Terima kasih.`
  );

  return lines.join('\n');
}

function sendReceiptWhatsApp() {
  if (!activeReceipt) return;
  const member = state.members.find(m => m.id === activeReceipt.memberId);
  let phone = (member && member.phone) ? member.phone.replace(/\D/g, '') : '';
  if (phone.startsWith('0')) phone = '6' + phone;

  const text = encodeURIComponent(getReceiptPlainText(activeReceipt));
  const url = phone ? `https://wa.me/${phone}?text=${text}` : `https://wa.me/?text=${text}`;
  window.open(url, '_blank');
}

// ==================== PDF GENERATION (RECEIPT & PENYATA) ====================
async function generateReceiptPdfAndUpload() {
  if (!activeReceipt) return;
  const { jsPDF } = window.jspdf;
  const doc = new jsPDF({ unit: 'mm', format: 'a5' });

  const member = state.members.find(m => m.id === activeReceipt.memberId);
  const rcpYear = getRecordYear(activeReceipt, 'receiptNo');
  const stats = member ? getMemberStats(member, rcpYear) : { annualBalance: 0 };
  const refText = [
    activeReceipt.bankName,
    activeReceipt.referenceNo ? `Ref: ${activeReceipt.referenceNo}` : ''
  ].filter(Boolean).join(' · ');

  doc.setFillColor(251, 191, 36);
  doc.rect(0, 0, 148, 26, 'F');
  doc.setFontSize(14);
  doc.setFont('helvetica', 'bold');
  doc.text(state.settings.schoolName, 12, 12);
  doc.setFontSize(10);
  doc.setFont('helvetica', 'normal');
  doc.text(`${state.settings.clubName} · Resit Rasmi`, 12, 19);

  doc.setFont('helvetica', 'bold');
  doc.text(activeReceipt.receiptNo, 136, 15, { align: 'right' });

  const rows = [
    ['Tarikh & Masa', `${formatDisplayDate(activeReceipt.date)} ${activeReceipt.time || ''}`],
    ['Diterima Daripada', activeReceipt.memberName],
    ['Perkara', `Yuran Kelab Staf (${activeReceipt.monthsCovered})`],
    ['Jenis Bayaran', activeReceipt.method]
  ];

  if (refText) {
    rows.push(['Bank / No. Rujukan', refText]);
  }

  rows.push(
    ['Jumlah Diterima', `RM ${Number(activeReceipt.amount).toFixed(2)}`],
    ['Dalam Perkataan', numberToMalayWords(activeReceipt.amount)],
    ['Baki Tertunggak', `RM ${Number(stats.annualBalance).toFixed(2)}`]
  );

  doc.autoTable({
    startY: 38,
    body: rows,
    theme: 'grid',
    styles: { fontSize: 10, cellPadding: 3.5 },
    columnStyles: { 0: { fontStyle: 'bold', cellWidth: 45, fillColor: [248, 250, 252] } }
  });

  const finalY = doc.lastAutoTable.finalY + 12;
  doc.setFontSize(8.5);
  doc.setTextColor(100);
  doc.text(
    `Diterima oleh ${state.settings.treasurerName}, Bendahari Kelab Staf.\nResit dijana oleh komputer. Tandatangan tidak diperlukan.`,
    12,
    finalY
  );

  const fileName = `${activeReceipt.receiptNo}.pdf`;
  doc.save(fileName);

  if (state.settings.gasUrl) {
    showToast('Memuat naik resit PDF ke Google Drive...');
    const base64Data = doc.output('datauristring').split(',')[1];
    const res = await callGasPost({
      action: 'uploadPdf',
      folderType: 'resit',
      year: rcpYear,
      fileName,
      base64Data
    });
    if (res && res.status === 'ok') {
      showToast(`Resit disimpan ke folder ${res.folderName || 'Resit'} Google Drive!`);
    }
  } else {
    showToast('PDF dimuat turun (Tetapkan URL Apps Script untuk simpan ke Drive).');
  }
}

async function generateFinancialStatementPdf() {
  const { jsPDF } = window.jspdf;
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  const stmtYear = Number(document.getElementById('stmt-year').value) || Number(state.settings.year);
  const fromDate = document.getElementById('stmt-from').value || `${stmtYear}-01-01`;
  const toDate = document.getElementById('stmt-to').value || `${stmtYear}-12-31`;

  const fin = getFinancialSummary(stmtYear);
  const filteredExpenses = getSessionExpenses(stmtYear).filter(e => e.date >= fromDate && e.date <= toDate);
  const filteredDonations = getSessionDonations(stmtYear).filter(d => d.date >= fromDate && d.date <= toDate);

  doc.setFillColor(251, 191, 36);
  doc.rect(0, 0, 210, 24, 'F');
  doc.setFontSize(14);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(15, 23, 42);
  doc.text(state.settings.schoolName, 14, 11);
  doc.setFontSize(9.5);
  doc.setFont('helvetica', 'normal');
  doc.text(`${state.settings.clubName} · Tempoh: ${formatDisplayDate(fromDate)} hingga ${formatDisplayDate(toDate)}`, 14, 18);
  doc.setFont('helvetica', 'bold');
  doc.text('PENYATA KEWANGAN', 196, 14, { align: 'right' });

  doc.setFontSize(11);
  doc.text('Ringkasan Kewangan', 14, 33);
  doc.autoTable({
    startY: 36,
    head: [['Perkara', 'Jumlah (RM)']],
    body: [
      [`Baki awal pada 1 Jan ${stmtYear}`, fin.opening.toFixed(2)],
      ['(+) Jumlah kutipan yuran ahli', fin.totalFees.toFixed(2)],
      ['(+) Jumlah sumbangan diterima', fin.totalDonations.toFixed(2)],
      ['(-) Jumlah perbelanjaan', fin.totalExpenses.toFixed(2)],
      [`Baki akhir pada ${formatDisplayDate(toDate)}`, fin.currentBalance.toFixed(2)]
    ],
    theme: 'grid',
    headStyles: { fillColor: [15, 23, 42] },
    styles: { fontSize: 9.5 },
    columnStyles: { 1: { halign: 'right', fontStyle: 'bold' } }
  });

  let y = doc.lastAutoTable.finalY + 8;
  doc.text(`Butiran perbelanjaan (${filteredExpenses.length})`, 14, y);
  doc.autoTable({
    startY: y + 3,
    head: [['Tarikh', 'No. Baucar', 'Kategori', 'Sebab / Penerima', 'Jumlah (RM)']],
    body: filteredExpenses.length > 0
      ? filteredExpenses.map(e => [
          formatDisplayDate(e.date),
          e.voucherNo,
          e.category,
          `${e.reason}${e.payee ? ' (' + e.payee + ')' : ''}`,
          Number(e.amount).toFixed(2)
        ])
      : [['-', '-', 'Tiada rekod perbelanjaan dalam tempoh ini', '-', '0.00']],
    theme: 'striped',
    headStyles: { fillColor: [185, 28, 28] },
    styles: { fontSize: 8.5 },
    columnStyles: { 4: { halign: 'right' } }
  });

  y = doc.lastAutoTable.finalY + 8;
  doc.text(`Sumbangan diterima (${filteredDonations.length})`, 14, y);
  doc.autoTable({
    startY: y + 3,
    head: [['Tarikh', 'No. Resit', 'Penyumbang', 'Tujuan', 'Jumlah (RM)']],
    body: filteredDonations.length > 0
      ? filteredDonations.map(d => [
          formatDisplayDate(d.date),
          d.receiptNo,
          d.donor,
          d.purpose || '-',
          Number(d.amount).toFixed(2)
        ])
      : [['-', '-', 'Tiada sumbangan direkodkan dalam tempoh ini', '-', '0.00']],
    theme: 'striped',
    headStyles: { fillColor: [21, 128, 61] },
    styles: { fontSize: 8.5 },
    columnStyles: { 4: { halign: 'right' } }
  });

  doc.addPage();
  doc.setFontSize(11);
  doc.setFont('helvetica', 'bold');
  doc.text(`Kutipan yuran ahli ${stmtYear}`, 14, 16);

  const memberMatrixBody = state.members.map(m => {
    const st = getMemberStats(m, stmtYear);
    const months = st.monthCells.map(c => {
      if (c.status === 'paid') return String(c.paid);
      if (c.status === 'partial') return String(c.paid);
      if (c.status === 'inactive') return '-';
      return '';
    });
    return [m.name, ...months, st.totalPaid.toFixed(2)];
  });

  doc.autoTable({
    startY: 20,
    head: [['Nama Ahli', ...MONTHS_CODE, 'Jumlah']],
    body: memberMatrixBody,
    theme: 'grid',
    headStyles: { fillColor: [15, 23, 42], fontSize: 7.5 },
    styles: { fontSize: 7.5, cellPadding: 2, halign: 'center' },
    columnStyles: {
      0: { halign: 'left', cellWidth: 46 },
      13: { halign: 'right', fontStyle: 'bold' }
    }
  });

  const sigY = doc.lastAutoTable.finalY + 18;
  doc.setFontSize(9.5);
  doc.setFont('helvetica', 'normal');
  doc.text('Disediakan oleh:', 14, sigY);
  doc.line(14, sigY + 16, 80, sigY + 16);
  doc.setFont('helvetica', 'bold');
  doc.text(state.settings.treasurerName, 14, sigY + 21);
  doc.setFont('helvetica', 'normal');
  doc.text(`Bendahari ${state.settings.clubName}`, 14, sigY + 26);

  doc.text('Disemak oleh:', 125, sigY);
  doc.line(125, sigY + 16, 192, sigY + 16);
  doc.setFont('helvetica', 'bold');
  doc.text(state.settings.auditorName, 125, sigY + 21);
  doc.setFont('helvetica', 'normal');
  doc.text(`Pengerusi / Pemeriksa Kira-kira`, 125, sigY + 26);

  const fileName = `Penyata_Kewangan_${stmtYear}_${fromDate}_${toDate}.pdf`;
  doc.save(fileName);
  document.getElementById('modal-statement').classList.add('hidden');

  if (state.settings.gasUrl) {
    showToast('Menyimpan Penyata Kewangan ke folder Penyata Google Drive...');
    const base64Data = doc.output('datauristring').split(',')[1];
    const res = await callGasPost({
      action: 'uploadPdf',
      folderType: 'penyata',
      year: stmtYear,
      fileName,
      base64Data
    });
    if (res && res.status === 'ok') {
      showToast(`Penyata Kewangan disimpan ke folder ${res.folderName || 'Penyata'} Google Drive!`);
    }
  } else {
    showToast('Penyata Kewangan PDF telah dijana.');
  }
}

// ==================== GOOGLE APPS SCRIPT SYNC ====================
async function callGasPost(payload) {
  if (!state.settings.gasUrl) return null;
  setSyncStatus('syncing');
  try {
    const res = await fetch(state.settings.gasUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify(payload)
    });
    const json = await res.json();
    setSyncStatus(json && json.status === 'ok' ? 'synced' : 'error');
    return json;
  } catch (err) {
    setSyncStatus('error');
    console.error('GAS sync error:', err);
    showToast('Ralat sambungan ke Google Apps Script.');
    return null;
  }
}

async function pushToGas() {
  if (!state.settings.gasUrl) return;
  const res = await callGasPost({ action: 'syncAll', data: state });
  if (res && res.status === 'ok' && res.links) {
    const linksBox = document.getElementById('drive-links-box');
    linksBox.classList.remove('hidden');
    linksBox.innerHTML = `
      <strong>✅ Disambungkan ke Google Workspace:</strong>
      <a href="${res.links.sheetUrl}" target="_blank">📊 Buka Google Sheet Rekod</a>
      <a href="${res.links.resitFolderUrl}" target="_blank">📁 Buka Folder Drive: Resit</a>
      <a href="${res.links.penyataFolderUrl}" target="_blank">📁 Buka Folder Drive: Penyata</a>
    `;
  }
}

async function pullFromGas() {
  if (!state.settings.gasUrl) return;
  setSyncStatus('syncing');
  try {
    const res = await fetch(`${state.settings.gasUrl}?action=getAll`);
    const json = await res.json();
    if (json.status === 'ok' && json.data) {
      const hasRemoteMembers = Array.isArray(json.data.members) && json.data.members.length > 0;
      if (hasRemoteMembers) {
        state.members = json.data.members;
        state.payments = json.data.payments || [];
        state.expenses = json.data.expenses || [];
        state.donations = json.data.donations || [];
      }
      if (json.data.settings) {
        const currentGasUrl = state.settings.gasUrl;
        const hadLocalSchool = Boolean(state.settings.schoolName && state.settings.schoolName.trim());
        const targetYear = hadLocalSchool
          ? (Number(state.settings.year) || Number(json.data.settings.year) || new Date().getFullYear())
          : (Number(json.data.settings.year) || Number(state.settings.year) || new Date().getFullYear());

        state.settings = {
          ...state.settings,
          ...json.data.settings,
          year: targetYear,
          gasUrl: currentGasUrl
        };
        if (!state.settings.openingBalances || typeof state.settings.openingBalances !== 'object') {
          state.settings.openingBalances = {};
        }
        const remoteYr = String(json.data.settings.year || targetYear);
        if (state.settings.openingBalances[remoteYr] === undefined && Number(json.data.settings.openingBalance) > 0) {
          state.settings.openingBalances[remoteYr] = Number(json.data.settings.openingBalance);
        }
        state.settings.openingBalance = getOpeningBalanceForYear(targetYear);
      }
      saveLocalState();
      renderAll();
      setSyncStatus('synced');
      if (hasRemoteMembers) {
        showToast('Data dikemas kini daripada Google Sheets.');
      }
    } else {
      setSyncStatus('error');
    }
  } catch (e) {
    setSyncStatus('error');
  }
}

// ==================== MEMBER DETAIL & ARCHIVE ====================
function openMemberDetail(memberId) {
  editingMemberId = memberId;
  const member = state.members.find(m => m.id === memberId);
  if (!member) return;

  document.getElementById('edit-mem-name').value = member.name;
  document.getElementById('edit-mem-phone').value = member.phone || '';
  document.getElementById('edit-mem-start').value = member.startMonth || 1;
  document.getElementById('edit-mem-end').value = member.endMonth || 12;

  if (member.status === 'aktif') {
    document.getElementById('archive-box').classList.remove('hidden');
    document.getElementById('restore-box').classList.add('hidden');
    document.getElementById('archive-end-month').value = new Date().getMonth() + 1;
  } else {
    document.getElementById('archive-box').classList.add('hidden');
    document.getElementById('restore-box').classList.remove('hidden');
  }

  document.getElementById('modal-member-detail').classList.remove('hidden');
}

// ==================== EVENT BINDINGS ====================
function bindEvents() {
  // Layout Toggle Button
  document.getElementById('btn-toggle-layout').addEventListener('click', () => {
    const nextMode = currentLayoutMode === 'laptop' ? 'mobile' : 'laptop';
    applyLayoutMode(nextMode, true);
    showToast(`Mod paparan ditukar ke ${nextMode === 'laptop' ? 'Laptop' : 'Mobile'}`);
  });

  // Quick Year Switcher in Header
  document.getElementById('hdr-year-select').addEventListener('change', (e) => {
    const newYear = Number(e.target.value);
    if (!newYear) return;
    state.settings.year = newYear;
    state.settings.openingBalance = getOpeningBalanceForYear(newYear);
    saveLocalState();
    renderAll();
    showToast(`Paparan ditukar ke sesi tahun ${newYear}`);
  });

  // Carry Forward Buttons (Kewangan & Tetapan)
  document.getElementById('btn-carry-forward-fin').addEventListener('click', carryForwardFromPreviousYear);
  document.getElementById('btn-carry-forward-set').addEventListener('click', carryForwardFromPreviousYear);

  // Navigation & Quick Goto
  document.querySelectorAll('.nav-btn[data-view]').forEach(btn => {
    btn.addEventListener('click', () => switchView(btn.dataset.view));
  });
  document.querySelectorAll('[data-goto]').forEach(btn => {
    btn.addEventListener('click', () => switchView(btn.dataset.goto));
  });

  // Close Modals
  document.querySelectorAll('[data-close]').forEach(btn => {
    btn.addEventListener('click', () => {
      document.getElementById(btn.dataset.close).classList.add('hidden');
    });
  });

  // Top Sync Button
  document.getElementById('sync-indicator').addEventListener('click', () => {
    if (state.settings.gasUrl) {
      pushToGas().then(() => showToast('Segerak selesai!'));
    } else {
      switchView('tetapan');
    }
  });

  // Receipt History Modal (Nav Bar & Quick Actions)
  const openHistory = () => {
    renderReceiptHistory();
    document.getElementById('modal-receipt-history').classList.remove('hidden');
  };
  document.getElementById('btn-nav-receipts').addEventListener('click', openHistory);
  document.getElementById('btn-quick-receipts').addEventListener('click', openHistory);
  document.getElementById('btn-quick-receipts-mobile').addEventListener('click', openHistory);
  document.getElementById('history-receipt-search').addEventListener('input', renderReceiptHistory);

  // Enlarge QR Modal
  document.getElementById('btn-enlarge-qr').addEventListener('click', () => {
    const magicUrl = getMagicLinkUrl();
    if (!magicUrl) return;
    const largeQrContainer = document.getElementById('magic-link-qr-large');
    largeQrContainer.innerHTML = '';
    if (typeof QRCode !== 'undefined') {
      new QRCode(largeQrContainer, {
        text: magicUrl,
        width: 250,
        height: 250,
        colorDark: '#0f172a',
        colorLight: '#ffffff'
      });
    }
    document.getElementById('modal-qr-enlarge').classList.remove('hidden');
  });

  // Jadual Search & Filters
  document.getElementById('jadual-search').addEventListener('input', renderJadual);
  document.querySelectorAll('.chip-filter').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.chip-filter').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      jadualFilter = btn.dataset.filter;
      renderJadual();
    });
  });

  // Ikon pensel ✏️ di tab Kewangan supaya anda boleh ubah Baki Awal terus tanpa perlu masuk ke Tetapan
  document.getElementById('btn-edit-opening-inline').addEventListener('click', () => {
    const currentVal = getOpeningBalanceForYear(state.settings.year);
    const input = prompt(`Masukkan Baki Awal Tahun ${state.settings.year} (RM):`, currentVal.toFixed(2));
    if (input === null) return;
    const parsed = Number(input);
    if (isNaN(parsed) || parsed < 0) {
      return showToast('Sila masukkan jumlah RM yang sah.');
    }
    setOpeningBalanceForYear(state.settings.year, parsed);
    saveLocalState();
    pushToGas();
    renderAll();
    showToast('Baki awal tahun dikemas kini!');
  });

  // Rekod Payment
  document.getElementById('rekod-search-member').addEventListener('input', renderRekodMemberList);
  document.getElementById('btn-change-member').addEventListener('click', () => {
    selectedMemberId = null;
    renderSelectedMemberBox();
  });
  document.getElementById('pay-amount').addEventListener('input', updateCoveredPreview);
  document.querySelectorAll('.method-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.method-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      selectedPaymentMethod = btn.dataset.method;

      const bankBox = document.getElementById('bank-details-box');
      if (selectedPaymentMethod === 'DuitNow QR' || selectedPaymentMethod === 'Pindahan Bank') {
        bankBox.classList.remove('hidden');
      } else {
        bankBox.classList.add('hidden');
      }
    });
  });

  const bankSearchInput = document.getElementById('bank-search-input');
  if (bankSearchInput) {
    bankSearchInput.addEventListener('input', renderBankGrid);
  }

  const bankGrid = document.getElementById('bank-grid');
  if (bankGrid) {
    bankGrid.addEventListener('click', (e) => {
      const btn = e.target.closest('.bank-btn');
      if (!btn) return;
      const clickedBank = btn.dataset.bank || '';
      selectedBankName = (selectedBankName === clickedBank) ? '' : clickedBank;
      renderBankGrid();
    });
  }

  document.getElementById('btn-submit-payment').addEventListener('click', handleRecordPayment);

  // Receipt Modal Buttons
  document.getElementById('btn-close-receipt').addEventListener('click', () => {
    document.getElementById('modal-receipt').classList.add('hidden');
  });
  document.getElementById('btn-rcp-another').addEventListener('click', () => {
    document.getElementById('modal-receipt').classList.add('hidden');
    selectedMemberId = null;
    renderSelectedMemberBox();
  });
  document.getElementById('btn-rcp-whatsapp').addEventListener('click', sendReceiptWhatsApp);
  document.getElementById('btn-rcp-copy').addEventListener('click', () => {
    if (!activeReceipt) return;
    navigator.clipboard.writeText(getReceiptPlainText(activeReceipt));
    showToast('Teks resit disalin!');
  });
  document.getElementById('btn-rcp-drive').addEventListener('click', generateReceiptPdfAndUpload);
  document.getElementById('btn-rcp-print').addEventListener('click', () => window.print());

  // Ahli Management
  document.querySelectorAll('.subtab-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.subtab-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      memberTabStatus = btn.dataset.status;
      renderAhliList();
    });
  });
  document.getElementById('ahli-search').addEventListener('input', renderAhliList);

  document.getElementById('btn-open-add-member').addEventListener('click', () => {
    document.getElementById('add-mem-name').value = '';
    document.getElementById('add-mem-phone').value = '';
    document.getElementById('add-mem-start-month').value = '1';
    document.getElementById('modal-add-member').classList.remove('hidden');
  });

  document.getElementById('btn-save-new-member').addEventListener('click', () => {
    const name = document.getElementById('add-mem-name').value.trim();
    if (!name) return showToast('Sila masukkan nama ahli.');
    const phone = document.getElementById('add-mem-phone').value.trim();
    const startMonth = Number(document.getElementById('add-mem-start-month').value) || 1;
    const id = 'M' + Date.now().toString().slice(-5);

    state.members.push({
      id,
      name,
      phone,
      joinYear: Number(state.settings.year),
      startMonth,
      endMonth: 12,
      status: 'aktif',
      archiveReason: ''
    });
    saveLocalState();
    pushToGas();
    renderAll();
    document.getElementById('modal-add-member').classList.add('hidden');
    showToast('Ahli baharu ditambah!');
  });

  document.getElementById('btn-open-import-member').addEventListener('click', () => {
    document.getElementById('import-mem-text').value = '';
    document.getElementById('modal-import-member').classList.remove('hidden');
  });

  document.getElementById('btn-run-import').addEventListener('click', () => {
    const lines = document.getElementById('import-mem-text').value.split('\n').map(l => l.trim()).filter(Boolean);
    if (lines.length === 0) return showToast('Senarai kosong.');
    const joinYr = Number(state.settings.year);
    lines.forEach((line, idx) => {
      const [namePart, phonePart] = line.split(',');
      if (namePart && namePart.trim()) {
        state.members.push({
          id: 'M' + (Date.now() + idx).toString().slice(-5),
          name: namePart.trim(),
          phone: (phonePart || '').trim(),
          joinYear: joinYr,
          startMonth: 1,
          endMonth: 12,
          status: 'aktif',
          archiveReason: ''
        });
      }
    });
    saveLocalState();
    pushToGas();
    renderAll();
    document.getElementById('modal-import-member').classList.add('hidden');
    showToast(`${lines.length} ahli berjaya diimport!`);
  });

  // Member Detail & Archive
  document.getElementById('btn-update-member').addEventListener('click', () => {
    const m = state.members.find(x => x.id === editingMemberId);
    if (!m) return;
    m.name = document.getElementById('edit-mem-name').value.trim() || m.name;
    m.phone = document.getElementById('edit-mem-phone').value.trim();
    m.startMonth = Number(document.getElementById('edit-mem-start').value) || 1;
    m.endMonth = Number(document.getElementById('edit-mem-end').value) || 12;
    if (m.startMonth > 1) {
      m.joinYear = Number(state.settings.year);
    }
    saveLocalState();
    pushToGas();
    renderAll();
    document.getElementById('modal-member-detail').classList.add('hidden');
    showToast('Maklumat ahli dikemas kini.');
  });

  document.getElementById('btn-archive-member').addEventListener('click', () => {
    const m = state.members.find(x => x.id === editingMemberId);
    if (!m) return;
    m.status = 'arkib';
    m.archiveReason = document.getElementById('archive-reason').value;
    m.endMonth = Number(document.getElementById('archive-end-month').value) || 12;
    saveLocalState();
    pushToGas();
    renderAll();
    document.getElementById('modal-member-detail').classList.add('hidden');
    showToast('Ahli telah diarkibkan.');
  });

  document.getElementById('btn-restore-member').addEventListener('click', () => {
    const m = state.members.find(x => x.id === editingMemberId);
    if (!m) return;
    m.status = 'aktif';
    m.archiveReason = '';
    m.endMonth = 12;
    saveLocalState();
    pushToGas();
    renderAll();
    document.getElementById('modal-member-detail').classList.add('hidden');
    showToast('Ahli diaktifkan semula.');
  });

  // Kewangan (Expenses & Donations)
  document.querySelectorAll('.fin-filter').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.fin-filter').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      finFilter = btn.dataset.type;
      renderKewangan();
    });
  });

  document.getElementById('btn-open-expense').addEventListener('click', () => {
    document.getElementById('exp-date').value = todayISO();
    document.getElementById('exp-reason').value = '';
    document.getElementById('exp-payee').value = '';
    document.getElementById('exp-amount').value = '';
    document.getElementById('exp-notes').value = '';
    document.getElementById('exp-live-balance').textContent = `RM ${getFinancialSummary().currentBalance.toFixed(2)}`;
    document.getElementById('modal-expense').classList.remove('hidden');
  });

  const saveExpense = (keepOpen) => {
    const reason = document.getElementById('exp-reason').value.trim();
    const amount = Number(document.getElementById('exp-amount').value);
    if (!reason || !amount || amount <= 0) {
      return showToast('Sila isi sebab dan jumlah perbelanjaan.');
    }
    const sessionYear = Number(state.settings.year);
    const voucherNo = `B-${sessionYear}-${String(getSessionExpenses(sessionYear).length + 1).padStart(4, '0')}`;
    state.expenses.push({
      sessionYear,
      voucherNo,
      date: document.getElementById('exp-date').value || todayISO(),
      category: document.getElementById('exp-category').value,
      reason,
      payee: document.getElementById('exp-payee').value.trim(),
      amount,
      notes: document.getElementById('exp-notes').value.trim()
    });
    saveLocalState();
    pushToGas();
    renderAll();

    if (keepOpen) {
      document.getElementById('exp-reason').value = '';
      document.getElementById('exp-payee').value = '';
      document.getElementById('exp-amount').value = '';
      document.getElementById('exp-notes').value = '';
      document.getElementById('exp-live-balance').textContent = `RM ${getFinancialSummary().currentBalance.toFixed(2)}`;
      showToast('Perbelanjaan disimpan! Masukkan rekod seterusnya.');
    } else {
      document.getElementById('modal-expense').classList.add('hidden');
      showToast('Perbelanjaan berjaya direkodkan.');
    }
  };
  document.getElementById('btn-save-exp').addEventListener('click', () => saveExpense(false));
  document.getElementById('btn-save-exp-more').addEventListener('click', () => saveExpense(true));

  document.getElementById('btn-open-donation').addEventListener('click', () => {
    document.getElementById('don-date').value = todayISO();
    document.getElementById('don-donor').value = '';
    document.getElementById('don-purpose').value = '';
    document.getElementById('don-amount').value = '';
    document.getElementById('modal-donation').classList.remove('hidden');
  });

  document.getElementById('btn-save-don').addEventListener('click', () => {
    const donor = document.getElementById('don-donor').value.trim();
    const amount = Number(document.getElementById('don-amount').value);
    if (!donor || !amount || amount <= 0) {
      return showToast('Sila isi nama penyumbang dan jumlah.');
    }
    const sessionYear = Number(state.settings.year);
    const receiptNo = `S-${sessionYear}-${String(getSessionDonations(sessionYear).length + 1).padStart(4, '0')}`;
    state.donations.push({
      sessionYear,
      receiptNo,
      date: document.getElementById('don-date').value || todayISO(),
      donor,
      purpose: document.getElementById('don-purpose').value.trim(),
      amount,
      method: document.getElementById('don-method').value,
      notes: ''
    });
    saveLocalState();
    pushToGas();
    renderAll();
    document.getElementById('modal-donation').classList.add('hidden');
    showToast('Sumbangan berjaya direkodkan!');
  });

  // Statement Modal
  document.getElementById('btn-open-statement').addEventListener('click', () => {
    const yr = state.settings.year;
    document.getElementById('stmt-year').value = yr;
    document.getElementById('stmt-from').value = `${yr}-01-01`;
    document.getElementById('stmt-to').value = `${yr}-12-31`;
    document.getElementById('modal-statement').classList.remove('hidden');
  });

  document.querySelectorAll('.stmt-preset').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.stmt-preset').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      const now = new Date();
      const yr = Number(document.getElementById('stmt-year').value) || state.settings.year;
      const preset = btn.dataset.preset;
      if (preset === 'year') {
        document.getElementById('stmt-from').value = `${yr}-01-01`;
        document.getElementById('stmt-to').value = `${yr}-12-31`;
      } else if (preset === 'this_month') {
        const m = String(now.getMonth() + 1).padStart(2, '0');
        const lastDay = new Date(yr, now.getMonth() + 1, 0).getDate();
        document.getElementById('stmt-from').value = `${yr}-${m}-01`;
        document.getElementById('stmt-to').value = `${yr}-${m}-${lastDay}`;
      } else if (preset === 'last_month') {
        const prevDate = new Date(yr, now.getMonth() - 1, 1);
        const py = prevDate.getFullYear();
        const pm = String(prevDate.getMonth() + 1).padStart(2, '0');
        const lastDay = new Date(py, prevDate.getMonth() + 1, 0).getDate();
        document.getElementById('stmt-from').value = `${py}-${pm}-01`;
        document.getElementById('stmt-to').value = `${py}-${pm}-${lastDay}`;
      }
    });
  });

  document.getElementById('btn-generate-stmt-pdf').addEventListener('click', generateFinancialStatementPdf);

  // Settings & Magic Link Buttons
  document.getElementById('btn-save-settings').addEventListener('click', () => {
    const newYear = Number(document.getElementById('set-year').value) || new Date().getFullYear();
    const openingVal = Number(document.getElementById('set-opening-balance').value) || 0;

    state.settings.schoolName = document.getElementById('set-school-name').value.trim();
    state.settings.clubName = document.getElementById('set-club-name').value.trim();
    state.settings.year = newYear;
    state.settings.monthlyFee = Number(document.getElementById('set-monthly-fee').value) || 0;
    setOpeningBalanceForYear(newYear, openingVal);
    state.settings.treasurerName = document.getElementById('set-treasurer-name').value.trim();
    state.settings.auditorName = document.getElementById('set-auditor-name').value.trim();
    saveLocalState();
    pushToGas();
    renderAll();
    showToast('Tetapan disimpan!');
  });

  document.getElementById('btn-save-gas').addEventListener('click', () => {
    state.settings.gasUrl = document.getElementById('set-gas-url').value.trim();
    saveLocalState();
    renderAll();
    if (state.settings.gasUrl) {
      pushToGas().then(() => showToast('URL disimpan & disegerakkan ke Sheets!'));
    } else {
      showToast('Mod lokal diaktifkan.');
    }
  });

  document.getElementById('btn-pull-gas').addEventListener('click', () => {
    state.settings.gasUrl = document.getElementById('set-gas-url').value.trim();
    saveLocalState();
    pullFromGas();
  });

  document.getElementById('btn-copy-magic-link').addEventListener('click', () => {
    const link = getMagicLinkUrl();
    if (!link) return;
    navigator.clipboard.writeText(link);
    showToast('Pautan Magic Link disalin!');
  });

  document.getElementById('btn-wa-magic-link').addEventListener('click', () => {
    const link = getMagicLinkUrl();
    if (!link) return;
    const msg = encodeURIComponent(
      `Pautan Sistem Kutipan Yuran ${state.settings.clubName} (${state.settings.schoolName}):\n${link}`
    );
    window.open(`https://wa.me/?text=${msg}`, '_blank');
  });

  // Backup & Restore (JSON)
  document.getElementById('btn-export-backup').addEventListener('click', () => {
    downloadJsonBackup(false);
    showToast('Fail sandaran JSON berjaya dimuat turun!');
  });

  document.getElementById('btn-import-backup').addEventListener('click', () => {
    document.getElementById('input-restore-json').click();
  });

  document.getElementById('input-restore-json').addEventListener('change', handleRestoreJsonFile);

  // Protected Danger Actions (Type-to-Confirm + Auto Backup)
  document.getElementById('btn-load-demo').addEventListener('click', () => {
    openDangerConfirmModal('loadDemo');
  });

  document.getElementById('btn-clear-data').addEventListener('click', () => {
    openDangerConfirmModal('clearData');
  });

  document.getElementById('danger-confirm-input').addEventListener('input', (e) => {
    const btn = document.getElementById('btn-execute-danger-action');
    if (!pendingDangerAction) {
      btn.disabled = true;
      return;
    }
    const typed = e.target.value.trim().toUpperCase();
    btn.disabled = typed !== pendingDangerAction.keyword;
  });

  document.getElementById('btn-execute-danger-action').addEventListener('click', executePendingDangerAction);
}

// ==================== RECEIPT HISTORY & UTILITIES ====================
function renderReceiptHistory() {
  const q = document.getElementById('history-receipt-search').value.toLowerCase().trim();
  const listEl = document.getElementById('history-receipt-list');
  const filtered = [...getSessionPayments(state.settings.year)]
    .reverse()
    .filter(p =>
      p.receiptNo.toLowerCase().includes(q) ||
      p.memberName.toLowerCase().includes(q) ||
      (p.bankName && p.bankName.toLowerCase().includes(q)) ||
      (p.referenceNo && p.referenceNo.toLowerCase().includes(q))
    );

  if (filtered.length === 0) {
    listEl.innerHTML = `<div class="locked-placeholder">Tiada rekod resit dijumpai bagi tahun ${state.settings.year}.</div>`;
    return;
  }

  listEl.innerHTML = filtered.map(p => {
    const refExtra = [
      p.bankName,
      p.referenceNo ? `Ref: ${p.referenceNo}` : ''
    ].filter(Boolean).join(' · ');

    return `
      <div class="item-card" onclick="openReceiptByNo('${p.receiptNo}')">
        <div class="avatar-circle">🧾</div>
        <div class="item-main">
          <strong>${escapeHtml(p.memberName)} (${p.receiptNo})</strong>
          <small>${formatDisplayDate(p.date)} · ${p.monthsCovered} · ${p.method}${refExtra ? ' (' + escapeHtml(refExtra) + ')' : ''}</small>
        </div>
        <span class="badge-success">RM ${formatNum(p.amount)}</span>
      </div>
    `;
  }).join('');
}

function openReceiptByNo(receiptNo) {
  const found = state.payments.find(p => p.receiptNo === receiptNo);
  if (found) {
    document.getElementById('modal-receipt-history').classList.add('hidden');
    openReceiptModal(found, `📄 Paparan semula resit rasmi ${found.receiptNo}`);
  }
}

function populateMonthSelects() {
  const ids = ['add-mem-start-month', 'edit-mem-start', 'edit-mem-end', 'archive-end-month'];
  const optionsHtml = MONTHS_FULL.map((name, idx) => `<option value="${idx + 1}">${name}</option>`).join('');
  ids.forEach(id => {
    const el = document.getElementById(id);
    if (el) el.innerHTML = optionsHtml;
  });
}

function formatNum(val) {
  const n = Number(val) || 0;
  return Number.isInteger(n) ? String(n) : n.toFixed(2);
}

function getInitials(name) {
  return (name || 'AH')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map(w => w[0].toUpperCase())
    .join('');
}

function todayISO() {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function formatDisplayDate(iso) {
  if (!iso || !iso.includes('-')) return iso || '-';
  const [y, m, d] = iso.split('-');
  return `${Number(d)} ${MONTHS_CODE[Number(m) - 1]} ${y}`;
}

function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function showToast(msg) {
  const t = document.getElementById('toast');
  t.textContent = msg;
  t.classList.remove('hidden');
  clearTimeout(window.__toastTimer);
  window.__toastTimer = setTimeout(() => t.classList.add('hidden'), 3200);
}

function numberToMalayWords(amount) {
  const num = Math.floor(Number(amount) || 0);
  const sen = Math.round(((Number(amount) || 0) - num) * 100);
  if (num === 0 && sen === 0) return 'Ringgit Malaysia sifar sahaja';

  const units = ['', 'satu', 'dua', 'tiga', 'empat', 'lima', 'enam', 'tujuh', 'lapan', 'sembilan'];
  function convertBelowThousand(n) {
    let str = '';
    if (n >= 100) {
      const h = Math.floor(n / 100);
      str += (h === 1 ? 'seratus ' : units[h] + ' ratus ');
      n %= 100;
    }
    if (n >= 20) {
      str += units[Math.floor(n / 10)] + ' puluh ';
      n %= 10;
    } else if (n >= 10) {
      if (n === 10) return str + 'sepuluh';
      if (n === 11) return str + 'sebelas';
      return str + units[n % 10] + ' belas';
    }
    if (n > 0) str += units[n];
    return str.trim();
  }

  let words = '';
  if (num >= 1000) {
    const th = Math.floor(num / 1000);
    words += (th === 1 ? 'seribu ' : convertBelowThousand(th) + ' ribu ');
  }
  const rem = num % 1000;
  if (rem > 0) words += convertBelowThousand(rem);

  let result = `Ringgit Malaysia ${words.trim()}`;
  if (sen > 0) {
    result += ` dan ${convertBelowThousand(sen)} sen`;
  }
  return result + ' sahaja';
}
