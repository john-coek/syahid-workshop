// Editable content: services (Bensin, Diesel, Mobil Tua × Manual & Matic), cars, strokes, fault sounds and wear items. Prices are illustrative in IDR.

export const CAR_GROUPS = [
  {
    label: 'Mobil Harian (Bensin)',
    engine: 'bensin',
    cars: [
      'Toyota Avanza',
      'Honda Brio',
      'Mitsubishi Xpander',
      'Daihatsu Xenia',
      'Suzuki Ertiga',
      'Toyota Rush / Terios',
      'Daihatsu Sigra / Calya',
      'Honda HR-V',
      'Suzuki Carry / Pickup',
    ],
  },
  {
    label: 'Mobil Diesel',
    engine: 'diesel',
    cars: [
      'Toyota Kijang Innova Diesel',
      'Toyota Fortuner Diesel',
      'Mitsubishi Pajero Sport',
      'Isuzu Panther (Touring / Grand)',
      'Mitsubishi L300 Diesel',
    ],
  },
  {
    label: 'Mobil Tua & Klasik',
    engine: 'klasik',
    cars: [
      'Toyota Kijang (Super / Kapsul / Krista)',
      'Isuzu Panther Kotak / Lawas',
      'Toyota Corolla (DX / Twin Cam / Great)',
      'Honda Civic / Accord Lawas',
      'Suzuki Katana / Jimny',
      'Daihatsu Taruna / Zebra',
    ],
  },
];

export const CARS = CAR_GROUPS.flatMap((g) => g.cars);

export const STROKE_COPY = [
  {
    word: 'Hisap',
    title: 'Penerimaan & Keluhan',
    text: 'Mesin menghisap udara dan bahan bakar, sementara kami mencatat semua gejala: bunyi apa yang terdengar, di kecepatan berapa, dan sejak kapan. Kami ikut test drive bersama Anda.',
  },
  {
    word: 'Kompresi',
    title: 'Cari Akar Masalah',
    text: 'Piston memampatkan campuran, dan kami menyaring daftar komponen yang dicurigai hingga satu titik pasti. Foto komponen serta estimasi biaya rupiah kami kirim ke WhatsApp Anda.',
  },
  {
    word: 'Usaha',
    title: 'Eksekusi Perbaikan',
    text: 'Busi memercikkan api—satu-satunya langkah yang menghasilkan tenaga. Pengerjaan baru dimulai setelah Anda setuju, tanpa biaya tambahan mendadak.',
  },
  {
    word: 'Buang',
    title: 'Serah Terima Kunci',
    text: 'Katup membuang sisa pembakaran, dan rasa khawatir Anda ikut hilang. Mobil siap dipakai, suku cadang bekas kami tunjukkan, plus garansi pengerjaan 12 bulan.',
  },
];

