import { LANDING_FACTS as F } from '~/lib/landing-facts';

export type Emphasis = readonly [string, string, string];
export type Tone = 'sky' | 'sunflower' | 'coral' | 'green' | 'pink' | 'blue';

const decimal = (value: number) => value.toFixed(2).replace('.', ',');

export const LANDING_COPY = {
  meta: {
    title: 'ReduCera: belajar yang tahu langkahmu berikutnya',
    description: `ReduCera memilih course berikutnya dari penguasaan dan miskonsepsimu. ${F.concepts} konsep akuntansi berprasyarat, tutor AI bersitasi, sandbox, simulator, dan jalur menjadi kreator.`,
  },
  skip: 'Lewati ke konten',
  nav: [
    { label: 'Cara kerja', href: '#cara-kerja' },
    { label: 'Fitur', href: '#fitur' },
    { label: 'Untuk siapa', href: '#untuk-siapa' },
    { label: 'Kreator', href: '#kreator' },
    { label: 'FAQ', href: '#faq' },
  ],
  auth: { signIn: 'Masuk', signUp: 'Daftar gratis', openApp: 'Buka aplikasi' },
  hero: {
    title: ['Belajar yang tahu langkahmu ', 'berikutnya', '.'] as Emphasis,
    sub: 'ReduCera membaca penguasaan dan miskonsepsimu, lalu memilih course berikutnya untukmu. Tutor AI, sandbox, dan simulator menemanimu sampai benar-benar paham.',
    startTitle: 'Mulai sebagai',
    roles: [
      { id: 'learner', title: 'Pelajar', body: 'Belajar mandiri dengan jalur yang menyesuaikan diri', guest: '/register', member: '/learn/profile/dashboard', tone: 'blue' as Tone },
      { id: 'creator', title: 'Kreator dan pengajar', body: 'Ajarkan dan jual course yang sudah kamu kuasai', guest: '#kreator', member: '/become-creator', tone: 'green' as Tone },
    ],
    signInPrompt: 'Sudah punya akun?',
    graphLabel: `Peta ${F.concepts} konsep akuntansi dan prasyaratnya. Konsep dasar ada di bawah, konsep lanjutan di atas.`,
    graphHint: 'Seret untuk memutar',
    sampleNote: 'Pembelajar contoh. Keputusan dihitung dengan aturan pemilihan ReduCera.',
    frames: ['Ada miskonsepsi', 'Sudah pulih', 'Terus maju'],
    framesLabel: 'Pilih keadaan pembelajar contoh',
    legend: [
      { state: 'mastered', label: 'Dikuasai' },
      { state: 'recovery', label: 'Dipulihkan' },
      { state: 'next', label: 'Dipilih berikutnya' },
      { state: 'locked', label: 'Belum terbuka' },
    ],
  },
  stats: {
    title: 'ReduCera dalam angka',
    items: [
      { value: F.concepts, suffix: '', label: 'konsep akuntansi yang saling berprasyarat' },
      { value: 3, suffix: '', label: 'mode sandbox: jurnal, SQL, dan tryout UTBK' },
      { value: F.xpPerConceptPassed, suffix: ' XP', label: 'untuk tiap konsep yang lulus, sekali per konsep' },
      { value: 0, suffix: ' XP', label: 'untuk login, chat, atau sekadar klik' },
    ],
  },
  courses: {
    title: 'Jelajahi course',
    items: [
      { label: 'Dasar Akuntansi', icon: 'lucide:calculator', tone: 'sky' as Tone },
      { label: 'Akuntansi Keuangan', icon: 'lucide:landmark', tone: 'green' as Tone },
      { label: 'Akuntansi Manajerial', icon: 'lucide:chart-pie', tone: 'sunflower' as Tone },
      { label: 'Lanjutan, Audit, dan Pajak', icon: 'lucide:file-search', tone: 'coral' as Tone },
      { label: 'Tryout UTBK-SNBT', icon: 'lucide:graduation-cap', tone: 'pink' as Tone },
      { label: 'Marketplace kreator', icon: 'lucide:store', tone: 'blue' as Tone, href: '/marketplace' },
    ],
  },
  how: {
    title: ['Kemajuan nyata dimulai dari ', 'apa', ' yang sudah kamu kuasai.'] as Emphasis,
    lead: 'Tiga hal terjadi setiap kali kamu mengerjakan penilaian. Tidak ada yang ditebak.',
    steps: [
      {
        title: 'Kerjakan penilaian',
        body: 'Setiap jawaban menjadi bukti belajar. Bukti disimpan berurutan untukmu dan tidak pernah diubah.',
      },
      {
        title: 'Penguasaan dihitung',
        body: `Satu rumus menghitung skor tiap konsep. Petunjuk meredam kenaikan skor dan soal yang diulang bobotnya makin kecil. Lulus berarti skor ${decimal(F.passScore)} dengan sedikitnya ${F.passEvidence} bukti.`,
      },
      {
        title: 'Course berikutnya dipilih',
        body: 'Miskonsepsi yang masih aktif dipulihkan lebih dulu. Setelah itu ReduCera memilih course pertama yang prasyaratnya sudah kamu kuasai.',
      },
    ],
    quiz: {
      caption: 'Contoh soal',
      question: 'Membeli perlengkapan secara tunai Rp2.000.000. Akun apa yang didebit?',
      options: ['Kas', 'Perlengkapan', 'Modal'],
      answer: 1,
      evidence: `Bukti ke-${F.passEvidence} tercatat untuk Debit dan Kredit`,
    },
    score: {
      caption: 'Skor penguasaan',
      concept: 'Debit dan Kredit',
      threshold: 'batas lulus',
      notes: ['Memakai petunjuk: kenaikan diredam', 'Soal diulang: bobotnya mengecil', `Bukti: ${F.passEvidence} dari ${F.passEvidence}`],
    },
    pick: { caption: 'Keputusan berikutnya' },
  },
  ecosystem: {
    title: ['Semua yang kamu butuhkan untuk ', 'benar-benar', ' paham.'] as Emphasis,
    tabsLabel: 'Fitur ReduCera',
    sample: 'Contoh tampilan',
    tabs: [
      {
        id: 'tutor',
        label: 'Tutor AI',
        tone: 'sunflower' as Tone,
        title: 'Tutor yang menunjukkan sumbernya',
        body: 'Tanyakan apa saja tentang materi course. Jawaban tutor menyertakan sitasi ke bagian materi yang dipakainya, jadi kamu bisa memeriksanya sendiri.',
        points: ['Jawaban dengan sitasi ke materi course', 'Simpan jawaban penting ke catatanmu', 'Mengikuti course yang sedang kamu pelajari'],
      },
      {
        id: 'sandbox',
        label: 'Sandbox',
        tone: 'sky' as Tone,
        title: 'Latihan langsung, angkanya selalu baru',
        body: 'Catat transaksi di jurnal, tulis query di SQL playground, atau buat tryout UTBK. Sandbox menyesuaikan bantuan dengan kemampuanmu dan bisa kembali dengan angka berbeda.',
        points: ['Jurnal akuntansi dengan cek debit dan kredit', 'SQL playground di database terpisah', 'Generator tryout UTBK-SNBT'],
      },
      {
        id: 'simulator',
        label: 'Simulator',
        tone: 'green' as Tone,
        title: 'Pegang pembukuan perusahaan simulasi',
        body: 'Kelola pembukuan perusahaan simulasi, tutup periodenya, lalu baca laporan keuangan yang lahir dari transaksimu sendiri.',
        points: ['Transaksi harian perusahaan simulasi', 'Tutup periode seperti di kantor sungguhan', 'Laporan keuangan dari transaksimu'],
      },
      {
        id: 'rewards',
        label: 'Gamifikasi',
        tone: 'pink' as Tone,
        title: 'Hadiah hanya untuk penguasaan',
        body: 'XP, streak, pembeku streak, dan pencapaian dihitung dari penilaian yang membuktikan penguasaan. Aturannya tersimpan berversi di database.',
        points: [
          `${F.xpPerConceptPassed} XP saat konsep lulus, sekali per konsep`,
          `Pembeku streak setiap ${F.streakBonusEvery} hari beruntun, maksimal ${F.streakFreezeMax}`,
          'Papan peringkat opsional dengan nama panggilan',
        ],
      },
    ],
    tutorMock: {
      question: 'Kenapa pembelian perlengkapan tunai tidak mengubah total aset?',
      answer: 'Karena satu aset bertambah dan aset lain berkurang dengan jumlah yang sama: Perlengkapan naik Rp2.000.000, Kas turun Rp2.000.000.',
      source: 'Persamaan Akuntansi, bagian 2',
      save: 'Simpan ke catatan',
    },
    sandboxMock: {
      title: 'Jurnal umum',
      rows: [
        { account: 'Perlengkapan', debit: 'Rp2.000.000', credit: '' },
        { account: 'Kas', debit: '', credit: 'Rp2.000.000' },
      ],
      total: 'Seimbang',
      columns: ['Akun', 'Debit', 'Kredit'],
    },
    simulatorMock: {
      title: 'Laporan laba rugi',
      period: 'Periode 1, sudah ditutup',
      rows: [
        { label: 'Pendapatan jasa', value: 'Rp18.500.000' },
        { label: 'Beban gaji', value: '(Rp7.200.000)' },
        { label: 'Beban sewa', value: '(Rp3.000.000)' },
      ],
      total: { label: 'Laba bersih', value: 'Rp8.300.000' },
    },
    rewardsMock: {
      streak: '7 hari',
      streakNote: 'Streak aman hari ini',
      xp: `+${F.xpPerConceptPassed} XP`,
      xpNote: 'Konsep lulus: Persamaan Akuntansi',
      rule: 'Login, chat, dan klik: 0 XP',
      days: ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'],
    },
  },
  audience: {
    title: ['Satu tempat untuk setiap ', 'tahap', ' belajarmu.'] as Emphasis,
    cards: [
      { title: 'Mahasiswa akuntansi', body: `Dari persamaan akuntansi sampai konsolidasi: ${F.concepts} konsep dalam 4 level yang tersusun menurut prasyarat.`, link: 'Mulai dari dasar', href: '/register', tone: 'sky' as Tone, art: 'ledger' },
      { title: 'Pejuang UTBK', body: 'Latih subtes UTBK-SNBT dengan tryout yang dibuat baru setiap kali kamu mulai, lalu pelajari pembahasannya.', link: 'Coba tryout', href: '/register', tone: 'sunflower' as Tone, art: 'target' },
      { title: 'Kreator dan pengajar', body: 'Kuasai sebuah course, ajukan diri, lalu terbitkan artikel dan kelas di marketplace ReduCera.', link: 'Lihat jalurnya', href: '#kreator', tone: 'coral' as Tone, art: 'store' },
    ],
  },
  creator: {
    title: ['Kuasai sebuah course, lalu ', 'ajarkan', '.'] as Emphasis,
    lead: 'Di ReduCera pelajar bisa menjadi kreator. Syaratnya bukan jumlah pengikut, melainkan penguasaan.',
    steps: [
      { title: 'Belajar', body: 'Ikuti jalur adaptif sampai semua konsep sebuah course lulus.' },
      { title: 'Buktikan', body: 'Rata-rata penguasaan 85% membuka pengajuan kreator.' },
      { title: 'Ajukan', body: 'Pilih course yang kamu kuasai dan kirim pengajuan untuk ditinjau admin.' },
      { title: 'Terbitkan', body: 'Jual artikel dan kelas di marketplace, lalu kelola kelasmu dari dasbor pengajar.' },
    ],
    guest: 'Mulai belajar sekarang',
    member: 'Ajukan diri jadi kreator',
    browse: 'Lihat marketplace',
  },
  honest: {
    title: ['Naik level karena ', 'paham', ', bukan karena klik.'] as Emphasis,
    body: 'Banyak aplikasi memberi hadiah untuk aktivitas. ReduCera hanya memberi hadiah untuk bukti penguasaan, dan setiap hadiah tercatat di buku besar yang tidak bisa diubah.',
    rules: [
      'Login tidak menambah streak atau XP.',
      'Pesan ke tutor tidak menambah streak atau XP.',
      'Menyelesaikan langkah tanpa diuji tidak memberi XP.',
      'Hadiah mengikuti kemajuan skor konsep, bukan jumlah soal.',
    ],
    primary: 'Daftar gratis',
    secondary: 'Lihat cara kerjanya',
  },
  faq: {
    title: ['Pertanyaan yang sering ', 'muncul', '.'] as Emphasis,
    items: [
      { q: 'Bagaimana ReduCera memilih course berikutnya?', a: 'Bila ada miskonsepsi aktif dengan skor di bawah 0,50, konsep itu dipulihkan dulu. Kalau tidak ada, ReduCera memilih course pertama yang semua prasyaratnya sudah kamu kuasai (skor 0,70 ke atas) dan belum lulus.' },
      { q: 'Siapa yang cocok memakai ReduCera?', a: 'Saat ini kami mulai dari mahasiswa yang belajar akuntansi. Sandbox juga menyediakan SQL playground dan generator tryout UTBK-SNBT.' },
      { q: 'Bagaimana cara menjadi kreator?', a: 'Selesaikan sebuah course sampai semua konsepnya lulus dengan rata-rata 85%, lalu kirim pengajuan. Setelah admin menyetujui, kamu bisa menerbitkan artikel dan kelas di marketplace.' },
      { q: 'Apakah streak bisa dicurangi?', a: 'Tidak lewat aktivitas kosong. Streak hanya bertambah bila kamu menyelesaikan penilaian yang menghasilkan bukti belajar. Login, chat, dan membuka halaman tidak dihitung.' },
      { q: 'Apakah namaku tampil di papan peringkat?', a: 'Tidak. Papan bersifat opsional dan hanya menampilkan nama panggilan yang kamu pilih. Kamu bisa keluar kapan saja.' },
      { q: 'Bisakah tampilan aplikasi diganti?', a: 'Bisa. Pilih suasana hati yang kamu suka, ReduCera membuat palet warna khusus untukmu, dan seluruh aplikasi mengikutinya.' },
    ],
  },
  closing: {
    title: ['Mulai dari ', 'satu', ' konsep hari ini.'] as Emphasis,
    sub: 'Daftar gratis, kerjakan penilaian pertamamu, dan biarkan jalurmu menyesuaikan diri.',
    primary: 'Daftar gratis',
    secondary: 'Masuk',
  },
  footer: {
    about: 'Ekosistem belajar adaptif. Dimulai dari akuntansi.',
    rights: 'ReduCera',
    columns: [
      {
        title: 'Belajar',
        links: [
          { label: 'Daftar', href: '/register' },
          { label: 'Masuk', href: '/login' },
          { label: 'Course', href: '/learn/topics' },
          { label: 'Marketplace', href: '/marketplace' },
        ],
      },
      {
        title: 'Tentang',
        links: [
          { label: 'Cara kerja', href: '#cara-kerja' },
          { label: 'Fitur', href: '#fitur' },
          { label: 'Jalur kreator', href: '#kreator' },
          { label: 'FAQ', href: '#faq' },
        ],
      },
    ],
  },
} as const;
