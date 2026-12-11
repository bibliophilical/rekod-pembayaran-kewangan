/**
 * Sistem Kutipan Yuran Kelab Staf - Frontend Logic, PDF Generator & GAS Sync
 */

const STORAGE_KEY = 'kelab_staf_yuran_v1';
const MONTHS_SHORT = ['J', 'F', 'M', 'A', 'M', 'J', 'J', 'O', 'S', 'O', 'N', 'D'];
const MONTHS_FULL = [
  'Januari', 'Februari', 'Mac', 'April', 'Mei', 'Jun',
  'Julai', 'Ogos', 'September', 'Oktober', 'November', 'Disember'
];
const MONTHS_CODE = ['Jan', 'Feb', 'Mac', 'Apr', 'Mei', 'Jun', 'Jul', 'Ogo', 'Sep', 'Okt', 'Nov', 'Dis'];

let state = {
  settings: {
    schoolName: 'SK Taman Contoh',
    clubName: 'Kelab Staf',
    year: new Date().getFullYear(),
    monthlyFee: 10,
    openingBalance: 2350,
    treasurerName: 'Puan Rohana',
    auditorName: 'Encik Ahmad bin Salleh',
    gasUrl: ''
  },
  members: [],
  payments: [],
  expenses: [],
  donations: []
};

let selectedMemberId = null;
let selectedPaymentMethod = 'Tunai';
let activeReceipt = null;
let editingMemberId = null;
let memberTabStatus = 'aktif';
let jadualFilter = 'all';
let finFilter = 'all';

// ==================== INITIALIZATION ====================
document.addEventListener('DOMContentLoaded', () => {
  loadLocalState();
  populateMonthSelects();
  bindEvents();
  renderAll();

  if (state.settings.gasUrl) {
    pullFromGas();
  }
});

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
    } catch (e) {
      console.error('Gagal baca localStorage:', e);
    }
  } else {
    seedDemoData();
  }
}

function saveLocalState() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