export const SERVICES = [
  {
    id: 'swiece',
    name: 'Busi & Koil Pengapian',
    price: 250000,
    text: 'Keempat busi dan koil kami uji dengan tester pengapian. Kami hanya mengganti yang bermasalah untuk Avanza, Brio, Xpander, dan mobil injeksi lainnya. Sekitar 1 jam.',
    parts: 'koil pengapian, busi, kabel, seal lubang busi',
    breakdown: [
      { item: '4 pcs busi standar OEM', cost: 140000 },
      { item: 'Tes koil & cek kabel pengapian', cost: 50000 },
      { item: 'Jasa bongkar pasang', cost: 60000 },
    ],
    variants: {
      matic: {
        name: 'Busi Iridium & Koil (Bensin Matic)',
        price: 380000,
        text: 'Pembakaran presisi untuk mesin bensin matic agar akselerasi responsif dan perpindahan gigi halus. Tes koil satu per satu plus busi iridium/laser. Sekitar 1 jam.',
        parts: 'busi iridium 4 pcs, koil pengapian, seal lubang busi',
        breakdown: [
          { item: '4 pcs busi iridium / long-life', cost: 260000 },
          { item: 'Tes koil & reset pengapian ECU', cost: 50000 },
          { item: 'Jasa bongkar pasang', cost: 70000 },
        ],
      },
    },
    engines: {
      diesel: {
        name: 'Busi Pijar (Glow Plug) Diesel Manual',
        price: 680000,
        text: 'Cek dan ganti busi pijar (glow plug) serta relay pemanas agar mesin diesel Panther, L300, maupun Innova Diesel langsung hidup di pagi hari tanpa ngebul.',
        parts: '4 pcs glow plug diesel, relay pemanas, kabel busbar',
        breakdown: [
          { item: '4 pcs busi pijar (glow plug) diesel', cost: 480000 },
          { item: 'Tes relay & timer pemanas solar', cost: 80000 },
          { item: 'Jasa bongkar pasang & tes kompresi ringan', cost: 120000 },
        ],
        variants: {
          matic: {
            name: 'Busi Pijar & Sensor Diesel Matic',
            price: 820000,
            text: 'Penggantian glow plug plus scan sensor rail pressure & glow module untuk Fortuner, Pajero Sport, dan Innova Diesel Matic. Estimasi 1,5 jam.',
            parts: '4 pcs glow plug common rail, glow module, scan sensor ECU',
            breakdown: [
              { item: '4 pcs glow plug common rail OEM', cost: 540000 },
              { item: 'Scan ECU diesel & tes modul pemanas', cost: 140000 },
              { item: 'Jasa bongkar pasang & pembersihan soket', cost: 140000 },
            ],
          },
        },
      },
      klasik: {
        name: 'Busi, Platina / Delco & Kabel (Mobil Tua)',
        price: 320000,
        text: 'Tune-up pengapian mobil tua (Kijang Super/Kapsul, Corolla DX/Twin Cam, Civic lawas): ganti busi, platina/kondensor atau cek CDI, kabel busi, dan setel timing delco.',
        parts: 'busi 4 pcs, platina & kondensor / modul CDI, tutup delco, setel timing',
        breakdown: [
          { item: '4 pcs busi + platina & kondensor / rotor', cost: 165000 },
          { item: 'Pembersihan distributor / delco & kabel busi', cost: 75000 },
          { item: 'Jasa setel timing lampu (timing light)', cost: 80000 },
        ],
        variants: {
          matic: {
            name: 'Pengapian & ECU/Delco Matic Lawas',
            price: 390000,
            text: 'Penyetelan pengapian mobil tua matic (Great Corolla, Kijang Krista, Accord lawas) agar putaran stasioner stabil saat masuk gigi D dan AC menyala.',
            parts: 'busi 4 pcs, rotor delco, seal O-ring delco, vakum idle-up',
            breakdown: [
              { item: '4 pcs busi + seal O-ring & rotor delco', cost: 210000 },
              { item: 'Pengecekan vakum idle-up AC & matic', cost: 80000 },
              { item: 'Jasa setel timing & stasioner beban D', cost: 100000 },
            ],
          },
        },
      },
    },
  },
  {
    id: 'uszczelka',
    name: 'Paking Kepala Silinder',
    price: 2800000,
    text: 'Kepala silinder kami bongkar, ratakan permukaannya, lalu pasang dengan baut baru. Air radiator dan oli mesin sekalian diganti. Estimasi 3 hari.',
    parts: 'paking head, baut head, paking tutup klep, cairan radiator',
    breakdown: [
      { item: 'Paking head & paking tutup klep', cost: 750000 },
      { item: 'Set baut kepala silinder baru', cost: 450000 },
      { item: 'Jasa bubut/skir rata permukaan head', cost: 600000 },
      { item: 'Cairan radiator coolant & oli baru', cost: 350000 },
      { item: 'Jasa bongkar pasang mekanik', cost: 650000 },
    ],
    engines: {
      diesel: {
        name: 'Paking Head & Skir Klep Diesel',
        price: 3650000,
        text: 'Paking head baja multi-layer (MLS) khusus tekanan tinggi mesin diesel, tes keretakan head (crack test), skir klep, serta kuras radiator coolant. Estimasi 3–4 hari.',
        parts: 'paking head MLS diesel, baut head, seal klep, coolant, oli diesel',
        breakdown: [
          { item: 'Paking head MLS diesel & seal klep', cost: 1150000 },
          { item: 'Set baut head high-tensile diesel', cost: 600000 },
          { item: 'Skir klep, crack test & ratakan head', cost: 750000 },
          { item: 'Oli diesel & radiator coolant baru', cost: 450000 },
          { item: 'Jasa bongkar pasang mesin diesel', cost: 700000 },
        ],
        variants: {
          matic: {
            name: 'Paking Head & Pendingin Diesel Matic',
            price: 3950000,
            text: 'Perbaikan paking silinder diesel matic termasuk cek oil cooler transmisi matic yang terhubung ke radiator agar oli ATF tidak tercampur air.',
            parts: 'paking head MLS, baut head, cek oil cooler ATF, coolant, oli',
            breakdown: [
              { item: 'Paking head MLS diesel & seal klep', cost: 1150000 },
              { item: 'Set baut head & tes oil cooler radiator', cost: 750000 },
              { item: 'Skir klep, crack test & ratakan head', cost: 750000 },
              { item: 'Oli diesel, coolant & top-up ATF', cost: 550000 },
              { item: 'Jasa bongkar pasang & bleeding radiator', cost: 750000 },
            ],
          },
        },
      },
      klasik: {
        name: 'Paking Head & Kuras Radiator Mobil Tua',
        price: 2250000,
        text: 'Atasi mesin overheat pada Kijang, Panther, atau Corolla lawas: ganti paking head, skir klep, kuras radiator tembaga/kuningan, dan cek selang air tua.',
        parts: 'paking head, paking tutup klep, thermostat, radiator coolant, oli',
        breakdown: [
          { item: 'Paking head & paking tutup klep', cost: 550000 },
          { item: 'Kuras/servis radiator & ganti thermostat', cost: 450000 },
          { item: 'Skir klep & ratakan permukaan head', cost: 450000 },
          { item: 'Oli mesin baru & coolant', cost: 300000 },
          { item: 'Jasa bongkar pasang mobil tua', cost: 500000 },
        ],
      },
    },
  },
  {
    id: 'rozrzad',
    name: 'Timing Belt / Rantai',
    price: 1450000,
    text: 'Sabuk timing, tensioner, dan idler pulley diganti satu set dengan pengunci noken as. Pompa air kami sarankan ganti bila ikut digerakkan timing belt. Setengah hari.',
    parts: 'timing belt, tensioner, idler pulley, water pump, roda gigi',
    breakdown: [
      { item: 'Timing belt / rantai keteng OEM', cost: 550000 },
      { item: 'Tensioner & idler pulley', cost: 420000 },
      { item: 'Seal noken as & kruk as', cost: 130000 },
      { item: 'Jasa pasang & setel top timing', cost: 350000 },
    ],
    engines: {
      diesel: {
        name: 'Timing Belt / Gear Diesel',
        price: 1950000,
        text: 'Ganti timing belt heavy-duty & bearing tensioner mesin diesel (Innova, Fortuner, Pajero, L300), atau cek timing gear/rantai Panther, plus reset indikator T-BELT.',
        parts: 'timing belt diesel heavy-duty, tensioner, seal depan, reset T-BELT',
        breakdown: [
          { item: 'Timing belt / rantai keteng diesel OEM', cost: 820000 },
          { item: 'Tensioner, idler & bearing penekan', cost: 530000 },
          { item: 'Seal kruk as & noken as depan', cost: 150000 },
          { item: 'Jasa pasang, top timing & reset T-BELT', cost: 450000 },
        ],
      },
      klasik: {
        name: 'Timing Belt / Rantai Keteng Mobil Tua',
        price: 1150000,
        text: 'Penggantian timing belt Corolla Twin Cam / Great Corolla atau rantai keteng & tensioner Kijang / Panther lawas agar suara mesin depan kembali senyap.',
        parts: 'timing belt / rantai keteng, lidah tensioner, seal kruk as, paking cover',
        breakdown: [
          { item: 'Timing belt / rantai keteng & gear', cost: 480000 },
          { item: 'Bearing / lidah tensioner & seal depan', cost: 320000 },
          { item: 'Jasa bongkar pasang & setel timing', cost: 350000 },
        ],
      },
    },
  },
  {
    id: 'dolot',
    name: 'Throttle Body & Injektor',
    price: 450000,
    text: 'Throttle body dan intake manifold kami bersihkan, lalu injektor dites di alat kalibrasi. Anda mendapat data semprotan sebelum dan sesudah. Estimasi 2 jam.',
    parts: 'intake manifold, throttle body, injektor, fuel rail, seal karet',
    breakdown: [
      { item: 'Pembersihan throttle body & intake', cost: 150000 },
      { item: 'Uji & kalibrasi 4 injektor', cost: 180000 },
      { item: 'Seal karet injektor & paking', cost: 45000 },
      { item: 'Jasa setel langsam manual', cost: 75000 },
    ],
    variants: {
      matic: {
        name: 'Throttle Body, Injektor & Kalibrasi Matic',
        price: 520000,
        text: 'Pembersihan throttle body, tes injektor, plus kalibrasi sensor TPS & idle-up ECU agar tarikan mobil matic tidak menyentak saat macet. Estimasi 2 jam.',
        parts: 'intake manifold, throttle body, injektor, sensor TPS, seal karet',
        breakdown: [
          { item: 'Pembersihan throttle body & intake', cost: 150000 },
          { item: 'Uji & kalibrasi 4 injektor', cost: 180000 },
          { item: 'Seal karet injektor & paking', cost: 45000 },
          { item: 'Jasa kalibrasi TPS & idle-up ECU matic', cost: 145000 },
        ],
      },
    },
    engines: {
      diesel: {
        name: 'Purging Diesel, Injektor & Filter Solar',
        price: 750000,
        text: 'Purging ruang bakar & injektor diesel dengan cairan pembersih khusus, bersihkan intake manifold dari kerak EGR, plus ganti filter solar agar tarikan enteng dan irit.',
        parts: 'cairan purging diesel, filter solar OEM, pembersih EGR, seal injektor',
        breakdown: [
          { item: 'Cairan diesel purge (2 kaleng) & proses purging', cost: 280000 },
          { item: 'Filter solar OEM & bleeding pompa solar', cost: 220000 },
          { item: 'Pembersihan intake & katup EGR', cost: 150000 },
          { item: 'Jasa kalibrasi & uji asap', cost: 100000 },
        ],
        variants: {
          matic: {
            name: 'Purging Common Rail, EGR & Scan Diesel Matic',
            price: 890000,
            text: 'Servis bahan bakar diesel modern matic (2KD/2GD/4D56/4N15): purging common rail, bersihkan intake & EGR, ganti filter solar, serta reset nilai injektor via scanner.',
            parts: 'diesel purge, filter solar common rail, pembersih EGR, scanner ECU',
            breakdown: [
              { item: 'Cairan diesel purge & flushing common rail', cost: 300000 },
              { item: 'Filter solar common rail OEM', cost: 250000 },
              { item: 'Pembersihan intake & katup EGR', cost: 180000 },
              { item: 'Scan ECU diesel & reset pilot injection', cost: 160000 },
            ],
          },
        },
      },
      klasik: {
        name: 'Servis Karburator / Bospom (Mobil Tua)',
        price: 420000,
        text: 'Bongkar total karburator (Kijang, Corolla, Katana) atau setel bospom & nozzle Panther lawas: bersihkan spuyer, ganti repair kit, dan setel campuran bahan bakar agar tidak boros.',
        parts: 'repair kit karburator / ring nozzle, selang bensin, filter bensin/solar',
        breakdown: [
          { item: 'Repair kit karburator / seal bospom', cost: 160000 },
          { item: 'Filter bensin/solar baru & cairan cleaner', cost: 90000 },
          { item: 'Jasa overhaul & setel AFR/langsam', cost: 170000 },
        ],
        variants: {
          matic: {
            name: 'Karburator / Injeksi Awal & Vakum Matic Lawas',
            price: 490000,
            text: 'Servis karburator atau injeksi generasi awal pada mobil tua matic, termasuk penyetelan kabel kickdown transmisi dan vakum idle-up.',
            parts: 'repair kit / seal injektor, selang vakum, setel kabel kickdown',
            breakdown: [
              { item: 'Repair kit / seal injektor & selang vakum', cost: 185000 },
              { item: 'Filter bahan bakar & cairan pembersih', cost: 95000 },
              { item: 'Jasa setel AFR & kabel kickdown matic', cost: 210000 },
            ],
          },
        },
      },
    },
  },
  {
    id: 'wydech',
    name: 'Sistem Knalpot',
    price: 500000,
    text: 'Kebocoran dilacak dengan uji asap, lalu dilas rapi bila pipa masih layak pakai. Katalitik konverter hanya diganti setelah cek emisi. Estimasi 1 hari kerja.',
    parts: 'header knalpot, katalitik konverter, tabung tengah, muffler, klem',
    breakdown: [
      { item: 'Uji asap & deteksi kebocoran', cost: 80000 },
      { item: 'Las pipa / ganti fleksibel knalpot', cost: 220000 },
      { item: 'Paking & klem knalpot baru', cost: 75000 },
      { item: 'Jasa pengerjaan knalpot', cost: 125000 },
    ],
    engines: {
      diesel: {
        name: 'Knalpot, Pipa Turbo & Downpipe Diesel',
        price: 680000,
        text: 'Pembersihan kerak karbon downpipe diesel, perbaikan fleksibel knalpot bergetar, cek kebocoran paking turbo manifold, dan peredam getaran.',
        parts: 'fleksibel knalpot diesel, paking turbo, klem V-band, gantungan karet',
        breakdown: [
          { item: 'Fleksibel knalpot stainless diesel', cost: 280000 },
          { item: 'Paking manifold & klem pengikat', cost: 120000 },
          { item: 'Pembersihan downpipe & las rapi', cost: 150000 },
          { item: 'Jasa bongkar pasang', cost: 130000 },
        ],
      },
      klasik: {
        name: 'Las Pipa & Ganti Tabung Knalpot Mobil Tua',
        price: 420000,
        text: 'Perbaikan pipa knalpot keropos pada Kijang, Panther, atau Corolla lawas, ganti gantungan karet putus, dan paking sambungan header agar kabin bebas bau asap.',
        parts: 'pipa sambungan, paking segitiga header, karet gantungan, las',
        breakdown: [
          { item: 'Penggantian pipa keropos & paking header', cost: 190000 },
          { item: 'Karet gantungan & klem baru', cost: 80000 },
          { item: 'Jasa las & stel posisi knalpot', cost: 150000 },
        ],
      },
    },
  },
  {
    id: 'remont',
    name: 'Turun Mesin (Manual)',
    price: 9500000,
    text: 'Mesin manual dibongkar sampai baut terakhir, setiap jurnal dan dinding silinder diukur presisi. Komponen bekas bisa Anda cek saat pengambilan mobil. Estimasi 2–4 minggu.',
    parts: 'piston, ring piston, setang piston, metal duduk/jalan, sil-sil mesin',
    breakdown: [
      { item: 'Piston & ring piston (set 4 silinder)', cost: 2400000 },
      { item: 'Metal duduk, metal jalan & bulan', cost: 950000 },
      { item: 'Packing set full overhaul & sil mesin', cost: 1150000 },
      { item: 'Jasa bubut/korter & rakit mesin manual', cost: 5000000 },
    ],
    variants: {
      matic: {
        name: 'Turun Mesin (Matic)',
        price: 10300000,
        text: 'Overhaul lengkap mesin mobil matic termasuk penggantian seal torque converter, pengecekan flexplate, dan kalibrasi ulang ECU/TCU. Estimasi 2–4 minggu.',
        parts: 'piston, ring piston, metal duduk/jalan, packing set, seal converter matic',
        breakdown: [
          { item: 'Piston & ring piston (set 4 silinder)', cost: 2400000 },
          { item: 'Metal duduk, metal jalan & bulan', cost: 950000 },
          { item: 'Packing set overhaul & seal converter matic', cost: 1450000 },
          { item: 'Jasa bubut, rakit mesin & kalibrasi matic', cost: 5500000 },
        ],
      },
    },
    engines: {
      diesel: {
        name: 'Turun Mesin Diesel (Manual)',
        price: 13500000,
        text: 'Overhaul lengkap mesin diesel manual (Panther, L300, Innova/Fortuner Manual): ganti liner/boring, piston diesel, ring, metal, serta kalibrasi pompa/injektor.',
        parts: 'liner & piston diesel, ring piston, metal set, packing set, kalibrasi',
        breakdown: [
          { item: 'Liner, piston & ring piston diesel (4 silinder)', cost: 4200000 },
          { item: 'Metal duduk, jalan & thrust washer diesel', cost: 1450000 },
          { item: 'Full packing set & seal-seal mesin diesel', cost: 1650000 },
          { item: 'Jasa korter/boring & rakit mesin diesel manual', cost: 6200000 },
        ],
        variants: {
          matic: {
            name: 'Turun Mesin Diesel (Matic)',
            price: 14800000,
            text: 'Overhaul mesin diesel matic (Innova Reborn, Fortuner, Pajero Sport): mencakup seal converter diesel, uji tekanan turbo & common rail, plus kalibrasi TCU.',
            parts: 'liner & piston diesel, metal set, seal converter, tes turbo, kalibrasi TCU',
            breakdown: [
              { item: 'Liner, piston & ring piston diesel (4 silinder)', cost: 4200000 },
              { item: 'Metal set & full packing set diesel', cost: 3100000 },
              { item: 'Seal converter matic & inspeksi turbo', cost: 1100000 },
              { item: 'Jasa korter, rakit & kalibrasi ECU/TCU matic', cost: 6400000 },
            ],
          },
        },
      },
      klasik: {
        name: 'Turun Mesin Mobil Tua (Manual)',
        price: 7500000,
        text: 'Restorasi mesin mobil tua manual (Kijang 5K/7K, Panther 2.3/2.5, Corolla 4A/4K) agar tenaga pulih, bebas ngebul, dan suhu tetap adem saat tanjakan Dieng/Wonosobo.',
        parts: 'piston oversize, ring piston, metal duduk/jalan, packing set, water pump',
        breakdown: [
          { item: 'Piston oversize & ring piston set', cost: 1850000 },
          { item: 'Metal duduk, jalan & bulan', cost: 750000 },
          { item: 'Packing set overhaul & sil kruk as', cost: 900000 },
          { item: 'Jasa korter blok & rakit mesin mobil tua', cost: 4000000 },
        ],
        variants: {
          matic: {
            name: 'Turun Mesin Mobil Tua (Matic)',
            price: 8300000,
            text: 'Overhaul mesin mobil tua transmisi matic (Kijang Krista Matic, Great Corolla Matic, Accord lawas) termasuk ganti seal converter dan setel kabel transmisi.',
            parts: 'piston oversize, metal set, packing set, seal converter, oli ATF',
            breakdown: [
              { item: 'Piston oversize & ring piston set', cost: 1850000 },
              { item: 'Metal set & packing set overhaul', cost: 1650000 },
              { item: 'Seal converter matic & oli ATF', cost: 600000 },
              { item: 'Jasa korter, rakit & setel transmisi matic', cost: 4200000 },
            ],
          },
        },
      },
    },
  },
  {
    id: 'sprzeglo',
    name: 'Kopling & Oli Transmisi Manual',
    price: 2150000,
    text: 'Ganti kampas kopling, dekrup (matahari), drek laher, dan oli transmisi manual GL-4. Kondisi flywheel kami ukur dulu agar biaya tetap hemat. Estimasi 1–2 hari.',
    parts: 'kampas kopling, dekrup, drek laher, flywheel, oli transmisi manual',
    breakdown: [
      { item: 'Kampas kopling & dekrup (set)', cost: 1350000 },
      { item: 'Drek laher (release bearing)', cost: 270000 },
      { item: 'Oli transmisi manual GL-4 (2 liter)', cost: 180000 },
      { item: 'Jasa bongkar pasang & penyetelan', cost: 350000 },
    ],
    variants: {
      matic: {
        name: 'Kuras Oli Matic (ATF/CVT) & Filter',
        price: 1750000,
        text: 'Kuras oli transmisi otomatis (ATF/CVT Flush) dengan mesin khusus hingga tuntas, ganti filter oli matic, bersihkan carter, dan reset adaptasi TCU. Estimasi 2–3 jam.',
        parts: 'oli ATF/CVT 8 liter, filter oli matic, paking carter, seal ring',
        breakdown: [
          { item: 'Oli transmisi ATF / CVT (8 liter)', cost: 960000 },
          { item: 'Filter oli transmisi matic & paking carter', cost: 390000 },
          { item: 'Pembersihan carter & magnet gram', cost: 150000 },
          { item: 'Jasa ATF flushing & scan TCU', cost: 250000 },
        ],
      },
    },
    engines: {
      diesel: {
        name: 'Kopling Heavy-Duty Diesel Manual',
        price: 2950000,
        text: 'Set kopling torsi besar khusus mobil diesel manual (Panther, L300, Innova/Fortuner Manual), cek master kopling atas-bawah, dan ganti oli transmisi + gardan.',
        parts: 'kampas kopling diesel, dekrup heavy-duty, drek laher, oli transmisi & gardan',
        breakdown: [
          { item: 'Kampas kopling & dekrup heavy-duty diesel', cost: 1850000 },
          { item: 'Drek laher & pilot bearing', cost: 350000 },
          { item: 'Oli transmisi & oli gardan diesel', cost: 300000 },
          { item: 'Jasa turun transmisi diesel & penyetelan', cost: 450000 },
        ],
        variants: {
          matic: {
            name: 'Kuras Oli Matic Diesel (ATF WS) & Filter',
            price: 2250000,
            text: 'ATF Flush khusus transmisi otomatis torsi besar diesel (Fortuner, Pajero Sport, Innova Diesel, Panther Matic) memakai oli ATF WS/SP-III bertekanan stabil.',
            parts: 'oli ATF diesel 10 liter, filter matic, paking carter, reset adaptasi TCU',
            breakdown: [
              { item: 'Oli ATF spesifikasi diesel (10 liter)', cost: 1350000 },
              { item: 'Filter oli matic & paking carter', cost: 450000 },
              { item: 'Pembersihan body valve bawah & magnet', cost: 170000 },
              { item: 'Jasa ATF flush & kalibrasi TCU diesel', cost: 280000 },
            ],
          },
        },
      },
      klasik: {
        name: 'Kopling & Oli Gardan Mobil Tua (Manual)',
        price: 1650000,
        text: 'Ganti kampas kopling, dekrup, master kopling/kabel, serta oli transmisi dan gardan untuk Kijang, Panther, atau Corolla lawas agar tanjakan kembali kuat.',
        parts: 'kampas kopling, dekrup, drek laher, oli transmisi & gardan SAE 90',
        breakdown: [
          { item: 'Kampas kopling & dekrup mobil tua', cost: 950000 },
          { item: 'Drek laher & cek master/kabel kopling', cost: 220000 },
          { item: 'Oli transmisi & oli gardan SAE 90', cost: 180000 },
          { item: 'Jasa bongkar pasang & penyetelan', cost: 300000 },
        ],
        variants: {
          matic: {
            name: 'Kuras Oli Matic & Vakum Transmisi Lawas',
            price: 1350000,
            text: 'Perawatan matic konvensional mobil tua (Dexron II/III): kuras oli ATF, bersihkan saringan kawat carter, cek kabel throttle valve, dan vakum modulator.',
            parts: 'oli ATF Dexron III 7 liter, paking carter, pembersih filter kawat',
            breakdown: [
              { item: 'Oli ATF Dexron III (7 liter)', cost: 630000 },
              { item: 'Paking carter & pembersihan saringan kawat', cost: 270000 },
              { item: 'Setel kabel kickdown & cek seal as roda', cost: 170000 },
              { item: 'Jasa kuras ATF & uji jalan', cost: 280000 },
            ],
          },
        },
      },
    },
  },
  {
    id: 'olej',
    name: 'Servis Berkala & Oli Mesin Manual',
    price: 450000,
    text: 'Oli mesin sesuai spesifikasi pabrikan, filter oli, filter udara, filter kabin AC, plus cek kabel gas dan free-play kopling manual. Estimasi 1 jam, bisa langsung datang.',
    parts: 'oli mesin 4L, filter oli, filter udara, filter kabin, ring baut',
    breakdown: [
      { item: 'Oli mesin 10W-40 / 5W-30 (4 liter)', cost: 260000 },
      { item: 'Filter oli & ring baut pembuangan', cost: 55000 },
      { item: 'Filter udara & cek celah kopling manual', cost: 65000 },
      { item: 'Jasa servis berkala & inspeksi', cost: 70000 },
    ],
    variants: {
      matic: {
        name: 'Servis Berkala & Oli Mesin Matic',
        price: 560000,
        text: 'Oli mesin full synthetic (0W-20 / 5W-30), filter oli, filter udara, cek kondisi oli ATF/CVT, serta scan ECU/TCU untuk memastikan perpindahan gigi mulus. Estimasi 1,5 jam.',
        parts: 'oli full synthetic 4L, filter oli, filter udara, filter kabin, scan ECU/TCU',
        breakdown: [
          { item: 'Oli mesin full synthetic 0W-20/5W-30 (4L)', cost: 340000 },
          { item: 'Filter oli & ring baut pembuangan', cost: 55000 },
          { item: 'Filter udara & cek level oli ATF/CVT', cost: 75000 },
          { item: 'Jasa servis berkala & scan ECU/TCU', cost: 90000 },
        ],
      },
    },
    engines: {
      diesel: {
        name: 'Ganti Oli Diesel & Filter Solar (Manual)',
        price: 890000,
        text: 'Oli mesin diesel khusus (CI-4 / CJ-4, kapasitas 6–7 liter), filter oli diesel, filter solar, kuras water separator, dan cek kopling manual. Estimasi 1 jam.',
        parts: 'oli diesel 7 liter, filter oli diesel, filter solar, kuras water sedimenter',
        breakdown: [
          { item: 'Oli mesin diesel 15W-40 / 10W-30 (7 liter)', cost: 520000 },
          { item: 'Filter oli diesel & ring baut', cost: 110000 },
          { item: 'Filter solar & kuras water sedimenter', cost: 160000 },
          { item: 'Jasa ganti oli & inspeksi kolong', cost: 100000 },
        ],
        variants: {
          matic: {
            name: 'Ganti Oli Diesel Synthetic & Cek ATF (Matic)',
            price: 1050000,
            text: 'Oli diesel full synthetic (5W-30 / 5W-40, 7 liter), filter oli, filter solar common rail, cek kualitas oli ATF matic, dan scan ECU diesel. Estimasi 1,5 jam.',
            parts: 'oli diesel synthetic 7L, filter oli, filter solar, cek ATF, scan ECU',
            breakdown: [
              { item: 'Oli diesel full synthetic 5W-30 (7 liter)', cost: 650000 },
              { item: 'Filter oli diesel OEM', cost: 120000 },
              { item: 'Filter solar & cek dipstick/level ATF', cost: 160000 },
              { item: 'Jasa servis diesel matic & scan ECU', cost: 120000 },
            ],
          },
        },
      },
      klasik: {
        name: 'Ganti Oli Mesin Tua & Setel Klep (Manual)',
        price: 430000,
        text: 'Oli kental khusus mobil tua (20W-50 / 15W-40), filter oli, filter bensin/solar, serta setel ulang celah klep (valve clearance) untuk Kijang, Panther, dan Corolla lawas.',
        parts: 'oli SAE 20W-50 / 15W-40 (4L), filter oli, paking tutup klep, setel klep',
        breakdown: [
          { item: 'Oli mesin khusus mobil tua 20W-50 / 15W-40 (4L)', cost: 220000 },
          { item: 'Filter oli & filter bensin/solar', cost: 75000 },
          { item: 'Paking tutup klep & setel celah klep', cost: 65000 },
          { item: 'Jasa ganti oli & inspeksi mesin tua', cost: 70000 },
        ],
        variants: {
          matic: {
            name: 'Ganti Oli Mesin Tua & Cek ATF (Matic)',
            price: 510000,
            text: 'Ganti oli mesin 15W-40, filter oli, setel klep, cek kebocoran seal carter/transmisi, serta periksa warna & level oli matic pada mobil tua transmisi otomatis.',
            parts: 'oli 15W-40 (4L), filter oli, setel klep, top-up & cek oli ATF',
            breakdown: [
              { item: 'Oli mesin 15W-40 API SL/CF (4 liter)', cost: 240000 },
              { item: 'Filter oli & ring baut pembuangan', cost: 60000 },
              { item: 'Setel klep & pengecekan level oli ATF', cost: 110000 },
              { item: 'Jasa servis & cek rembesan seal tua', cost: 100000 },
            ],
          },
        },
      },
    },
  },
];

