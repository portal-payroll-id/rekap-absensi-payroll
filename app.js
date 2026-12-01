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
  bpjsKesPct: 1,
  bpjsJhtPct: 2,
  bpjsJpPct: 1,
  pph21Pct: 0,
  gasUrl: "https://script.google.com/macros/s/AKfycbwVv9BmJU2aR869rtZ2BUKEu5CZboVB0xRAF0dv8Q00h3cIXXFcAjWclHNWJoElaJf9/exec"
};

const DEFAULT_LIBUR = [
  { date: "2026-12-25", desc: "Hari Raya Natal" }
];

let umkMap = { ...DEFAULT_UMK, ...(JSON.parse(localStorage.getItem("ap_id_umkMap")) || {}) };
let params = { ...DEFAULT_PARAMS, ...(JSON.parse(localStorage.getItem("ap_id_params")) || {}) };
if (!params.gasUrl) params.gasUrl = DEFAULT_PARAMS.gasUrl;
let liburNasional = JSON.parse(localStorage.getItem("ap_id_libur")) || [...DEFAULT_LIBUR];
let periodeAktif = localStorage.getItem("ap_id_periode") || "2026-12";
let rawRecords = JSON.parse(localStorage.getItem("ap_id_records")) || [];
let slipOverrides = JSON.parse(localStorage.getItem("ap_id_slip_overrides")) || {};
let currentDetailPage = 1;
let activeSlipSummary = null;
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
  const efektifJam = Math.min(jam, 12);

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
  let uangLembur = 0;
  let uangMakan = 0;
  let uangTransport = 0;

  if (!isHadir) {
    return {
      ...row,
      umk: umkKota,
      dasarUpah,
      isManualUmk: Number(row.umkManual || 0) > 0,
      durasiJam: 0,
      jamLembur: 0,
      jamLemburLibur: 0,
      upahHarian: 0,
      uangLembur: 0,
      uangMakan: 0,
      uangTransport: 0,
      tunjanganJabatan: 0,
      tunjanganJabatanBulanan: isStruktural ? tunjanganJabatanInput : 0,
      isHariMakanLembur: false,
      subtotal: 0
    };
  }

  const isHariMakanLembur = durasiJam > 9 || jamLemburLibur > 0;
  uangMakan = isHariMakanLembur ? Number(params.makanLembur || 40000) : Number(params.makanNormal || 20000);
  uangTransport = Number(params.transportHadir || 25000);

  if (isStruktural) {
    upahHarian = 0;
    if (durasiJam > params.jamNormalPKWT) {
      jamLembur = +(durasiJam - params.jamNormalPKWT).toFixed(2);
      uangLembur += jamLembur * (dasarUpah / 173);
    }
    if (jamLemburLibur > 0) {
      uangLembur += hitungLemburDisnaker(dasarUpah, jamLemburLibur, params.polaDisnaker);
    }
  } else if (katLower === "officer") {
    const cal = getKalenderBulanInfo(periodeAktif);
    const pembagi = cal.hariKerja > 0 ? cal.hariKerja : Number(params.pembagiHariPKWT || 21);
    upahHarian = dasarUpah / pembagi;
    if (durasiJam > params.jamNormalPKWT) {
      jamLembur = +(durasiJam - params.jamNormalPKWT).toFixed(2);
      uangLembur += jamLembur * (dasarUpah / 173);
    }
    if (jamLemburLibur > 0) {
      uangLembur += hitungLemburDisnaker(dasarUpah, jamLemburLibur, params.polaDisnaker);
    }
  } else if (katLower === "pkwt" || katLower === "pkwtt") {
    upahHarian = dasarUpah / params.pembagiHariPKWT;
    if (durasiJam > params.jamNormalPKWT) {
      jamLembur = +(durasiJam - params.jamNormalPKWT).toFixed(2);
      uangLembur = jamLembur * (dasarUpah / 173);
    }
  } else if (katLower === "mitra kerja") {
    upahHarian = params.tarifMitraHarian;
    if (durasiJam > params.jamNormalMitra) {
      jamLembur = +(durasiJam - params.jamNormalMitra).toFixed(2);
      uangLembur = jamLembur * params.lemburMitraPerJam;
    }
  } else if (katLower === "mitra crew") {
    upahHarian = ritase * params.tarifCrewRitase;
  }

  const subtotal = upahHarian + uangLembur + uangMakan + uangTransport + (isStruktural ? 0 : tunjanganJabatanInput);
  return {
    ...row,
    umk: umkKota,
    dasarUpah,
    isManualUmk: Number(row.umkManual || 0) > 0,
    durasiJam,
    jamLembur,
    jamLemburLibur,
    upahHarian,
    uangLembur,
    uangMakan,
    uangTransport,
    tunjanganJabatan: isStruktural ? 0 : tunjanganJabatanInput,
    tunjanganJabatanBulanan: isStruktural ? tunjanganJabatanInput : 0,
    isHariMakanLembur,
    subtotal
  };
}

function buildSummaryData(calculatedRows) {
  const map = new Map();

  calculatedRows.forEach(r => {
    const key = `${r.nik}||${r.nama}`;
    if (!map.has(key)) {
      map.set(key, {
        personKey: key,
        nik: r.nik,
        nama: r.nama,
        kategori: r.kategori,
        daerah: r.daerah,
        umk: r.umk,
        dasarUpah: r.dasarUpah,
        isManualUmk: r.isManualUmk,
        hariHadir: 0,
        hariIzinAlpha: 0,
        hariMakanNormal: 0,
        hariMakanLembur: 0,
        totalRitase: 0,
        totalJamLembur: 0,
        totalJamLemburLibur: 0,
        totalUpahPokok: 0,
        totalUangLembur: 0,
        totalUangMakan: 0,
        totalUangTransport: 0,
        totalTunjanganJabatan: 0,
        insentifUMK: 0,
        grandTotal: 0
      });
    }
    const item = map.get(key);
    const katLower = String(item.kategori || "").toLowerCase();
    const isStruktural = katLower === "struktural";
    const st = String(r.status || "").toLowerCase();

    if (st === "hadir") {
      item.hariHadir += 1;
      if (r.isHariMakanLembur) item.hariMakanLembur += 1;
      else item.hariMakanNormal += 1;
    } else if (st === "izin" || st === "alpha" || st === "sakit") {
      item.hariIzinAlpha += 1;
    }

    item.totalRitase += Number(r.ritase || 0);
    item.totalJamLembur = +(item.totalJamLembur + r.jamLembur).toFixed(2);
    item.totalJamLemburLibur = +(item.totalJamLemburLibur + (r.jamLemburLibur || 0)).toFixed(2);
    item.totalUangLembur += r.uangLembur;
    item.totalUangMakan += r.uangMakan;
    item.totalUangTransport += r.uangTransport;

    if (isStruktural) {
      if (Number(r.dasarUpah || 0) > 0) {
        item.dasarUpah = Number(r.dasarUpah);
        item.isManualUmk = Boolean(r.isManualUmk);
      }
      item.totalUpahPokok = item.hariHadir > 0 ? item.dasarUpah : 0;

      const tunjBulanan = Number(r.tunjanganJabatanBulanan || r.tunjanganJabatan || 0);
      if (tunjBulanan > 0) {
        item.totalTunjanganJabatan = tunjBulanan;
      }
    } else {
      item.totalUpahPokok += r.upahHarian;
      item.totalTunjanganJabatan += r.tunjanganJabatan;
    }
  });

  const result = [];
  map.forEach(item => {
    const katLower = String(item.kategori || "").toLowerCase();
    if (katLower === "mitra kerja" || katLower === "mitra crew") {
      item.insentifUMK = (item.hariIzinAlpha <= params.maxIzinInsentif && item.hariHadir > 0)
        ? params.insentifMitra
        : 0;
    } else {
      item.insentifUMK = 0;
    }
    item.grandTotal =
      item.totalUpahPokok +
      item.totalUangLembur +
      item.totalUangMakan +
      item.totalUangTransport +
      item.totalTunjanganJabatan +
      item.insentifUMK;
    result.push(item);
  });

  return result;
}

