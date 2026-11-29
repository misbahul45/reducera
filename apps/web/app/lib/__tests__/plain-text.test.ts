import { describe, expect, it } from 'vitest'
import { plainText } from '~/lib/plain-text'
import { normalizeCitations } from '~/lib/chat'

describe('plainText', () => {
  it('reads the flattened source excerpt of the report without any Markdown left', () => {
    const excerpt =
      '- Laporan laba rugi. - Jurnal penutup. --- **Perbedaan Usaha Jasa dan Usaha Dagang** - **Usaha Jasa:** Pendapatan berasal dari jasa yang diberikan. - **Usaha Dagang:** Membeli barang jadi lalu menjualnya kembali dengan harga lebih tinggi. -'

    const text = plainText(excerpt)

    expect(text).toBe(
      'Laporan laba rugi. Jurnal penutup. Perbedaan Usaha Jasa dan Usaha Dagang Usaha Jasa: Pendapatan berasal dari jasa yang diberikan. Usaha Dagang: Membeli barang jadi lalu menjualnya kembali dengan harga lebih tinggi. -',
    )
    expect(text).not.toMatch(/\*\*|---/)
  })

  it('drops a numbered marker and the bold marks of a derived title', () => {
    expect(plainText('Materi ReduCera: 2. **Persediaan**: Menghitung persediaan akhir dan harga pokok penjual…')).toBe(
      'Materi ReduCera: Persediaan: Menghitung persediaan akhir dan harga pokok penjual…',
    )
  })

  it('removes the half of a bold mark that a cut left behind', () => {
    expect(plainText('**Perbedaan Usaha Jasa dan…')).toBe('Perbedaan Usaha Jasa dan…')
  })

  it('keeps the words of headings, links, code and quotes', () => {
    expect(plainText('## Jurnal umum\n> Catat tiap transaksi\nLihat [panduan](https://example.com/a) dan `Kas`.')).toBe(
      'Jurnal umum Catat tiap transaksi Lihat panduan dan Kas.',
    )
  })

  it('keeps numbers and hyphens that belong to the sentence', () => {
    expect(plainText('Pasal 2. Saldo awal Rp 1.000.000 dan e-faktur.')).toBe('Pasal 2. Saldo awal Rp 1.000.000 dan e-faktur.')
  })

  it('shortens at a word boundary with an ellipsis', () => {
    expect(plainText('Perusahaan dagang membeli barang lalu menjualnya kembali', 25)).toBe('Perusahaan dagang membeli…')
    expect(plainText('Perusahaan dagang membeli barang lalu menjualnya kembali', 22)).toBe('Perusahaan dagang…')
  })

  it('answers an empty string for nothing', () => {
    expect(plainText(undefined)).toBe('')
    expect(plainText('   ')).toBe('')
  })
})

describe('normalizeCitations with Markdown sources', () => {
  it('shows a clean title and snippet', () => {
    const [citation] = normalizeCitations([
      {
        index: 1,
        kind: 'MATERIAL',
        title: 'Materi ReduCera: - Laporan laba rugi. - Jurnal penutup. --- **Perbedaan Usaha Jasa dan…',
        snippet: '- Laporan laba rugi. - Jurnal penutup. --- **Perbedaan Usaha Jasa dan Usaha Dagang** - **Usaha Jasa:** Pendapatan berasal dari jasa.',
      },
    ])

    expect(citation!.title).toBe('Materi ReduCera: Laporan laba rugi. Jurnal penutup. Perbedaan Usaha Jasa dan…')
    expect(citation!.snippet).toBe('Laporan laba rugi. Jurnal penutup. Perbedaan Usaha Jasa dan Usaha Dagang Usaha Jasa: Pendapatan berasal dari jasa.')
  })

  it('drops a source whose title is only Markdown marks', () => {
    expect(normalizeCitations([{ index: 1, kind: 'MATERIAL', title: '**' }])).toEqual([])
  })
})
