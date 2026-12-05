import { kartAyikla, satirlariNormalizeEt } from './ayikla.js';

const saatDeseni = '(?:[0-9]{1,6}:)?[0-9]{1,6}:[0-5][0-9]';
const saatSatiri = new RegExp('^(' + saatDeseni + ')(?:[ \\t]+(.*)|$)');
const cue = new RegExp('^(' + saatDeseni + '[.,][0-9]{3})[ \\t]+-->[ \\t]+('
  + saatDeseni + '[.,][0-9]{3})(?:[ \\t]|$)');
const saat = new RegExp('^' + saatDeseni + '(?:[.,][0-9]{3})?$');
const dolgular = 'şey yani işte hani evet tamam';
const duraklar = new Set((dolgular + ' ama ancak artık az bazı ben bir biri biz bu burada çok çünkü da daha de diye'
  + ' en gibi hem her hiç için ile ise kadar ki kim mı mi mu mü nasıl ne neden o olan olarak oldu olur'
  + ' on şu sonra siz ve veya ya yok zaman önce üzere birer sadece böyle öyle bunlar bunları bunu'
  + ' onlar onları ona bunu bunun bununla ise diğer kendi göre aynı aslında şimdi').split(' '));

export function zamaniOku(deger) {
  if (typeof deger === 'number') return Number.isSafeInteger(deger) && deger >= 0 ? deger : null;
  if (typeof deger !== 'string') return null;
  const metin = deger.trim();
  if (!saat.test(metin)) return null;
  const parcalar = metin.split(':');
  if (parcalar.length === 3 && Number(parcalar[1]) >= 60) return null;
  return parcalar.reduce((toplam, parca) => toplam * 60 + parseInt(parca, 10), 0);
}

export function zamanYaz(sn) {
  const dakika = Math.floor(sn / 60);
  const saniye = String(sn % 60).padStart(2, '0');
  return dakika < 60 ? `${dakika}:${saniye}`
    : `${Math.floor(dakika / 60)}:${String(dakika % 60).padStart(2, '0')}:${saniye}`;
}

const varliklar = { amp: '&', lt: '<', gt: '>', nbsp: ' ', quot: '"', apos: "'", lrm: '', rlm: '' };
const altyaziMetni = metin => metin.replace(/<[^<>]*>/g, '').replace(/&([a-z]{2,6});/g,
  (tam, ad) => Object.hasOwn(varliklar, ad) ? varliklar[ad] : tam).trim();

function altyaziTekrariniCikar(onceki, metin) {
  if (onceki === metin) return '';
  if (metin.startsWith(onceki + ' ')) return metin.slice(onceki.length + 1);
  if (!onceki.includes(' ') || !metin.includes(' ')) return metin;

  // Önceki satırın sonu yeni satırın başına taşınabilir.
  const kelimeler = metin.split(/\s+/);
  const geri = new Uint32Array(kelimeler.length);
  for (let i = 1, eslesen = 0; i < kelimeler.length; i++) {
    while (eslesen && kelimeler[i] !== kelimeler[eslesen]) eslesen = geri[eslesen - 1];
    if (kelimeler[i] === kelimeler[eslesen]) eslesen++;
    geri[i] = eslesen;
  }
  let eslesen = 0;
  for (const kelime of onceki.split(/\s+/)) {
    while (eslesen && kelime !== kelimeler[eslesen]) eslesen = geri[eslesen - 1];
    if (kelime === kelimeler[eslesen]) eslesen++;
  }
  return eslesen >= 2 ? kelimeler.slice(eslesen).join(' ') : metin;
}

export function transkriptAyir(girdi) {
  const ham = satirlariNormalizeEt(girdi).replace(/^\uFEFF/, '');
  const satirlar = ham.split('\n');
  const vtt = /^WEBVTT(?:[ \t]|$)/.test(satirlar[0]);
  const altyazi = vtt || satirlar.some(s => cue.test(s.trim()));
  const sonuc = [];
  let baslangic = null;
  let bitis = null;
  let blok = false;
  let zamanliCue = false;
  let oncekiAltyazi = '';
  let cueSirasi = 0;
  let oncekiCue = 0;
  let oncekiCueBitis = null;

  for (let i = vtt ? 1 : 0; i < satirlar.length; i++) {
    let metin = satirlar[i].trim();
    // WebVTT'de yalnızca gerçekten boş satır cue'yu bitirir; YouTube VTT'lerinde cue içinde " " satırı olur.
    if (vtt ? !satirlar[i].length || (!metin && !zamanliCue) : !metin) {
      blok = false;
      zamanliCue = false;
      continue;
    }
    if (altyazi) {
      if (vtt && /^(?:NOTE|STYLE|REGION)(?:[ \t]|$)/.test(metin)) blok = true;
      if (blok) continue;
      const zaman = metin.match(cue);
      if (zaman) {
        oncekiCueBitis = bitis;
        cueSirasi++;
        baslangic = zamaniOku(zaman[1]);
        bitis = zamaniOku(zaman[2]);
        zamanliCue = baslangic !== null;
        continue;
      }
      if (!zamanliCue || cue.test(satirlar[i + 1]?.trim() ?? '')) continue;
      metin = altyaziMetni(metin);
      if (!metin) continue;
      const tamMetin = metin;
      if (oncekiCueBitis !== null && baslangic <= oncekiCueBitis + 2 && oncekiCue !== cueSirasi) {
        metin = altyaziTekrariniCikar(oncekiAltyazi, metin);
      }
      oncekiAltyazi = tamMetin;
      oncekiCue = cueSirasi;
      if (!metin) {
        const son = sonuc.at(-1);
        if (son) son.bitis_sn = Math.max(son.bitis_sn, bitis);
        continue;
      }
      sonuc.push({ baslangic_sn: baslangic, bitis_sn: bitis, metin });
      continue;
    }

    const zaman = metin.match(saatSatiri);
    if (zaman && zamaniOku(zaman[1]) !== null) {
      baslangic = zamaniOku(zaman[1]);
      metin = zaman[2]?.trim() ?? '';
      if (!metin) continue;
    }
    if (metin.length < 20 && /^\p{L}/u.test(metin) && /^(?:transkript|transcription|transcript|bölümler|chapters|videoda ara|search in video)$/.test(metin.toLocaleLowerCase('tr'))) continue;
    sonuc.push({ baslangic_sn: baslangic, metin });
  }
  return sonuc;
}