function seedDemoData() {
  const yr = new Date().getFullYear();
  state.settings.year = yr;
  state.members = [
    { id: 'M001', name: 'Aminah binti Hassan', phone: '0123456789', startMonth: 1, endMonth: 12, status: 'aktif', archiveReason: '' },
    { id: 'M002', name: 'Azman bin Karim', phone: '0198765432', startMonth: 1, endMonth: 12, status: 'aktif', archiveReason: '' },
    { id: 'M003', name: 'Daniel Jimmy', phone: '0112233445', startMonth: 1, endMonth: 12, status: 'aktif', archiveReason: '' },
    { id: 'M004', name: 'Farid bin Osman', phone: '0134455667', startMonth: 1, endMonth: 12, status: 'aktif', archiveReason: '' },
    { id: 'M005', name: 'Mohd Rizal bin Ahmad', phone: '0175566778', startMonth: 1, endMonth: 12, status: 'aktif', archiveReason: '' },
    { id: 'M006', name: 'Maria Kuan', phone: '0167788990', startMonth: 1, endMonth: 12, status: 'aktif', archiveReason: '' },
    { id: 'M007', name: 'Hafiz bin Rahman', phone: '0148899001', startMonth: 1, endMonth: 5, status: 'arkib', archiveReason: 'Pindah keluar' }
  ];
  state.payments = [
    { receiptNo: `R-${yr}-0001`, date: `${yr}-01-15`, time: '09:15 AM', memberId: 'M001', memberName: 'Aminah binti Hassan', amount: 120, method: 'Pindahan Bank', monthsCovered: `Jan - Dis ${yr}`, notes: '' },
    { receiptNo: `R-${yr}-0002`, date: `${yr}-02-10`, time: '10:30 AM', memberId: 'M002', memberName: 'Azman bin Karim', amount: 120, method: 'Tunai', monthsCovered: `Jan - Dis ${yr}`, notes: '' },
    { receiptNo: `R-${yr}-0003`, date: `${yr}-03-05`, time: '11:05 AM', memberId: 'M003', memberName: 'Daniel Jimmy', amount: 80, method: 'DuitNow QR', monthsCovered: `Jan - Ogo ${yr}`, notes: '' },
    { receiptNo: `R-${yr}-0004`, date: `${yr}-03-20`, time: '02:10 PM', memberId: 'M004', memberName: 'Farid bin Osman', amount: 120, method: 'Tunai', monthsCovered: `Jan - Dis ${yr}`, notes: '' },
    { receiptNo: `R-${yr}-0005`, date: `${yr}-04-02`, time: '08:45 AM', memberId: 'M005', memberName: 'Mohd Rizal bin Ahmad', amount: 30, method: 'Tunai', monthsCovered: `Jan - Mac ${yr}`, notes: '' },
    { receiptNo: `R-${yr}-0006`, date: `${yr}-05-12`, time: '01:20 PM', memberId: 'M006', memberName: 'Maria Kuan', amount: 120, method: 'DuitNow QR', monthsCovered: `Jan - Dis ${yr}`, notes: '' },
    { receiptNo: `R-${yr}-0007`, date: `${yr}-05-25`, time: '04:00 PM', memberId: 'M007', memberName: 'Hafiz bin Rahman', amount: 50, method: 'Tunai', monthsCovered: `Jan - Mei ${yr}`, notes: 'Pindah sekolah' }
  ];
  state.expenses = [
    { voucherNo: `B-${yr}-0001`, date: `${yr}-02-18`, category: 'Jamuan / Mesyuarat', reason: 'Jamuan Mesyuarat Agung Kelab Staf', payee: 'Katering Sri Melati', amount: 350, notes: '' },
    { voucherNo: `B-${yr}-0002`, date: `${yr}-05-16`, category: 'Hadiah / Cenderamata', reason: 'Hadiah Sambutan Hari Guru', payee: 'Kedai Cenderamata Maju', amount: 480, notes: '' }
  ];
  state.donations = [
    { receiptNo: `S-${yr}-0001`, date: `${yr}-05-10`, donor: 'PIBG Sekolah', purpose: 'Sumbangan Majlis Hari Guru', amount: 500, method: 'Pindahan Bank', notes: '' }
  ];
  saveLocalState();
}

