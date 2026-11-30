// ==================== MASTER KOTA BESAR SELURUH INDONESIA ====================
const DEFAULT_UMK = {
  // Jabodetabek
  "DKI Jakarta": 5067381,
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
  tarifMitraHarian: 175000,
  jamNormalMitra: 12,
  lemburMitraPerJam: 50000,
  tarifCrewRitase: 50000,
  insentifMitra: 1500000,
  maxIzinInsentif: 3,
  gasUrl: ""
};

let umkMap = JSON.parse(localStorage.getItem("ap_id_umkMap")) || { ...DEFAULT_UMK };
let params = JSON.parse(localStorage.getItem("ap_id_params")) || { ...DEFAULT_PARAMS };
let rawRecords = JSON.parse(localStorage.getItem("ap_id_records")) || [];
let currentDetailPage = 1;
const DETAIL_PAGE_SIZE = 100;

document.addEventListener("DOMContentLoaded", () => {
  document.getElementById("in-tanggal").value = new Date().toISOString().split("T")[0];
  populateDaerahDropdowns();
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

function calculateSingleRow(row) {
  const kategori = String(row.kategori || "").trim();
  const status = String(row.status || "Hadir").trim();
  const isHadir = status.toLowerCase() === "hadir";
  const umk = getUMKByDaerah(row.daerah);
  const durasiJam = isHadir ? computeDurationHours(row.jamIn, row.jamOut) : 0;
  const ritase = isHadir ? Number(row.ritase || 0) : 0;

  let jamLembur = 0;
  let upahHarian = 0;
  let uangLembur = 0;

  if (!isHadir) {
    return { ...row, umk, durasiJam: 0, jamLembur: 0, upahHarian: 0, uangLembur: 0, subtotal: 0 };
  }

  const katLower = kategori.toLowerCase();

  if (katLower === "pkwt" || katLower === "pkwtt") {
    upahHarian = umk / params.pembagiHariPKWT;
    if (durasiJam > params.jamNormalPKWT) {
      jamLembur = +(durasiJam - params.jamNormalPKWT).toFixed(2);
      const rateLembur = umk / 173;
      uangLembur = jamLembur * rateLembur;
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

  const subtotal = upahHarian + uangLembur;
  return { ...row, umk, durasiJam, jamLembur, upahHarian, uangLembur, subtotal };
}

function buildSummaryData(calculatedRows) {
  const map = new Map();

  calculatedRows.forEach(r => {
    const key = `${r.nik}||${r.nama}`;
    if (!map.has(key)) {
      map.set(key, {
        nik: r.nik,
        nama: r.nama,
        kategori: r.kategori,
        daerah: r.daerah,
        umk: r.umk,
        hariHadir: 0,
        hariIzinAlpha: 0,
        totalRitase: 0,
        totalJamLembur: 0,
        totalUpahPokok: 0,
        totalUangLembur: 0,
        insentifUMK: 0,
        grandTotal: 0
      });
    }
    const item = map.get(key);
    const st = String(r.status || "").toLowerCase();
    if (st === "hadir") {
      item.hariHadir += 1;
    } else if (st === "izin" || st === "alpha" || st === "sakit") {
      item.hariIzinAlpha += 1;
    }
    item.totalRitase += Number(r.ritase || 0);
    item.totalJamLembur = +(item.totalJamLembur + r.jamLembur).toFixed(2);
    item.totalUpahPokok += r.upahHarian;
    item.totalUangLembur += r.uangLembur;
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
    item.grandTotal = item.totalUpahPokok + item.totalUangLembur + item.insentifUMK;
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
  const sumLembur = summaryList.reduce((a, b) => a + b.totalUangLembur, 0);
  const sumInsentif = summaryList.reduce((a, b) => a + b.insentifUMK, 0);
  const sumGrand = summaryList.reduce((a, b) => a + b.grandTotal, 0);

  document.getElementById("kpi-rows").textContent = calculated.length.toLocaleString("id-ID");
  document.getElementById("kpi-personil").textContent = `${summaryList.length.toLocaleString("id-ID")} Personil`;
  document.getElementById("kpi-pokok").textContent = formatRupiah(sumPokok);
  document.getElementById("kpi-lembur").textContent = formatRupiah(sumLembur);
  document.getElementById("kpi-total").textContent = formatRupiah(sumGrand);
  document.getElementById("kpi-insentif").textContent = `Termasuk Insentif: ${formatRupiah(sumInsentif)}`;

  const tbodySum = document.getElementById("tbody-summary");
  if (summaryList.length === 0) {
    tbodySum.innerHTML = `<tr><td colspan="11" class="text-center py-8 text-slate-400">Belum ada data absensi. Silakan upload Excel atau klik "Muat 1.000 Data Simulasi Nasional".</td></tr>`;
  } else {
    tbodySum.innerHTML = summaryList.map(s => {
      const katLower = String(s.kategori).toLowerCase();
      const isMitra = katLower === "mitra kerja" || katLower === "mitra crew";
      const badgeInsentif = isMitra
        ? (s.insentifUMK > 0
            ? `<span class="text-emerald-700 font-semibold">${formatRupiah(s.insentifUMK)}</span>`
            : `<span class="text-rose-600 line-through" title="Izin/Alpha > ${params.maxIzinInsentif}x">Rp0</span>`)
        : `<span class="text-slate-400">-</span>`;

      const infoRitOrOT = katLower === "mitra crew"
        ? `${s.totalRitase} rit`
        : `${s.totalJamLembur} jam`;

      return `
        <tr class="hover:bg-slate-50 tabular-nums">
          <td class="py-2.5 px-3 font-medium text-slate-700">${s.nik}</td>
          <td class="py-2.5 px-3 font-semibold text-slate-900">${s.nama}</td>
          <td class="py-2.5 px-3"><span class="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-slate-200 text-slate-700">${s.kategori}</span></td>
          <td class="py-2.5 px-3 text-slate-600">${s.daerah}<br><span class="text-[10px] text-slate-400">${s.umk ? formatRupiah(s.umk) : 'Non-UMK'}</span></td>
          <td class="py-2.5 px-3 text-center font-semibold text-emerald-700">${s.hariHadir}</td>
          <td class="py-2.5 px-3 text-center ${s.hariIzinAlpha > params.maxIzinInsentif ? 'text-rose-600 font-bold' : 'text-slate-600'}">${s.hariIzinAlpha}</td>
          <td class="py-2.5 px-3 text-center text-slate-700">${infoRitOrOT}</td>
          <td class="py-2.5 px-3 text-right">${formatRupiah(s.totalUpahPokok)}</td>
          <td class="py-2.5 px-3 text-right text-amber-700">${formatRupiah(s.totalUangLembur)}</td>
          <td class="py-2.5 px-3 text-right">${badgeInsentif}</td>
          <td class="py-2.5 px-3 text-right font-bold bg-blue-50/50 text-blue-900">${formatRupiah(s.grandTotal)}</td>
        </tr>
      `;
    }).join("");
  }

  renderDetailTable(calculated);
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
      const inOutStr = isCrew ? "-" : `${formatMinutesToHHMM(parseTimeToMinutes(r.jamIn))} - ${formatMinutesToHHMM(parseTimeToMinutes(r.jamOut))}`;
      const durasiStr = isCrew ? `${r.ritase} Ritase` : `${r.durasiJam} jam`;
      const statusBadge = String(r.status).toLowerCase() === "hadir"
        ? `<span class="px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 font-semibold">${r.status}</span>`
        : `<span class="px-2 py-0.5 rounded bg-rose-100 text-rose-800 font-semibold">${r.status}</span>`;

      return `
        <tr class="hover:bg-slate-50 tabular-nums">
          <td class="py-2 px-3 text-slate-600">${r.tanggal}</td>
          <td class="py-2 px-3"><span class="font-semibold text-slate-800">${r.nama}</span> <span class="text-slate-400">(${r.nik})</span></td>
          <td class="py-2 px-3">${r.kategori}</td>
          <td class="py-2 px-3">${r.daerah}</td>
          <td class="py-2 px-3 text-center">${statusBadge}</td>
          <td class="py-2 px-3 text-center">${inOutStr}</td>
          <td class="py-2 px-3 text-center">${durasiStr}</td>
          <td class="py-2 px-3 text-center text-amber-700">${r.jamLembur > 0 ? r.jamLembur + ' jam' : '-'}</td>
          <td class="py-2 px-3 text-right">${formatRupiah(r.upahHarian)}</td>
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
        ritase: Number(norm["ritase"] || norm["jumlah ritase"] || 0)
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

  const sheetSummaryData = summaryList.map(s => ({
    "NIK": s.nik,
    "Nama": s.nama,
    "Kategori": s.kategori,
    "Kota": s.daerah,
    "UMK Berlaku": s.umk,
    "Hari Hadir": s.hariHadir,
    "Total Izin/Alpha": s.hariIzinAlpha,
    "Total Ritase": s.totalRitase,
    "Total Jam Lembur": s.totalJamLembur,
    "Total Upah Pokok / Ritase": Math.round(s.totalUpahPokok),
    "Total Uang Lembur": Math.round(s.totalUangLembur),
    "Insentif Pengganti UMK": Math.round(s.insentifUMK),
    "GRAND TOTAL DITERIMA": Math.round(s.grandTotal)
  }));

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
    "Jam Lembur": r.jamLembur,
    "Upah Harian": Math.round(r.upahHarian),
    "Uang Lembur": Math.round(r.uangLembur),
    "Subtotal Hari": Math.round(r.subtotal)
  }));

  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(sheetSummaryData), "Rekap_Payroll_Bulanan");
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(sheetDetailData), "Log_Absensi_Harian");
  XLSX.writeFile(wb, `Rekap_Absensi_Nasional_${new Date().toISOString().slice(0, 10)}.xlsx`);
}

function downloadTemplateExcel() {
  const sample = [
    { NIK: "PKW-001", Nama: "Ahmad Fauzi", Kategori: "PKWT", Kota: "Kota Surabaya", Tanggal: "2026-11-02", Status: "Hadir", "Jam In": "08:00", "Jam Out": "19:00", Ritase: 0 },
    { NIK: "MTR-001", Nama: "Budi Santoso", Kategori: "Mitra Kerja", Kota: "Kota Medan", Tanggal: "2026-11-02", Status: "Hadir", "Jam In": "07:00", "Jam Out": "21:00", Ritase: 0 },
    { NIK: "CRW-001", Nama: "Dedi Kurniawan", Kategori: "Mitra Crew", Kota: "Kota Makassar", Tanggal: "2026-11-02", Status: "Hadir", "Jam In": "", "Jam Out": "", Ritase: 4 }
  ];
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(sample), "Template_Absensi");
  XLSX.writeFile(wb, "Template_Upload_Absensi_Nasional.xlsx");
}

function loadSampleData() {
  const t0 = performance.now();
  const daerahKeys = Object.keys(umkMap);
  const sampleStaff = [
    { nik: "PKW-101", nama: "Rizky Ramadhan", kategori: "PKWT" },
    { nik: "PKW-102", nama: "Siti Nurhaliza", kategori: "PKWTT" },
    { nik: "MTR-201", nama: "Slamet Riyadi", kategori: "Mitra Kerja" },
    { nik: "CRW-301", nama: "Agus Salim", kategori: "Mitra Crew" }
  ];

  const generated = [];
  for (let p = 1; p <= 50; p++) {
    const base = sampleStaff[p % sampleStaff.length];
    const nik = `${base.nik.split("-")[0]}-${100 + p}`;
    const nama = `${base.nama} #${p}`;
    const daerah = daerahKeys[p % daerahKeys.length];

    for (let d = 1; d <= 20; d++) {
      const tgl = `2026-11-${String(d).padStart(2, "0")}`;
      const isIzin = (p % 4 === 0 && d <= 4) || (p % 3 === 0 && d <= 2);
      const status = isIzin ? "Izin" : "Hadir";
      let jamIn = "08:00", jamOut = "17:00", ritase = 0;

      if (base.kategori === "PKWT" || base.kategori === "PKWTT") {
        jamOut = d % 3 === 0 ? "19:00" : "17:00";
      } else if (base.kategori === "Mitra Kerja") {
        jamIn = "07:00";
        jamOut = d % 2 === 0 ? "21:00" : "19:00";
      } else if (base.kategori === "Mitra Crew") {
        jamIn = "";
        jamOut = "";
        ritase = (d % 3) + 2;
      }

      generated.push({ nik, nama, kategori: base.kategori, daerah, tanggal: tgl, status, jamIn, jamOut, ritase });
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
  const isCrew = kat === "Mitra Crew";
  document.getElementById("wrap-in").classList.toggle("hidden", isCrew);
  document.getElementById("wrap-out").classList.toggle("hidden", isCrew);
  document.getElementById("wrap-ritase").classList.toggle("hidden", !isCrew);
}

function previewManualCalc() {
  const row = {
    kategori: document.getElementById("in-kategori").value,
    daerah: document.getElementById("in-daerah").value,
    status: document.getElementById("in-status").value,
    jamIn: document.getElementById("in-jamin").value,
    jamOut: document.getElementById("in-jamout").value,
    ritase: Number(document.getElementById("in-ritase").value || 0)
  };
  const calc = calculateSingleRow(row);
  document.getElementById("manual-preview-text").textContent =
    `Durasi: ${calc.durasiJam} jam | Lembur: ${calc.jamLembur} jam | Upah Harian: ${formatRupiah(calc.upahHarian)} | Uang Lembur: ${formatRupiah(calc.uangLembur)} | Subtotal: ${formatRupiah(calc.subtotal)}`;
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
    ritase: Number(document.getElementById("in-ritase").value || 0)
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
        <button onclick="deleteUMK('${daerah.replace(/'/g, "\'")}')" class="text-rose-600 hover:underline">Hapus</button>
      </td>
    </tr>
  `).join("");

  document.getElementById("cfg-pembagi").value = params.pembagiHariPKWT;
  document.getElementById("cfg-jam-pkwt").value = params.jamNormalPKWT;
  document.getElementById("cfg-mitra-harian").value = params.tarifMitraHarian;
  document.getElementById("cfg-jam-mitra").value = params.jamNormalMitra;
  document.getElementById("cfg-mitra-ot").value = params.lemburMitraPerJam;
  document.getElementById("cfg-crew-ritase").value = params.tarifCrewRitase;
  document.getElementById("cfg-insentif").value = params.insentifMitra;
  document.getElementById("cfg-max-izin").value = params.maxIzinInsentif;
  document.getElementById("cfg-gas-url").value = params.gasUrl || "";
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
  params.tarifMitraHarian = Number(document.getElementById("cfg-mitra-harian").value) || 175000;
  params.jamNormalMitra = Number(document.getElementById("cfg-jam-mitra").value) || 12;
  params.lemburMitraPerJam = Number(document.getElementById("cfg-mitra-ot").value) || 50000;
  params.tarifCrewRitase = Number(document.getElementById("cfg-crew-ritase").value) || 50000;
  params.insentifMitra = Number(document.getElementById("cfg-insentif").value) || 1500000;
  params.maxIzinInsentif = Number(document.getElementById("cfg-max-izin").value) ?? 3;

  localStorage.setItem("ap_id_params", JSON.stringify(params));
  renderSettingPage();
  renderAllTables();
  syncSettingsToSheets();
  alert("Parameter perhitungan berhasil diperbarui!");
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
  params.gasUrl = document.getElementById("cfg-gas-url").value.trim();
  localStorage.setItem("ap_id_params", JSON.stringify(params));
  updateSyncBanner();
  if (params.gasUrl) fetchFromGoogleSheets();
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
