const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const User = require('../models/User');
const Event = require('../models/Event');
const Booth = require('../models/Booth');
const Product = require('../models/Product');
const Order = require('../models/Order');
const VendorApplication = require('../models/VendorApplication');
const PlatformConfig = require('../models/PlatformConfig');

const ORGANIZER_SEED = [
  {
    name: 'Ananya Chatterjee',
    email: 'ananya.events@popandpick.in',
    phone: '9830145210',
    bio: 'Founder, Calcutta Curated Collective — Salt Lake & Park Street cultural curator.',
    razorpayAccountId: 'acc_org_calcutta_01',
    avatarUrl: '/images/hero-karan-aujla.jpg',
  },
  {
    name: 'Rohan Sen',
    email: 'rohan.live@popandpick.in',
    phone: '9831278940',
    bio: 'Director, Hooghly Riverfront Experiences — Prinsep Ghat & New Town festival producer.',
    razorpayAccountId: 'acc_org_hooghly_02',
    avatarUrl: '/images/event-nh7-pune.jpg',
  },
  {
    name: 'Meera Basu',
    email: 'meera.craft@popandpick.in',
    phone: '9007456123',
    bio: 'Curator, Bengal Heritage & Indie Guild — South Kolkata & Alipore craft organizer.',
    razorpayAccountId: 'acc_org_bengal_03',
    avatarUrl: '/images/event-indie-flea.jpg',
  },
];