export function bolumlereAyir(satirlar) {
  const bolumler = [];
  let baslangic = null;
  let boyut = 0;
  let grup = [];
  function bitir(son) {
    if (!grup.length) return;
    const metin = grup.map(s => s.metin).join(' ');
    const ilkCumleler = metin.slice(0, 400).match(/^(?:[^.!?]+[.!?]+){1,2}/)?.[0] ?? metin.slice(0, 320);
    bolumler.push({ baslangic_sn: baslangic, bitis_sn: son, satirlar: grup,
      ozet: ilkCumleler.length < metin.length && !/[.!?]$/.test(ilkCumleler) ? ilkCumleler + '…' : ilkCumleler });
    grup = [];
    boyut = 0;
    baslangic = null;
  }

  for (const satir of satirlar) {
    const sn = satir.baslangic_sn;
    if (baslangic !== null && sn !== null && sn - baslangic >= 270) {
      const son = grup.at(-1);
      bitir(son.bitis_sn ?? (sn - baslangic <= 360 ? sn : son.baslangic_sn));
    }
    if (sn === null && boyut + satir.metin.length > 3200) bitir(grup.at(-1)?.bitis_sn ?? grup.at(-1)?.baslangic_sn ?? null);
    if (sn === null && satir.metin.length > 3200) {
      for (let i = 0; i < satir.metin.length;) {
        let son = Math.min(i + 3200, satir.metin.length);
        if (son < satir.metin.length) {
          const arama = i + 2400;
          const bosluk = satir.metin.slice(arama, son).lastIndexOf(' ');
          if (bosluk !== -1) son = arama + bosluk + 1;
        }
        grup.push({ ...satir, metin: satir.metin.slice(i, son).trim() });
        i = son;
        if (i < satir.metin.length) bitir(null);
      }
      boyut = grup.at(-1).metin.length;
    } else {
      baslangic ??= sn;
      grup.push(satir);
      boyut += satir.metin.length + 1;
    }
  }
  const son = grup.at(-1);
  bitir(son?.bitis_sn ?? son?.baslangic_sn ?? null);
  return bolumler;
}

export function transkriptRehberi(satirlar) {
  const adetler = new Map();
  const metin = satirlar.map(s => s.metin).join('\n');
  for (const [kelime] of metin.toLocaleLowerCase('tr').matchAll(/\p{L}{3,}/gu)) {
    if (kelime.length > 60 || duraklar.has(kelime)) continue;
    adetler.set(kelime, (adetler.get(kelime) ?? 0) + 1);
  }
  const terimler = [...adetler].filter(([, adet]) => adet > 1)
    .sort((a, b) => b[1] - a[1]).slice(0, 15);
  const kartlar = kartAyikla(metin).map(k => {
    const { baslangic_sn, metin } = satirlar[k.satir - 1];
    return { ...k, baslangic_sn, alinti: metin, kaynak: zamanliKaynak(baslangic_sn, metin) };
  });
  return { bolumler: bolumlereAyir(satirlar), terimler, kartlar, sorular: [] };
}

export const zamanliKaynak = (sn, metin) => sn === null ? metin : `[${zamanYaz(sn)}] ${metin}`;

export function youtubeZamanBaglantisi(adres, sn) {
  if (sn === null || zamaniOku(sn) !== sn) return null;
  let url;
  try { url = new URL(adres); } catch { return null; }
  if (!['youtube.com', 'www.youtube.com', 'm.youtube.com', 'youtu.be'].includes(url.hostname)
      || url.protocol !== 'https:' || url.port || url.username || url.password) return null;
  url.searchParams.set('t', sn + 's');
  return url.href;
}

export function alintiKatla(metin) {
  return metin.replace(/[‘’‚‛]/g, "'").replace(/[“”„‟]/g, '"').replace(/[‐‑‒–—−]/g, '-')
    .replace(/\s+/g, ' ').trim();
}

const dolguKelimeler = new Set(dolgular.split(' '));
export function dolgulariCikar(metin) {
  return metin.replace(/\p{L}[\p{L}\p{M}]*/gu,
    kelime => kelime.length <= 5 && dolguKelimeler.has(kelime.toLocaleLowerCase('tr')) ? ' ' : kelime);
}
