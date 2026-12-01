// ==================== MASTER KOTA BESAR SELURUH INDONESIA ====================
const DEFAULT_UMK = {
  // Jabodetabek & Banten
  "DKI Jakarta": 5067381,
  "Kota Cilegon": 5926224,
  "Kota Tangerang": 4760289,
  "Kab. Tangerang": 4601988,
  "Kota Tangerang Selatan": 4670791,
  "Kota Bekasi": 5343430,
  "Kab. Bekasi": 5219263,
  "Kota Depok": 4878612,
  "Kota Bogor": 4813988,
  "Kab. Bogor": 4579541,

  // Pulau Jawa Lainnya
  "Kota Bandung": 4209309,
  "Kota Semarang": 3243969,
  "Kota Surabaya": 4725479,
  "Kota Yogyakarta": 2417195,
  "Kota Surakarta": 2269070,
  "Kota Malang": 3308618,

  // Pulau Sumatera
  "Kota Medan": 3769082,
  "Kota Batam": 4504412,
  "Kota Palembang": 3677591,
  "Kota Pekanbaru": 3451244,
  "Kota Padang": 2813039,
  "Kota Bandar Lampung": 3103639,

  // Pulau Kalimantan
  "Kota Balikpapan": 3475595,
  "Kota Samarinda": 3614883,
  "Kota Banjarmasin": 3403172,
  "Kota Pontianak": 2878286,

  // Pulau Sulawesi
  "Kota Makassar": 3530050,
  "Kota Manado": 3661365,

  // Bali, Nusa Tenggara & Indonesia Timur
  "Kota Denpasar": 3119060,
  "Kota Mataram": 2748238,
  "Kota Kupang": 2250870,
  "Kota Ambon": 2949953,
  "Kota Jayapura": 4024270
};

const DEFAULT_PARAMS = {
  pembagiHariPKWT: 21,
  jamNormalPKWT: 9,
  makanNormal: 20000,
  makanLembur: 40000,
  transportHadir: 25000,
  polaDisnaker: 6,
  tarifMitraHarian: 175000,
  jamNormalMitra: 12,
  lemburMitraPerJam: 50000,
  tarifCrewRitase: 50000,
  insentifMitra: 1500000,
  maxIzinInsentif: 3,
  gasUrl: ""
};

const DEFAULT_LIBUR = [
  { date: "2026-12-25", desc: "Hari Raya Natal" }
];

let umkMap = { ...DEFAULT_UMK, ...(JSON.parse(localStorage.getItem("ap_id_umkMap")) || {}) };
let params = { ...DEFAULT_PARAMS, ...(JSON.parse(localStorage.getItem("ap_id_params")) || {}) };
let liburNasional = JSON.parse(localStorage.getItem("ap_id_libur")) || [...DEFAULT_LIBUR];
let periodeAktif = localStorage.getItem("ap_id_periode") || "2026-12";
let rawRecords = JSON.parse(localStorage.getItem("ap_id_records")) || [];
let currentDetailPage = 1;
const DETAIL_PAGE_SIZE = 100;

document.addEventListener("DOMContentLoaded", () => {
  document.getElementById("periode-bulan").value = periodeAktif;
  document.getElementById("in-tanggal").value = `${periodeAktif}-01`;
  populateDaerahDropdowns();
  updateKalenderBadge();
  toggleInputFields();
  renderSettingPage();
  updateSyncBanner();
  if (params.gasUrl) {
    fetchFromGoogleSheets();
  } else {
    renderAllTables();
  }
  previewManualCalc();
});

function formatRupiah(num) {
  return "Rp" + Math.round(num || 0).toLocaleString("id-ID");
}

function switchTab(tabName) {
  ["rekap", "input", "setting"].forEach(t => {
    document.getElementById(`tab-${t}`).classList.toggle("hidden", t !== tabName);
    const btn = document.getElementById(`tab-btn-${t}`);
    if (t === tabName) {
      btn.classList.remove("bg-slate-800", "text-slate-300");
      btn.classList.add("bg-blue-600", "text-white");
    } else {
      btn.classList.add("bg-slate-800", "text-slate-300");
      btn.classList.remove("bg-blue-600", "text-white");
    }
  });
}

function switchSubView(viewName) {
  document.getElementById("view-summary").classList.toggle("hidden", viewName !== "summary");
  document.getElementById("view-detail").classList.toggle("hidden", viewName !== "detail");

  const btnSum = document.getElementById("sub-btn-summary");
  const btnDet = document.getElementById("sub-btn-detail");

  if (viewName === "summary") {
    btnSum.className = "pb-3 text-sm font-bold border-b-2 border-blue-600 text-blue-600";
    btnDet.className = "pb-3 text-sm font-semibold border-b-2 border-transparent text-slate-500 hover:text-slate-700";
  } else {
    btnDet.className = "pb-3 text-sm font-bold border-b-2 border-blue-600 text-blue-600";
    btnSum.className = "pb-3 text-sm font-semibold border-b-2 border-transparent text-slate-500 hover:text-slate-700";
  }
}

function onPeriodeChange() {
  periodeAktif = document.getElementById("periode-bulan").value || "2026-12";
  localStorage.setItem("ap_id_periode", periodeAktif);
  updateKalenderBadge();
  previewManualCalc();
  renderAllTables();
}