export function resolveService(svc, trans = 'manual', engine = 'bensin') {
  let out = { ...svc };
  if (engine === 'bensin') {
    if (svc.variants?.[trans]) out = { ...out, ...svc.variants[trans] };
    return out;
  }
  const eng = svc.engines?.[engine];
  if (eng) {
    out = { ...out, ...eng };
    if (eng.variants?.[trans]) out = { ...out, ...eng.variants[trans] };
  }
  return out;
}

export const FAULTS = [
  {
    id: 'stukanie',
    name: 'Mesin tek-tek saat dingin',
    kind: 'knock',
    level: 'warn',
    verdict: 'Umumnya celah klep renggang (sering pada Kijang/Panther) atau lifter hidrolik mulai lemah. Masih bisa dibawa ke bengkel, tapi jangan ditunda karena bunyinya makin keras.',
    tag: 'Hati-hati',
  },
  {
    id: 'pisk',
    name: 'Decit fan belt saat starter',
    kind: 'squeal',
    level: 'ok',
    verdict: 'Tali kipas (V-belt) aus atau tensioner mengendur. Jarak dekat masih aman, namun jika putus pengisian aki dan power steering bisa mati.',
    tag: 'Masih aman',
  },
  {
    id: 'zgrzyt',
    name: 'Bunyi gerinda saat mengerem',
    kind: 'grind',
    level: 'stop',
    verdict: 'Kampas rem habis hingga besi menggesek piringan cakram. Jangan dipaksa jalan—hubungi kami agar aman, ini menyangkut sistem rem.',
    tag: 'Jangan jalan',
  },
  {
    id: 'buczenie',
    name: 'Dengung membesar saat ngebut',
    kind: 'hum',
    level: 'warn',
    verdict: 'Ciri khas laher (bearing) roda mulai aus. Masih kuat beberapa ratus kilometer pelan, tapi berisiko saat menikung dan beban penuh.',
    tag: 'Hati-hati',
  },
  {
    id: 'syk',
    name: 'Desis uap dari kap mesin',
    kind: 'hiss',
    level: 'warn',
    verdict: 'Kebocoran selang radiator atau vakum. Jika jarum suhu mesin mulai naik, segera menepi dan matikan mesin.',
    tag: 'Hati-hati',
  },
  {
    id: 'terkot',
    name: 'Gemetar & bunyi saat angkatan',
    kind: 'rattle',
    level: 'ok',
    verdict: 'Biasanya kampas kopling (manual) atau mounting/torque converter (matic) mulai aus. Kami ukur jarak mainnya agar jelas kapan harus diganti.',
    tag: 'Masih aman',
  },
];

// Wear items: interval in km after which the item is fully worn, cost to replace in IDR.
export const WEAR = [
  { id: 'olej', name: 'Oli mesin', limit: 10000, cost: 380000, note: 'Mengental dan daya lumas turun.' },
  { id: 'klocki', name: 'Kampas rem', limit: 30000, cost: 650000, note: 'Habis hingga besi menggesek cakram.' },
  { id: 'swiece', name: 'Busi / Glow plug', limit: 40000, cost: 250000, note: 'Pengapian melemah, tarikan tersendat.' },
  { id: 'pasek', name: 'Timing belt / rantai', limit: 60000, cost: 1450000, note: 'Jika putus bisa berujung turun mesin.' },
];

export const HOURS = {
  tz: 'Asia/Jakarta',
  weekday: { from: '8:00', to: '17:00' },
  saturday: { from: '8:00', to: '13:00' },
};

export const fmtRp = (n) => 'Rp\u00a0' + new Intl.NumberFormat('id-ID').format(n);
export const fmtZl = fmtRp;