// ==================== CALCULATIONS ====================
function getMemberStats(member) {
  const fee = Number(state.settings.monthlyFee) || 10;
  const start = Number(member.startMonth) || 1;
  const end = Number(member.endMonth) || 12;

  const eligibleMonths = [];
  for (let m = start; m <= end; m++) {
    eligibleMonths.push(m);
  }

  const annualDue = eligibleMonths.length * fee;
  const totalPaid = state.payments
    .filter(p => p.memberId === member.id)
    .reduce((sum, p) => sum + Number(p.amount), 0);

  // Elapsed months up to current month (if active year)
  const now = new Date();
  const sysYear = Number(state.settings.year);
  const cutoffMonth = sysYear < now.getFullYear() ? 12 : (sysYear > now.getFullYear() ? 1 : now.getMonth() + 1);

  const dueToDateMonths = eligibleMonths.filter(m => m <= cutoffMonth);
  const dueToDate = dueToDateMonths.length * fee;
  const arrearsToDate = Math.max(0, dueToDate - totalPaid);
  const arrearsMonthsCount = Math.ceil(arrearsToDate / fee);
  const annualBalance = Math.max(0, annualDue - totalPaid);

  // Build 12-month breakdown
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

function getFinancialSummary() {
  const opening = Number(state.settings.openingBalance) || 0;
  const totalFees = state.payments.reduce((s, p) => s + Number(p.amount), 0);
  const totalDonations = state.donations.reduce((s, d) => s + Number(d.amount), 0);
  const totalExpenses = state.expenses.reduce((s, e) => s + Number(e.amount), 0);
  const currentBalance = opening + totalFees + totalDonations - totalExpenses;

  return { opening, totalFees, totalDonations, totalExpenses, currentBalance };
}

function calculateMonthsCoveredText(member, prevPaid, addedAmount) {
  const fee = Number(state.settings.monthlyFee) || 10;
  const start = Number(member.startMonth) || 1;
  const end = Number(member.endMonth) || 12;
  const yr = state.settings.year;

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
  renderAhliList();
  renderKewangan();
  renderSettingsForm();
}

function renderHeader() {
  document.getElementById('hdr-school-name').textContent = state.settings.schoolName;
  document.getElementById('hdr-club-subtitle').textContent = `${state.settings.clubName} · Yuran ${state.settings.year}`;

  const dot = document.getElementById('sync-dot');
  const lbl = document.getElementById('sync-label');
  if (state.settings.gasUrl) {
    dot.classList.add('online');
    lbl.textContent = 'Sheets';
  } else {
    dot.classList.remove('online');
    lbl.textContent = 'Lokal';
  }
}

function renderDashboard() {
  const hr = new Date().getHours();
  const greet = hr < 12 ? 'Selamat pagi:' : (hr < 18 ? 'Selamat petang:' : 'Selamat malam:');
  document.getElementById('dash-greeting').textContent = greet;
  document.getElementById('dash-treasurer-name').textContent = state.settings.treasurerName;
  document.getElementById('dash-year-label').textContent = `KUTIPAN YURAN ${state.settings.year}`;

  const activeMembers = state.members.filter(m => m.status === 'aktif');
  const allStats = activeMembers.map(m => ({ member: m, stats: getMemberStats(m) }));

  // Total collected includes all payments recorded for the session
  const totalCollected = state.payments.reduce((s, p) => s + Number(p.amount), 0);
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

  // Perlu tindakan list
  const needAction = allStats
    .filter(x => x.stats.arrearsToDate > 0)
    .sort((a, b) => b.stats.arrearsToDate - a.stats.arrearsToDate);

  const listEl = document.getElementById('dash-action-list');
  if (needAction.length === 0) {
    listEl.innerHTML = `<div class="form-card" style="text-align:center;color:#16a34a;font-weight:700;">🎉 Semua ahli aktif telah menjelaskan yuran semasa!</div>`;
    return;
  }

  listEl.innerHTML = needAction.slice(0, 6).map(({ member, stats }) => `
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

function setPaymentAmount(val) {
  document.getElementById('pay-amount').value = val;
  updateCoveredPreview();
}

function updateCoveredPreview() {
  const member = state.members.find(m => m.id === selectedMemberId);
  const amt = Number(document.getElementById('pay-amount').value) || 0;
  const preview = document.getElementById('pay-covered-preview');
  if (!member || amt <= 0) {
    preview.textContent = 'Masukkan jumlah bayaran untuk lihat bulan diliputi.';
    return;
  }
  const stats = getMemberStats(member);
  const covered = calculateMonthsCoveredText(member, stats.totalPaid, amt);
  preview.textContent = `Bulan diliputi: ${covered}`;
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
    const sub = m.status === 'aktif'
      ? `${m.phone || 'Tiada no. tel'} · Mula ${MONTHS_CODE[(m.startMonth || 1) - 1]} ${state.settings.year}`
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
  const fin = getFinancialSummary();
  document.getElementById('fin-opening-label').textContent = `Baki awal 1 Jan ${state.settings.year}`;
  document.getElementById('fin-current-balance').textContent = `RM ${fin.currentBalance.toFixed(2)}`;
  document.getElementById('fin-opening-balance').textContent = `RM ${fin.opening.toFixed(2)}`;
  document.getElementById('fin-total-fees').textContent = `RM ${fin.totalFees.toFixed(2)}`;
  document.getElementById('fin-total-donations').textContent = `RM ${fin.totalDonations.toFixed(2)}`;
  document.getElementById('fin-total-expenses').textContent = `RM ${fin.totalExpenses.toFixed(2)}`;

  // Combine expenses and donations into unified chronological ledger
  const combined = [
    ...state.expenses.map(e => ({
      type: 'expense',
      id: e.voucherNo,
      date: e.date,
      title: e.reason,
      sub: `${e.category}${e.payee ? ' · ' + e.payee : ''}`,
      amount: Number(e.amount)
    })),
    ...state.donations.map(d => ({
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
    listEl.innerHTML = `<div class="locked-placeholder">Belum ada rekod perbelanjaan atau sumbangan.</div>`;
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
  document.getElementById('set-opening-balance').value = state.settings.openingBalance;
  document.getElementById('set-treasurer-name').value = state.settings.treasurerName;
  document.getElementById('set-auditor-name').value = state.settings.auditorName;
  document.getElementById('set-gas-url').value = state.settings.gasUrl || '';
}

// ==================== ACTIONS & MODALS ====================
function switchView(viewName) {
  document.querySelectorAll('.view-section').forEach(el => el.classList.remove('active'));
  document.getElementById(`view-${viewName}`).classList.add('active');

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
  const amount = Number(document.getElementById('pay-amount').value);
  if (!member || !amount || amount <= 0) {
    showToast('Sila masukkan jumlah bayaran yang sah.');
    return;
  }

  const prevStats = getMemberStats(member);
  const monthsCovered = calculateMonthsCoveredText(member, prevStats.totalPaid, amount);
  const nextNum = String(state.payments.length + 1).padStart(4, '0');
  const receiptNo = `R-${state.settings.year}-${nextNum}`;
  const dateVal = document.getElementById('pay-date').value || todayISO();
  const timeVal = new Date().toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
  const notes = document.getElementById('pay-notes').value.trim();

  const payment = {
    receiptNo,
    date: dateVal,
    time: timeVal,
    memberId: member.id,
    memberName: member.name,
    amount,
    method: selectedPaymentMethod,
    monthsCovered,
    notes
  };

  state.payments.push(payment);
  saveLocalState();
  pushToGas();

  document.getElementById('pay-amount').value = '';
  document.getElementById('pay-notes').value = '';
  renderAll();
  openReceiptModal(payment);
}

function openReceiptModal(payment) {
  activeReceipt = payment;
  const member = state.members.find(m => m.id === payment.memberId);
  const stats = member ? getMemberStats(member) : { annualBalance: 0 };

  document.getElementById('rcp-school').textContent = state.settings.schoolName;
  document.getElementById('rcp-club').textContent = state.settings.clubName;
  document.getElementById('rcp-no').textContent = payment.receiptNo;
  document.getElementById('rcp-datetime').textContent = `${formatDisplayDate(payment.date)}, ${payment.time || ''}`;
  document.getElementById('rcp-member').textContent = payment.memberName;
  document.getElementById('rcp-matter').textContent = `Yuran Kelab Staf (${payment.monthsCovered})`;
  document.getElementById('rcp-method').textContent = payment.method;
  document.getElementById('rcp-amount').textContent = `RM ${Number(payment.amount).toFixed(2)}`;
  document.getElementById('rcp-words').textContent = numberToMalayWords(payment.amount);
  document.getElementById('rcp-balance').textContent = `RM ${Number(stats.annualBalance).toFixed(2)}`;
  document.getElementById('rcp-treasurer').textContent = state.settings.treasurerName;

  document.getElementById('modal-receipt').classList.remove('hidden');
}

function getReceiptPlainText(payment) {
  const member = state.members.find(m => m.id === payment.memberId);
  const stats = member ? getMemberStats(member) : { annualBalance: 0 };
  return [
    `*RESIT RASMI ${payment.receiptNo}*`,
    `${state.settings.schoolName} - ${state.settings.clubName}`,
    ``,
    `Diterima daripada: ${payment.memberName}`,
    `Perkara: Yuran Kelab Staf (${payment.monthsCovered})`,
    `Jumlah: *RM ${Number(payment.amount).toFixed(2)}* (${payment.method})`,
    `Baki tertunggak: RM ${Number(stats.annualBalance).toFixed(2)}`,
    ``,
    `Terima kasih.`
  ].join('\n');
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
  const stats = member ? getMemberStats(member) : { annualBalance: 0 };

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

  let y = 38;
  const rows = [
    ['Tarikh & Masa', `${formatDisplayDate(activeReceipt.date)} ${activeReceipt.time || ''}`],
    ['Diterima Daripada', activeReceipt.memberName],
    ['Perkara', `Yuran Kelab Staf (${activeReceipt.monthsCovered})`],
    ['Jenis Bayaran', activeReceipt.method],
    ['Jumlah Diterima', `RM ${Number(activeReceipt.amount).toFixed(2)}`],
    ['Dalam Perkataan', numberToMalayWords(activeReceipt.amount)],
    ['Baki Tertunggak', `RM ${Number(stats.annualBalance).toFixed(2)}`]
  ];

  doc.autoTable({
    startY: y,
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
      fileName,
      base64Data
    });
    if (res && res.status === 'ok') {
      showToast('Resit disimpan ke folder Resit Google Drive!');
    }
  } else {
    showToast('PDF dimuat turun (Tetapkan URL Apps Script untuk simpan ke Drive).');
  }
}

async function generateFinancialStatementPdf() {
  const { jsPDF } = window.jspdf;
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  const fromDate = document.getElementById('stmt-from').value || `${state.settings.year}-01-01`;
  const toDate = document.getElementById('stmt-to').value || `${state.settings.year}-12-31`;

  const fin = getFinancialSummary();
  const filteredExpenses = state.expenses.filter(e => e.date >= fromDate && e.date <= toDate);
  const filteredDonations = state.donations.filter(d => d.date >= fromDate && d.date <= toDate);

  // Header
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

  // 1. Ringkasan Kewangan
  doc.setFontSize(11);
  doc.text('Ringkasan Kewangan', 14, 33);
  doc.autoTable({
    startY: 36,
    head: [['Perkara', 'Jumlah (RM)']],
    body: [
      [`Baki awal pada 1 Jan ${state.settings.year}`, fin.opening.toFixed(2)],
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

  // 2. Butiran Perbelanjaan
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

  // 3. Sumbangan Diterima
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

  // 4. Jadual Kutipan Yuran Setiap Guru
  doc.addPage();
  doc.setFontSize(11);
  doc.setFont('helvetica', 'bold');
  doc.text(`Kutipan yuran ahli ${state.settings.year}`, 14, 16);

  const memberMatrixBody = state.members.map(m => {
    const st = getMemberStats(m);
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

  // Signature Block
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

  const fileName = `Penyata_Kewangan_${state.settings.year}_${fromDate}_${toDate}.pdf`;
  doc.save(fileName);
  document.getElementById('modal-statement').classList.add('hidden');

  if (state.settings.gasUrl) {
    showToast('Menyimpan Penyata Kewangan ke folder Penyata Google Drive...');
    const base64Data = doc.output('datauristring').split(',')[1];
    const res = await callGasPost({
      action: 'uploadPdf',
      folderType: 'penyata',
      fileName,
      base64Data
    });
    if (res && res.status === 'ok') {
      showToast('Penyata Kewangan disimpan dalam Google Drive!');
    }
  } else {
    showToast('Penyata Kewangan PDF telah dijana.');
  }
}

// ==================== GOOGLE APPS SCRIPT SYNC ====================
async function callGasPost(payload) {
  if (!state.settings.gasUrl) return null;
  const dot = document.getElementById('sync-dot');
  dot.classList.add('syncing');
  try {
    // text/plain avoids CORS preflight OPTIONS request on Google Apps Script
    const res = await fetch(state.settings.gasUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify(payload)
    });
    const json = await res.json();
    dot.classList.remove('syncing');
    return json;
  } catch (err) {
    dot.classList.remove('syncing');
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
  const dot = document.getElementById('sync-dot');
  dot.classList.add('syncing');
  try {
    const res = await fetch(`${state.settings.gasUrl}?action=getAll`);
    const json = await res.json();
    dot.classList.remove('syncing');
    if (json.status === 'ok' && json.data && Array.isArray(json.data.members) && json.data.members.length > 0) {
      state.members = json.data.members;
      state.payments = json.data.payments || [];
      state.expenses = json.data.expenses || [];
      state.donations = json.data.donations || [];
      if (json.data.settings && json.data.settings.schoolName) {
        state.settings = { ...state.settings, ...json.data.settings };
      }
      saveLocalState();
      renderAll();
      showToast('Data dikemas kini daripada Google Sheets.');
    }
  } catch (e) {
    dot.classList.remove('syncing');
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
  // Bottom Nav & Quick Goto
  document.querySelectorAll('.nav-btn').forEach(btn => {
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

  // Receipt History Modal
  const openHistory = () => {
    renderReceiptHistory();
    document.getElementById('modal-receipt-history').classList.remove('hidden');
  };
  document.getElementById('btn-open-receipts-top').addEventListener('click', openHistory);
  document.getElementById('btn-quick-receipts').addEventListener('click', openHistory);
  document.getElementById('history-receipt-search').addEventListener('input', renderReceiptHistory);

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
    });
  });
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

    state.members.push({ id, name, phone, startMonth, endMonth: 12, status: 'aktif', archiveReason: '' });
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
    lines.forEach((line, idx) => {
      const [namePart, phonePart] = line.split(',');
      if (namePart && namePart.trim()) {
        state.members.push({
          id: 'M' + (Date.now() + idx).toString().slice(-6),
          name: namePart.trim(),
          phone: (phonePart || '').trim(),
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

  document.getElementById('btn-update-member').addEventListener('click', () => {
    const member = state.members.find(m => m.id === editingMemberId);
    if (!member) return;
    member.name = document.getElementById('edit-mem-name').value.trim() || member.name;
    member.phone = document.getElementById('edit-mem-phone').value.trim();
    member.startMonth = Number(document.getElementById('edit-mem-start').value) || 1;
    member.endMonth = Number(document.getElementById('edit-mem-end').value) || 12;
    saveLocalState();
    pushToGas();
    renderAll();
    document.getElementById('modal-member-detail').classList.add('hidden');
    showToast('Maklumat ahli dikemas kini.');
  });

  document.getElementById('btn-archive-member').addEventListener('click', () => {
    const member = state.members.find(m => m.id === editingMemberId);
    if (!member) return;
    member.status = 'arkib';
    member.archiveReason = document.getElementById('archive-reason').value;
    member.endMonth = Number(document.getElementById('archive-end-month').value) || 12;
    saveLocalState();
    pushToGas();
    renderAll();
    document.getElementById('modal-member-detail').classList.add('hidden');
    showToast('Ahli telah diarkibkan.');
  });

  document.getElementById('btn-restore-member').addEventListener('click', () => {
    const member = state.members.find(m => m.id === editingMemberId);
    if (!member) return;
    member.status = 'aktif';
    member.archiveReason = '';
    member.endMonth = 12;
    saveLocalState();
    pushToGas();
    renderAll();
    document.getElementById('modal-member-detail').classList.add('hidden');
    showToast('Ahli diaktifkan semula.');
  });

  // Kewangan: Expenses, Donations & Statement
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
    if (!reason || !amount || amount <= 0) return showToast('Sila isi sebab dan jumlah perbelanjaan.');

    const voucherNo = `B-${state.settings.year}-${String(state.expenses.length + 1).padStart(4, '0')}`;
    state.expenses.push({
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
    showToast('Perbelanjaan direkodkan.');

    if (keepOpen) {
      document.getElementById('exp-reason').value = '';
      document.getElementById('exp-payee').value = '';
      document.getElementById('exp-amount').value = '';
      document.getElementById('exp-live-balance').textContent = `RM ${getFinancialSummary().currentBalance.toFixed(2)}`;
    } else {
      document.getElementById('modal-expense').classList.add('hidden');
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
    if (!donor || !amount || amount <= 0) return showToast('Sila isi nama penyumbang dan jumlah.');

    const receiptNo = `S-${state.settings.year}-${String(state.donations.length + 1).padStart(4, '0')}`;
    state.donations.push({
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
    showToast('Sumbangan direkodkan!');
  });

  document.querySelectorAll('.fin-filter').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.fin-filter').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      finFilter = btn.dataset.type;
      renderKewangan();
    });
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
      if (btn.dataset.preset === 'year') {
        document.getElementById('stmt-from').value = `${yr}-01-01`;
        document.getElementById('stmt-to').value = `${yr}-12-31`;
      } else if (btn.dataset.preset === 'this_month') {
        const m = String(now.getMonth() + 1).padStart(2, '0');
        const lastDay = new Date(yr, now.getMonth() + 1, 0).getDate();
        document.getElementById('stmt-from').value = `${yr}-${m}-01`;
        document.getElementById('stmt-to').value = `${yr}-${m}-${lastDay}`;
      } else if (btn.dataset.preset === 'last_month') {
        const prevIdx = now.getMonth() === 0 ? 11 : now.getMonth() - 1;
        const m = String(prevIdx + 1).padStart(2, '0');
        const lastDay = new Date(yr, prevIdx + 1, 0).getDate();
        document.getElementById('stmt-from').value = `${yr}-${m}-01`;
        document.getElementById('stmt-to').value = `${yr}-${m}-${lastDay}`;
      }
    });
  });
  document.getElementById('btn-generate-stmt-pdf').addEventListener('click', generateFinancialStatementPdf);

  // Settings Save & Sync
  document.getElementById('btn-save-settings').addEventListener('click', () => {
    state.settings.schoolName = document.getElementById('set-school-name').value.trim() || 'SK Taman Contoh';
    state.settings.clubName = document.getElementById('set-club-name').value.trim() || 'Kelab Staf';
    state.settings.year = Number(document.getElementById('set-year').value) || new Date().getFullYear();
    state.settings.monthlyFee = Number(document.getElementById('set-monthly-fee').value) || 10;
    state.settings.openingBalance = Number(document.getElementById('set-opening-balance').value) || 0;
    state.settings.treasurerName = document.getElementById('set-treasurer-name').value.trim() || 'Bendahari';
    state.settings.auditorName = document.getElementById('set-auditor-name').value.trim() || 'Pengerusi';
    state.settings.gasUrl = document.getElementById('set-gas-url').value.trim();

    saveLocalState();
    renderAll();
    if (state.settings.gasUrl) {
      pushToGas().then(() => showToast('Tetapan disimpan & disegerak ke Google Sheets!'));
    } else {
      showToast('Tetapan disimpan.');
    }
  });

  document.getElementById('btn-test-sync').addEventListener('click', () => {
    state.settings.gasUrl = document.getElementById('set-gas-url').value.trim();
    saveLocalState();
    renderHeader();
    if (!state.settings.gasUrl) return showToast('Sila masukkan URL Web App Google Apps Script.');
    pushToGas().then(() => showToast('Berjaya disegerakkan dengan Google Sheets & Drive!'));
  });

  document.getElementById('btn-load-demo').addEventListener('click', () => {
    seedDemoData();
    renderAll();
    showToast('Data contoh dimuatkan.');
  });

  document.getElementById('btn-clear-data').addEventListener('click', () => {
    if (!confirm('Padam semua rekod ahli, bayaran dan kewangan?')) return;
    state.members = [];
    state.payments = [];
    state.expenses = [];
    state.donations = [];
    saveLocalState();
    renderAll();
    showToast('Semua data dikosongkan.');
  });
}

function renderReceiptHistory() {
  const q = document.getElementById('history-receipt-search').value.toLowerCase().trim();
  const list = [...state.payments]
    .reverse()
    .filter(p => p.receiptNo.toLowerCase().includes(q) || p.memberName.toLowerCase().includes(q));

  const el = document.getElementById('history-receipt-list');
  if (list.length === 0) {
    el.innerHTML = `<div class="locked-placeholder">Tiada resit dijumpai.</div>`;
    return;
  }

  el.innerHTML = list.map(p => `
    <div class="item-card" onclick='reopenPastReceipt("${p.receiptNo}")'>
      <div class="avatar-circle">🧾</div>
      <div class="item-main">
        <strong>${escapeHtml(p.memberName)} (${p.receiptNo})</strong>
        <small>${formatDisplayDate(p.date)} · ${escapeHtml(p.monthsCovered)} · ${p.method}</small>
      </div>
      <span class="badge-success">RM ${formatNum(p.amount)}</span>
    </div>
  `).join('');
}

function reopenPastReceipt(receiptNo) {
  const p = state.payments.find(x => x.receiptNo === receiptNo);
  if (!p) return;
  document.getElementById('modal-receipt-history').classList.add('hidden');
  openReceiptModal(p);
}

// ==================== UTILITIES ====================
function populateMonthSelects() {
  const ids = ['add-mem-start-month', 'edit-mem-start', 'edit-mem-end', 'archive-end-month'];
  const optionsHtml = MONTHS_FULL.map((m, i) => `<option value="${i + 1}">${m}</option>`).join('');
  ids.forEach(id => {
    const el = document.getElementById(id);
    if (el) el.innerHTML = optionsHtml;
  });
}

function getInitials(name) {
  return name.split(' ').filter(Boolean).slice(0, 2).map(w => w[0].toUpperCase()).join('') || 'AH';
}

function formatNum(n) {
  const num = Number(n) || 0;
  return Number.isInteger(num) ? String(num) : num.toFixed(2);
}

function todayISO() {
  return new Date().toISOString().split('T')[0];
}

function formatDisplayDate(iso) {
  if (!iso || !iso.includes('-')) return iso || '-';
  const [y, m, d] = iso.split('-');
  return `${Number(d)}/${Number(m)}/${y}`;
}

function escapeHtml(str) {
  return String(str || '').replace(/[&<>"']/g, s => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[s]));
}

function showToast(msg) {
  const t = document.getElementById('toast');
  t.textContent = msg;
  t.classList.remove('hidden');
  clearTimeout(window._toastTimer);
  window._toastTimer = setTimeout(() => t.classList.add('hidden'), 3000);
}

function numberToMalayWords(amount) {
  const units = ['', 'satu', 'dua', 'tiga', 'empat', 'lima', 'enam', 'tujuh', 'lapan', 'sembilan'];
  const convertBelow1000 = (n) => {
    let str = '';
    if (n >= 100) {
      str += units[Math.floor(n / 100)] + ' ratus ';
      n %= 100;
    }
    if (n >= 20) {
      str += units[Math.floor(n / 10)] + ' puluh ';
      n %= 10;
    } else if (n >= 10) {
      if (n === 10) return str + 'sepuluh';
      if (n === 11) return str + 'sebelas';
      return str + units[n - 10] + ' belas';
    }
    if (n > 0) str += units[n];
    return str.trim();
  };

  const whole = Math.floor(Number(amount) || 0);
  const sen = Math.round(((Number(amount) || 0) - whole) * 100);
  if (whole === 0 && sen === 0) return 'Ringgit Malaysia sifar sahaja';

  let words = 'Ringgit Malaysia ';
  if (whole >= 1000) {
    words += convertBelow1000(Math.floor(whole / 1000)) + ' ribu ';
  }
  const rem = whole % 1000;
  if (rem > 0) words += convertBelow1000(rem);
  if (sen > 0) words += ` dan ${convertBelow1000(sen)} sen`;
  return (words.trim() + ' sahaja').replace(/\s+/g, ' ');
}