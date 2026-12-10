/* converter.js — rumus inti konversi koordinat (WGS84). Jalan offline, tanpa library.
 * UTM memakai proj4js bila sudah dimuat; jika tidak, memakai deret Krüger (akurasi < 1 mm).
 *
 * CONTOH TEST CASE (hasil diverifikasi dengan node test.js):
 * (a) -2.123456, 115.123456 -> Zona 50S, E 291292.60, N 9765166.56 | DMS 2° 7' 24.44" S, 115° 7' 24.44" E
 * (b) 0, 0                  -> Zona 31N, E 166021.44, N 0.00       | DMS 0° 0' 0.00" N, 0° 0' 0.00" E
 * (c) -0.123, 117.456       -> Zona 50S, E 550741.81, N 9986404.37 | DMS 0° 7' 22.80" S, 117° 27' 21.60" E
 */
(function (g) {
  'use strict';
  const A = 6378137, F = 1 / 298.257223563, K0 = 0.9996;
  const N_ = F / (2 - F), RAD = Math.PI / 180;
  const n2 = N_ * N_, n3 = n2 * N_, n4 = n3 * N_;
  const AA = A / (1 + N_) * (1 + n2 / 4 + n4 / 64);
  const alp = [0, N_ / 2 - 2 * n2 / 3 + 5 * n3 / 16 + 41 * n4 / 180, 13 * n2 / 48 - 3 * n3 / 5 + 557 * n4 / 1440, 61 * n3 / 240 - 103 * n4 / 140, 49561 * n4 / 161280];
  const bet = [0, N_ / 2 - 2 * n2 / 3 + 37 * n3 / 96 - n4 / 360, n2 / 48 + n3 / 15 - 437 * n4 / 1440, 17 * n3 / 480 - 37 * n4 / 840, 4397 * n4 / 161280];
  const E = Math.sqrt(F * (2 - F));

  function hitungZona(lon) { return Math.min(60, Math.floor((lon + 180) / 6) + 1); }
  function zoneLetter(lat) {
    if (lat < -80 || lat > 84) return '';
    return 'CDEFGHJKLMNPQRSTUVWXX'[Math.floor((lat + 80) / 8)];
  }
  function validasiKoordinat(lat, lon) {
    if (!isFinite(lat) || !isFinite(lon)) return 'Koordinat harus berupa angka';
    if (lat < -90 || lat > 90 || lon < -180 || lon > 180) return 'Koordinat di luar jangkauan';
    return '';
  }

  function ddToDms(dd, isLatitude) {
    dd = Number(dd);
    const arah = isLatitude ? (dd < 0 ? 'S' : 'N') : (dd < 0 ? 'W' : 'E');
    let abs = Math.abs(dd), derajat = Math.floor(abs), menitF = (abs - derajat) * 60, menit = Math.floor(menitF);
    let detik = Math.round((menitF - menit) * 60 * 100) / 100;
    if (detik >= 60) { detik = 0; menit++; }
    if (menit >= 60) { menit = 0; derajat++; }
    return { derajat, menit, detik, arah };
  }

  function dmsToDd(derajat, menit, detik, arah) {
    const d = Number(derajat), m = Number(menit || 0), s = Number(detik || 0), a = String(arah || '').toUpperCase().trim();
    const isLat = a === 'N' || a === 'S';
    if (![d, m, s].every(isFinite)) throw new Error('DMS harus berupa angka');
    if (d < 0 || d > (isLat ? 90 : 180)) throw new Error(isLat ? 'Derajat latitude harus 0–90' : 'Derajat longitude harus 0–180');
    if (m < 0 || m > 59) throw new Error('Menit harus 0–59');
    if (s < 0 || s >= 60) throw new Error('Detik harus 0–59.99');
    const dd = d + m / 60 + s / 3600;
    return Math.round((a === 'S' || a === 'W' ? -dd : dd) * 1e8) / 1e8;
  }

  function projUtm(zona, hemi) {
    return '+proj=utm +zone=' + zona + (hemi === 'S' ? ' +south' : '') + ' +datum=WGS84 +units=m +no_defs';
  }

  function ddToUtm(lat, lon, zonaPaksa) {
    lat = Number(lat); lon = Number(lon);
    const err = validasiKoordinat(lat, lon); if (err) throw new Error(err);
    if (lat < -80 || lat > 84) throw new Error('UTM hanya untuk lintang -80° s/d 84°');
    const zona = zonaPaksa ? Number(zonaPaksa) : hitungZona(lon);
    const hemisphere = lat < 0 ? 'S' : 'N';
    let easting, northing;
    if (g.proj4) {
      [easting, northing] = g.proj4('EPSG:4326', projUtm(zona, hemisphere), [lon, lat]);
    } else {
      const phi = lat * RAD, lam = (lon - (zona * 6 - 183)) * RAD;
      const t = Math.sinh(Math.atanh(Math.sin(phi)) - E * Math.atanh(E * Math.sin(phi)));
      const xi = Math.atan2(t, Math.cos(lam)), eta = Math.atanh(Math.sin(lam) / Math.sqrt(1 + t * t));
      let x = eta, y = xi;
      for (let j = 1; j <= 4; j++) { x += alp[j] * Math.cos(2 * j * xi) * Math.sinh(2 * j * eta); y += alp[j] * Math.sin(2 * j * xi) * Math.cosh(2 * j * eta); }
      easting = 500000 + K0 * AA * x;
      northing = K0 * AA * y + (hemisphere === 'S' ? 10000000 : 0);
    }
    return { easting: Math.round(easting * 100) / 100, northing: Math.round(northing * 100) / 100, zona, hemisphere, zoneLetter: zoneLetter(lat) };
  }

  function utmToDd(easting, northing, zona, hemisphere) {
    const e = Number(easting), n = Number(northing), z = Number(zona), h = String(hemisphere || 'S').toUpperCase();
    if (!isFinite(e) || !isFinite(n)) throw new Error('Easting/Northing harus berupa angka');
    if (e < 100000 || e > 900000) throw new Error('Easting harus 100000–900000');
    if (n < 0 || n > 10000000) throw new Error('Northing harus 0–10000000');
    if (!(z >= 1 && z <= 60)) throw new Error('Zona harus 1–60');
    let lat, lon;
    if (g.proj4) {
      [lon, lat] = g.proj4(projUtm(z, h), 'EPSG:4326', [e, n]);
    } else {
      const xi = (n - (h === 'S' ? 10000000 : 0)) / (K0 * AA), eta = (e - 500000) / (K0 * AA);
      let x = xi, y = eta;
      for (let j = 1; j <= 4; j++) { x -= bet[j] * Math.sin(2 * j * xi) * Math.cosh(2 * j * eta); y -= bet[j] * Math.cos(2 * j * xi) * Math.sinh(2 * j * eta); }
      const tp = Math.sin(x) / Math.sqrt(Math.sinh(y) ** 2 + Math.cos(x) ** 2);
      let t = tp;
      for (let i = 0; i < 10; i++) {
        const s = Math.sinh(E * Math.atanh(E * t / Math.sqrt(1 + t * t)));
        const tpi = t * Math.sqrt(1 + s * s) - s * Math.sqrt(1 + t * t);
        const dt = (tp - tpi) / Math.sqrt(1 + tpi * tpi) * (1 + (1 - E * E) * t * t) / ((1 - E * E) * Math.sqrt(1 + t * t));
        t += dt; if (Math.abs(dt) < 1e-14) break;
      }
      lat = Math.atan(t) / RAD;
      lon = (z * 6 - 183) + Math.atan2(Math.sinh(y), Math.cos(x)) / RAD;
    }
    return { lat: Math.round(lat * 1e8) / 1e8, lon: Math.round(lon * 1e8) / 1e8 };
  }

  function formatDms(o) { return o.derajat + '° ' + o.menit + "' " + o.detik.toFixed(2) + '" ' + o.arah; }
  function formatDd(dd) { return Number(dd).toFixed(6); }

  async function salinTeks(teks) {
    try {
      if (navigator.clipboard && g.isSecureContext) await navigator.clipboard.writeText(teks);
      else { const ta = document.createElement('textarea'); ta.value = teks; document.body.appendChild(ta); ta.select(); document.execCommand('copy'); ta.remove(); }
      if (g.tampilkanNotif) g.tampilkanNotif('Tersalin');
      return true;
    } catch (e) { if (g.tampilkanNotif) g.tampilkanNotif('Gagal menyalin', true); return false; }
  }

  /* Satu titik lengkap dari DD */
  function titikDariDd(nama, lat, lon, zonaPaksa, ket) {
    const utm = ddToUtm(lat, lon, zonaPaksa);
    return { id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6), nama: nama || '', lat: Number(lat), lon: Number(lon),
      dmsLat: formatDms(ddToDms(lat, true)), dmsLon: formatDms(ddToDms(lon, false)),
      easting: utm.easting, northing: utm.northing, zona: utm.zona, hemisphere: utm.hemisphere, zoneLetter: utm.zoneLetter, ket: ket || '' };
  }

  Object.assign(g, { ddToDms, dmsToDd, ddToUtm, utmToDd, formatDms, formatDd, validasiKoordinat, salinTeks, hitungZona, zoneLetter, titikDariDd });
})(typeof window !== 'undefined' ? window : globalThis);