function getFilteredRecords() {
  const fKat = document.getElementById("filter-kategori").value;
  const fDaerah = document.getElementById("filter-daerah").value;
  const search = document.getElementById("search-input").value.toLowerCase().trim();

  return rawRecords.filter(r => {
    if (fKat !== "ALL" && String(r.kategori).toLowerCase() !== fKat.toLowerCase()) return false;
    if (fDaerah !== "ALL" && String(r.daerah).toLowerCase() !== fDaerah.toLowerCase()) return false;
    if (search && !String(r.nik).toLowerCase().includes(search) && !String(r.nama).toLowerCase().includes(search)) return false;
    return true;
  });
}

function renderAllTables() {
  const filtered = getFilteredRecords();
  const calculated = filtered.map(calculateSingleRow);
  const summaryList = buildSummaryData(calculated);

  const sumPokok = summaryList.reduce((a, b) => a + b.totalUpahPokok, 0);
  const sumMakan = summaryList.reduce((a, b) => a + b.totalUangMakan, 0);
  const sumTrans = summaryList.reduce((a, b) => a + b.totalUangTransport, 0);
  const sumTunj = summaryList.reduce((a, b) => a + b.totalTunjanganJabatan, 0);
  const sumLembur = summaryList.reduce((a, b) => a + b.totalUangLembur, 0);
  const sumInsentif = summaryList.reduce((a, b) => a + b.insentifUMK, 0);
  const sumGrand = summaryList.reduce((a, b) => a + b.grandTotal, 0);

  document.getElementById("kpi-rows").textContent = calculated.length.toLocaleString("id-ID");
  document.getElementById("kpi-personil").textContent = `${summaryList.length.toLocaleString("id-ID")} Personil`;
  document.getElementById("kpi-pokok").textContent = formatRupiah(sumPokok + sumMakan + sumTrans + sumTunj);
  document.getElementById("kpi-makan-trans").textContent = `Makan ${formatRupiah(sumMakan)} • Trans ${formatRupiah(sumTrans)} • Tunj ${formatRupiah(sumTunj)}`;
  document.getElementById("kpi-lembur").textContent = formatRupiah(sumLembur);
  document.getElementById("kpi-total").textContent = formatRupiah(sumGrand);
  document.getElementById("kpi-insentif").textContent = `Termasuk Insentif: ${formatRupiah(sumInsentif)}`;

  const tbodySum = document.getElementById("tbody-summary");
  if (summaryList.length === 0) {
    tbodySum.innerHTML = `<tr><td colspan="14" class="text-center py-8 text-slate-400">Belum ada data absensi. Silakan upload Excel atau klik "Muat 1.000 Data Simulasi Nasional".</td></tr>`;
  } else {
    tbodySum.innerHTML = summaryList.map((s, idx) => {
      const katLower = String(s.kategori).toLowerCase();
      const isMitra = katLower === "mitra kerja" || katLower === "mitra crew";
      const badgeInsentif = isMitra
        ? (s.insentifUMK > 0
            ? `<span class="text-emerald-700 font-semibold">${formatRupiah(s.insentifUMK)}</span>`
            : `<span class="text-rose-600 line-through" title="Izin/Alpha > ${params.maxIzinInsentif}x">Rp0</span>`)
        : `<span class="text-slate-400">-</span>`;

      const infoRitOrOT = katLower === "mitra crew"
        ? `${s.totalRitase} rit`
        : `${s.totalJamLembur}j${s.totalJamLemburLibur > 0 ? ` + ${s.totalJamLemburLibur}j Libur` : ""}`;

      return `
        <tr class="hover:bg-slate-50 tabular-nums">
          <td class="py-2.5 px-3 font-medium text-slate-700">${s.nik}</td>
          <td class="py-2.5 px-3 font-semibold text-slate-900">${s.nama}</td>
          <td class="py-2.5 px-3"><span class="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-slate-200 text-slate-700">${s.kategori}</span></td>
          <td class="py-2.5 px-3 text-slate-600">${s.daerah}<br><span class="text-[10px] text-slate-400">${s.dasarUpah ? formatRupiah(s.dasarUpah) : 'Non-UMK'} ${s.isManualUmk ? '(Manual)' : ''}</span></td>
          <td class="py-2.5 px-3 text-center font-semibold text-emerald-700">${s.hariHadir}</td>
          <td class="py-2.5 px-3 text-center ${s.hariIzinAlpha > params.maxIzinInsentif ? 'text-rose-600 font-bold' : 'text-slate-600'}">${s.hariIzinAlpha}</td>
          <td class="py-2.5 px-3 text-center text-slate-700">${infoRitOrOT}</td>
          <td class="py-2.5 px-3 text-right">${formatRupiah(s.totalUpahPokok)}</td>
          <td class="py-2.5 px-3 text-right text-amber-700">${formatRupiah(s.totalUangLembur)}</td>
          <td class="py-2.5 px-3 text-right text-slate-700">M: ${formatRupiah(s.totalUangMakan)}<br><span class="text-[10px] text-slate-500">T: ${formatRupiah(s.totalUangTransport)}</span></td>
          <td class="py-2.5 px-3 text-right text-indigo-700 font-medium">${formatRupiah(s.totalTunjanganJabatan)}</td>
          <td class="py-2.5 px-3 text-right">${badgeInsentif}</td>
          <td class="py-2.5 px-3 text-right font-bold bg-blue-50/50 text-blue-900">${formatRupiah(s.grandTotal)}</td>
          <td class="py-2.5 px-3 text-center">
            <button onclick="openSlipGaji(${idx})" class="px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-900 text-white text-[11px] font-semibold">Slip Gaji</button>
          </td>
        </tr>
      `;
    }).join("");
  }

  renderDetailTable(calculated);
}

