import { birlestir, kartAyikla, kartOlustur } from './lib/ayikla.js';
import { claudeKartlariniOku, istemOlustur } from './lib/claude.js';
import { ornekler } from './lib/ornekler.js';
import { degerlendir, istatistik, KALITELER, kuyruk, yeniDurum } from './lib/tekrar.js';
import { ankiTsv, csv, desteOlustur, desteleriBirlestir, tarihGecerli, yedekOku, yedekOlustur } from './lib/veri.js';
import { transkriptAyir, transkriptRehberi, youtubeZamanBaglantisi } from './lib/transkript.js';
import { claudeRehberiniOku, ISTEM_SINIRI, transkriptIstemi } from './lib/transkript-claude.js';
import { rehberIcerigi, rehberMarkdown, zamanAraligi } from './lib/transkript-disari.js';

const al = id => document.getElementById(id);
const dinle = (id, olay, islev) => al(id).addEventListener(olay, islev);
const yaz = (id, metin) => { al(id).textContent = metin; };
const bildir = metin => yaz('durum', metin);
const ANAHTAR = 'tekrar-kartlari-v1';
const desteKimligi = () => Array.from(crypto.getRandomValues(new Uint8Array(16)),
  bayt => bayt.toString(16).padStart(2, '0')).join('');
const ilkDeste = () => desteOlustur('İlk destem', desteKimligi());
let desteler = [ilkDeste()];
let etkin = desteler[0].id;
let onizleme = [];
let calisilan;
let iceAktarmaSirasi = 0;
const deste = () => desteler.find(d => d.id === etkin);
const sayi = new Intl.NumberFormat('tr');
const yuzde = new Intl.NumberFormat('tr', { style: 'percent' });

try {
  const kayit = localStorage.getItem(ANAHTAR);
  if (kayit) {
    const veri = JSON.parse(kayit);
    const gelen = yedekOku(veri.yedek);
    if (gelen.length) desteler = gelen;
    etkin = desteler.some(d => d.id === veri.etkin) ? veri.etkin : desteler[0].id;
    al('notlar').value = typeof veri.notlar === 'string' ? veri.notlar : '';
    al('iki-yon').checked = veri.ikiYon === true;
    al('sakla').checked = true;
  }
} catch {
  bildir('Bu tarayıcıdaki kayıt okunamadı. Uygulamayı geçici olarak kullanabilirsin.');
}

function sakla() {
  if (!al('sakla').checked) return;
  try {
    localStorage.setItem(ANAHTAR, JSON.stringify({
      yedek: yedekOlustur(desteler), etkin, notlar: al('notlar').value, ikiYon: al('iki-yon').checked,
    }));
  } catch {
    bildir('Tarayıcı verileri kaydedemedi. Destelerini JSON yedeği olarak indirebilirsin.');
  }
}

function kaydiSil() {
  try {
    localStorage.removeItem(ANAHTAR);
    return true;
  } catch {
    bildir('Tarayıcıdaki kayıt silinemedi.');
    return false;
  }
}

function eleman(tur, metin, sinif) {
  const oge = document.createElement(tur);
  if (metin) oge.textContent = metin;
  if (sinif) oge.className = sinif;
  return oge;
}

function istatistigiGoster() {
  const veri = istatistik(deste());
  for (const id of ['bekleyen', 'bugun', 'hafta', 'usta']) yaz(id, sayi.format(veri[id]));
  yaz('toplam', sayi.format(deste().kartlar.length));
  yaz('dogruluk', veri.dogruluk === null ? '—' : yuzde.format(veri.dogruluk));
  if (!calisilan) yaz('calisma-durum', `Bugün çalışılabilecek ${sayi.format(veri.bekleyen)} kart var.`);
}

function desteleriGoster() {
  al('deste').replaceChildren(...desteler.map(d => {
    const secenek = eleman('option', d.ad);
    secenek.value = d.id;
    return secenek;
  }));
  al('deste').value = etkin;
  al('sinir').value = deste().sinir;
  al('sinav').value = deste().sinav;
  istatistigiGoster();
}

