export const satirlariNormalizeEt = metin => metin.replace(/\r\n?/g, '\n');

function kimlik(on, arka) {
  let hash = 14695981039346656037n;
  for (const byte of new TextEncoder().encode(JSON.stringify([on, arka]))) {
    hash = BigInt.asUintN(64, (hash ^ BigInt(byte)) * 1099511628211n);
  }
  return hash.toString(16).padStart(16, '0');
}

export function kartOlustur(on, arka, satir, etiketler = [], ek = {}) {
  on = on.trim();
  arka = arka.trim();
  return { id: kimlik(on, arka), on, arka, satir, etiketler, ...ek };
}

export function birlestir(kartlar) {
  const sonuc = new Map();
  for (const kart of kartlar) {
    const onceki = sonuc.get(kart.id);
    if (!onceki) sonuc.set(kart.id, { ...kart });
    else {
      onceki.etiketler = [...new Set([...onceki.etiketler, ...kart.etiketler])];
      if (kart.claude || (kart.kaynak && !onceki.kaynak)) {
        Object.assign(onceki, { kaynak: kart.kaynak });
        if (kart.claude) Object.assign(onceki, { claude: true, tur: kart.tur });
        for (const alan of ['alinti', 'baslangic_sn']) {
          if (Object.hasOwn(kart, alan)) onceki[alan] = kart[alan];
        }
      }
    }
  }
  return [...sonuc.values()];
}

const maddeyiCikar = satir => satir.trim().replace(/^(?:[-*+]|\d+[.)])\s+/, '');
const baslik = /^(#{1,6})[ \t]+(\S.*)$/;
const kod = /^\s*(`{3,}|~{3,})(.*)$/;
const bosluk = /\{\{([^{}\n]+)\}\}/g;
const soruOnEki = /^([SQ]):\s*(\S.*)$/;
const yanitOnEki = /^[CA]:\s*(\S.*)$/;
const terimCifti = /^([\p{L}][\p{L}\p{M}\s-]*?)\(([A-Za-z][A-Za-z -]*)\)$/u;

function tanimAyir(satir) {
  const ayrac = /(?<=.):[ \t]+(?=\S)|(?<=\s)[—–-]\s+(?=\S)/.exec(satir);
  if (!ayrac) return null;
  const terim = satir.slice(0, ayrac.index).trim().replace(/^\*\*(.+)\*\*$/, '$1');
  if (!/^[\p{L}][\p{L}\p{M}\d\s()'’/+-]*$/u.test(terim)
      || terim.split(/\s+/).length > 6 || terim.includes('//')) return null;
  return [terim, satir.slice(ayrac.index + ayrac[0].length)];
}

export function kaynakSatirlari(notlar) {
  let acikKod;
  const hiyerarsi = [];
  return satirlariNormalizeEt(notlar).split('\n').map(ham => {
    const sinir = ham.match(kod);
    if (acikKod) {
      if (sinir && sinir[1][0] === acikKod[0] && sinir[1].length >= acikKod.length
          && !sinir[2].trim()) acikKod = undefined;
      return { engel: true };
    }
    if (sinir) {
      acikKod = sinir[1];
      return { engel: true };
    }
    const metin = ham.trim();
    const eslesme = metin.match(baslik);
    if (eslesme && eslesme[2].length > 1) {
      let son = eslesme[2].length;
      while (son > 1 && eslesme[2][son - 1] === '#') son--;
      eslesme[2] = eslesme[2].slice(0, son).trimEnd();
    }
    if (eslesme?.[2].trim()) {
      hiyerarsi.length = eslesme[1].length - 1;
      hiyerarsi.push(eslesme[2].trim());
    }
    return { ham: metin, metin: maddeyiCikar(ham), baslik: eslesme, etiketler: hiyerarsi.filter(Boolean) };
  });
}

export function kartAyikla(notlar, { ikiYonlu = false } = {}) {
  if (!/[^\s-]/.test(notlar)) return [];
  const satirlar = kaynakSatirlari(notlar);
  const kartlar = [];
  const ekle = (on, arka, i) => kartlar.push(kartOlustur(on, arka, i + 1, satirlar[i].etiketler));
  const sonraki = i => {
    while (satirlar[i] && satirlar[i].metin === '') i++;
    return i;
  };
  const duzMetin = satir => satir?.metin && !satir.baslik && !satir.engel
    && !/^>|^(?:---+|\*\*\*+|___+)$/.test(satir.ham);

  for (let i = 0; i < satirlar.length; i++) {
    const satir = satirlar[i];
    if (satir.baslik) {
      const [, isaret, ad] = satir.baslik;
      if (isaret.length < 2 || !ad.trim()) continue;
      const paragraflar = [];
      for (let j = sonraki(i + 1); duzMetin(satirlar[j]); j++) {
        const aday = satirlar[j];
        if (aday.ham !== aday.metin || tanimAyir(aday.metin) || soruOnEki.test(aday.metin)
            || yanitOnEki.test(aday.metin) || aday.metin.endsWith('?')) break;
        paragraflar.push(aday.metin.replace(bosluk, '$1'));
      }
      if (paragraflar.length) ekle(`${ad.trim()} nedir?`, paragraflar.join(' '), i);
      continue;
    }
    if (!duzMetin(satir)) continue;
    const { metin } = satir;
    const eslesmeler = [...metin.matchAll(bosluk)].filter(eslesme => eslesme[1].trim());
    for (const hedef of eslesmeler) {
      const on = metin.replace(bosluk, (_, deger, konum) => konum === hedef.index ? '[…]' : deger);
      ekle(on, hedef[1], i);
    }
    if (eslesmeler.length) continue;

    const soru = metin.match(soruOnEki);
    const j = sonraki(i + 1);
    const cevap = satirlar[j];
    if (soru) {
      const eslesme = duzMetin(cevap) && cevap.metin.match(yanitOnEki);
      if (eslesme && cevap.metin[0] === (soru[1] === 'S' ? 'C' : 'A')) {
        ekle(soru[2], eslesme[1], i);
        i = j;
      }
      continue;
    }
    if (yanitOnEki.test(metin)) continue;
    if (metin.endsWith('?')) {
      if (duzMetin(cevap) && !cevap.metin.endsWith('?') && !soruOnEki.test(cevap.metin)) {
        ekle(metin, cevap.metin.replace(yanitOnEki, '$1'), i);
        i = j;
      }
      continue;
    }
    const tanim = tanimAyir(metin);
    if (tanim) ekle(...tanim, i);
    const cift = (tanim?.[0] ?? metin).match(terimCifti);
    if (cift && /\s$/.test(cift[1])) {
      ekle(cift[1], cift[2], i);
      if (ikiYonlu) ekle(cift[2], cift[1], i);
    }
  }
  return birlestir(kartlar);
}