function getDefaultSlipDeductions(s) {
  const saved = slipOverrides[s.personKey];
  if (saved) return { ...saved };

  const dasarBpjs = Number(s.dasarUpah || s.totalUpahPokok || 0);
  const bruto = Number(s.grandTotal || 0);
  return {
    bpjsKes: Math.round(dasarBpjs * (Number(params.bpjsKesPct || 0) / 100)),
    bpjsJht: Math.round(dasarBpjs * (Number(params.bpjsJhtPct || 0) / 100)),
    bpjsJp: Math.round(dasarBpjs * (Number(params.bpjsJpPct || 0) / 100)),
    pph21: Math.round(bruto * (Number(params.pph21Pct || 0) / 100)),
    ppn: 0,
    potonganLainKet: "Kasbon / Koperasi / Lainnya",
    potonganLain: 0
  };
}

function openSlipGaji(summaryIndex) {
  const filtered = getFilteredRecords();
  const calculated = filtered.map(calculateSingleRow);
  const summaryList = buildSummaryData(calculated);
  const s = summaryList[summaryIndex];
  if (!s) return;

  activeSlipSummary = s;
  const ded = getDefaultSlipDeductions(s);

  document.getElementById("slip-periode-text").textContent = `Periode: ${periodeAktif} • Dicetak: ${new Date().toLocaleDateString("id-ID")}`;
  document.getElementById("slip-body").innerHTML = `
    <div class="bg-slate-50 border border-slate-200 rounded-xl p-3 grid grid-cols-2 gap-2">
      <div><span class="text-slate-500">NIK:</span> <strong>${s.nik}</strong></div>
      <div><span class="text-slate-500">Nama:</span> <strong>${s.nama}</strong></div>
      <div><span class="text-slate-500">Kategori:</span> <strong>${s.kategori}</strong></div>
      <div><span class="text-slate-500">Wilayah:</span> <strong>${s.daerah}</strong></div>
      <div class="col-span-2"><span class="text-slate-500">UMK / Gaji Pokok Dasar:</span> <strong>${formatRupiah(s.dasarUpah)}</strong> ${s.isManualUmk ? '<span class="text-indigo-700 font-semibold">(Manual Struktural)</span>' : '<span class="text-slate-500">(UMK Kota)</span>'}</div>
      <div class="col-span-2"><span class="text-slate-500">Kehadiran:</span> <strong>${s.hariHadir}</strong> hari hadir, <strong>${s.hariIzinAlpha}</strong> izin/sakit/alpha</div>
    </div>

    <div class="border border-slate-200 rounded-xl overflow-hidden">
      <div class="bg-slate-100 px-4 py-2 font-bold text-slate-700 uppercase">A. Penerimaan / Pendapatan</div>
      <div class="divide-y divide-slate-100">
        <div class="flex justify-between px-4 py-2"><span>Upah Pokok / Ritase</span><strong class="tabular-nums">${formatRupiah(s.totalUpahPokok)}</strong></div>
        <div class="flex justify-between px-4 py-2"><span>Lembur Reguler (${s.totalJamLembur} jam) &amp; Libur Disnaker (${s.totalJamLemburLibur} jam)</span><strong class="text-amber-700 tabular-nums">${formatRupiah(s.totalUangLembur)}</strong></div>
        <div class="flex justify-between px-4 py-2"><span>Uang Makan (${s.hariMakanNormal} hr @ ${formatRupiah(params.makanNormal)} + ${s.hariMakanLembur} hr lembur @ ${formatRupiah(params.makanLembur)})</span><strong class="tabular-nums">${formatRupiah(s.totalUangMakan)}</strong></div>
        <div class="flex justify-between px-4 py-2"><span>Uang Transport (${s.hariHadir} hr @ ${formatRupiah(params.transportHadir)})</span><strong class="tabular-nums">${formatRupiah(s.totalUangTransport)}</strong></div>
        <div class="flex justify-between px-4 py-2"><span>Tunjangan Jabatan</span><strong class="text-indigo-700 tabular-nums">${formatRupiah(s.totalTunjanganJabatan)}</strong></div>
        <div class="flex justify-between px-4 py-2"><span>Insentif Pengganti UMK</span><strong class="text-emerald-700 tabular-nums">${formatRupiah(s.insentifUMK)}</strong></div>
        <div class="flex justify-between px-4 py-2.5 bg-slate-50 font-bold text-slate-900"><span>TOTAL PENDAPATAN BRUTO (A)</span><span class="tabular-nums">${formatRupiah(s.grandTotal)}</span></div>
      </div>
    </div>

    <div class="border border-rose-200 rounded-xl overflow-hidden">
      <div class="bg-rose-50 px-4 py-2 font-bold text-rose-900 uppercase flex justify-between items-center">
        <span>B. Potongan Pajak, BPJS &amp; Lainnya</span>
        <span class="text-[10px] font-normal text-rose-700 no-print">Nominal potongan dapat diedit langsung sebelum cetak PDF</span>
      </div>
      <div class="divide-y divide-slate-100">
        <div class="flex justify-between items-center px-4 py-2 gap-3">
          <span>BPJS Kesehatan (${params.bpjsKesPct || 1}%)</span>
          <input type="number" id="slip-in-bpjs-kes" value="${ded.bpjsKes}" min="0" step="1000" oninput="recalcSlipTotals()" class="w-36 text-right border border-slate-300 rounded px-2 py-1 font-semibold tabular-nums" />
        </div>
        <div class="flex justify-between items-center px-4 py-2 gap-3">
          <span>BPJS Ketenagakerjaan — JHT (${params.bpjsJhtPct || 2}%)</span>
          <input type="number" id="slip-in-bpjs-jht" value="${ded.bpjsJht}" min="0" step="1000" oninput="recalcSlipTotals()" class="w-36 text-right border border-slate-300 rounded px-2 py-1 font-semibold tabular-nums" />
        </div>
        <div class="flex justify-between items-center px-4 py-2 gap-3">
          <span>BPJS Ketenagakerjaan — JP (${params.bpjsJpPct || 1}%)</span>
          <input type="number" id="slip-in-bpjs-jp" value="${ded.bpjsJp}" min="0" step="1000" oninput="recalcSlipTotals()" class="w-36 text-right border border-slate-300 rounded px-2 py-1 font-semibold tabular-nums" />
        </div>
        <div class="flex justify-between items-center px-4 py-2 gap-3">
          <span>PPh 21 (Pajak Penghasilan)</span>
          <input type="number" id="slip-in-pph21" value="${ded.pph21}" min="0" step="1000" oninput="recalcSlipTotals()" class="w-36 text-right border border-slate-300 rounded px-2 py-1 font-semibold tabular-nums" />
        </div>
        <div class="flex justify-between items-center px-4 py-2 gap-3">
          <span>Potongan PPN / Jasa</span>
          <input type="number" id="slip-in-ppn" value="${ded.ppn}" min="0" step="1000" oninput="recalcSlipTotals()" class="w-36 text-right border border-slate-300 rounded px-2 py-1 font-semibold tabular-nums" />
        </div>
        <div class="flex justify-between items-center px-4 py-2 gap-3">
          <input type="text" id="slip-in-lain-ket" value="${ded.potonganLainKet}" oninput="recalcSlipTotals()" class="flex-1 border border-slate-200 rounded px-2 py-1 text-slate-700" />
          <input type="number" id="slip-in-lain" value="${ded.potonganLain}" min="0" step="1000" oninput="recalcSlipTotals()" class="w-36 text-right border border-slate-300 rounded px-2 py-1 font-semibold tabular-nums" />
        </div>
        <div class="flex justify-between px-4 py-2.5 bg-rose-50/70 font-bold text-rose-900">
          <span>TOTAL POTONGAN (B)</span>
          <span id="slip-total-potongan" class="tabular-nums">Rp0</span>
        </div>
      </div>
    </div>

    <div class="flex justify-between items-center px-4 py-3.5 rounded-xl bg-blue-900 text-white text-sm font-bold">
      <span>TAKE HOME PAY / GAJI BERSIH DITERIMA (A - B)</span>
      <span id="slip-net-pay" class="text-base tabular-nums">Rp0</span>
    </div>

    <div class="grid grid-cols-2 gap-6 pt-6 text-center text-slate-600">
      <div>
        <div>Disetujui Oleh,</div>
        <div class="h-14"></div>
        <div class="font-semibold text-slate-800 border-t border-slate-300 inline-block px-6 pt-1">HRD / Finance</div>
      </div>
      <div>
        <div>Diterima Oleh,</div>
        <div class="h-14"></div>
        <div class="font-semibold text-slate-800 border-t border-slate-300 inline-block px-6 pt-1">${s.nama}</div>
      </div>
    </div>
  `;

  recalcSlipTotals();
  const modal = document.getElementById("slip-modal");
  modal.classList.remove("hidden");
  modal.classList.add("flex");
}

