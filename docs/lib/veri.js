import { birlestir, kartOlustur } from './ayikla.js';
import { gecerliMetin, TURLER } from './claude.js';
import { KALITELER, VARSAYILAN_SINIR } from './tekrar.js';

export function desteOlustur(ad, id) {
  return { id, ad, sinir: VARSAYILAN_SINIR, sinav: '', kartlar: [], gecmis: [] };
}

const tamSayi = n => Number.isSafeInteger(n) && n >= 0;
const zaman = n => typeof n === 'string' && Number.isFinite(Date.parse(n))
  && new Date(n).toISOString() === n;
const benzersiz = liste => new Set(liste.map(x => x.id)).size === liste.length;

export function tarihGecerli(n) {
  return n === '' || (typeof n === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(n)
    && zaman(n + 'T00:00:00.000Z'));
}

function kartGecerli(k) {
  if (!k || !gecerliMetin(k.on) || !gecerliMetin(k.arka) || !tamSayi(k.satir) || k.satir === 0
      || !Array.isArray(k.etiketler) || !k.etiketler.every(e => gecerliMetin(e))
      || k.id !== kartOlustur(k.on, k.arka, k.satir).id
      || (k.claude !== undefined && (k.claude !== true || !TURLER.includes(k.tur) || !gecerliMetin(k.kaynak)))) return false;
  const d = k.durum;
  return d && Number.isFinite(d.kolaylik) && d.kolaylik >= 1.3
    && tamSayi(d.aralik) && tamSayi(d.tekrar) && (d.sonraki === null || zaman(d.sonraki));
}

function desteGecerli(d) {
  return d && gecerliMetin(d.id) && gecerliMetin(d.ad, 100)
    && tamSayi(d.sinir) && tarihGecerli(d.sinav)
    && Array.isArray(d.kartlar) && d.kartlar.every(kartGecerli) && benzersiz(d.kartlar)
    && Array.isArray(d.gecmis) && d.gecmis.every(k => k && gecerliMetin(k.id)
      && zaman(k.tarih) && KALITELER.includes(k.kalite) && typeof k.yeni === 'boolean');
}

export function yedekOlustur(desteler) {
  return JSON.stringify({ surum: 1, desteler }, null, 2);
}

export function yedekOku(metin) {
  let veri;
  try { veri = JSON.parse(metin); }
  catch { throw new Error('Dosya geçerli JSON içermiyor.'); }
  if (veri?.surum !== 1 || !Array.isArray(veri.desteler) || !veri.desteler.every(desteGecerli)
      || !benzersiz(veri.desteler)) throw new Error('JSON yedek şeması geçersiz.');
  return veri.desteler;
}

export function desteleriBirlestir(mevcut, gelen) {
  const desteler = new Map(mevcut.map(d => [d.id, d]));
  for (const deste of gelen) {
    const onceki = desteler.get(deste.id);
    if (!onceki) {
      desteler.set(deste.id, deste);
      continue;
    }
    const gecmis = new Map();
    const son = new Map();
    for (const k of [...onceki.gecmis, ...deste.gecmis]) {
      gecmis.set(JSON.stringify([k.id, k.tarih, k.kalite, k.yeni]), k);
    }
    for (const k of [...gecmis.values()].sort((a, b) => a.tarih.localeCompare(b.tarih))) son.set(k.id, k);
    const gelenKartlar = new Map(deste.kartlar.map(k => [k.id, k]));
    const oncekiKartlar = new Map(onceki.kartlar.map(k => [k.id, k]));
    const kartlar = birlestir([...onceki.kartlar, ...deste.kartlar]).map(k => {
      const g = gelenKartlar.get(k.id);
      const kayit = son.get(k.id);
      const gelenSon = kayit && deste.gecmis.some(e => e.id === k.id && e.tarih === kayit.tarih && e.kalite === kayit.kalite);
      return { ...k, durum: (g && (!oncekiKartlar.has(k.id) || gelenSon || !k.durum.sonraki)) ? g.durum : k.durum };
    });
    desteler.set(deste.id, { ...onceki, kartlar, gecmis: [...gecmis.values()] });
  }
  return [...desteler.values()];
}

const etiket = (k, bosluk = /\s+/g) => k.etiketler.map(e => e.trim().replace(bosluk, '_')).join(' ');
const tsvAlan = s => s.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
  .replaceAll('"', '&quot;').replaceAll('\t', '&#9;').replace(/\r\n?|\n/g, '<br>');
const csvAlan = s => {
  const guvenli = /^[=+@\t\r-]/.test(s) ? "'" + s : s;
  return '"' + guvenli.replaceAll('"', '""') + '"';
};
const alanlar = k => [k.on, k.arka, etiket(k)];

export function ankiTsv(kartlar) {
  return '#separator:tab\n#html:true\n#tags column:3\n'
    + kartlar.map(k => [tsvAlan(k.on), tsvAlan(k.arka), etiket(k, /[ \t\r\n]+/g)].join('\t')).join('\n');
}

export function csv(kartlar) {
  return '\uFEFFÖn,Arka,Etiketler\r\n' + kartlar.map(k => alanlar(k).map(csvAlan).join(',')).join('\r\n');
}