function secimSayisi() {
  const secili = onizleme.filter(k => k.secili).length;
  yaz('onizleme-sayi', `(${secili}/${onizleme.length} seçili)`);
  al('desteye-ekle').disabled = secili === 0;
}

function onizlemeGoster() {
  al('onizleme-alani').hidden = onizleme.length === 0;
  al('onizleme').replaceChildren(...onizleme.map((k, i) => {
    const kart = eleman('article', '', 'onizleme-karti');
    const baslik = eleman('div', '', 'kart-baslik');
    const etiket = eleman('label', '', 'onay');
    const sec = eleman('input');
    sec.type = 'checkbox';
    sec.checked = k.secili;
    sec.addEventListener('change', () => { k.secili = sec.checked; secimSayisi(); });
    etiket.append(sec, document.createTextNode(` Kart ${i + 1} · Satır ${k.satir}`));
    const sil = eleman('button', 'Çıkar');
    sil.type = 'button';
    sil.setAttribute('aria-label', `Kart ${i + 1}: Çıkar`);
    sil.addEventListener('click', () => {
      onizleme.splice(i, 1);
      onizlemeGoster();
      const dugmeler = al('onizleme').querySelectorAll('button');
      (dugmeler[Math.min(i, dugmeler.length - 1)] ?? al('ayikla')).focus();
    });
    baslik.append(etiket);
    if (k.claude) baslik.append(eleman('span', 'Claude', 'rozet'));
    baslik.append(sil);
    kart.append(baslik);
    if (k.etiketler.length) kart.append(eleman('p', k.etiketler.join(' › '), 'kaynak'));
    if (k.kaynak) kart.append(eleman('p', `Kaynak: ${k.kaynak}`, 'kaynak'));
    const alanlar = eleman('div', '', 'kart-alanlari');
    for (const [alan, ad] of [['on', 'Ön yüz'], ['arka', 'Arka yüz']]) {
      const grup = eleman('div');
      const etiket = eleman('label', ad);
      const girdi = eleman('textarea');
      girdi.id = `${alan}-${i}`;
      etiket.htmlFor = girdi.id;
      girdi.rows = 2;
      girdi.value = k[alan];
      girdi.addEventListener('input', () => { k[alan] = girdi.value; });
      grup.append(etiket, girdi);
      alanlar.append(grup);
    }
    kart.append(alanlar);
    return kart;
  }));
  secimSayisi();
}

function onizlemeyeEkle(kartlar) {
  const guncel = onizleme.map(k => {
    const { on, arka, satir, etiketler, id, ...ek } = k;
    return kartOlustur(on, arka, satir, etiketler, ek);
  });
  onizleme = birlestir([...guncel, ...kartlar.map(k => ({ ...k, secili: true }))]);
  onizlemeGoster();
}

dinle('ornek-doldur', 'click', () => {
  al('notlar').value = ornekler[al('ornek').value];
  sakla();
  bildir('Örnek not eklendi.');
});
dinle('notlar', 'input', sakla);
dinle('iki-yon', 'change', sakla);
dinle('ayikla', 'click', () => {
  const kartlar = kartAyikla(al('notlar').value, { ikiYonlu: al('iki-yon').checked });
  onizlemeyeEkle(kartlar);
  bildir(kartlar.length ? `${kartlar.length} kart bulundu. Önizlemede ${onizleme.length} benzersiz kart var.`
    : 'Bu notlarda eşleşen bir kart deseni bulunamadı.');
});

dinle('claude-ac', 'click', async () => {
  if (!al('notlar').value.trim()) return bildir('Önce ders notlarını gir.');
  const istem = istemOlustur(al('notlar').value);
  al('istem').value = istem;
  try {
    await navigator.clipboard.writeText(istem);
    window.open('https://claude.ai/new', '_blank', 'noopener');
    al('istem-alani').hidden = false;
    bildir('İstem panoya kopyalandı. Claude’a yapıştırıp gönderebilirsin.');
  } catch {
    al('istem-alani').hidden = false;
    al('istem').focus();
    al('istem').select();
    bildir('Panoya otomatik kopyalanamadı. Seçili istemi elle kopyalayabilirsin.');
  }
});