function recalcSlipTotals() {
  if (!activeSlipSummary) return;
  const bpjsKes = Number(document.getElementById("slip-in-bpjs-kes")?.value || 0);
  const bpjsJht = Number(document.getElementById("slip-in-bpjs-jht")?.value || 0);
  const bpjsJp = Number(document.getElementById("slip-in-bpjs-jp")?.value || 0);
  const pph21 = Number(document.getElementById("slip-in-pph21")?.value || 0);
  const ppn = Number(document.getElementById("slip-in-ppn")?.value || 0);
  const potonganLainKet = document.getElementById("slip-in-lain-ket")?.value || "Potongan Lainnya";
  const potonganLain = Number(document.getElementById("slip-in-lain")?.value || 0);

  slipOverrides[activeSlipSummary.personKey] = {
    bpjsKes,
    bpjsJht,
    bpjsJp,
    pph21,
    ppn,
    potonganLainKet,
    potonganLain
  };
  localStorage.setItem("ap_id_slip_overrides", JSON.stringify(slipOverrides));

  const totalPotongan = bpjsKes + bpjsJht + bpjsJp + pph21 + ppn + potonganLain;
  const netPay = Math.max(0, activeSlipSummary.grandTotal - totalPotongan);

  document.getElementById("slip-total-potongan").textContent = formatRupiah(totalPotongan);
  document.getElementById("slip-net-pay").textContent = formatRupiah(netPay);
}

function printSlipPDF() {
  document.body.classList.add("printing-slip");
  setTimeout(() => {
    window.print();
    document.body.classList.remove("printing-slip");
  }, 150);
}

function closeSlipModal(event) {
  if (event && event.target && event.target.id !== "slip-modal") return;
  document.body.classList.remove("printing-slip");
  const modal = document.getElementById("slip-modal");
  modal.classList.add("hidden");
  modal.classList.remove("flex");
}

function renderDetailTable(calculated) {
  const tbodyDet = document.getElementById("tbody-detail");
  const totalPages = Math.max(1, Math.ceil(calculated.length / DETAIL_PAGE_SIZE));
  if (currentDetailPage > totalPages) currentDetailPage = 1;

  const start = (currentDetailPage - 1) * DETAIL_PAGE_SIZE;
  const slice = calculated.slice(start, start + DETAIL_PAGE_SIZE);

  if (slice.length === 0) {
    tbodyDet.innerHTML = `<tr><td colspan="11" class="text-center py-8 text-slate-400">Tidak ada data detail harian.</td></tr>`;
  } else {
    tbodyDet.innerHTML = slice.map(r => {
      const isCrew = String(r.kategori).toLowerCase() === "mitra crew";
      const isStruk = String(r.kategori).toLowerCase() === "struktural";
      const inOutStr = isCrew ? "-" : `${formatMinutesToHHMM(parseTimeToMinutes(r.jamIn))} - ${formatMinutesToHHMM(parseTimeToMinutes(r.jamOut))}`;
      const durasiStr = isCrew ? `${r.ritase} Ritase` : `${r.durasiJam} jam`;
      const statusBadge = String(r.status).toLowerCase() === "hadir"
        ? `<span class="px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 font-semibold">${r.status}</span>`
        : `<span class="px-2 py-0.5 rounded bg-rose-100 text-rose-800 font-semibold">${r.status}</span>`;
      const totOT = +(r.jamLembur + (r.jamLemburLibur || 0)).toFixed(2);
      const pokokDisplay = isStruk ? `<span class="text-slate-400" title="Pokok dihitung 1x bulanan di rekap">Bulanan</span>` : formatRupiah(r.upahHarian);

      return `
        <tr class="hover:bg-slate-50 tabular-nums">
          <td class="py-2 px-3 text-slate-600">${r.tanggal}</td>
          <td class="py-2 px-3"><span class="font-semibold text-slate-800">${r.nama}</span> <span class="text-slate-400">(${r.nik})</span></td>
          <td class="py-2 px-3">${r.kategori}</td>
          <td class="py-2 px-3">${r.daerah}</td>
          <td class="py-2 px-3 text-center">${statusBadge}</td>
          <td class="py-2 px-3 text-center">${inOutStr}</td>
          <td class="py-2 px-3 text-center">${durasiStr}</td>
          <td class="py-2 px-3 text-center text-amber-700">${totOT > 0 ? totOT + ' jam' : '-'}</td>
          <td class="py-2 px-3 text-right">${pokokDisplay}</td>
          <td class="py-2 px-3 text-right text-amber-700">${formatRupiah(r.uangLembur)}</td>
          <td class="py-2 px-3 text-right font-bold text-slate-900">${formatRupiah(r.subtotal)}</td>
        </tr>
      `;
    }).join("");
  }

  document.getElementById("detail-pagination").innerHTML = `
    <span>Menampilkan ${slice.length} dari ${calculated.length.toLocaleString("id-ID")} baris (Halaman ${currentDetailPage} dari ${totalPages})</span>
    <div class="flex gap-2">
      <button onclick="changeDetailPage(-1)" class="px-3 py-1 bg-white border rounded hover:bg-slate-100" ${currentDetailPage <= 1 ? 'disabled' : ''}>Prev</button>
      <button onclick="changeDetailPage(1)" class="px-3 py-1 bg-white border rounded hover:bg-slate-100" ${currentDetailPage >= totalPages ? 'disabled' : ''}>Next</button>
    </div>
  `;
}