const VENDOR_SEED = [
  {
    key: 'terretti',
    name: 'Terretti Bazaar Street Kitchen',
    email: 'terretti@popandpick.in',
    phone: '9830411201',
    bio: 'Tangra & Tiretti Bazaar heritage bao, hand-folded sui mai, and smoky chilli bowls.',
    razorpayAccountId: 'acc_ven_terretti_01',
    bannerImage: '/images/booth-taco-cartel.jpg',
    category: 'Tangra & Tiretti Street Kitchen',
    avgPrepMinutes: 4,
    description:
      'Early-morning Tiretti Bazaar dumplings, steamed pork & paneer bao, and wok-tossed Tangra chilli bowls.',
    products: [
      {
        name: 'Tiretti Steamed Bao Duo',
        description: 'Fluffy lotus-leaf bao stuffed with braised chilli pork or crispy sesame paneer.',
        price: 260,
        stockCount: 45,
        category: 'Street Kitchen',
        imageUrl: '/images/menu-classic-smash.jpg',
      },
      {
        name: 'Hand-Folded Chicken Sui Mai (6 pcs)',
        description: 'Open-topped heritage steamed dumplings with roasted garlic chilli oil.',
        price: 220,
        stockCount: 50,
        category: 'Dimsum',
        imageUrl: '/images/menu-periperi-crunch.jpg',
      },
      {
        name: 'Tangra Chilli Paneer Bowl',
        description: 'Wok-tossed cottage cheese with scallions, bell peppers, and jasmine rice.',
        price: 290,
        stockCount: 35,
        category: 'Bowls',
        imageUrl: '/images/menu-paneer-smash.jpg',
      },
    ],
  },
  {
    key: 'nolengur',
    name: 'Nolen Gur & Co. Artisanal Gelato',
    email: 'nolengur@popandpick.in',
    phone: '9831522302',
    bio: 'Small-batch Kolkata winter gelato churned with Joynagar nolen gur and Darjeeling tea.',
    razorpayAccountId: 'acc_ven_nolengur_02',
    bannerImage: '/images/booth-mochi-gelato.jpg',
    category: 'Artisanal Gelato & Winter Sweets',
    avgPrepMinutes: 2,
    description:
      'Small-batch Bengal winter scoops featuring Joynagar date-palm jaggery, First Flush Darjeeling, and Gondhoraj sorbet.',
    products: [
      {
        name: 'Winter Nolen Gur Gelato Cup',
        description: 'Slow-churned Joynagar liquid date-palm jaggery gelato topped with toasted pistachios.',
        price: 195,
        stockCount: 60,
        category: 'Gelato',
        imageUrl: '/images/menu-brookie-cup.jpg',
      },
      {
        name: 'Darjeeling First Flush Tea Scoop',
        description: 'Delicate muscatel black-tea infused cream gelato served in a crisp waffle cup.',
        price: 210,
        stockCount: 40,
        category: 'Gelato',
        imageUrl: '/images/booth-mochi-gelato.jpg',
      },
      {
        name: 'Gondhoraj Lemon Sorbet',
        description: 'Zesty aromatic Bengal lime dairy-free sorbet with candied zest.',
        price: 165,
        stockCount: 45,
        category: 'Sorbet',
        imageUrl: '/images/menu-kokum-cooler.jpg',
      },
    ],
  },
  {
    key: 'kumartuli',
    name: 'Kumartuli Clay & Terracotta Studio',
    email: 'kumartuli@popandpick.in',
    phone: '9836633403',
    bio: 'Studio pottery, Bankura terracotta lamps, and hand-cast Dokra brass jewelry.',
    razorpayAccountId: 'acc_ven_kumartuli_03',
    bannerImage: '/images/booth-kala-ghoda.jpg',
    category: 'Terracotta, Dokra & Studio Craft',
    avgPrepMinutes: 1,
    description:
      'Handcrafted Dokra brass pieces, terracotta diyas & lamps, and hand-painted Kolkata tram coasters.',
    products: [
      {
        name: 'Dokra Brass Crescent Necklace',
        description: 'Lost-wax cast tribal brass statement piece handcrafted by Bankura artisans.',
        price: 680,
        stockCount: 18,
        category: 'Jewelry',
        imageUrl: '/images/booth-kala-ghoda.jpg',
      },
      {
        name: 'Carved Terracotta Table Lamp',
        description: 'Kiln-fired Kumartuli clay lantern with intricate geometric light cutouts.',
        price: 540,
        stockCount: 15,
        category: 'Home Craft',
        imageUrl: '/images/event-indie-flea.jpg',
      },
      {
        name: 'Hand-Painted Tram Coaster Set (4)',
        description: 'Terracotta coasters sealed in matte glaze featuring vintage Calcutta motifs.',
        price: 320,
        stockCount: 30,
        category: 'Decor',
        imageUrl: '/images/booth-kala-ghoda.jpg',
      },
    ],
  },
  {
    key: 'sienna',
    name: 'Sienna & Shantiniketan Kantha Looms',
    email: 'sienna@popandpick.in',
    phone: '9007744504',
    bio: 'Contemporary Shantiniketan handloom stoles, kantha totes, and indigo block prints.',
    razorpayAccountId: 'acc_ven_sienna_04',
    bannerImage: '/images/booth-tour-merch.jpg',
    category: 'Handloom Apparel & Kantha',
    avgPrepMinutes: 1,
    description:
      'Slow-woven Bengal cotton stoles, reversible Kantha tote bags, and natural indigo block-printed shirts.',
    products: [
      {
        name: 'Shantiniketan Kantha Stitch Tote',
        description: 'Heavy organic cotton carryall hand-embroidered with traditional running stitch.',
        price: 890,
        stockCount: 22,
        category: 'Bags',
        imageUrl: '/images/booth-tour-merch.jpg',
      },
      {
        name: 'Natural Indigo Block-Print Shirt',
        description: 'Breathable Jamdani-accented camp collar shirt dyed in natural indigo.',
        price: 1650,
        stockCount: 16,
        category: 'Apparel',
        imageUrl: '/images/booth-tour-merch.jpg',
      },
      {
        name: 'Tussar & Cotton Winter Stole',
        description: 'Handspun Phulia weave winter wrap with subtle zari border.',
        price: 1150,
        stockCount: 20,
        category: 'Textiles',
        imageUrl: '/images/booth-kala-ghoda.jpg',
      },
    ],
  },
  {
    key: 'eighthday',
    name: '8th Day Specialty Coffee & Bakes',
    email: 'eighthday@popandpick.in',
    phone: '9830855605',
    bio: 'Kalimpong single-origin pour-overs, cold brew bottles, and warm cinnamon rolls.',
    razorpayAccountId: 'acc_ven_eighthday_05',
    bannerImage: '/images/booth-subko-brew.jpg',
    category: 'Specialty Coffee & Bakery',
    avgPrepMinutes: 2,
    description:
      'Freshly roasted Kalimpong & Chikmagalur pour-overs, bottled cold brew, and warm brown-butter cinnamon rolls.',
    products: [
      {
        name: 'Kalimpong Single-Origin Pour Over',
        description: 'Hand-brewed V60 filter coffee with floral bergamot and cocoa notes.',
        price: 230,
        stockCount: 40,
        category: 'Coffee',
        imageUrl: '/images/booth-subko-brew.jpg',
      },
      {
        name: 'Warm Spiced Cinnamon Roll',
        description: 'Brioche swirl glazed with Madagascar vanilla bean cream cheese icing.',
        price: 190,
        stockCount: 30,
        category: 'Bakery',
        imageUrl: '/images/menu-brookie-cup.jpg',
      },
      {
        name: '18-Hour Cold Brew Bottle (250ml)',
        description: 'Velvety ready-to-drink cold brew steeped in small batches.',
        price: 250,
        stockCount: 36,
        category: 'Coffee',
        imageUrl: '/images/booth-subko-brew.jpg',
      },
    ],
  },
  {
    key: 'bohohooghly',
    name: 'Boho Hooghly Vinyl & Indie Zines',
    email: 'bohohooghly@popandpick.in',
    phone: '8910966706',
    bio: 'Bengali rock vinyl pressings, Calcutta street photography prints, and indie zines.',
    razorpayAccountId: 'acc_ven_boho_06',
    bannerImage: '/images/event-indie-flea.jpg',
    category: 'Vinyl, Art Prints & Zines',
    avgPrepMinutes: 1,
    description:
      'Collector Bengali rock & jazz LP pressings, archival Calcutta film prints, and independent poetry zines.',
    products: [
      {
        name: 'Calcutta Nocturnes Photo Print (A3)',
        description: 'Archival matte giclée print of North Kolkata yellow cabs in winter fog.',
        price: 490,
        stockCount: 25,
        category: 'Art Prints',
        imageUrl: '/images/event-indie-flea.jpg',
      },
      {
        name: 'Bangla Rock Classics Vinyl LP',
        description: '180g remastered collector vinyl edition celebrating Kolkata indie bands.',
        price: 1499,
        stockCount: 12,
        category: 'Vinyl',
        imageUrl: '/images/booth-tour-merch.jpg',
      },
      {
        name: 'Hooghly Riverfront Indie Zine Issue #7',
        description: 'Risograph-printed 48-page illustrated anthology of Kolkata street stories.',
        price: 220,
        stockCount: 40,
        category: 'Zines',
        imageUrl: '/images/booth-kala-ghoda.jpg',
      },
    ],
  },
  {
    key: 'kathikabab',
    name: 'Kathi & Kabab Co. by Park Street Grill',
    email: 'kathikabab@popandpick.in',
    phone: '9831077807',
    bio: 'Charcoal-grilled mutton kakori, chicken reshmi rolls, and smoky tamarind phuchka.',
    razorpayAccountId: 'acc_ven_kathi_07',
    bannerImage: '/images/booth-bombay-smash.jpg',
    category: 'Charcoal Kababs & Rolls',
    avgPrepMinutes: 4,
    description:
      'Flaky egg-laced parathas wrapped around charcoal-seared reshmi & kakori skewers plus smoky phuchka platters.',
    products: [
      {
        name: 'Double Chicken Reshmi Kathi Roll',
        description: 'Charcoal-kissed malai chicken wrapped in crispy egg paratha with pickled onions.',
        price: 280,
        stockCount: 55,
        category: 'Rolls',
        imageUrl: '/images/booth-bombay-smash.jpg',
      },
      {
        name: 'Mutton Kakori Skewer Plate',
        description: 'Melt-in-the-mouth Lucknowi spiced lamb skewers with mint-coriander chutney.',
        price: 380,
        stockCount: 32,
        category: 'Kababs',
        imageUrl: '/images/menu-classic-smash.jpg',
      },
      {
        name: 'Smoky Tamarind Phuchka Platter (8 pcs)',
        description: 'Crisp semolina puris with spiced potato mash and charcoal-infused tamarind water.',
        price: 150,
        stockCount: 65,
        category: 'Chaat',
        imageUrl: '/images/menu-truffle-fries.jpg',
      },
    ],
  },
  {
    key: 'sundarbans',
    name: 'Sundarbans Wild Honey & Organic Tea',
    email: 'sundarbans@popandpick.in',
    phone: '9874188908',
    bio: 'Single-harvest Sundarbans mangrove honey jars and Makaibari silver needle loose tea.',
    razorpayAccountId: 'acc_ven_sundarbans_08',
    bannerImage: '/images/event-kolkata-food.jpg',
    category: 'Wild Honey & Estate Teas',
    avgPrepMinutes: 1,
    description:
      'Ethically harvested raw Sundarbans mangrove honey, organic Makaibari white tea tins, and spiced masala chai.',
    products: [
      {
        name: 'Raw Sundarbans Mangrove Honey (350g)',
        description: 'Unfiltered wildflower honey harvested by traditional forest honey collectors.',
        price: 460,
        stockCount: 30,
        category: 'Pantry',
        imageUrl: '/images/event-kolkata-food.jpg',
      },
      {
        name: 'Makaibari Silver Needle White Tea Tin',
        description: 'Hand-plucked spring buds from Kurseong with delicate honeyed aroma.',
        price: 620,
        stockCount: 24,
        category: 'Tea',
        imageUrl: '/images/booth-subko-brew.jpg',
      },
      {
        name: 'Kolkata Cardamom Kulhad Chai',
        description: 'Slow-simmered Assam CTC brewed with green cardamom and ginger in earthen clay.',
        price: 90,
        stockCount: 80,
        category: 'Drinks',
        imageUrl: '/images/menu-kokum-cooler.jpg',
      },
    ],
  },
];

