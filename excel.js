/* excel.js — batch Excel/CSV (SheetJS via CDN). Tanpa server, jalan di HP Android. */
(function (g) {
  'use strict';
  let dataUpload = { header: [], rows: [] };
  const HEADER_EXPORT = ['Nama Titik', 'Lat DD', 'Lon DD', 'DMS Lat', 'DMS Lon', 'UTM Easting', 'UTM Northing', 'Zona', 'Hemisphere', 'Keterangan'];

  /* "-2,5" / " 114.05" (spasi non-breaking dari Excel) -> angka */
  function parseAngka(v) {
    if (typeof v === 'number') return v;
    const s = String(v == null ? '' : v).replace(/[\s\u00a0]/g, '').replace(',', '.');
    return s === '' ? NaN : Number(s);
  }
  function cekXLSX() {
    if (!g.XLSX) { g.tampilkanNotif('Library Excel belum termuat. Buka aplikasi sekali saat online.', true); return false; }
    return true;
  }
  function tanggal() { const d = new Date(), p = n => String(n).padStart(2, '0'); return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()); }

  function downloadContohExcel() {
    if (!cekXLSX()) return;
    const aoa = [['Nama_Titik', 'Lat_DD', 'Lon_DD', 'Keterangan'],
      ['TITIK-001', -2.123456, 115.123456, 'Contoh'], ['TITIK-002', -2.234567, 115.234567, 'Contoh'], ['TITIK-003', -2.345678, 115.345678, 'Contoh']];
    const ws = XLSX.utils.aoa_to_sheet(aoa); ws['!cols'] = [{ wch: 14 }, { wch: 12 }, { wch: 12 }, { wch: 16 }];
    const wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, ws, 'Koordinat');
    XLSX.writeFile(wb, 'contoh-koordinat.xlsx');
  }

  /* CSV: deteksi pemisah ; atau , otomatis, dukung tanda kutip */
  function importCSV(text) {
    text = text.replace(/^\uFEFF/, '');
    const baris1 = text.split(/\r?\n/)[0] || '';
    const sep = (baris1.match(/;/g) || []).length >= (baris1.match(/,/g) || []).length ? ';' : ',';
    const rows = []; let row = [], sel = '', kutip = false;
    for (let i = 0; i < text.length; i++) {
      const c = text[i];
      if (kutip) { if (c === '"') { if (text[i + 1] === '"') { sel += '"'; i++; } else kutip = false; } else sel += c; }
      else if (c === '"') kutip = true;
      else if (c === sep) { row.push(sel); sel = ''; }
      else if (c === '\n' || c === '\r') { if (c === '\r' && text[i + 1] === '\n') i++; row.push(sel); rows.push(row); row = []; sel = ''; }
      else sel += c;
    }
    if (sel !== '' || row.length) { row.push(sel); rows.push(row); }
    return rows.filter(r => r.some(x => String(x).trim() !== ''));
  }

  async function uploadExcel(file) {
    if (!file) return;
    const ext = file.name.split('.').pop().toLowerCase();
    if (!['xlsx', 'xls', 'csv'].includes(ext)) { g.tampilkanNotif('Format harus .xlsx, .xls, atau .csv', true); return; }
    try {
      let aoa;
      if (ext === 'csv') aoa = importCSV(await file.text());
      else {
        if (!cekXLSX()) return;
        const wb = XLSX.read(await file.arrayBuffer(), { type: 'array' });
        aoa = XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { header: 1, raw: true, defval: '' })
          .filter(r => r.some(x => String(x).trim() !== ''));
      }
      if (aoa.length < 2) throw new Error('File kosong atau hanya berisi header');
      dataUpload = { header: aoa[0].map((h, i) => String(h).trim() || 'Kolom ' + (i + 1)), rows: aoa.slice(1) };
      document.getElementById('uploadPanel').hidden = false;
      document.getElementById('infoFile').textContent = file.name + ' — ' + dataUpload.rows.length + ' baris data. Preview 5 baris pertama:';
      tampilkanPreview(); isiDropdownKolom();
      document.getElementById('progress').textContent = ''; document.getElementById('logError').hidden = true;
    } catch (e) { g.tampilkanNotif('Gagal membaca file: ' + e.message, true); }
  }

  function esc(s) { return String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])); }
  function tampilkanPreview() {
    const { header, rows } = dataUpload;
    document.getElementById('previewTabel').innerHTML = '<thead><tr>' + header.map(h => '<th>' + esc(h) + '</th>').join('') + '</tr></thead><tbody>' +
      rows.slice(0, 5).map(r => '<tr>' + header.map((_, i) => '<td>' + esc(r[i] ?? '') + '</td>').join('') + '</tr>').join('') + '</tbody>';
  }

  function cariKolom(kunci) {
    const h = dataUpload.header.map(x => x.toLowerCase());
    for (const k of kunci) { const i = h.findIndex(x => x.includes(k)); if (i >= 0) return i; }
    return -1;
  }
  function isiDropdownKolom() {
    const opsi = '<option value="-1">(tidak ada)</option>' + dataUpload.header.map((h, i) => '<option value="' + i + '">' + esc(h) + '</option>').join('');
    ['kolNama', 'kolKet', 'kolLat', 'kolLon'].forEach(id => document.getElementById(id).innerHTML = opsi);
    const adaUtm = cariKolom(['easting', 'east', 'x_utm']) >= 0 && cariKolom(['lat']) < 0;
    document.getElementById('modeBatch').value = adaUtm ? 'utm' : 'dd';
    document.getElementById('kolNama').value = cariKolom(['nama', 'titik', 'name', 'id', 'point']);
    document.getElementById('kolKet').value = cariKolom(['ket', 'desc', 'catatan', 'remark']);
    ubahModeBatch();
  }
  function ubahModeBatch() {
    const utm = document.getElementById('modeBatch').value === 'utm';
    document.getElementById('lblLat').firstChild.textContent = utm ? 'Kolom Easting (X) ada di kolom apa?' : 'Kolom Latitude ada di kolom apa?';
    document.getElementById('lblLon').firstChild.textContent = utm ? 'Kolom Northing (Y) ada di kolom apa?' : 'Kolom Longitude ada di kolom apa?';
    document.getElementById('utmBatchOpt').hidden = !utm;
    let a = utm ? cariKolom(['easting', 'east', 'x']) : cariKolom(['lat', 'lintang']);
    let b = utm ? cariKolom(['northing', 'north', 'y']) : cariKolom(['lon', 'lng', 'bujur']);
    if (a < 0 || b < 0) { // deteksi gagal: tebak dari isi angka
      const num = dataUpload.header.map((_, i) => isFinite(parseAngka(dataUpload.rows[0]?.[i])));
      const idx = num.map((v, i) => v ? i : -1).filter(i => i >= 0);
      if (a < 0) a = idx[0] ?? -1; if (b < 0) b = idx.find(i => i !== a) ?? -1;
      g.tampilkanNotif('Kolom tidak terdeteksi otomatis, periksa pilihan kolom', true);
    }
    document.getElementById('kolLat').value = a; document.getElementById('kolLon').value = b;
  }

  /* Fungsi murni (bisa dites di node): ubah baris mentah jadi titik */
  function prosesBaris(rows, o) {
    const hasil = [], log = [];
    rows.forEach((r, i) => {
      const noBaris = i + 2;
      try {
        const a = parseAngka(r[o.kolA]), b = parseAngka(r[o.kolB]);
        if (!isFinite(a) || !isFinite(b)) throw new Error('koordinat kosong / bukan angka');
        const nama = o.kolNama >= 0 && String(r[o.kolNama]).trim() ? String(r[o.kolNama]).trim() : 'TITIK-' + String(i + 1).padStart(3, '0');
        const ket = o.kolKet >= 0 ? String(r[o.kolKet] ?? '') : '';
        let lat = a, lon = b, zonaPaksa;
        if (o.mode === 'utm') { const d = g.utmToDd(a, b, o.zona, o.hemi); lat = d.lat; lon = d.lon; zonaPaksa = o.zona; }
        const err = g.validasiKoordinat(lat, lon); if (err) throw new Error(err);
        hasil.push(g.titikDariDd(nama, lat, lon, zonaPaksa, ket));
      } catch (e) { log.push('Baris ' + noBaris + ': ' + e.message); }
    });
    return { hasil, log };
  }

  async function convertBatch() {
    const v = id => document.getElementById(id).value;
    const o = { mode: v('modeBatch'), kolA: +v('kolLat'), kolB: +v('kolLon'), kolNama: +v('kolNama'), kolKet: +v('kolKet'), zona: +v('batchZona'), hemi: v('batchHemi') };
    if (o.kolA < 0 || o.kolB < 0) { g.tampilkanNotif('Pilih kolom koordinat dulu', true); return; }
    const total = dataUpload.rows.length, prog = document.getElementById('progress'), CHUNK = 50;
    let semua = [], log = [];
    for (let i = 0; i < total; i += CHUNK) {
      const r = prosesBaris(dataUpload.rows.slice(i, i + CHUNK), o);
      r.log = r.log.map(s => s.replace(/Baris (\d+)/, (_, n) => 'Baris ' + (+n + i)));
      semua = semua.concat(r.hasil); log = log.concat(r.log);
      prog.textContent = 'Memproses ' + Math.min(i + CHUNK, total) + ' dari ' + total + ' titik...';
      await new Promise(res => setTimeout(res, 0));
    }
    g.daftarTitik.push(...semua); g.simpanKeLocalStorage(); g.tampilkanTabel();
    prog.textContent = 'Selesai: ' + semua.length + ' titik berhasil, ' + log.length + ' baris dilewati.';
    const el = document.getElementById('logError'); el.hidden = !log.length; el.textContent = log.join('\n');
    g.tampilkanNotif(semua.length + ' titik ditambahkan');
  }

  function barisExport() {
    return g.daftarTitik.map(t => [t.nama, +t.lat.toFixed(6), +t.lon.toFixed(6), t.dmsLat, t.dmsLon, t.easting, t.northing, t.zona + t.hemisphere, t.hemisphere, t.ket || '']);
  }
  function exportExcel() {
    if (!g.daftarTitik.length) return g.tampilkanNotif('Tabel masih kosong', true);
    if (!cekXLSX()) return;
    const aoa = [HEADER_EXPORT, ...barisExport()];
    const ws = XLSX.utils.aoa_to_sheet(aoa);
    ws['!cols'] = HEADER_EXPORT.map((h, i) => ({ wch: Math.max(...aoa.map(r => String(r[i] ?? '').length)) + 2 }));
    const wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, ws, 'Hasil Konversi');
    XLSX.writeFile(wb, 'hasil-konversi-koordinat-' + tanggal() + '.xlsx');
  }
  function exportCSV() {
    if (!g.daftarTitik.length) return g.tampilkanNotif('Tabel masih kosong', true);
    const q = v => { const s = String(v); return /[;"\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
    const csv = '\uFEFF' + [HEADER_EXPORT, ...barisExport()].map(r => r.map(q).join(';')).join('\r\n');
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    a.download = 'hasil-konversi-koordinat-' + tanggal() + '.csv'; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  }

  Object.assign(g, { downloadContohExcel, uploadExcel, importCSV, convertBatch, exportExcel, exportCSV, ubahModeBatch, prosesBaris, parseAngka });
})(typeof window !== 'undefined' ? window : globalThis);