function changeDetailPage(delta) {
  currentDetailPage += delta;
  renderAllTables();
}

function handleFileUpload(event) {
  const file = event.target.files[0];
  if (!file) return;

  const t0 = performance.now();
  const reader = new FileReader();
  reader.onload = function (e) {
    const data = new Uint8Array(e.target.result);
    const workbook = XLSX.read(data, { type: "array" });
    const firstSheet = workbook.Sheets[workbook.SheetNames[0]];
    const jsonRows = XLSX.utils.sheet_to_json(firstSheet, { defval: "" });

    const mapped = jsonRows.map(row => {
      const norm = {};
      Object.keys(row).forEach(k => { norm[k.toLowerCase().trim()] = row[k]; });

      return {
        nik: norm["nik"] || norm["id"] || "-",
        nama: norm["nama"] || norm["nama karyawan"] || "Tanpa Nama",
        kategori: norm["kategori"] || norm["status karyawan"] || "PKWT",
        daerah: norm["daerah"] || norm["kota"] || norm["area"] || "DKI Jakarta",
        tanggal: formatExcelDate(norm["tanggal"] || norm["date"]),
        status: norm["status"] || norm["kehadiran"] || "Hadir",
        jamIn: norm["jam in"] || norm["in"] || norm["masuk"] || "",
        jamOut: norm["jam out"] || norm["out"] || norm["pulang"] || "",
        ritase: Number(norm["ritase"] || norm["jumlah ritase"] || 0),
        umkManual: Number(norm["umk manual"] || norm["gaji pokok manual"] || norm["umkmanual"] || 0),
        tunjanganJabatan: Number(norm["tunjangan jabatan"] || norm["tunjanganjabatan"] || 0),
        masukLibur: String(norm["masuk libur"] || "").toLowerCase() === "ya" || norm["masuk libur"] === true,
        jamLemburLibur: Number(norm["jam lembur libur"] || norm["jamlemburlibur"] || 0)
      };
    });

    rawRecords = mapped;
    localStorage.setItem("ap_id_records", JSON.stringify(rawRecords));
    populateDaerahDropdowns();
    renderAllTables();

    const t1 = performance.now();
    document.getElementById("process-info").textContent = `Berhasil memproses ${mapped.length.toLocaleString("id-ID")} baris dalam ${((t1 - t0) / 1000).toFixed(2)} detik.`;
  };
  reader.readAsArrayBuffer(file);
}

function formatExcelDate(val) {
  if (!val) return "-";
  if (typeof val === "number") {
    const utcDays = Math.floor(val - 25569);
    const dateInfo = new Date(utcDays * 86400 * 1000);
    return dateInfo.toISOString().split("T")[0];
  }
  return String(val).trim();
}

function exportRekapExcel() {
  const filtered = getFilteredRecords();
  if (filtered.length === 0) {
    alert("Tidak ada data untuk diexport.");
    return;
  }

  const calculated = filtered.map(calculateSingleRow);
  const summaryList = buildSummaryData(calculated);

  const sheetSummaryData = summaryList.map(s => {
    const ded = getDefaultSlipDeductions(s);
    const totPot = ded.bpjsKes + ded.bpjsJht + ded.bpjsJp + ded.pph21 + ded.ppn + ded.potonganLain;
    return {
      "NIK": s.nik,
      "Nama": s.nama,
      "Kategori": s.kategori,
      "Kota": s.daerah,
      "UMK / Gaji Pokok Dasar": s.dasarUpah,
      "Sumber Dasar": s.isManualUmk ? "Manual" : "UMK Kota",
      "Hari Hadir": s.hariHadir,
      "Total Izin/Alpha": s.hariIzinAlpha,
      "Total Ritase": s.totalRitase,
      "Total Jam Lembur": s.totalJamLembur,
      "Total Jam Lembur Libur": s.totalJamLemburLibur,
      "Total Upah Pokok / Ritase": Math.round(s.totalUpahPokok),
      "Total Uang Lembur": Math.round(s.totalUangLembur),
      "Total Uang Makan": Math.round(s.totalUangMakan),
      "Total Uang Transport": Math.round(s.totalUangTransport),
      "Total Tunjangan Jabatan": Math.round(s.totalTunjanganJabatan),
      "Insentif Pengganti UMK": Math.round(s.insentifUMK),
      "TOTAL PENDAPATAN BRUTO": Math.round(s.grandTotal),
      "Potongan BPJS Kesehatan": ded.bpjsKes,
      "Potongan BPJS TK (JHT)": ded.bpjsJht,
      "Potongan BPJS TK (JP)": ded.bpjsJp,
      "Potongan PPh 21": ded.pph21,
      "Potongan PPN": ded.ppn,
      "Potongan Lainnya": ded.potonganLain,
      "TOTAL POTONGAN": totPot,
      "TAKE HOME PAY (BERSIH)": Math.max(0, Math.round(s.grandTotal - totPot))
    };
  });

  const sheetDetailData = calculated.map(r => ({
    "Tanggal": r.tanggal,
    "NIK": r.nik,
    "Nama": r.nama,
    "Kategori": r.kategori,
    "Kota": r.daerah,
    "Status": r.status,
    "Jam In": formatMinutesToHHMM(parseTimeToMinutes(r.jamIn)),
    "Jam Out": formatMinutesToHHMM(parseTimeToMinutes(r.jamOut)),
    "Durasi Kerja (Jam)": r.durasiJam,
    "Ritase": r.ritase,
    "Jam Lembur": +(r.jamLembur + (r.jamLemburLibur || 0)).toFixed(2),
    "Upah Harian": Math.round(r.upahHarian),
    "Uang Lembur": Math.round(r.uangLembur),
    "Uang Makan": Math.round(r.uangMakan),
    "Uang Transport": Math.round(r.uangTransport),
    "Tunjangan Jabatan": Math.round(r.tunjanganJabatan),
    "Subtotal Hari": Math.round(r.subtotal)
  }));

  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(sheetSummaryData), "Rekap_Payroll_Bulanan");
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(sheetDetailData), "Log_Absensi_Harian");
  XLSX.writeFile(wb, `Rekap_Absensi_Nasional_${new Date().toISOString().slice(0, 10)}.xlsx`);
}

