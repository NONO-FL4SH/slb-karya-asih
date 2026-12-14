const CONFIG = {
    SCHOOL_NAME: 'SLB Karya Asih',
    STORAGE_KEYS: {
        STUDENTS: 'slb_students_v2',
        LOGS: 'slb_logs_v2',
        SESSION: 'slb_session_v2',
        THEME: 'slb_theme_v2'
    },
    TEACHER_ACCOUNT: {
        username: 'guru',
        password: 'guru123',
        namaGuru: 'Ibu Sari Rahmawati, S.Pd.',
        nipGuru: '19860514 201001 2 018',
        namaKepsek: 'Drs. H. Hendra Wijaya, M.Pd.'
    },
    MOOD_OPTIONS: [
        { id: 'tenang', icon: '😊', label: 'Tenang & Ceria' },
        { id: 'kurang_tidur', icon: '😴', label: 'Kurang Tidur' },
        { id: 'sensitif', icon: '😟', label: 'Sensitif / Butuh Tenang' },
        { id: 'minum_obat', icon: '💊', label: 'Sudah Minum Obat' }
    ],
    HABITS: [
        {
            id: 'bangun',
            icon: '🌅',
            title: 'Bangun Pagi',
            desc: 'Bangun tepat waktu, merapikan tempat tidur, dan menyiapkan diri.',
            guide: 'Gunakan jam beker visual atau cahaya lampu kamar perlahan. Beri pujian saat ananda mulai melipat selimut sendiri.'
        },
        {
            id: 'ibadah',
            icon: '🤲',
            title: 'Beribadah',
            desc: 'Melaksanakan doa dan ibadah sesuai keyakinan dengan pendampingan.',
            guide: 'Ajak berdoa bersama sebelum dan sesudah beraktivitas menggunakan bahasa yang sederhana atau isyarat yang dipahami anak.'
        },
        {
            id: 'olahraga',
            icon: '🤸',
            title: 'Berolahraga',
            desc: 'Peregangan ringan, jalan pagi, atau senam motorik bersama keluarga.',
            guide: 'Lakukan gerakan senam ringan 10–15 menit di halaman rumah untuk melatih keseimbangan dan koordinasi motorik.'
        },
        {
            id: 'makan',
            icon: '🥗',
            title: 'Makan Sehat & Bergizi',
            desc: 'Sarapan bergizi seimbang, makan sayur/buah, dan minum air putih.',
            guide: 'Sajikan porsi kecil namun beragam warna. Biasakan mencuci tangan sebelum makan dan merapikan piring setelah selesai.'
        },
        {
            id: 'belajar',
            icon: '📚',
            title: 'Gemar Belajar',
            desc: 'Mengulang materi sekolah, membaca buku bergambar, atau melatih fokus.',
            guide: 'Sediakan ruang belajar yang tenang tanpa distraksi gawai berlebih. Gunakan media gambar, kartu warna, atau benda nyata.'
        },
        {
            id: 'masyarakat',
            icon: '🤝',
            title: 'Bermasyarakat',
            desc: 'Menyapa anggota keluarga/tetangga dengan ramah dan membantu di rumah.',
            guide: 'Latih anak memberi salam, tersenyum, atau membantu tugas ringan seperti menyiram tanaman dan merapikan mainan.'
        },
        {
            id: 'tidur',
            icon: '🌙',
            title: 'Tidur Cepat',
            desc: 'Beristirahat malam tepat waktu agar segar saat berangkat ke sekolah.',
            guide: 'Hentikan penggunaan layar HP/TV 30 menit sebelum tidur dan redupkan lampu kamar sebagai tanda waktu istirahat.'
        }
    ],
    DEFAULT_STUDENTS: [
        {
            id: 'S001',
            nama: 'Ahmad Fauzi',
            kelas: 'SDLB - Kelas 3A',
            kategori: 'Hambatan Pendengaran',
            wa: '6281234567890',
            username: 'ahmad',
            password: '123'
        },
        {
            id: 'S002',
            nama: 'Putri Ayu Lestari',
            kelas: 'SDLB - Kelas 3A',
            kategori: 'Spektrum Autisme',
            wa: '6281298765432',
            username: 'putri',
            password: '123'
        },
        {
            id: 'S003',
            nama: 'Budi Santoso',
            kelas: 'SMPLB - Kelas 7B',
            kategori: 'Hambatan Intelektual',
            wa: '6285711223344',
            username: 'budi',
            password: '123'
        }
    ]
};