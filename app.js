/* app.js — logika utama */
'use strict';
window.daftarTitik = [];
let hasilTerakhir = null, timerToast;
const $ = id => document.getElementById(id);
const KUNCI = 'converterKoordinat.daftarTitik';

function tampilkanNotif(pesan, error) {
  const t = $('toast'); t.textContent = pesan; t.className = 'tampil' + (error ? ' err' : '');
  clearTimeout(timerToast); timerToast = setTimeout(() => t.className = '', 2200);
}

function pindahTab(nama) {
  ['dd', 'dms', 'utm'].forEach(n => $('tab-' + n).hidden = n !== nama);
  document.querySelectorAll('.tab').forEach(b => b.classList.toggle('aktif', b.dataset.tab === nama));
}

function deteksiZonaOtomatis(lon) {
  const v = parseAngka(lon); if (!isFinite(v) || v < -180 || v > 180) return;
  const z = hitungZona(v), lat = parseAngka($('latDD').value);
  $('zonaDD').value = z + (isFinite(lat) && lat >= 0 ? 'N' : 'S');
}

function tampilkanHasil(t) {
  hasilTerakhir = t;
  $('hDD').innerHTML = 'Lat: ' + formatDd(t.lat) + '°<br>Lon: ' + formatDd(t.lon) + '°';
  $('hDMS').innerHTML = 'Lat: ' + t.dmsLat + '<br>Lon: ' + t.dmsLon;
  $('hUTM').innerHTML = 'Zona ' + t.zona + t.hemisphere + ' (' + t.zoneLetter + ')<br>Easting: ' + t.easting.toFixed(2) + '<br>Northing: ' + t.northing.toFixed(2);
  $('badgeZona').textContent = 'Zona ' + t.zona + t.hemisphere;
}
function jalankan(errId, fn) {
  $(errId).textContent = '';
  try { tampilkanHasil(fn()); } catch (e) { $(errId).textContent = e.message; hasilTerakhir = null; }
}

function convertDD() {
  jalankan('errDD', () => {
    const lat = parseAngka($('latDD').value), lon = parseAngka($('lonDD').value);
    const err = validasiKoordinat(lat, lon); if (err) throw new Error(err);
    const zona = parseInt($('zonaDD').value, 10);
    return titikDariDd($('namaTitik').value.trim(), lat, lon, zona);
  });
}
function convertDMS() {
  jalankan('errDMS', () => {
    const lat = dmsToDd($('latD').value, $('latM').value, $('latS').value, $('latA').value);
    const lon = dmsToDd($('lonD').value, $('lonM').value, $('lonS').value, $('lonA').value);
    return titikDariDd($('namaDMS').value.trim(), lat, lon);
  });
}
function convertUTM() {
  jalankan('errUTM', () => {
    const z = parseInt($('utmZ').value, 10);
    const d = utmToDd(parseAngka($('utmE').value), parseAngka($('utmN').value), z, $('utmH').value);
    return titikDariDd($('namaUTM').value.trim(), d.lat, d.lon, z);
  });
}

function teksHasil(t) {
  return (t.nama ? t.nama + '\n' : '') + 'DD: ' + formatDd(t.lat) + ', ' + formatDd(t.lon) + '\nDMS: ' + t.dmsLat + ', ' + t.dmsLon +
    '\nUTM ' + t.zona + t.hemisphere + ': E ' + t.easting.toFixed(2) + ', N ' + t.northing.toFixed(2);
}
function salinHasil() { hasilTerakhir ? salinTeks(teksHasil(hasilTerakhir)) : tampilkanNotif('Klik CONVERT dulu', true); }
function salinKotak(id) { hasilTerakhir ? salinTeks($(id).innerText) : tampilkanNotif('Belum ada hasil', true); }

function tambahKeTabel() {
  if (!hasilTerakhir) return tampilkanNotif('Klik CONVERT dulu', true);
  const t = { ...hasilTerakhir, id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6) };
  if (!t.nama) t.nama = 'TITIK-' + String(daftarTitik.length + 1).padStart(3, '0');
  daftarTitik.push(t); simpanKeLocalStorage(); tampilkanTabel(); tampilkanNotif('Titik ditambahkan');
}

