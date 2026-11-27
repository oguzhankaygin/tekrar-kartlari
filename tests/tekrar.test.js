import test from 'node:test';
import assert from 'node:assert/strict';
import { degerlendir, gunAnahtari, istatistik, kuyruk, yeniDurum } from '../docs/lib/tekrar.js';
import { desteOlustur } from '../docs/lib/veri.js';

const simdi = new Date(2026, 10, 27, 13);
const once = new Date(2026, 10, 25, 13);
const puanla = (durum, kalite, sinav) => degerlendir(durum, kalite, { simdi, sinav });

test('SM-2 aralıkları, kolaylık, tekrar sıfırlama ve taban', () => {
  const bir = puanla(yeniDurum(), 4);
  const iki = puanla(bir, 3);
  const uc = puanla(iki, 5);
  const basarisiz = puanla(uc, 0);
  assert.deepEqual([bir.aralik, iki.aralik, uc.aralik, basarisiz.aralik], [1, 6, 14, 1]);
  assert.deepEqual([bir.kolaylik, iki.kolaylik, uc.kolaylik], [2.5, 2.36, 2.46]);
  assert.equal(basarisiz.tekrar, 0);
  assert.equal(puanla({ ...yeniDurum(), kolaylik: 1.3 }, 0).kolaylik, 1.3);
  assert.throws(() => puanla(yeniDurum(), 2));
});

test('Sınav tavanı sınavdan önceye düşer; geçmiş sınav uygulanmaz', () => {
  const durum = { ...yeniDurum(), aralik: 16, tekrar: 4 };
  const sicak = puanla(durum, 5, '2026-11-30');
  assert.equal(sicak.aralik, 2);
  assert.equal(gunAnahtari(sicak.sonraki), '2026-11-29');
  assert.equal(puanla(durum, 5, '2026-11-28').aralik, 0);
  assert.equal(puanla(durum, 5, '2026-11-27').aralik, 40);
});

test('Günün vadesi, yeni kart sınırı, geçmiş ve istatistikler', () => {
  const deste = desteOlustur('Ders', 'd');
  const kart = (id, durum = yeniDurum()) => ({ id, durum });
  const hatirlat = kart('eski', { ...yeniDurum(), aralik: 21, sonraki: new Date(2026, 10, 27, 23).toISOString() });
  deste.kartlar = [hatirlat, ...Array.from({ length: 25 }, (_, i) => kart(String(i)))];
  assert.equal(kuyruk(deste, simdi).length, 21);
  deste.gecmis.push({ id: 'harcanan', tarih: simdi.toISOString(), yeni: true, kalite: 4 });
  deste.gecmis.push({ id: 'diger', tarih: once.toISOString(), yeni: true, kalite: 0 });
  assert.equal(kuyruk(deste, simdi)[0], hatirlat);
  assert.deepEqual(istatistik(deste, simdi), { bekleyen: 20, bugun: 1, hafta: 2, usta: 1, dogruluk: 0.5 });
  deste.gecmis.push({ id: hatirlat.id, tarih: simdi.toISOString(), yeni: false, kalite: 5 });
  assert.equal(kuyruk(deste, simdi).length, 19);
});

test('Yeni sınav tarihi mevcut ileri vadeyi son tekrar gününe çeker', () => {
  const deste = desteOlustur('Ders', 'd');
  deste.kartlar = [{ id: 'k', durum: { sonraki: new Date(2027, 0, 1).toISOString() } }];
  assert.equal(kuyruk(deste, simdi).length, 0);
  deste.sinav = '2026-11-28';
  assert.equal(kuyruk(deste, simdi).length, 1);
});