dinle('claude-ekle', 'click', () => {
  try {
    const { kartlar, atlanan } = claudeKartlariniOku(al('claude-yanit').value, al('notlar').value);
    onizlemeyeEkle(kartlar);
    bildir(`${kartlar.length} Claude kartı kabul edildi, ${atlanan} öğe atlandı. Önizlemede ${onizleme.length} benzersiz kart var.`);
  } catch (hata) { bildir(hata.message); }
});

for (const [id, secili] of [['hepsini-sec', true], ['secimi-kaldir', false]]) {
  dinle(id, 'click', () => {
    onizleme.forEach(k => { k.secili = secili; });
    onizlemeGoster();
  });
}

dinle('desteye-ekle', 'click', () => {
  const secilen = onizleme.filter(k => k.secili);
  if (secilen.some(k => !k.on.trim() || !k.arka.trim())) {
    return bildir('Seçilen her kartın ön ve arka yüzünü doldur.');
  }
  const gelen = secilen.map(({ on, arka, satir, etiketler, claude, tur, kaynak }) => kartOlustur(
    on, arka, satir, etiketler, { durum: yeniDurum(), ...(kaynak ? { kaynak } : {}), ...(claude ? { claude, tur } : {}) },
  ));
  const onceki = deste().kartlar.length;
  deste().kartlar = birlestir([...deste().kartlar, ...gelen]);
  if (calisilan) calisilan = deste().kartlar.find(k => k.id === calisilan.id);
  onizleme = onizleme.filter(k => !k.secili);
  onizlemeGoster();
  al('ayikla').focus();
  istatistigiGoster();
  bildir(`${deste().ad} destesine ${deste().kartlar.length - onceki} yeni kart eklendi.`);
  sakla();
});

function calismayiKapat() {
  calisilan = undefined;
  al('calisma-karti').hidden = true;
  al('basla').hidden = false;
  istatistigiGoster();
}

dinle('yeni-deste', 'submit', olay => {
  olay.preventDefault();
  const ad = al('deste-adi').value.trim();
  if (!ad) return bildir('Deste adı boş olamaz.');
  const yeni = desteOlustur(ad, desteKimligi());
  desteler.push(yeni);
  etkin = yeni.id;
  al('deste-adi').value = '';
  calismayiKapat();
  desteleriGoster();
  bildir(`${ad} destesi oluşturuldu.`);
  sakla();
});

dinle('deste', 'change', () => {
  etkin = al('deste').value;
  calismayiKapat();
  desteleriGoster();
  sakla();
});

for (const id of ['sinav', 'sinir']) {
  dinle(id, 'change', () => {
    const alan = al(id);
    const deger = id === 'sinir' ? alan.valueAsNumber : alan.value;
    if (!alan.reportValidity() || (id === 'sinir' && !Number.isSafeInteger(deger))
        || (id === 'sinav' && !tarihGecerli(deger))) {
      alan.value = deste()[id];
      return bildir('Geçerli bir değer gir.');
    }
    deste()[id] = deger;
    calismayiKapat();
    sakla();
  });
}

