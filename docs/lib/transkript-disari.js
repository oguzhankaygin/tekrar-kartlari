import { youtubeZamanBaglantisi, zamanYaz } from './transkript.js';

export function rehberIcerigi({ bolumler, terimler, kartlar, sorular }) {
  return [
    { baslik: 'Bölümler', ogeler: bolumler.map((b, i) => ({
      baslik: b.baslik ?? `Bölüm ${i + 1}`,
      baslangic_sn: b.baslangic_sn, bitis_sn: b.bitis_sn,
      paragraflar: [b.ozet, ...(b.anahtar_kavramlar?.length ? [b.anahtar_kavramlar.join(', ')] : [])],
    })) },
    { baslik: 'Sık geçen terimler', ogeler: terimler.map(([terim, adet]) => ({ baslik: `${terim} (${adet})` })) },
    { baslik: 'Kavram kartları', ogeler: kartlar.map(k => ({
      baslik: k.on, baslangic_sn: k.baslangic_sn, paragraflar: [k.arka, k.alinti],
    })) },
    { baslik: 'Sorular', ogeler: sorular.map(s => ({
      baslik: s.soru, baslangic_sn: s.baslangic_sn, paragraflar: [s.alinti],
      secenekler: s.secenekler, cevap: s.cevap,
    })) },
  ].filter(b => b.ogeler.length);
}

export function zamanAraligi(baslangic, bitis) {
  if (baslangic == null) return '';
  return bitis == null ? zamanYaz(baslangic) : `${zamanYaz(baslangic)} – ${zamanYaz(bitis)}`;
}

const md = metin => metin.replace(/\s+/g, ' ').replace(/[\\\x60*_{}\[\]<>#!|&~()+.-]/g, '\\$&');

export function rehberMarkdown(rehber, url) {
  const cikti = ['# Ders çalışma rehberi'];
  for (const { baslik, ogeler } of rehberIcerigi(rehber)) {
    cikti.push('', '## ' + baslik);
    for (const o of ogeler) {
      if (!o.paragraflar) {
        cikti.push('- ' + md(o.baslik));
        continue;
      }
      const zaman = zamanAraligi(o.baslangic_sn, o.bitis_sn);
      const baglanti = youtubeZamanBaglantisi(url, o.baslangic_sn);
      cikti.push('', '### ' + md(o.baslik));
      if (zaman) cikti.push('', baglanti ? `[${zaman}](<${baglanti}>)` : zaman);
      for (const secenek of o.secenekler ?? []) cikti.push('- ' + md(secenek));
      for (const paragraf of o.paragraflar) cikti.push('', md(paragraf));
      if (o.cevap) cikti.push('', '**Cevap** ' + md(o.cevap));
    }
  }
  return cikti.join('\n') + '\n';
}