function downloadTemplateExcel() {
  const sample = [
    { NIK: "STR-001", Nama: "Kepala Operasional", Kategori: "Struktural", Kota: "Kota Cilegon", Tanggal: "2026-12-25", Status: "Hadir", "Jam In": "08:00", "Jam Out": "17:00", Ritase: 0, "UMK Manual": 9500000, "Tunjangan Jabatan": 2000000, "Masuk Libur": "Ya", "Jam Lembur Libur": 4 },
    { NIK: "PKW-001", Nama: "Ahmad Fauzi", Kategori: "PKWT", Kota: "Kota Surabaya", Tanggal: "2026-12-02", Status: "Hadir", "Jam In": "08:00", "Jam Out": "19:00", Ritase: 0, "UMK Manual": 0, "Tunjangan Jabatan": 0, "Masuk Libur": "Tidak", "Jam Lembur Libur": 0 },
    { NIK: "MTR-001", Nama: "Budi Santoso", Kategori: "Mitra Kerja", Kota: "Kota Medan", Tanggal: "2026-12-02", Status: "Hadir", "Jam In": "07:00", "Jam Out": "21:00", Ritase: 0, "UMK Manual": 0, "Tunjangan Jabatan": 0, "Masuk Libur": "Tidak", "Jam Lembur Libur": 0 },
    { NIK: "CRW-001", Nama: "Dedi Kurniawan", Kategori: "Mitra Crew", Kota: "Kota Makassar", Tanggal: "2026-12-02", Status: "Hadir", "Jam In": "", "Jam Out": "", Ritase: 4, "UMK Manual": 0, "Tunjangan Jabatan": 0, "Masuk Libur": "Tidak", "Jam Lembur Libur": 0 }
  ];
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(sample), "Template_Absensi");
  XLSX.writeFile(wb, "Template_Upload_Absensi_Nasional.xlsx");
}

function loadSampleData() {
  const t0 = performance.now();
  const daerahKeys = Object.keys(umkMap);
  const sampleStaff = [
    { nik: "STR-101", nama: "Kepala Cabang", kategori: "Struktural", umkManual: 9200000, tunj: 2500000 },
    { nik: "OFC-102", nama: "Admin Operasional", kategori: "Officer", umkManual: 0, tunj: 50000 },
    { nik: "PKW-103", nama: "Rizky Ramadhan", kategori: "PKWT", umkManual: 0, tunj: 0 },
    { nik: "MTR-201", nama: "Slamet Riyadi", kategori: "Mitra Kerja", umkManual: 0, tunj: 0 },
    { nik: "CRW-301", nama: "Agus Salim", kategori: "Mitra Crew", umkManual: 0, tunj: 0 }
  ];

  const generated = [];
  for (let p = 1; p <= 50; p++) {
    const base = sampleStaff[p % sampleStaff.length];
    const nik = `${base.nik.split("-")[0]}-${100 + p}`;
    const nama = `${base.nama} #${p}`;
    const daerah = daerahKeys[p % daerahKeys.length];

    for (let d = 1; d <= 20; d++) {
      const tgl = `${periodeAktif}-${String(d).padStart(2, "0")}`;
      const isIzin = (p % 4 === 0 && d <= 4) || (p % 3 === 0 && d <= 2);
      const status = isIzin ? "Izin" : "Hadir";
      let jamIn = "08:00", jamOut = "17:00", ritase = 0;

      if (base.kategori === "Struktural" || base.kategori === "Officer" || base.kategori === "PKWT") {
        jamOut = d % 3 === 0 ? "19:00" : "17:00";
      } else if (base.kategori === "Mitra Kerja") {
        jamIn = "07:00";
        jamOut = d % 2 === 0 ? "21:00" : "19:00";
      } else if (base.kategori === "Mitra Crew") {
        jamIn = "";
        jamOut = "";
        ritase = (d % 3) + 2;
      }

      generated.push({
        nik,
        nama,
        kategori: base.kategori,
        daerah,
        tanggal: tgl,
        status,
        jamIn,
        jamOut,
        ritase,
        umkManual: base.umkManual,
        tunjanganJabatan: base.tunj,
        masukLibur: false,
        jamLemburLibur: 0
      });
    }
  }

  rawRecords = generated;
  localStorage.setItem("ap_id_records", JSON.stringify(rawRecords));
  populateDaerahDropdowns();
  renderAllTables();
  const t1 = performance.now();
  document.getElementById("process-info").textContent = `Simulasi ${generated.length.toLocaleString("id-ID")} baris lintas kota selesai dihitung dalam ${((t1 - t0) / 1000).toFixed(2)} detik.`;
}

function clearAllData() {
  if (!confirm("Hapus seluruh data absensi di sesi browser ini?")) return;
  rawRecords = [];
  localStorage.removeItem("ap_id_records");
  renderAllTables();
}

function toggleInputFields() {
  const kat = document.getElementById("in-kategori").value;
  const katLower = kat.toLowerCase();
  const isCrew = katLower === "mitra crew";
  const isStrukOff = katLower === "struktural" || katLower === "officer";

  document.getElementById("wrap-in").classList.toggle("hidden", isCrew);
  document.getElementById("wrap-out").classList.toggle("hidden", isCrew);
  document.getElementById("wrap-ritase").classList.toggle("hidden", !isCrew);
  document.getElementById("wrap-libur-disnaker").classList.toggle("hidden", !isStrukOff);
}

