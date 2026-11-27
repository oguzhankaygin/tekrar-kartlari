export const KALITELER = [0, 3, 4, 5];
export const VARSAYILAN_SINIR = 20;
export const yeniDurum = () => ({ kolaylik: 2.5, aralik: 0, tekrar: 0, sonraki: null });

export function gunAnahtari(tarih = new Date()) {
  const gun = new Date(tarih);
  return [gun.getFullYear(), gun.getMonth() + 1, gun.getDate()]
    .map(sayi => String(sayi).padStart(2, '0')).join('-');
}

function gunEkle(tarih, gun) {
  const kopya = new Date(tarih);
  kopya.setDate(kopya.getDate() + gun);
  return kopya;
}

export function sinavTavani(sinav, simdi = new Date()) {
  if (!sinav || sinav <= gunAnahtari(simdi)) return null;
  const [yil, ay, gun] = sinav.split('-').map(Number);
  const sonGun = new Date(0);
  sonGun.setFullYear(yil, ay - 1, gun);
  sonGun.setDate(sonGun.getDate() - 1);
  sonGun.setHours(23, 59, 59, 999);
  return sonGun;
}

export function degerlendir(durum, kalite, { simdi = new Date(), sinav = '' } = {}) {
  if (!KALITELER.includes(kalite)) throw new RangeError('Geçersiz değerlendirme.');
  const fark = 5 - kalite;
  const kolaylik = Math.max(1.3, Number((durum.kolaylik + 0.1 - fark * (0.08 + fark * 0.02)).toFixed(2)));
  const tekrar = kalite < 3 ? 0 : Math.min(Number.MAX_SAFE_INTEGER, durum.tekrar + 1);
  const ideal = tekrar <= 1 ? 1 : tekrar === 2 ? 6 : Math.max(1, Math.round(durum.aralik * durum.kolaylik));
  const tavan = sinavTavani(sinav, simdi);
  const sonDesteklenenGun = new Date(9999, 11, 31, 23, 59, 59, 999);
  const azamiAralik = Math.floor((Date.parse('9999-12-31') - Date.parse(gunAnahtari(simdi))) / 86400000);
  const sonraki = new Date(Math.min(+gunEkle(simdi, Math.min(ideal, azamiAralik)),
    +(tavan ?? sonDesteklenenGun)));
  const aralik = Math.max(0, Math.round((Date.parse(gunAnahtari(sonraki)) - Date.parse(gunAnahtari(simdi))) / 86400000));
  return { kolaylik, aralik, tekrar, sonraki: sonraki.toISOString() };
}

export function kuyruk(deste, simdi = new Date()) {
  const bugun = gunAnahtari(simdi);
  const kalan = Math.max(0, deste.sinir - deste.gecmis.filter(kayit => kayit.yeni && gunAnahtari(kayit.tarih) === bugun).length);
  const tavan = sinavTavani(deste.sinav, simdi);
  const vade = kart => Math.min(+new Date(kart.durum.sonraki), tavan ? +tavan : Infinity);
  const bugunCalisilan = new Set(deste.gecmis.filter(kayit => gunAnahtari(kayit.tarih) === bugun).map(kayit => kayit.id));
  const eski = deste.kartlar.filter(kart => kart.durum.sonraki && !bugunCalisilan.has(kart.id)
    && gunAnahtari(vade(kart)) <= bugun);
  const yeni = deste.kartlar.filter(kart => !kart.durum.sonraki).slice(0, kalan);
  return [...eski.sort((a, b) => vade(a) - vade(b)), ...yeni];
}

export function istatistik(deste, simdi = new Date()) {
  const bugun = gunAnahtari(simdi);
  const pazartesi = gunEkle(simdi, -((new Date(simdi).getDay() + 6) % 7));
  const haftaBaslangici = gunAnahtari(pazartesi);
  const haftaSonu = gunAnahtari(gunEkle(pazartesi, 7));
  const { kartlar, gecmis } = deste;
  return {
    bekleyen: kuyruk(deste, simdi).length,
    bugun: gecmis.filter(k => gunAnahtari(k.tarih) === bugun).length,
    hafta: gecmis.filter(k => {
      const gun = gunAnahtari(k.tarih);
      return gun >= haftaBaslangici && gun < haftaSonu;
    }).length,
    usta: kartlar.filter(k => k.durum.aralik >= 21).length,
    dogruluk: gecmis.length ? gecmis.filter(k => k.kalite >= 3).length / gecmis.length : null,
  };
}
