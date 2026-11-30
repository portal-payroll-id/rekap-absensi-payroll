function doGet(e) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sheetUMK = getOrCreateSheet(ss, "Master_UMK", ["Kota", "UMK"]);
  const sheetLog = getOrCreateSheet(ss, "Log_Absensi", ["NIK", "Nama", "Kategori", "Kota", "Tanggal", "Status", "JamIn", "JamOut", "Ritase"]);

  const umkData = sheetUMK.getDataRange().getValues();
  const umk = {};
  for (let i = 1; i < umkData.length; i++) {
    if (umkData[i][0]) umk[umkData[i][0]] = Number(umkData[i][1]);
  }

  const logData = sheetLog.getDataRange().getValues();
  const records = [];
  for (let i = 1; i < logData.length; i++) {
    if (logData[i][0]) {
      records.push({
        nik: logData[i][0],
        nama: logData[i][1],
        kategori: logData[i][2],
        daerah: logData[i][3],
        tanggal: logData[i][4],
        status: logData[i][5],
        jamIn: logData[i][6],
        jamOut: logData[i][7],
        ritase: Number(logData[i][8] || 0)
      });
    }
  }

  return ContentService.createTextOutput(JSON.stringify({ umk, records }))
    .setMimeType(ContentService.MimeType.JSON);
}

function doPost(e) {
  const payload = JSON.parse(e.postData.contents);
  const ss = SpreadsheetApp.getActiveSpreadsheet();

  if (payload.action === "saveUMK") {
    const sheetUMK = getOrCreateSheet(ss, "Master_UMK", ["Kota", "UMK"]);
    sheetUMK.clearContents();
    const rows = [["Kota", "UMK"]];
    Object.entries(payload.umk).forEach(([k, v]) => rows.push([k, v]));
    sheetUMK.getRange(1, 1, rows.length, 2).setValues(rows);
  }

  if (payload.action === "saveRecords") {
    const sheetLog = getOrCreateSheet(ss, "Log_Absensi", ["NIK", "Nama", "Kategori", "Kota", "Tanggal", "Status", "JamIn", "JamOut", "Ritase"]);
    sheetLog.clearContents();
    const rows = [["NIK", "Nama", "Kategori", "Kota", "Tanggal", "Status", "JamIn", "JamOut", "Ritase"]];
    payload.records.forEach(r => {
      rows.push([r.nik, r.nama, r.kategori, r.daerah, r.tanggal, r.status, r.jamIn, r.jamOut, r.ritase || 0]);
    });
    sheetLog.getRange(1, 1, rows.length, 9).setValues(rows);
  }

  return ContentService.createTextOutput(JSON.stringify({ status: "ok" }))
    .setMimeType(ContentService.MimeType.JSON);
}

function getOrCreateSheet(ss, name, headers) {
  let sheet = ss.getSheetByName(name);
  if (!sheet) {
    sheet = ss.insertSheet(name);
    sheet.appendRow(headers);
  }
  return sheet;
}