const ATTENDEE_SEED = [
  {
    name: 'Arjun Mukherjee',
    email: 'arjun.mukherjee@popandpick.in',
    phone: '9830211101',
    neighborhood: 'Ballygunge',
    street: '42B Ballygunge Circular Road',
    pinCode: '700019',
  },
  {
    name: 'Sneha Roy',
    email: 'sneha.roy@popandpick.in',
    phone: '9831322202',
    neighborhood: 'Salt Lake Sector V',
    street: 'Block EP & GP, Sector V, Bidhannagar',
    pinCode: '700091',
  },
  {
    name: 'Debanjan Das',
    email: 'debanjan.das@popandpick.in',
    phone: '9007433303',
    neighborhood: 'New Town',
    street: 'Action Area II, Street 185, New Town',
    pinCode: '700156',
  },
  {
    name: 'Priyanka Ghosh',
    email: 'priyanka.ghosh@popandpick.in',
    phone: '9874544404',
    neighborhood: 'Behala',
    street: '19 Diamond Harbour Road, Behala Chowrasta',
    pinCode: '700034',
  },
  {
    name: 'Subhojit Banerjee',
    email: 'subhojit.banerjee@popandpick.in',
    phone: '9836655505',
    neighborhood: 'Jadavpur',
    street: '104 Raja S.C. Mullick Road, Jadavpur',
    pinCode: '700032',
  },
  {
    name: 'Rituparna Saha',
    email: 'rituparna.saha@popandpick.in',
    phone: '8910766606',
    neighborhood: 'Lake Town',
    street: 'Block A, VIP Road, Lake Town',
    pinCode: '700089',
  },
  {
    name: 'Ayan Chakraborty',
    email: 'ayan.chakraborty@popandpick.in',
    phone: '9830877707',
    neighborhood: 'Park Circus',
    street: '17 Syed Amir Ali Avenue, Park Circus',
    pinCode: '700017',
  },
  {
    name: 'Tania Bose',
    email: 'tania.bose@popandpick.in',
    phone: '9831988808',
    neighborhood: 'Alipore',
    street: '8 Judges Court Road, Alipore',
    pinCode: '700027',
  },
  {
    name: 'Sourav Sen',
    email: 'sourav.fan@popandpick.in',
    phone: '9007199909',
    neighborhood: 'Jodhpur Park',
    street: '55 Jodhpur Park South',
    pinCode: '700068',
  },
  {
    name: 'Nandini Mitra',
    email: 'nandini.mitra@popandpick.in',
    phone: '9874210010',
    neighborhood: 'Gariahat',
    street: '28 Rashbehari Avenue, Gariahat',
    pinCode: '700029',
  },
];

async function upsertUser({ name, email, phone, passwordHash, role, bio, razorpayAccountId, avatarUrl, addresses }) {
  return User.findOneAndUpdate(
    { email: email.toLowerCase() },
    {
      $set: {
        name,
        email: email.toLowerCase(),
        phone,
        passwordHash,
        role,
        isVerified: true,
        verificationStatus: 'verified',
        ...(bio ? { bio } : {}),
        ...(razorpayAccountId ? { razorpayAccountId } : {}),
        ...(avatarUrl ? { avatarUrl } : {}),
        ...(addresses ? { addresses } : {}),
      },
    },
    { upsert: true, new: true }
  );
}