function esc(s) { return String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])); }
function tampilkanTabel() {
  const tb = $('tbody');
  tb.innerHTML = daftarTitik.length ? daftarTitik.map((t, i) => '<tr><td>' + (i + 1) + '</td><td>' + esc(t.nama) + '</td><td>' + formatDd(t.lat) + '</td><td>' + formatDd(t.lon) +
    '</td><td>' + t.dmsLat + '</td><td>' + t.dmsLon + '</td><td>' + t.easting.toFixed(2) + '</td><td>' + t.northing.toFixed(2) + '</td><td>' + t.zona + t.hemisphere +
    '</td><td class="aksi"><button class="biru" onclick="editTitik(\'' + t.id + '\')">Edit</button><button class="merah" onclick="hapusTitik(\'' + t.id + '\')">Hapus</button><button class="abu" onclick="salinTitik(\'' + t.id + '\')">Salin</button></td></tr>').join('')
    : '<tr><td colspan="10" class="kosong">Belum ada titik. Convert koordinat lalu tekan Tambah ke Tabel, atau upload Excel.</td></tr>';
  $('totalTitik').textContent = daftarTitik.length;
}

function cari(id) { return daftarTitik.find(t => t.id === id); }
function salinTitik(id) { const t = cari(id); if (t) salinTeks(teksHasil(t)); }
function hapusTitik(id) {
  const t = cari(id); if (!t || !confirm('Hapus titik ' + t.nama + '?')) return;
  window.daftarTitik = daftarTitik.filter(x => x.id !== id); simpanKeLocalStorage(); tampilkanTabel(); tampilkanNotif('Titik dihapus');
}
function hapusSemua() {
  if (!daftarTitik.length || !confirm('Hapus semua ' + daftarTitik.length + ' titik? Tindakan ini tidak bisa dibatalkan.')) return;
  window.daftarTitik = []; simpanKeLocalStorage(); tampilkanTabel(); tampilkanNotif('Semua titik dihapus');
}
function editTitik(id) {
  const t = cari(id); if (!t) return;
  const nama = prompt('Nama titik:', t.nama); if (nama === null) return;
  const lat = prompt('Latitude DD:', t.lat); if (lat === null) return;
  const lon = prompt('Longitude DD:', t.lon); if (lon === null) return;
  const la = parseAngka(lat), lo = parseAngka(lon), err = validasiKoordinat(la, lo);
  if (err) return tampilkanNotif(err, true);
  try {
    const baru = titikDariDd(nama.trim() || t.nama, la, lo, t.zona, t.ket); baru.id = t.id;
    daftarTitik[daftarTitik.indexOf(t)] = baru; simpanKeLocalStorage(); tampilkanTabel(); tampilkanNotif('Titik diperbarui');
  } catch (e) { tampilkanNotif(e.message, true); }
}

function hapusInput(tab) {
  document.querySelectorAll('#tab-' + tab + ' input').forEach(i => { if (i.id !== 'utmZ') i.value = ''; });
  ['errDD', 'errDMS', 'errUTM'].forEach(e => $(e).textContent = '');
}

function simpanKeLocalStorage() {
  try { localStorage.setItem(KUNCI, JSON.stringify(daftarTitik)); } catch (e) { tampilkanNotif('Penyimpanan penuh, export data dulu', true); }
}
function muatDariLocalStorage() {
  try { const d = JSON.parse(localStorage.getItem(KUNCI) || '[]'); window.daftarTitik = Array.isArray(d) ? d : []; } catch (e) { window.daftarTitik = []; }
}

function init() {
  const z = $('zonaDD');
  for (let n = 46; n <= 54; n++) ['S', 'N'].forEach(h => z.add(new Option('Zona ' + n + h, n + h)));
  z.value = '50S';
  muatDariLocalStorage(); tampilkanTabel();
  const dz = $('dropZone');
  ['dragenter', 'dragover'].forEach(ev => dz.addEventListener(ev, e => { e.preventDefault(); dz.classList.add('over'); }));
  ['dragleave', 'drop'].forEach(ev => dz.addEventListener(ev, e => { e.preventDefault(); dz.classList.remove('over'); }));
  dz.addEventListener('drop', e => uploadExcel(e.dataTransfer.files[0]));
  dz.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') $('fileInput').click(); });
  $('fileInput').addEventListener('change', e => { uploadExcel(e.target.files[0]); e.target.value = ''; });
  document.querySelectorAll('#tab-dd input').forEach(i => i.addEventListener('keydown', e => { if (e.key === 'Enter') convertDD(); }));
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('service-worker.js').catch(() => {});
}
document.addEventListener('DOMContentLoaded', init);