function previewManualCalc() {
  const tglVal = document.getElementById("in-tanggal").value;
  const stTgl = cekStatusTanggal(tglVal);
  const badgeEl = document.getElementById("status-tanggal-form");
  if (badgeEl) badgeEl.textContent = stTgl.label;

  const kat = document.getElementById("in-kategori").value;
  const isStruk = kat.toLowerCase() === "struktural";
  const row = {
    kategori: kat,
    daerah: document.getElementById("in-daerah").value,
    tanggal: tglVal,
    status: document.getElementById("in-status").value,
    jamIn: document.getElementById("in-jamin").value,
    jamOut: document.getElementById("in-jamout").value,
    ritase: Number(document.getElementById("in-ritase").value || 0),
    umkManual: Number(document.getElementById("in-umk-manual").value || 0),
    tunjanganJabatan: Number(document.getElementById("in-tunj-jabatan").value || 0),
    masukLibur: document.getElementById("in-masuk-libur").checked,
    jamLemburLibur: Number(document.getElementById("in-jam-libur").value || 0)
  };
  const calc = calculateSingleRow(row);
  const totOT = +(calc.jamLembur + (calc.jamLemburLibur || 0)).toFixed(2);
  const infoPokok = isStruk
    ? `Gaji Pokok Bulanan (1x): ${formatRupiah(calc.dasarUpah)} | Tunj. Jabatan (1x): ${formatRupiah(row.tunjanganJabatan)}`
    : `Upah Harian: ${formatRupiah(calc.upahHarian)}`;

  document.getElementById("manual-preview-text").textContent =
    `Durasi: ${calc.durasiJam} jam | Lembur: ${totOT} jam | ${infoPokok} | Uang Lembur: ${formatRupiah(calc.uangLembur)} | Makan & Transport: ${formatRupiah(calc.uangMakan + calc.uangTransport)}`;
}

function submitManualAbsen(e) {
  e.preventDefault();
  const newRow = {
    nik: document.getElementById("in-nik").value.trim(),
    nama: document.getElementById("in-nama").value.trim(),
    kategori: document.getElementById("in-kategori").value,
    daerah: document.getElementById("in-daerah").value,
    tanggal: document.getElementById("in-tanggal").value,
    status: document.getElementById("in-status").value,
    jamIn: document.getElementById("in-jamin").value,
    jamOut: document.getElementById("in-jamout").value,
    ritase: Number(document.getElementById("in-ritase").value || 0),
    umkManual: Number(document.getElementById("in-umk-manual").value || 0),
    tunjanganJabatan: Number(document.getElementById("in-tunj-jabatan").value || 0),
    masukLibur: document.getElementById("in-masuk-libur").checked,
    jamLemburLibur: Number(document.getElementById("in-jam-libur").value || 0)
  };

  rawRecords.unshift(newRow);
  localStorage.setItem("ap_id_records", JSON.stringify(rawRecords));
  renderAllTables();
  switchTab("rekap");
}

function populateDaerahDropdowns() {
  const allDaerah = new Set([...Object.keys(umkMap), ...rawRecords.map(r => r.daerah).filter(Boolean)]);
  const filterSel = document.getElementById("filter-daerah");
  const inputSel = document.getElementById("in-daerah");

  filterSel.innerHTML = `<option value="ALL">Semua Kota</option>`;
  inputSel.innerHTML = "";

  allDaerah.forEach(d => {
    filterSel.innerHTML += `<option value="${d}">${d}</option>`;
    inputSel.innerHTML += `<option value="${d}">${d}</option>`;
  });
}

function renderSettingPage() {
  const tbody = document.getElementById("tbody-umk");
  tbody.innerHTML = Object.entries(umkMap).map(([daerah, nominal]) => `
    <tr class="hover:bg-slate-50 tabular-nums">
      <td class="py-2 px-3 font-medium">${daerah}</td>
      <td class="py-2 px-3 text-right">${formatRupiah(nominal)}</td>
      <td class="py-2 px-3 text-right text-slate-600">${formatRupiah(nominal / params.pembagiHariPKWT)}</td>
      <td class="py-2 px-3 text-right text-slate-600">${formatRupiah(nominal / 173)}</td>
      <td class="py-2 px-3 text-center">
        <button onclick="deleteUMK('${daerah.replace(/'/g, "\\'")}')" class="text-rose-600 hover:underline">Hapus</button>
      </td>
    </tr>
  `).join("");

  document.getElementById("cfg-pembagi").value = params.pembagiHariPKWT;
  document.getElementById("cfg-jam-pkwt").value = params.jamNormalPKWT;
  document.getElementById("cfg-makan-normal").value = params.makanNormal;
  document.getElementById("cfg-makan-lembur").value = params.makanLembur;
  document.getElementById("cfg-transport-hadir").value = params.transportHadir;
  document.getElementById("cfg-pola-disnaker").value = params.polaDisnaker;
  document.getElementById("cfg-mitra-harian").value = params.tarifMitraHarian;
  document.getElementById("cfg-jam-mitra").value = params.jamNormalMitra;
  document.getElementById("cfg-mitra-ot").value = params.lemburMitraPerJam;
  document.getElementById("cfg-crew-ritase").value = params.tarifCrewRitase;
  document.getElementById("cfg-insentif").value = params.insentifMitra;
  document.getElementById("cfg-max-izin").value = params.maxIzinInsentif;
  document.getElementById("cfg-bpjs-kes").value = params.bpjsKesPct ?? 1;
  document.getElementById("cfg-bpjs-jht").value = params.bpjsJhtPct ?? 2;
  document.getElementById("cfg-bpjs-jp").value = params.bpjsJpPct ?? 1;
  document.getElementById("cfg-pph21").value = params.pph21Pct ?? 0;
  document.getElementById("cfg-gas-url").value = params.gasUrl || "";

  const listEl = document.getElementById("list-tanggal-merah");
  if (!liburNasional.length) {
    listEl.innerHTML = `<div class="text-slate-400">Belum ada tanggal merah terdaftar.</div>`;
  } else {
    listEl.innerHTML = liburNasional.map((item, idx) => `
      <div class="flex items-center justify-between bg-slate-50 border border-slate-200 rounded px-3 py-1.5">
        <span><strong>${item.date}</strong> — ${item.desc}</span>
        <button onclick="removeTanggalMerah(${idx})" class="text-rose-600 hover:underline font-semibold">Hapus</button>
      </div>
    `).join("");
  }
}

function addTanggalMerah() {
  const date = document.getElementById("set-libur-tgl").value;
  const desc = document.getElementById("set-libur-ket").value.trim() || "Libur Nasional";
  if (!date) return;
  if (!liburNasional.some(x => x.date === date)) {
    liburNasional.push({ date, desc });
    liburNasional.sort((a, b) => a.date.localeCompare(b.date));
    localStorage.setItem("ap_id_libur", JSON.stringify(liburNasional));
  }
  document.getElementById("set-libur-tgl").value = "";
  document.getElementById("set-libur-ket").value = "";
  updateKalenderBadge();
  renderSettingPage();
  previewManualCalc();
  renderAllTables();
}