function getKalenderBulanInfo(yyyyMM = periodeAktif) {
  const [yStr, mStr] = String(yyyyMM || "2026-12").split("-");
  const year = Number(yStr) || 2026;
  const month = Number(mStr) || 12;
  const daysInMonth = new Date(year, month, 0).getDate();
  const liburSet = new Map(liburNasional.map(item => [item.date, item.desc || "Libur Nasional"]));

  let hariKerja = 0;
  let totalLibur = 0;
  for (let d = 1; d <= daysInMonth; d++) {
    const iso = `${year}-${String(month).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
    const dow = new Date(year, month - 1, d).getDay();
    const isWeekend = dow === 0 || dow === 6;
    const isMerah = liburSet.has(iso);
    if (isWeekend || isMerah) totalLibur++;
    else hariKerja++;
  }
  return { year, month, daysInMonth, hariKerja, totalLibur };
}

function cekStatusTanggal(dateStr) {
  if (!dateStr) return { isLibur: false, label: "Hari Kerja" };
  const parts = String(dateStr).split("-");
  if (parts.length !== 3) return { isLibur: false, label: "Hari Kerja" };
  const dt = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
  const dow = dt.getDay();
  const merah = liburNasional.find(x => x.date === dateStr);
  if (merah) return { isLibur: true, label: `Tanggal Merah (${merah.desc})` };
  if (dow === 0) return { isLibur: true, label: "Hari Minggu (Libur Otomatis)" };
  if (dow === 6) return { isLibur: true, label: "Hari Sabtu (Libur Otomatis)" };
  return { isLibur: false, label: "Hari Kerja Normal" };
}

function updateKalenderBadge() {
  const info = getKalenderBulanInfo(periodeAktif);
  document.getElementById("kalender-info-badge").textContent =
    `${info.hariKerja} Hari Kerja • ${info.totalLibur} Hari Libur`;
}

// Perhitungan progresif lembur hari libur nasional mengikuti aturan Disnaker (2x, 3x, 4x per 1/173)
function hitungLemburDisnaker(upahDasar, jamLibur, polaHari = 6) {
  const jam = Math.max(0, Number(jamLibur || 0));
  if (jam <= 0 || !upahDasar) return 0;
  const tarifPerJam = upahDasar / 173;
  let pengali = 0;
  const maxJam = Number(polaHari) === 5 ? 12 : 12;
  const efektifJam = Math.min(jam, maxJam);

  for (let i = 1; i <= Math.ceil(efektifJam); i++) {
    const porsi = Math.min(1, Math.max(0, efektifJam - (i - 1)));
    if (i <= 8) pengali += porsi * 2;
    else if (i === 9) pengali += porsi * 3;
    else pengali += porsi * 4;
  }
  return Math.round(tarifPerJam * pengali);
}

function parseTimeToMinutes(val) {
  if (val === null || val === undefined || val === "") return null;
  if (typeof val === "number") {
    return Math.round((val % 1) * 24 * 60);
  }
  const str = String(val).trim();
  const match = str.match(/^(\d{1,2})[:.](\d{2})/);
  if (!match) return null;
  return parseInt(match[1], 10) * 60 + parseInt(match[2], 10);
}

function formatMinutesToHHMM(mins) {
  if (mins === null || mins === undefined) return "-";
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

function computeDurationHours(jamIn, jamOut) {
  const mIn = parseTimeToMinutes(jamIn);
  const mOut = parseTimeToMinutes(jamOut);
  if (mIn === null || mOut === null) return 0;
  let diff = mOut - mIn;
  if (diff < 0) diff += 24 * 60;
  return +(diff / 60).toFixed(2);
}

function getUMKByDaerah(daerah) {
  if (!daerah) return 0;
  const key = Object.keys(umkMap).find(k => k.toLowerCase().trim() === String(daerah).toLowerCase().trim());
  return key ? Number(umkMap[key]) : 0;
}

function getEffectiveDasarUpah(row) {
  const manual = Number(row.umkManual || 0);
  if (manual > 0) return manual;
  return getUMKByDaerah(row.daerah);
}

function calculateSingleRow(row) {
  const kategori = String(row.kategori || "").trim();
  const katLower = kategori.toLowerCase();
  const isStrukOrOff = katLower === "struktural" || katLower === "officer";
  const isStruktural = katLower === "struktural";
  const status = String(row.status || "Hadir").trim();
  const isHadir = status.toLowerCase() === "hadir";
  const umkKota = getUMKByDaerah(row.daerah);
  const dasarUpah = getEffectiveDasarUpah(row);
  const tunjanganJabatanInput = Number(row.tunjanganJabatan || 0);
  const durasiJam = isHadir ? computeDurationHours(row.jamIn, row.jamOut) : 0;
  const ritase = isHadir ? Number(row.ritase || 0) : 0;

  const statusTgl = cekStatusTanggal(row.tanggal);
  const masukLibur = Boolean(
    isHadir &&
    isStrukOrOff &&
    (row.masukLibur || (statusTgl.isLibur && Number(row.jamLemburLibur || 0) > 0))
  );
  const jamLemburLibur = masukLibur ? Number(row.jamLemburLibur ?? 8) : 0;

  let jamLembur = 0;
  let upahHarian = 0;