async function seedKolkataCatalog({ resetCatalog = false } = {}) {
  console.log('[Seed] Initializing POP & PICK Kolkata catalog in MongoDB...');

  const seedPassword =
    String(process.env.SEED_DEFAULT_PASSWORD || '').trim() ||
    crypto.randomBytes(16).toString('hex');
  const defaultPassHash = await bcrypt.hash(seedPassword, 10);

  if (resetCatalog) {
    await Promise.all([
      Order.deleteMany({}),
      VendorApplication.deleteMany({}),
      Product.deleteMany({}),
      Booth.deleteMany({}),
      Event.deleteMany({}),
    ]);
  }

  const organizers = [];
  for (const org of ORGANIZER_SEED) {
    organizers.push(await upsertUser({ ...org, passwordHash: defaultPassHash, role: 'organizer' }));
  }
  const [ananyaOrg, rohanOrg, meeraOrg] = organizers;

  const vendorUsersByKey = {};
  for (const ven of VENDOR_SEED) {
    vendorUsersByKey[ven.key] = await upsertUser({
      name: ven.name,
      email: ven.email,
      phone: ven.phone,
      passwordHash: defaultPassHash,
      role: 'vendor',
      bio: ven.bio,
      razorpayAccountId: ven.razorpayAccountId,
      avatarUrl: ven.bannerImage,
    });
  }

  const attendees = [];
  for (const att of ATTENDEE_SEED) {
    attendees.push(
      await upsertUser({
        name: att.name,
        email: att.email,
        phone: att.phone,
        passwordHash: defaultPassHash,
        role: 'attendee',
        bio: `${att.neighborhood}, Kolkata • Live pop-up explorer`,
        addresses: [
          {
            fullName: att.name,
            phone: att.phone,
            streetAddress: att.street,
            landmark: att.neighborhood,
            city: 'Kolkata',
            state: 'West Bengal',
            pinCode: att.pinCode,
            addressType: 'Home',
            isDefault: true,
          },
        ],
      })
    );
  }

  const now = Date.now();
  const liveEndEvening = new Date('2026-12-12T23:30:00+05:30');
  const liveStartAfternoon = new Date('2026-12-12T14:00:00+05:30');
  const liveStartEvening = new Date('2026-12-12T16:30:00+05:30');

  const eventBlueprints = [
    // ── 1. CONCERTS (3 Events: 2 LIVE NOW, 1 UPCOMING) ──────────────────────────────────
    {
      slug: 'park-street-winter-indie-night',
      title: 'Park Street Winter Indie & Folk-Rock Night',
      description:
        'Kolkata’s signature December music & street-kitchen carnival at Allen Park featuring Bengali folk-rock headliners, Tiretti bao counters, artisanal gelato, and express QR pickup.',
      category: 'Concerts',
      categoryLabel: 'Concerts',
      bannerImage: '/images/event-kolkata-food.jpg',
      heroImage: '/images/event-kolkata-food.jpg',
      trailerUrl: 'https://www.youtube.com/watch?v=_rgljeIJgtw',
      promoVideoUrl: 'https://www.youtube.com/watch?v=_rgljeIJgtw',
      organizerId: ananyaOrg._id,
      venueName: 'Allen Park, Park Street, Kolkata',
      shortVenue: 'Allen Park, Park Street',
      city: 'Kolkata',
      location: { type: 'Point', coordinates: [88.3526, 22.5535] },
      coordinatesText: '22.5535° N, 88.3526° E',
      pinX: 46,
      pinY: 48,
      startTime: new Date('2026-12-12T17:00:00+05:30'),
      endTime: liveEndEvening,
      dateLabel: 'Sat, 12 Dec 2026',
      timeWindow: '5:00 PM – 11:30 PM',
      avgWait: '3–4 mins',
      featured: true,
      status: 'live',
      autoCloseEnabled: true,
      onsiteQrEnabled: true,
      performers: [
        {
          name: 'Fakira',
          stageRole: 'Bengali Folk-Rock Collective',
          genre: 'Folk Rock • Baul Fusion',
          credentials: '15+ Years on Kolkata Festival Stages • Modern Baul Collective',
          bio: 'Contemporary Bengali folk-rock band blending rural Baul mysticism with driving electric guitars and percussion.',
          photoUrl: '/images/hero-karan-aujla.jpg',
          setTime: '9:00 PM – 10:45 PM',
          videoUrl: 'https://www.youtube.com/watch?v=BRo3gwIvj60',
          isVerified: true,
          socials: {
            instagram: 'https://www.instagram.com/fakiramusic/',
            spotify: 'https://open.spotify.com/',
            youtube: 'https://www.youtube.com/watch?v=BRo3gwIvj60',
          },
        },
        {
          name: 'Tajdar Junaid',
          stageRole: 'Live Acoustic & Sarangi Set',
          genre: 'Indie Acoustic • Instrumental',
          credentials: 'Calcutta Composer • Featured on NPR & BBC Asian Network',
          bio: 'Kolkata multi-instrumentalist weaving sarangi, acoustic guitar, and cinematic soundscapes under Park Street lights.',
          photoUrl: '/images/event-nh7-pune.jpg',
          setTime: '7:30 PM – 8:45 PM',
          videoUrl: 'https://www.youtube.com/watch?v=_rgljeIJgtw',
          isVerified: true,
          socials: {
            instagram: 'https://www.instagram.com/tajdarjunaid/',
            spotify: 'https://open.spotify.com/',
            youtube: 'https://www.youtube.com/watch?v=_rgljeIJgtw',
          },
        },
        {
          name: 'DJ Rudra',
          stageRole: 'Calcutta Nu-Disco Vinyl Set',
          genre: 'Nu-Disco • Vinyl Electronica',
          credentials: 'Park Street selector • All-Vinyl Session',
          bio: 'Warm analog grooves and retro synth cuts opening the winter carnival main stage.',
          photoUrl: '/images/event-indie-flea.jpg',
          setTime: '5:30 PM – 7:00 PM',
          videoUrl: 'https://www.youtube.com/watch?v=kp_0GThdZDQ',
          isVerified: true,
          socials: {
            instagram: 'https://www.instagram.com/',
            spotify: 'https://open.spotify.com/',
            youtube: 'https://www.youtube.com/watch?v=kp_0GThdZDQ',
          },
        },
      ],
      booths: [
        { vendorKey: 'kathikabab', stallCode: 'A-01', zone: 'A' },
        { vendorKey: 'terretti', stallCode: 'B-04', zone: 'B' },
        { vendorKey: 'nolengur', stallCode: 'B-08', zone: 'B' },
        { vendorKey: 'eighthday', stallCode: 'C-02', zone: 'C' },
      ],
    },
    {
      slug: 'salt-lake-bangla-rock-fest',
      title: 'Salt Lake Amphitheatre Bangla Rock & Acoustic Fest',
      description:
        'Open-air Salt Lake live rock & folk concert pairing electric Bangla rock legends with kulhad chai, specialty pour-over coffee, and Kolkata vinyl stalls.',
      category: 'Concerts',
      categoryLabel: 'Concerts',
      bannerImage: '/images/event-nh7-pune.jpg',
      heroImage: '/images/event-nh7-pune.jpg',
      trailerUrl: 'https://www.youtube.com/watch?v=BRo3gwIvj60',
      promoVideoUrl: 'https://www.youtube.com/watch?v=BRo3gwIvj60',
      organizerId: ananyaOrg._id,
      venueName: 'Central Park Amphitheatre, Bidhannagar, Kolkata',
      shortVenue: 'Bidhannagar, Kolkata',
      city: 'Kolkata',
      location: { type: 'Point', coordinates: [88.4143, 22.5867] },
      coordinatesText: '22.5867° N, 88.4143° E',
      pinX: 64,
      pinY: 42,
      startTime: liveStartEvening,
      endTime: new Date('2026-12-12T23:00:00+05:30'),
      dateLabel: 'Sat, 12 Dec 2026',
      timeWindow: '4:30 PM – 11:00 PM',
      avgWait: '3 mins',
      featured: false,
      status: 'live',
      autoCloseEnabled: true,
      onsiteQrEnabled: true,
      performers: [
        {
          name: 'Cactus (Live Band Set)',
          stageRole: 'Bangla Rock Headliner',
          genre: 'Bangla Rock',
          credentials: 'Pioneers of Bangla Rock Since 1992',
          bio: 'High-energy full band set performing iconic Calcutta rock anthems.',
          photoUrl: '/images/hero-karan-aujla.jpg',
          setTime: '8:30 PM – 10:30 PM',
          videoUrl: 'https://www.youtube.com/watch?v=BRo3gwIvj60',
          isVerified: true,
          socials: {
            instagram: 'https://www.instagram.com/',
            spotify: 'https://open.spotify.com/',
            youtube: 'https://www.youtube.com/watch?v=BRo3gwIvj60',
          },
        },
        {
          name: 'Bhoomi',
          stageRole: 'Bengali Urban Folk',
          genre: 'Urban Folk',
          credentials: '25+ Years of Live Bengal Folk',
          bio: 'Beloved acoustic anthems and audience sing-alongs under winter lights.',
          photoUrl: '/images/event-nh7-pune.jpg',
          setTime: '6:30 PM – 8:00 PM',
          videoUrl: 'https://www.youtube.com/watch?v=RXFXgK7B8SY',
          isVerified: true,
          socials: {
            instagram: 'https://www.instagram.com/',
            spotify: 'https://open.spotify.com/',
            youtube: 'https://www.youtube.com/watch?v=RXFXgK7B8SY',
          },
        },
      ],
      booths: [
        { vendorKey: 'eighthday', stallCode: 'A-02', zone: 'A' },
        { vendorKey: 'bohohooghly', stallCode: 'C-01', zone: 'C' },
        { vendorKey: 'sundarbans', stallCode: 'A-05', zone: 'A' },
      ],
    },
    {
      slug: 'nazrul-mancha-unplugged-evening',
      title: 'Nazrul Mancha Unplugged Evening',
      description:
        'Year-end acoustic & dream-pop showcase at South Kolkata’s iconic Nazrul Mancha amphitheatre with artisan desserts and craft brews.',
      category: 'Concerts',
      categoryLabel: 'Concerts',
      bannerImage: '/images/hero-karan-aujla.jpg',
      heroImage: '/images/hero-karan-aujla.jpg',
      trailerUrl: 'https://www.youtube.com/watch?v=kp_0GThdZDQ',
      promoVideoUrl: 'https://www.youtube.com/watch?v=kp_0GThdZDQ',
      organizerId: meeraOrg._id,
      venueName: 'Nazrul Mancha, Southern Avenue, Kolkata',
      shortVenue: 'Southern Avenue, Kolkata',
      city: 'Kolkata',
      location: { type: 'Point', coordinates: [88.3639, 22.5134] },
      coordinatesText: '22.5134° N, 88.3639° E',
      pinX: 52,
      pinY: 70,
      startTime: new Date('2026-12-27T18:00:00+05:30'),
      endTime: new Date('2026-12-27T22:30:00+05:30'),
      dateLabel: 'Sun, 27 Dec 2026',
      timeWindow: '6:00 PM – 10:30 PM',
      avgWait: '3 mins',
      featured: false,
      status: 'upcoming',
      autoCloseEnabled: true,
      onsiteQrEnabled: true,
      performers: [
        {
          name: 'Parekh & Singh',
          stageRole: 'Dream Pop Unplugged',
          genre: 'Indie Dream Pop',
          credentials: 'Kolkata Indie Duo • Featured in Rolling Stone',
          bio: 'Intimate winter acoustic evening beside Rabindra Sarobar.',
          photoUrl: '/images/event-college-fest.jpg',
          setTime: '8:15 PM – 10:00 PM',
          videoUrl: 'https://www.youtube.com/watch?v=kp_0GThdZDQ',
          isVerified: true,
          socials: {
            instagram: 'https://www.instagram.com/parekhandsingh/',
            spotify: 'https://open.spotify.com/',
            youtube: 'https://www.youtube.com/watch?v=kp_0GThdZDQ',
          },
        },
        {
          name: 'Sahana Bajpaie',
          stageRole: 'Acoustic Folk & Tagore Set',
          genre: 'Contemporary Folk',
          credentials: 'Shantiniketan Alumni Vocalist',
          bio: 'Acoustic renditions of timeless Bengali melodies.',
          photoUrl: '/images/event-indie-flea.jpg',
          setTime: '6:30 PM – 7:45 PM',
          videoUrl: 'https://www.youtube.com/watch?v=_rgljeIJgtw',
          isVerified: true,
          socials: {
            instagram: 'https://www.instagram.com/sahanabajpaie/',
            spotify: 'https://open.spotify.com/',
            youtube: 'https://www.youtube.com/watch?v=_rgljeIJgtw',
          },
        },
      ],
      booths: [
        { vendorKey: 'nolengur', stallCode: 'B-02', zone: 'B' },
        { vendorKey: 'eighthday', stallCode: 'C-04', zone: 'C' },
      ],
    },

    // ── 2. COLLEGE FESTIVALS (2 Events: 1 LIVE NOW, 1 UPCOMING) ─────────────────────────
    {
      slug: 'ju-sanskriti-winter-popup',
      title: 'Jadavpur University Sanskriti Winter Pop-Up & Battle of Bands',
      description:
        'Campus open-air festival at Jadavpur featuring inter-college battle of bands, indie zine stalls, chilled cold brew bars, and sizzling kathis.',
      category: 'College Festivals',
      categoryLabel: 'College Festivals',
      bannerImage: '/images/event-college-fest.jpg',
      heroImage: '/images/event-college-fest.jpg',
      trailerUrl: 'https://www.youtube.com/watch?v=BRo3gwIvj60',
      promoVideoUrl: 'https://www.youtube.com/watch?v=BRo3gwIvj60',
      organizerId: meeraOrg._id,
      venueName: 'Jadavpur University Campus, Jadavpur, Kolkata',
      shortVenue: 'Jadavpur, Kolkata',
      city: 'Kolkata',
      location: { type: 'Point', coordinates: [88.3714, 22.4989] },
      coordinatesText: '22.4989° N, 88.3714° E',
      pinX: 54,
      pinY: 78,
      startTime: liveStartAfternoon,
      endTime: new Date('2026-12-12T22:00:00+05:30'),
      dateLabel: 'Sat, 12 Dec 2026',
      timeWindow: '2:00 PM – 10:00 PM',
      avgWait: '3 mins',
      featured: false,
      status: 'live',
      autoCloseEnabled: true,
      onsiteQrEnabled: true,
      performers: [
        {
          name: 'Sanskriti Battle of Bands Finals',
          stageRole: 'Eastern India Campus Bands',
          genre: 'Alt Rock • Indie Fusion',
          credentials: '12 Shortlisted College Bands Live',
          bio: 'High-octane campus rock showcase culminating at the Jadavpur Open Air Theatre.',
          photoUrl: '/images/event-college-fest.jpg',
          setTime: '6:00 PM – 9:30 PM',
          videoUrl: 'https://www.youtube.com/watch?v=BRo3gwIvj60',
          isVerified: true,
          socials: {
            instagram: 'https://www.instagram.com/',
            spotify: '',
            youtube: 'https://www.youtube.com/watch?v=BRo3gwIvj60',
          },
        },
        {
          name: 'Kommune Kolkata Campus Slam',
          stageRole: 'Spoken Word & Indie Poetry',
          genre: 'Spoken Word',
          credentials: 'University Poets & Storytellers',
          bio: 'Bilingual afternoon slam poetry & acoustic jam at Gate 4 lawns.',
          photoUrl: '/images/event-indie-flea.jpg',
          setTime: '3:30 PM – 5:15 PM',
          videoUrl: 'https://www.youtube.com/watch?v=_rgljeIJgtw',
          isVerified: true,
          socials: {
            instagram: 'https://www.instagram.com/kommuneity/',
            spotify: '',
            youtube: 'https://www.youtube.com/watch?v=_rgljeIJgtw',
          },
        },
      ],
      booths: [
        { vendorKey: 'kathikabab', stallCode: 'B-01', zone: 'B' },
        { vendorKey: 'bohohooghly', stallCode: 'C-03', zone: 'C' },
        { vendorKey: 'eighthday', stallCode: 'A-04', zone: 'A' },
      ],
    },
    {
      slug: 'xavotsav-park-street-mela',
      title: "St. Xavier's Park Street Xavotsav Flea & Music Mela",
      description:
        'Annual Park Street collegiate cultural carnival bringing student makers, indie apparel drops, acoustic ensembles, and gourmet food booths.',
      category: 'College Festivals',
      categoryLabel: 'College Festivals',
      bannerImage: '/images/booth-tour-merch.jpg',
      heroImage: '/images/booth-tour-merch.jpg',
      trailerUrl: 'https://www.youtube.com/watch?v=kp_0GThdZDQ',
      promoVideoUrl: 'https://www.youtube.com/watch?v=kp_0GThdZDQ',
      organizerId: ananyaOrg._id,
      venueName: "St. Xavier's Grounds, Park Street, Kolkata",
      shortVenue: 'Park Street, Kolkata',
      city: 'Kolkata',
      location: { type: 'Point', coordinates: [88.3562, 22.5489] },
      coordinatesText: '22.5489° N, 88.3562° E',
      pinX: 48,
      pinY: 50,
      startTime: new Date('2027-01-16T11:00:00+05:30'),
      endTime: new Date('2027-01-16T21:30:00+05:30'),
      dateLabel: 'Sat, 16 Jan 2027',
      timeWindow: '11:00 AM – 9:30 PM',
      avgWait: '4 mins',
      featured: false,
      status: 'upcoming',
      autoCloseEnabled: true,
      onsiteQrEnabled: true,
      performers: [
        {
          name: 'The Tapi Project',
          stageRole: 'Main Quad Headliner',
          genre: 'Indie Folk Fusion',
          credentials: 'BBC Radio Featured Ensemble',
          bio: 'Contemporary folk and ambient groove live under the historic Mother Teresa Sarani facade.',
          photoUrl: '/images/event-indie-flea.jpg',
          setTime: '7:15 PM – 9:00 PM',
          videoUrl: 'https://www.youtube.com/watch?v=RXFXgK7B8SY',
          isVerified: true,
          socials: {
            instagram: 'https://www.instagram.com/thetapiproject/',
            spotify: 'https://open.spotify.com/',
            youtube: 'https://www.youtube.com/watch?v=RXFXgK7B8SY',
          },
        },
        {
          name: 'Calcutta Comedy Club',
          stageRole: 'Campus Comedy Showcase',
          genre: 'Stand-up Comedy',
          credentials: 'Park Street Indie Comics',
          bio: 'Afternoon stand-up sets before the evening headliner concerts.',
          photoUrl: '/images/hero-karan-aujla.jpg',
          setTime: '4:30 PM – 6:00 PM',
          videoUrl: 'https://www.youtube.com/watch?v=kp_0GThdZDQ',
          isVerified: true,
          socials: {
            instagram: 'https://www.instagram.com/',
            spotify: '',
            youtube: 'https://www.youtube.com/watch?v=kp_0GThdZDQ',
          },
        },
      ],
      booths: [
        { vendorKey: 'sienna', stallCode: 'C-06', zone: 'C' },
        { vendorKey: 'terretti', stallCode: 'B-05', zone: 'B' },
      ],
    },

    // ── 3. FOOD FESTIVALS (2 Events: 1 LIVE NOW, 1 UPCOMING) ────────────────────────────
    {
      slug: 'prinsep-ghat-riverside-food',
      title: 'Prinsep Ghat Hooghly Riverside Street Food & Kebabs Night',
      description:
        'Illuminated Hooghly riverfront food festival under Vidyasagar Setu featuring charcoal kakori kebabs, Tiretti dumplings, kulhad chai, and live Sufi qawwali.',
      category: 'Food Festivals',
      categoryLabel: 'Food Festivals',
      bannerImage: '/images/event-food-carnival.jpg',
      heroImage: '/images/event-food-carnival.jpg',
      trailerUrl: 'https://www.youtube.com/watch?v=bKWKDOiHVDw',
      promoVideoUrl: 'https://www.youtube.com/watch?v=bKWKDOiHVDw',
      organizerId: rohanOrg._id,
      venueName: 'Prinsep Ghat Promenade, Strand Road, Kolkata',
      shortVenue: 'Strand Road, Kolkata',
      city: 'Kolkata',
      location: { type: 'Point', coordinates: [88.3316, 22.5579] },
      coordinatesText: '22.5579° N, 88.3316° E',
      pinX: 30,
      pinY: 50,
      startTime: new Date('2026-12-12T17:00:00+05:30'),
      endTime: liveEndEvening,
      dateLabel: 'Sat, 12 Dec 2026',
      timeWindow: '5:00 PM – 11:30 PM',
      avgWait: '3–4 mins',
      featured: false,
      status: 'live',
      autoCloseEnabled: true,
      onsiteQrEnabled: true,
      performers: [
        {
          name: 'Ruhaniyat Sufi Ensemble',
          stageRole: 'Promenade Sufi Qawwali',
          genre: 'Sufi Qawwali • Classical',
          credentials: 'Acoustic Harmonium, Tabla & Ensemble',
          bio: 'Soulful Sufi qawwali sessions beside the Hooghly riverbank promenade.',
          photoUrl: '/images/event-food-carnival.jpg',
          setTime: '8:15 PM – 10:15 PM',
          videoUrl: 'https://www.youtube.com/watch?v=bKWKDOiHVDw',
          isVerified: true,
          socials: {
            instagram: 'https://www.instagram.com/',
            spotify: 'https://open.spotify.com/',
            youtube: 'https://www.youtube.com/watch?v=bKWKDOiHVDw',
          },
        },
      ],
      booths: [
        { vendorKey: 'kathikabab', stallCode: 'B-02', zone: 'B' },
        { vendorKey: 'sundarbans', stallCode: 'A-03', zone: 'A' },
        { vendorKey: 'terretti', stallCode: 'B-07', zone: 'B' },
      ],
    },
    {
      slug: 'tangra-tiretti-winter-trail',
      title: 'Tangra & Tiretti Winter Dim Sum & Nolen Gur Trail',
      description:
        'A winter culinary trail uniting Kolkata’s Hakka-Chinese street kitchens with Joynagar nolen gur gelato and Darjeeling single-estate tea pairings.',
      category: 'Food Festivals',
      categoryLabel: 'Food Festivals',
      bannerImage: '/images/booth-taco-cartel.jpg',
      heroImage: '/images/booth-taco-cartel.jpg',
      trailerUrl: 'https://www.youtube.com/watch?v=_rgljeIJgtw',
      promoVideoUrl: 'https://www.youtube.com/watch?v=_rgljeIJgtw',
      organizerId: rohanOrg._id,
      venueName: 'Tangra Heritage Street, Tangra, Kolkata',
      shortVenue: 'Tangra, Kolkata',
      city: 'Kolkata',
      location: { type: 'Point', coordinates: [88.3871, 22.5494] },
      coordinatesText: '22.5494° N, 88.3871° E',
      pinX: 58,
      pinY: 54,
      startTime: new Date('2026-12-20T13:00:00+05:30'),
      endTime: new Date('2026-12-20T22:00:00+05:30'),
      dateLabel: 'Sun, 20 Dec 2026',
      timeWindow: '1:00 PM – 10:00 PM',
      avgWait: '3 mins',
      featured: false,
      status: 'upcoming',
      autoCloseEnabled: true,
      onsiteQrEnabled: true,
      performers: [
        {
          name: 'Calcutta Jazz Collective',
          stageRole: 'Street Quartet',
          genre: 'Acoustic Jazz',
          credentials: 'Park Street Heritage Brass',
          bio: 'Live upright bass and saxophone accompanying the weekend culinary trail.',
          photoUrl: '/images/event-nh7-pune.jpg',
          setTime: '6:00 PM – 8:30 PM',
          videoUrl: 'https://www.youtube.com/watch?v=_rgljeIJgtw',
          isVerified: true,
          socials: {
            instagram: 'https://www.instagram.com/',
            spotify: 'https://open.spotify.com/',
            youtube: 'https://www.youtube.com/watch?v=_rgljeIJgtw',
          },
        },
      ],
      booths: [
        { vendorKey: 'terretti', stallCode: 'B-01', zone: 'B' },
        { vendorKey: 'nolengur', stallCode: 'B-03', zone: 'B' },
        { vendorKey: 'sundarbans', stallCode: 'A-01', zone: 'A' },
      ],
    },

    // ── 4. EXHIBITIONS & FLEA MARKETS (2 Events: 1 LIVE NOW, 1 UPCOMING) ───────────────
    {
      slug: 'eco-park-sunset-flea-mela',
      title: 'Eco Park Gate 2 Sunset Flea, Vinyl & Craft Mela',
      description:
        'Lakeside New Town makers fair featuring Shantiniketan Kantha looms, collector Bengali vinyl pressings, terracotta lamps, and indie folk stages.',
      category: 'Exhibitions & Flea Markets',
      categoryLabel: 'Exhibitions & Flea Markets',
      bannerImage: '/images/event-indie-flea.jpg',
      heroImage: '/images/event-indie-flea.jpg',
      trailerUrl: 'https://www.youtube.com/watch?v=RXFXgK7B8SY',
      promoVideoUrl: 'https://www.youtube.com/watch?v=RXFXgK7B8SY',
      organizerId: rohanOrg._id,
      venueName: 'Eco Park (Gate 2 Amphitheatre), New Town, Kolkata',
      shortVenue: 'New Town, Kolkata',
      city: 'Kolkata',
      location: { type: 'Point', coordinates: [88.4673, 22.6015] },
      coordinatesText: '22.6015° N, 88.4673° E',
      pinX: 74,
      pinY: 36,
      startTime: new Date('2026-12-12T15:30:00+05:30'),
      endTime: new Date('2026-12-12T22:30:00+05:30'),
      dateLabel: 'Sat, 12 Dec 2026',
      timeWindow: '3:30 PM – 10:30 PM',
      avgWait: '2–3 mins',
      featured: false,
      status: 'live',
      autoCloseEnabled: true,
      onsiteQrEnabled: true,
      performers: [
        {
          name: 'Birbhum Baul Fakiri Troupe',
          stageRole: 'Traditional Ektara & Dotara',
          genre: 'Authentic Baul Folk',
          credentials: 'Kenduli Mela Heritage Performers',
          bio: 'Wandering minstrels of Birbhum performing devotional Baul melodies at sunset.',
          photoUrl: '/images/event-indie-flea.jpg',
          setTime: '6:00 PM – 7:45 PM',
          videoUrl: 'https://www.youtube.com/watch?v=RXFXgK7B8SY',
          isVerified: true,
          socials: {
            instagram: 'https://www.instagram.com/',
            spotify: 'https://open.spotify.com/',
            youtube: 'https://www.youtube.com/watch?v=RXFXgK7B8SY',
          },
        },
      ],
      booths: [
        { vendorKey: 'sienna', stallCode: 'D-01', zone: 'D' },
        { vendorKey: 'bohohooghly', stallCode: 'C-05', zone: 'C' },
        { vendorKey: 'kumartuli', stallCode: 'D-04', zone: 'D' },
      ],
    },
    {
      slug: 'alipore-museum-design-coffee',
      title: 'Alipore Museum Courtyard Design, Pottery & Coffee Pop-Up',
      description:
        'Heritage courtyard exhibition in Alipore uniting Kalimpong pour-over bars, Shantiniketan textiles, live pottery wheel demos, and artisanal ceramics.',
      category: 'Exhibitions & Flea Markets',
      categoryLabel: 'Exhibitions & Flea Markets',
      bannerImage: '/images/booth-kala-ghoda.jpg',
      heroImage: '/images/booth-kala-ghoda.jpg',
      trailerUrl: 'https://www.youtube.com/watch?v=kp_0GThdZDQ',
      promoVideoUrl: 'https://www.youtube.com/watch?v=kp_0GThdZDQ',
      organizerId: meeraOrg._id,
      venueName: 'Alipore Museum Courtyard, Alipore, Kolkata',
      shortVenue: 'Alipore, Kolkata',
      city: 'Kolkata',
      location: { type: 'Point', coordinates: [88.3347, 22.5256] },
      coordinatesText: '22.5256° N, 88.3347° E',
      pinX: 38,
      pinY: 62,
      startTime: new Date('2027-01-09T11:00:00+05:30'),
      endTime: new Date('2027-01-09T20:30:00+05:30'),
      dateLabel: 'Sat, 09 Jan 2027',
      timeWindow: '11:00 AM – 8:30 PM',
      avgWait: '2 mins',
      featured: false,
      status: 'upcoming',
      autoCloseEnabled: true,
      onsiteQrEnabled: true,
      performers: [
        {
          name: 'Kumartuli Studio Guild',
          stageRole: 'Live Pottery & Printmaking Demo',
          genre: 'Craft Showcase • Interactive Studio',
          credentials: 'Master Terracotta & Woodcut Artisans',
          bio: 'Live clay wheel throwing and botanical linocut printmaking demonstrations throughout the afternoon.',
          photoUrl: '/images/booth-kala-ghoda.jpg',
          setTime: '2:00 PM – 5:30 PM',
          videoUrl: 'https://www.youtube.com/watch?v=_rgljeIJgtw',
          isVerified: true,
          socials: {
            instagram: 'https://www.instagram.com/',
            spotify: '',
            youtube: 'https://www.youtube.com/watch?v=_rgljeIJgtw',
          },
        },
      ],
      booths: [
        { vendorKey: 'kumartuli', stallCode: 'D-02', zone: 'D' },
        { vendorKey: 'sienna', stallCode: 'C-03', zone: 'C' },
        { vendorKey: 'eighthday', stallCode: 'A-02', zone: 'A' },
      ],
    },
  ];

  const createdEvents = [];
  const createdBooths = [];
  const createdProducts = [];
  const vendorAppsToInsert = [];

  for (const bp of eventBlueprints) {
    const { booths: boothSpecs, ...eventFields } = bp;

    let ev = await Event.findOne({ slug: eventFields.slug });
    if (!ev) {
      ev = await Event.create(eventFields);
    }
    createdEvents.push(ev);

    for (const spec of boothSpecs) {
      const venTemplate = VENDOR_SEED.find((v) => v.key === spec.vendorKey);
      const venUser = vendorUsersByKey[spec.vendorKey];
      if (!venTemplate || !venUser) continue;

      const boothSlug = `${eventFields.slug}-${spec.vendorKey}-${spec.stallCode.toLowerCase()}`;
      let booth = await Booth.findOne({ eventId: ev._id, stallCode: spec.stallCode });
      if (!booth) {
        booth = await Booth.create({
          eventId: ev._id,
          vendorId: venUser._id,
          slug: boothSlug,
          stallCode: spec.stallCode,
          shortStall: `Stall ${spec.stallCode}`,
          zone: spec.zone,
          displayName: venTemplate.name,
          category: venTemplate.category,
          description: venTemplate.description,
          bannerImage: venTemplate.bannerImage,
          avgPrepMinutes: venTemplate.avgPrepMinutes,
          isAcceptingOrders: true,
        });
      }
      createdBooths.push(booth);

      const existingProductsCount = await Product.countDocuments({ boothId: booth._id });
      if (existingProductsCount === 0) {
        const inserted = await Product.insertMany(
          venTemplate.products.map((p) => ({
            ...p,
            boothId: booth._id,
            reservedCount: 0,
            isAvailable: true,
          }))
        );
        createdProducts.push({ booth, event: ev, products: inserted });
      } else {
        const existingProducts = await Product.find({ boothId: booth._id });
        createdProducts.push({ booth, event: ev, products: existingProducts });
      }

      vendorAppsToInsert.push({
        eventId: ev._id,
        vendorId: venUser._id,
        businessName: venTemplate.name,
        category: venTemplate.category,
        summary: `${venTemplate.description.slice(0, 90)} • Prep ~${venTemplate.avgPrepMinutes} mins`,
        requestedZone: `Zone ${spec.zone}`,
        assignedStallCode: spec.stallCode,
        status: 'approved',
      });
    }
  }

  // Add 2 pending vendor applications for organizer approval queues
  if (createdEvents[0] && vendorUsersByKey.kumartuli) {
    vendorAppsToInsert.push({
      eventId: createdEvents[0]._id,
      vendorId: vendorUsersByKey.kumartuli._id,
      businessName: 'Kumartuli Clay & Terracotta Studio',
      category: 'Terracotta & Dokra Craft',
      summary: 'Handcrafted Dokra brass jewelry & terracotta winter lamps for Allen Park Zone D',
      requestedZone: 'Zone D (Indie Crafts)',
      stallOptions: ['D-02 (Zone D)', 'D-06 (Zone D)', 'C-09 (Zone C)'],
      status: 'pending',
    });
  }
  if (createdEvents[1] && vendorUsersByKey.eighthday) {
    vendorAppsToInsert.push({
      eventId: createdEvents[1]._id,
      vendorId: vendorUsersByKey.eighthday._id,
      businessName: '8th Day Specialty Coffee & Bakes',
      category: 'Specialty Coffee & Bakery',
      summary: 'Kalimpong single-origin V60 bar & warm cinnamon rolls near Eco Park Gate 2',
      requestedZone: 'Zone A (Main Stage)',
      stallOptions: ['A-03 (Main Stage)', 'B-05 (Food Court)'],
      status: 'pending',
    });
  }

  for (const app of vendorAppsToInsert) {
    await VendorApplication.findOneAndUpdate(
      { eventId: app.eventId, vendorId: app.vendorId },
      { $setOnInsert: app },
      { upsert: true }
    );
  }

  // Seed realistic sample orders/bookings if none exist yet
  const existingOrdersCount = await Order.countDocuments();
  let seededOrdersCount = 0;
  if (existingOrdersCount === 0 && createdProducts.length > 0 && attendees.length > 0) {
    const orderStatuses = ['collected', 'collected', 'ready', 'preparing', 'placed', 'collected', 'ready', 'preparing'];
    const ordersToCreate = [];

    for (let i = 0; i < Math.min(10, createdProducts.length); i += 1) {
      const entry = createdProducts[i];
      const customer = attendees[i % attendees.length];
      const firstProduct = entry.products[0];
      if (!firstProduct) continue;

      const qty = i % 3 === 0 ? 2 : 1;
      const subtotal = firstProduct.price * qty;
      const platformFee = Math.round(subtotal * 0.06);
      const gst = Math.round((subtotal + platformFee) * 0.05);
      const total = subtotal + platformFee + gst;
      const status = orderStatuses[i % orderStatuses.length];
      const createdAtOffset = (i + 1) * 12 * 60 * 1000;

      ordersToCreate.push({
        orderCode: `PP-KOL-${1041 + i}`,
        pickupPin: String(4100 + i * 17).slice(0, 4),
        qrToken: `qr_kol_${entry.event.slug.slice(0, 8)}_${1041 + i}`,
        customerId: customer._id,
        eventId: entry.event._id,
        boothId: entry.booth._id,
        items: [
          {
            productId: firstProduct._id,
            name: firstProduct.name,
            price: firstProduct.price,
            quantity: qty,
          },
        ],
        orderMode: i % 2 === 0 ? 'pre_order' : 'onsite_qr',
        amounts: { subtotal, platformFee, gst, total },
        razorpayOrderId: `order_kol_seed_${1041 + i}`,
        razorpayPaymentId: `pay_kol_seed_${1041 + i}`,
        paymentStatus: 'paid',
        status,
        holdExpiresAt: new Date(now + 45 * 60 * 1000),
        stockCommitted: true,
        prepStartedAt: ['preparing', 'ready', 'collected'].includes(status)
          ? new Date(now - createdAtOffset + 3 * 60 * 1000)
          : null,
        readyAt: ['ready', 'collected'].includes(status)
          ? new Date(now - createdAtOffset + 7 * 60 * 1000)
          : null,
        collectedAt:
          status === 'collected' ? new Date(now - createdAtOffset + 10 * 60 * 1000) : null,
      });
    }

    if (ordersToCreate.length > 0) {
      await Order.insertMany(ordersToCreate);
      seededOrdersCount = ordersToCreate.length;
    }
  }

  await PlatformConfig.findOneAndUpdate(
    { key: 'global' },
    { key: 'global', commissionRate: 6.0 },
    { upsert: true }
  );

  console.log(
    `[Seed] Ready! ${organizers.length} organizers, ${Object.keys(vendorUsersByKey).length} vendors, ${attendees.length} attendees, ${createdEvents.length} Kolkata events, ${createdBooths.length} booths, and ${seededOrdersCount} sample orders.`
  );

  return {
    organizers: organizers.length,
    vendors: Object.keys(vendorUsersByKey).length,
    attendees: attendees.length,
    events: createdEvents.length,
    booths: createdBooths.length,
    orders: seededOrdersCount,
  };
}

async function seedDatabaseIfEmpty() {
  const existingEvents = await Event.countDocuments();
  if (existingEvents > 0) return;
  await seedKolkataCatalog({ resetCatalog: false });
}

module.exports = {
  seedKolkataCatalog,
  seedDatabaseIfEmpty,
};