function indir(metin, uzanti, mime, dosyaAdi) {
  const url = URL.createObjectURL(new Blob([metin], { type: `${mime};charset=utf-8` }));
  const baglanti = eleman('a');
  baglanti.href = url;
  const ad = dosyaAdi ?? deste().ad.toLocaleLowerCase('tr').replace(/[^\p{L}\p{N}]+/gu, '-');
  baglanti.download = `${uzanti === 'json' ? 'tekrar-kartlari' : ad}.${uzanti}`;
  baglanti.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

dinle('tsv', 'click', () => indir(ankiTsv(deste().kartlar), 'tsv', 'text/tab-separated-values'));
dinle('csv', 'click', () => indir(csv(deste().kartlar), 'csv', 'text/csv'));
dinle('yedek', 'click', () => indir(yedekOlustur(desteler), 'json', 'application/json'));
dinle('ice-aktar', 'change', async () => {
  const dosya = al('ice-aktar').files[0];
  if (!dosya) return;
  const sira = ++iceAktarmaSirasi;
  try {
    const metin = await dosya.text();
    if (sira !== iceAktarmaSirasi) return;
    const gelen = yedekOku(metin);
    desteler = desteleriBirlestir(desteler, gelen);
    if (gelen.length) etkin = gelen[0].id;
    calismayiKapat();
    desteleriGoster();
    bildir(`${gelen.length} deste içe aktarıldı. Aynı kimlikli desteler birleştirildi.`);
    sakla();
  } catch (hata) {
    if (sira === iceAktarmaSirasi) bildir(hata.message);
  } finally {
    if (sira === iceAktarmaSirasi) al('ice-aktar').value = '';
  }
});

function sonrakiKartiGoster() {
  const siradakiler = kuyruk(deste());
  calisilan = siradakiler[0];
  if (!calisilan) {
    calismayiKapat();
    yaz('calisma-durum', 'Bugün çalışılabilecek başka kart yok.');
    al('basla').focus();
    return;
  }
  al('calisma-karti').hidden = false;
  al('basla').hidden = true;
  al('kart-arka').hidden = true;
  yaz('kart-arka', '');
  al('puanlar').hidden = true;
  al('yanit-goster').hidden = false;
  yaz('kart-on', calisilan.on);
  yaz('calisma-durum', `${deste().ad} · Kalan kart: ${sayi.format(siradakiler.length)}`);
  al('yanit-goster').focus();
}

function yanitiGoster() {
  if (!calisilan || !al('kart-arka').hidden) return;
  al('kart-arka').hidden = false;
  yaz('kart-arka', calisilan.arka);
  al('yanit-goster').hidden = true;
  al('puanlar').hidden = false;
  al('puanlar').querySelector('button').focus();
}

function puanVer(kalite) {
  if (!calisilan || al('kart-arka').hidden) return;
  const simdi = new Date();
  const yeni = !calisilan.durum.sonraki;
  calisilan.durum = degerlendir(calisilan.durum, kalite, { simdi, sinav: deste().sinav });
  deste().gecmis.push({ id: calisilan.id, kalite, tarih: simdi.toISOString(), yeni });
  sakla();
  istatistigiGoster();
  sonrakiKartiGoster();
}

dinle('basla', 'click', sonrakiKartiGoster);
dinle('yanit-goster', 'click', yanitiGoster);
for (const dugme of al('puanlar').querySelectorAll('button')) {
  dugme.addEventListener('click', () => puanVer(Number(dugme.dataset.kalite)));
}
document.addEventListener('keydown', olay => {
  if (!calisilan || olay.repeat || olay.ctrlKey || olay.altKey || olay.metaKey || olay.shiftKey
      || olay.target.closest?.('input, textarea, select, a, summary, [contenteditable]')) return;
  const dugme = olay.target.closest?.('button');
  if (dugme && !al('calisma-karti').contains(dugme)) return;
  if (olay.code === 'Space' && al('kart-arka').hidden) {
    olay.preventDefault();
    yanitiGoster();
  } else if (/^[1-4]$/.test(olay.key) && !al('kart-arka').hidden) {
    olay.preventDefault();
    puanVer(KALITELER[Number(olay.key) - 1]);
  }
});

dinle('sakla', 'change', () => {
  if (al('sakla').checked) {
    bildir('Tarayıcıda saklama açıldı.');
    sakla();
  } else if (kaydiSil()) bildir('Tarayıcıdaki kayıt silindi. Bu oturumdaki veriler açık kaldı.');
  else al('sakla').checked = true;
});

dinle('sil', 'click', () => {
  if (!window.confirm('Notların, transkriptin, destelerin ve tekrar geçmişin silinsin mi?')) return;
  iceAktarmaSirasi++;
  transkriptDosyaSirasi++;
  for (const id of ['transkript', 'transkript-dosya', 'video-url']) al(id).value = '';
  rehberiKapat();
  yaz('rehber-durum', '');
  const silindi = kaydiSil();
  al('sakla').checked = false;
  for (const id of ['notlar', 'istem', 'claude-yanit', 'deste-adi', 'ice-aktar']) al(id).value = '';
  al('istem-alani').hidden = true;
  al('iki-yon').checked = false;
  desteler = [ilkDeste()];
  etkin = desteler[0].id;
  onizleme = [];
  onizlemeGoster();
  calismayiKapat();
  desteleriGoster();
  if (silindi) bildir('Verilerin silindi.');
});

let transkriptSatirlari = [];
let yerelRehber;
let rehber;
let rehberIstemi;
let transkriptDosyaSirasi = 0;
let transkriptOturumu = 0;

function rehberiKapat() {
  transkriptOturumu++;
  transkriptSatirlari = [];
  yerelRehber = rehber = rehberIstemi = undefined;
  al('rehber-sonuc').hidden = true;
  al('rehber-icerik').replaceChildren();
  al('istem-bolum').replaceChildren();
  al('rehber-claude').open = false;
  al('rehber-istem-alani').hidden = true;
  al('rehber-istem').value = '';
  al('rehber-yanit').value = '';
  yaz('rehber-yanit-durum', '');
  yaz('istem-boyut', '');
  yaz('rehber-pano-durum', '');
}

function rehberiGoster() {
  const belge = document.createDocumentFragment();
  const baslik = eleman('h3', 'Ders çalışma rehberi');
  baslik.id = 'rehber-icerik-baslik';
  belge.append(baslik);
  for (const grup of rehberIcerigi(rehber)) {
    belge.append(eleman('h4', grup.baslik));
    const liste = eleman('ul', '', 'rehber-liste');
    for (const oge of grup.ogeler) {
      const madde = eleman('li');
      madde.append(eleman(oge.paragraflar ? 'h5' : 'span', oge.baslik));
      const zaman = zamanAraligi(oge.baslangic_sn, oge.bitis_sn);
      if (zaman) {
        const url = youtubeZamanBaglantisi(al('video-url').value, oge.baslangic_sn);
        const damga = eleman(url ? 'a' : 'span', zaman);
        if (url) {
          damga.href = url;
          damga.target = '_blank';
          damga.rel = 'noopener noreferrer';
        }
        const zamanSatiri = eleman('p', '', 'kaynak');
        zamanSatiri.append(damga);
        madde.append(zamanSatiri);
      }
      if (oge.secenekler?.length) {
        const secenekler = eleman('ol');
        for (const secenek of oge.secenekler) secenekler.append(eleman('li', secenek));
        madde.append(secenekler);
      }
      for (const paragraf of oge.paragraflar ?? []) madde.append(eleman('p', paragraf));
      if (oge.cevap) {
        const cevap = eleman('details', '', 'rehber-cevap');
        cevap.append(eleman('summary', 'Cevabı göster'), eleman('p', oge.cevap));
        madde.append(cevap, eleman('p', 'Cevap: ' + oge.cevap, 'rehber-baski-cevap'));
      }
      liste.append(madde);
    }
    belge.append(liste);
  }
  al('rehber-icerik').replaceChildren(belge);
  al('rehber-kartlari').disabled = rehber.kartlar.length === 0;
}

function rehberIstemiGuncelle() {
  const secim = al('istem-bolum').value;
  const satirlar = secim === 'tumu' ? transkriptSatirlari : yerelRehber.bolumler[Number(secim)].satirlar;
  rehberIstemi = transkriptIstemi(satirlar);
  al('rehber-istem').value = rehberIstemi.istem;
  yaz('istem-boyut', `${sayi.format(rehberIstemi.istem.length)} / ${sayi.format(ISTEM_SINIRI)} karakter · ${sayi.format(rehberIstemi.kesilen)} transkript karakteri kesildi.`);
}

dinle('transkript', 'input', () => {
  transkriptDosyaSirasi++;
  if (rehber) {
    rehberiKapat();
    yaz('rehber-durum', 'Transkript değişti. Rehberi yeniden hazırla.');
  }
});

dinle('transkript-dosya', 'change', async () => {
  const dosya = al('transkript-dosya').files[0];
  if (!dosya) return;
  const sira = ++transkriptDosyaSirasi;
  al('transkript-dosya').value = '';
  if (!/\.(?:vtt|srt|txt)$/i.test(dosya.name)) {
    yaz('rehber-durum', '.vtt, .srt veya .txt uzantılı bir dosya seç.');
    return;
  }
  try {
    const metin = await dosya.text();
    if (sira !== transkriptDosyaSirasi) return;
    rehberiKapat();
    al('transkript').value = metin;
    yaz('rehber-durum', 'Dosya yüklendi. Çevrimdışı rehberi hazırlayabilirsin.');
  } catch {
    if (sira === transkriptDosyaSirasi) yaz('rehber-durum', 'Transkript dosyası okunamadı.');
  }
});

dinle('rehber-hazirla', 'click', () => {
  rehberiKapat();
  transkriptSatirlari = transkriptAyir(al('transkript').value);
  if (!transkriptSatirlari.length) return yaz('rehber-durum', 'Rehber için konuşma metni içeren bir transkript gir.');
  yerelRehber = rehber = transkriptRehberi(transkriptSatirlari);
  const tumu = eleman('option', 'Tüm transkript');
  tumu.value = 'tumu';
  al('istem-bolum').append(tumu);
  yerelRehber.bolumler.forEach((b, i) => {
    const zaman = zamanAraligi(b.baslangic_sn, b.bitis_sn);
    const secenek = eleman('option', `Bölüm ${i + 1}${zaman ? ' · ' + zaman : ''}`);
    secenek.value = i;
    al('istem-bolum').append(secenek);
  });
  rehberIstemiGuncelle();
  rehberiGoster();
  al('rehber-sonuc').hidden = false;
  yaz('rehber-durum', `${rehber.bolumler.length} bölüm ve ${rehber.kartlar.length} kart bulundu.`);
});

dinle('video-url', 'change', () => { if (rehber) rehberiGoster(); });
dinle('istem-bolum', 'change', () => {
  transkriptOturumu++;
  yaz('rehber-pano-durum', '');
  rehberIstemiGuncelle();
});

dinle('rehber-claude-ac', 'click', async () => {
  const oturum = transkriptOturumu;
  al('rehber-istem-alani').hidden = false;
  try {
    await navigator.clipboard.writeText(rehberIstemi.istem);
    if (oturum !== transkriptOturumu) return;
    window.open('https://claude.ai/new', '_blank', 'noopener');
    yaz('rehber-pano-durum', 'İstem panoya kopyalandı. Claude’a yapıştırıp gönderebilirsin.');
  } catch {
    if (oturum !== transkriptOturumu) return;
    al('rehber-istem').focus();
    al('rehber-istem').select();
    yaz('rehber-pano-durum', 'İstemi seçili alandan elle kopyalayabilirsin.');
  }
});

dinle('rehber-yanit-ekle', 'click', () => {
  try {
    const sonuc = claudeRehberiniOku(al('rehber-yanit').value, transkriptSatirlari);
    rehber = {
      ...yerelRehber,
      bolumler: [...yerelRehber.bolumler, ...sonuc.bolumler],
      kartlar: birlestir([...yerelRehber.kartlar, ...sonuc.kartlar]),
      sorular: sonuc.sorular,
    };
    rehberiGoster();
    yaz('rehber-yanit-durum', `${sonuc.bolumler.length} bölüm, ${sonuc.kartlar.length} kart ve ${sonuc.sorular.length} soru kabul edildi. ${sonuc.atlanan} öğe atlandı, ${sonuc.duzeltilen} zaman damgası düzeltildi.`);
  } catch (hata) {
    yaz('rehber-yanit-durum', hata.message);
  }
});

dinle('rehber-kartlari', 'click', () => {
  onizlemeyeEkle(rehber.kartlar);
  al('onizleme-alani').focus();
  bildir(`Önizlemede ${onizleme.length} benzersiz kart var.`);
});
dinle('rehber-indir', 'click', () => indir(rehberMarkdown(rehber, al('video-url').value),
  'md', 'text/markdown', 'ders-calisma-rehberi'));
dinle('rehber-yazdir', 'click', () => {
  document.body.classList.add('rehberi-yazdir');
  window.print();
});

window.addEventListener('afterprint', () => document.body.classList.remove('rehberi-yazdir'));

desteleriGoster();
window.addEventListener('focus', istatistigiGoster);
if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('./sw.js').catch(() => {
    bildir('Çevrimdışı önbellek kurulamadı.');
  });
}