function removeTanggalMerah(idx) {
  liburNasional.splice(idx, 1);
  localStorage.setItem("ap_id_libur", JSON.stringify(liburNasional));
  updateKalenderBadge();
  renderSettingPage();
  previewManualCalc();
  renderAllTables();
}

function addOrUpdateUMK(e) {
  e.preventDefault();
  const daerah = document.getElementById("set-daerah-nama").value.trim();
  const nominal = Number(document.getElementById("set-daerah-umk").value);
  if (!daerah || nominal <= 0) return;

  umkMap[daerah] = nominal;
  localStorage.setItem("ap_id_umkMap", JSON.stringify(umkMap));
  document.getElementById("set-daerah-nama").value = "";
  document.getElementById("set-daerah-umk").value = "";
  populateDaerahDropdowns();
  renderSettingPage();
  renderAllTables();
  syncSettingsToSheets();
}

function deleteUMK(daerah) {
  delete umkMap[daerah];
  localStorage.setItem("ap_id_umkMap", JSON.stringify(umkMap));
  populateDaerahDropdowns();
  renderSettingPage();
  renderAllTables();
  syncSettingsToSheets();
}

function resetDefaultUMK() {
  if (!confirm("Kembalikan daftar kota ke daftar awal seluruh Indonesia?")) return;
  umkMap = { ...DEFAULT_UMK };
  localStorage.setItem("ap_id_umkMap", JSON.stringify(umkMap));
  populateDaerahDropdowns();
  renderSettingPage();
  renderAllTables();
  syncSettingsToSheets();
}

function saveGlobalParams() {
  params.pembagiHariPKWT = Number(document.getElementById("cfg-pembagi").value) || 21;
  params.jamNormalPKWT = Number(document.getElementById("cfg-jam-pkwt").value) || 9;
  params.makanNormal = Number(document.getElementById("cfg-makan-normal").value) ?? 20000;
  params.makanLembur = Number(document.getElementById("cfg-makan-lembur").value) ?? 40000;
  params.transportHadir = Number(document.getElementById("cfg-transport-hadir").value) ?? 25000;
  params.polaDisnaker = Number(document.getElementById("cfg-pola-disnaker").value) || 6;
  params.tarifMitraHarian = Number(document.getElementById("cfg-mitra-harian").value) || 175000;
  params.jamNormalMitra = Number(document.getElementById("cfg-jam-mitra").value) || 12;
  params.lemburMitraPerJam = Number(document.getElementById("cfg-mitra-ot").value) || 50000;
  params.tarifCrewRitase = Number(document.getElementById("cfg-crew-ritase").value) || 50000;
  params.insentifMitra = Number(document.getElementById("cfg-insentif").value) || 1500000;
  params.maxIzinInsentif = Number(document.getElementById("cfg-max-izin").value) ?? 3;
  params.bpjsKesPct = Number(document.getElementById("cfg-bpjs-kes").value) ?? 1;
  params.bpjsJhtPct = Number(document.getElementById("cfg-bpjs-jht").value) ?? 2;
  params.bpjsJpPct = Number(document.getElementById("cfg-bpjs-jp").value) ?? 1;
  params.pph21Pct = Number(document.getElementById("cfg-pph21").value) ?? 0;

  localStorage.setItem("ap_id_params", JSON.stringify(params));
  updateKalenderBadge();
  renderSettingPage();
  previewManualCalc();
  renderAllTables();
  syncSettingsToSheets();
  alert("Parameter perhitungan & tarif potongan berhasil diperbarui!");
}

function updateSyncBanner() {
  const dot = document.getElementById("sync-dot");
  const txt = document.getElementById("sync-text");
  if (params.gasUrl) {
    dot.className = "w-2.5 h-2.5 rounded-full bg-emerald-500";
    txt.textContent = "Terhubung dengan Google Sheets Cloud";
  } else {
    dot.className = "w-2.5 h-2.5 rounded-full bg-amber-500";
    txt.textContent = "Mode Lokal Browser (Hubungkan URL Google Apps Script di menu Setting untuk sync Google Sheets)";
  }
}

function saveGasUrl() {
  const inputEl = document.getElementById("cfg-gas-url");
  const url = inputEl ? inputEl.value.trim() : "";
  if (!url) {
    alert("Silakan tempelkan URL Web App Google Apps Script terlebih dahulu.");
    return;
  }
  params.gasUrl = url;
  localStorage.setItem("ap_id_params", JSON.stringify(params));
  updateSyncBanner();
  fetchFromGoogleSheets();
}

async function fetchFromGoogleSheets() {
  if (!params.gasUrl) return;
  try {
    const res = await fetch(`${params.gasUrl}?action=getAll`);
    const data = await res.json();
    if (data.umk && Object.keys(data.umk).length > 0) {
      umkMap = data.umk;
      localStorage.setItem("ap_id_umkMap", JSON.stringify(umkMap));
    }
    if (data.records && data.records.length > 0) {
      rawRecords = data.records;
      localStorage.setItem("ap_id_records", JSON.stringify(rawRecords));
    }
    populateDaerahDropdowns();
    renderSettingPage();
    renderAllTables();
  } catch (err) {
    console.error("Gagal memuat dari Google Sheets:", err);
  }
}

async function syncSettingsToSheets() {
  if (!params.gasUrl) return;
  try {
    await fetch(params.gasUrl, {
      method: "POST",
      body: JSON.stringify({ action: "saveUMK", umk: umkMap })
    });
  } catch (e) {
    console.error(e);
  }
}

async function syncLogsToSheets(e) {
  if (!params.gasUrl) {
    alert("Masukkan URL Google Apps Script terlebih dahulu di tab Setting UMK & Tarif.");
    return;
  }
  if (rawRecords.length === 0) return;
  const btn = e && e.target ? e.target : null;
  if (btn) {
    btn.textContent = "Syncing...";
    btn.disabled = true;
  }
  try {
    await fetch(params.gasUrl, {
      method: "POST",
      body: JSON.stringify({ action: "saveRecords", records: rawRecords })
    });
    alert(`Berhasil menyimpan ${rawRecords.length} baris ke Google Sheets!`);
  } catch (err) {
    alert("Gagal sync ke Google Sheets. Periksa koneksi atau izin Web App.");
  } finally {
    if (btn) {
      btn.textContent = "Sync";
      btn.disabled = false;
    }
  }
}
