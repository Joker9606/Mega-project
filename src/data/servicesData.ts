export type KnownCategoryId =
  | 'plumbing'
  | 'electrical'
  | 'carpentry'
  | 'painting'
  | 'cleaning'
  | 'cooking'
  | 'ac-appliance'
  | 'masonry'
  | 'driver'
  | 'gardening'
  | 'elder-care'
  | 'vehicle-care'
  | 'tailoring'
  | 'laundry'
  | 'pest-control'
  | 'moving-help';

export type CategoryId = KnownCategoryId | (string & {});

export interface ServiceCategory {
  id: CategoryId;
  name: string;
  accentBg: string;
  bgClass: string;
  shortLabel: string;
  isActive?: boolean;
  description?: string;
}

export interface PromoHighlight {
  id: string;
  title: string;
  subtitle: string;
  highlightTag: string;
  bgClass: string;
  categoryId: CategoryId;
  serviceId: string;
}

export interface HomeServiceItem {
  id: string;
  categoryId: CategoryId;
  title: string;
  tagline: string;
  duration: string;
  isActive?: boolean;
  isPopular?: boolean;
  cardBgClass?: string;
  tags: string[];
  includes: string[];
}

export const QUICK_SEARCH_TERMS: { label: string; query: string }[] = [
  { label: 'Plumber', query: 'Plumber' },
  { label: 'Electrician', query: 'Electrician' },
  { label: 'Carpenter', query: 'Carpenter' },
  { label: 'Painter', query: 'Painter' },
  { label: 'Cook', query: 'Cook' },
  { label: 'Cleaner', query: 'Cleaner' },
];

export const SERVICE_CATEGORIES: ServiceCategory[] = [
  {
    id: 'plumbing',
    name: 'Plumber (नलसाज़)',
    accentBg: 'bg-sky-50',
    bgClass: 'from-[#0369a1] to-[#075985]',
    shortLabel: 'Plumbing',
  },
  {
    id: 'electrical',
    name: 'Electrician (बिजली मिस्त्री)',
    accentBg: 'bg-amber-50',
    bgClass: 'from-[#b45309] to-[#92400e]',
    shortLabel: 'Electrical',
  },
  {
    id: 'carpentry',
    name: 'Carpenter (बढ़ई)',
    accentBg: 'bg-orange-50',
    bgClass: 'from-[#c2410c] to-[#9a3412]',
    shortLabel: 'Carpentry',
  },
  {
    id: 'painting',
    name: 'Painter (पुताई वाला)',
    accentBg: 'bg-indigo-50',
    bgClass: 'from-[#4338ca] to-[#312e81]',
    shortLabel: 'Painting',
  },
  {
    id: 'cleaning',
    name: 'Cleaner / Maid (सफ़ाई कर्मी)',
    accentBg: 'bg-teal-50',
    bgClass: 'from-[#0e6b73] to-[#084d54]',
    shortLabel: 'Daily Help',
  },
  {
    id: 'cooking',
    name: 'Cook (रसोइया)',
    accentBg: 'bg-rose-50',
    bgClass: 'from-[#be123c] to-[#881337]',
    shortLabel: 'Cooking',
  },
  {
    id: 'ac-appliance',
    name: 'AC & Appliance (उपकरण मिस्त्री)',
    accentBg: 'bg-blue-50',
    bgClass: 'from-[#1d4ed8] to-[#1e3a8a]',
    shortLabel: 'Appliances',
  },
  {
    id: 'masonry',
    name: 'Mason (राजमिस्त्री)',
    accentBg: 'bg-stone-100',
    bgClass: 'from-[#57534e] to-[#292524]',
    shortLabel: 'Masonry',
  },
  {
    id: 'driver',
    name: 'Driver (चालक)',
    accentBg: 'bg-slate-100',
    bgClass: 'from-[#334155] to-[#0f172a]',
    shortLabel: 'Driving',
  },
  {
    id: 'gardening',
    name: 'Gardener (माली)',
    accentBg: 'bg-emerald-50',
    bgClass: 'from-[#047857] to-[#064e3b]',
    shortLabel: 'Gardening',
  },
  {
    id: 'elder-care',
    name: 'Elder & Care (देखभाल कर्मी)',
    accentBg: 'bg-pink-50',
    bgClass: 'from-[#9d174d] to-[#701a3c]',
    shortLabel: 'Care & Nanny',
  },
  {
    id: 'vehicle-care',
    name: 'Mechanic (वाहन मिस्त्री)',
    accentBg: 'bg-cyan-50',
    bgClass: 'from-[#0e7490] to-[#164e63]',
    shortLabel: 'Vehicle Care',
  },
  {
    id: 'tailoring',
    name: 'Tailor (दर्ज़ी)',
    accentBg: 'bg-purple-50',
    bgClass: 'from-[#7e22ce] to-[#581c87]',
    shortLabel: 'Tailoring',
  },
  {
    id: 'laundry',
    name: 'Laundry (धोबी)',
    accentBg: 'bg-lime-50',
    bgClass: 'from-[#4d7c0f] to-[#365314]',
    shortLabel: 'Laundry',
  },
  {
    id: 'pest-control',
    name: 'Pest Control (कीट नियंत्रण)',
    accentBg: 'bg-violet-50',
    bgClass: 'from-[#6d28d9] to-[#4c1d95]',
    shortLabel: 'Pest Control',
  },
  {
    id: 'moving-help',
    name: 'Helper & Errands (मददगार)',
    accentBg: 'bg-fuchsia-50',
    bgClass: 'from-[#a21caf] to-[#701a75]',
    shortLabel: 'Errands & Shifting',
  },
];

export const PROMO_HIGHLIGHTS: PromoHighlight[] = [
  {
    id: 'promo-plumbing',
    title: 'Plumber (नलसाज़)',
    subtitle: 'Plumbing',
    highlightTag: 'Taps, pipes, drains & water tanks',
    bgClass: 'from-[#0369a1] to-[#075985]',
    categoryId: 'plumbing',
    serviceId: 'svc-plumber',
  },
  {
    id: 'promo-electrical',
    title: 'Electrician (बिजली मिस्त्री)',
    subtitle: 'Electrical',
    highlightTag: 'Fans, switches, MCB & wiring',
    bgClass: 'from-[#b45309] to-[#92400e]',
    categoryId: 'electrical',
    serviceId: 'svc-electrician',
  },
  {
    id: 'promo-carpenter',
    title: 'Carpenter (बढ़ई)',
    subtitle: 'Carpentry',
    highlightTag: 'Doors, locks, hinges & furniture',
    bgClass: 'from-[#c2410c] to-[#9a3412]',
    categoryId: 'carpentry',
    serviceId: 'svc-carpenter',
  },
  {
    id: 'promo-cleaner',
    title: 'Housemaid & Cook (सफ़ाई व रसोइया)',
    subtitle: 'Daily Help',
    highlightTag: 'Home cleaning, utensils & meals',
    bgClass: 'from-[#0e6b73] to-[#084d54]',
    categoryId: 'cleaning',
    serviceId: 'svc-housemaid',
  },
];

export const HOME_SERVICES: HomeServiceItem[] = [
  {
    id: 'svc-plumber',
    categoryId: 'plumbing',
    title: 'Plumber (नलसाज़)',
    tagline: 'Taps, pipes, drains & water tanks',
    duration: '45 mins',
    isPopular: true,
    tags: ['plumber', 'plumbing', 'नलसाज़', 'नल मिस्त्री', 'tap', 'pipe', 'leak', 'sink', 'drain', 'toilet', 'water'],
    includes: [
      'Tap, mixer, flush, and leaking pipe repairs',
      'Blocked sink, bathroom drain, and trap clearing',
      'Water motor, overhead tank, and valve fitting',
    ],
  },
  {
    id: 'svc-electrician',
    categoryId: 'electrical',
    title: 'Electrician (बिजली मिस्त्री)',
    tagline: 'Fans, switches, MCB & wiring',
    duration: '45 mins',
    isPopular: true,
    tags: ['electrician', 'electrical', 'बिजली मिस्त्री', 'fan', 'switch', 'mcb', 'wiring', 'light', 'inverter'],
    includes: [
      'Ceiling fan, tube light, switchboard, and socket repair',
      'MCB, fuse, and inverter backup wiring check',
      'Doorbell, exhaust fan, and geyser connection help',
    ],
  },
  {
    id: 'svc-carpenter',
    categoryId: 'carpentry',
    title: 'Carpenter (बढ़ई)',
    tagline: 'Doors, locks, hinges & furniture',
    duration: '60 mins',
    isPopular: true,
    tags: ['carpenter', 'carpentry', 'बढ़ई', 'wood', 'door', 'furniture', 'cupboard', 'hinge', 'shelf'],
    includes: [
      'Door alignment, hinge, handle, and cupboard repair',
      'Bed, table, chair, and modular furniture assembly',
      'Curtain rod, mirror, and wall shelf mounting',
    ],
  },
  {
    id: 'svc-painter',
    categoryId: 'painting',
    title: 'Painter (पुताई वाला)',
    tagline: 'Walls, putty, whitewash & grills',
    duration: '1 day',
    isPopular: true,
    tags: ['painter', 'painting', 'पुताई वाला', 'पेंटर', 'wall', 'putty', 'whitewash', 'waterproofing', 'color'],
    includes: [
      'Interior & exterior wall painting and whitewashing',
      'Wall putty, crack filling, and dampness touch-up',
      'Door, window grill, and gate enamel painting',
    ],
  },
  {
    id: 'svc-housemaid',
    categoryId: 'cleaning',
    title: 'Housemaid / Home Cleaner (सफ़ाई कर्मी)',
    tagline: 'Sweeping, mopping, utensils & rooms',
    duration: '60 mins',
    isPopular: true,
    tags: ['maid', 'housemaid', 'cleaner', 'cleaning', 'सफ़ाई कर्मी', 'कामवाली', 'sweeping', 'mopping', 'utensils', 'jhadu', 'pocha'],
    includes: [
      'Daily floor sweeping, wet mopping, and dusting',
      'Utensil washing and kitchen slab cleanup',
      'Bathroom, balcony, and bedroom tidying',
    ],
  },
  {
    id: 'svc-cook',
    categoryId: 'cooking',
    title: 'Home Cook (रसोइया)',
    tagline: 'Fresh breakfast, lunch, dinner & tiffin',
    duration: '90 mins',
    isPopular: true,
    tags: ['cook', 'cooking', 'chef', 'रसोइया', 'khana', 'roti', 'sabzi', 'tiffin', 'meals', 'breakfast', 'dinner'],
    includes: [
      'Fresh everyday breakfast, lunch, or dinner preparation',
      'Vegetable chopping, dough kneading, and tiffin packing',
      'Post-cooking stove and counter wipe-down',
    ],
  },
  {
    id: 'svc-ac-technician',
    categoryId: 'ac-appliance',
    title: 'AC & Fridge Technician (एसी और फ्रिज मिस्त्री)',
    tagline: 'AC servicing, fridge, washer & geyser',
    duration: '60 mins',
    isPopular: true,
    tags: ['ac', 'fridge', 'refrigerator', 'एसी मिस्त्री', 'फ्रिज मिस्त्री', 'washing machine', 'geyser', 'appliance', 'technician', 'repair'],
    includes: [
      'Split & window AC servicing, filter wash, and cooling check',
      'Refrigerator, washing machine, microwave, and geyser repair',
      'Installation and uninstallation support',
    ],
  },
  {
    id: 'svc-mason',
    categoryId: 'masonry',
    title: 'Mason (राजमिस्त्री)',
    tagline: 'Plastering, tiles, bricks & crack repair',
    duration: 'Half day',
    tags: ['mason', 'rajmistri', 'राजमिस्त्री', 'masonry', 'cement', 'plaster', 'tiles', 'brick', 'wall', 'floor'],
    includes: [
      'Wall plastering, cement patchwork, and crack sealing',
      'Floor or bathroom tile fixing and grouting',
      'Minor brickwork and waterproofing repairs',
    ],
  },
  {
    id: 'svc-driver',
    categoryId: 'driver',
    title: 'Driver (चालक)',
    tagline: 'Office commute, errands & outstation trips',
    duration: 'Flexible',
    isPopular: true,
    tags: ['driver', 'car driver', 'चालक', 'ड्राइवर', 'driving', 'commute', 'pickup', 'drop', 'outstation'],
    includes: [
      'Personal car driving for office, school, or hospital visits',
      'Hourly local errands or full-day city driving',
      'Outstation family trip driving',
    ],
  },
  {
    id: 'svc-gardener',
    categoryId: 'gardening',
    title: 'Gardener (माली)',
    tagline: 'Lawn care, pruning, pots & plants',
    duration: '60 mins',
    tags: ['gardener', 'mali', 'माली', 'gardening', 'plants', 'lawn', 'balcony', 'pruning', 'soil'],
    includes: [
      'Lawn mowing, plant pruning, and weed removal',
      'Balcony & terrace pot repotting and soil care',
      'Watering setup and seasonal plant maintenance',
    ],
  },
  {
    id: 'svc-elder-care',
    categoryId: 'elder-care',
    title: 'Elder Care & Patient Attendant (बुज़ुर्ग व मरीज़ देखभाल)',
    tagline: 'Senior mobility, meals & recovery care',
    duration: '2 hours',
    tags: ['elder care', 'caretaker', 'attendant', 'देखभाल', 'बुज़ुर्ग', 'senior', 'patient', 'nurse', 'ayah'],
    includes: [
      'Mobility, walking, and daily routine assistance for seniors',
      'Meal, hydration, and prescribed schedule reminders',
      'Clinic visit accompaniment and home recovery support',
    ],
  },
  {
    id: 'svc-babysitter',
    categoryId: 'elder-care',
    title: 'Babysitter / Nanny (आया / शिशु देखभाल)',
    tagline: 'Safe daytime childcare & feeding help',
    duration: '2 hours',
    cardBgClass: 'from-[#be185d] to-[#831843]',
    tags: ['babysitter', 'nanny', 'आया', 'childcare', 'baby', 'kids', 'ayah'],
    includes: [
      'Supervised daytime child care at home',
      'Feeding, playtime, and school readiness help',
      'Safe indoor care while parents are at work',
    ],
  },
  {
    id: 'svc-mechanic',
    categoryId: 'vehicle-care',
    title: 'Bike & Car Mechanic (वाहन मिस्त्री)',
    tagline: 'Puncture, battery jump-start & servicing',
    duration: '45 mins',
    tags: ['mechanic', 'वाहन मिस्त्री', 'मैकेनिक', 'bike', 'scooter', 'car', 'puncture', 'tire', 'battery', 'vehicle', 'wash'],
    includes: [
      'Doorstep flat tire / puncture and battery jump-start help',
      'Two-wheeler & car basic servicing and oil/filter check',
      'Vehicle exterior wash and interior cleaning',
    ],
  },
  {
    id: 'svc-tailor',
    categoryId: 'tailoring',
    title: 'Tailor (दर्ज़ी)',
    tagline: 'Alterations, zippers, seams & fitting',
    duration: '60 mins',
    tags: ['tailor', 'darzi', 'दर्ज़ी', 'stitching', 'alteration', 'clothes', 'zipper', 'button', 'mending'],
    includes: [
      'Trouser, kurta, blouse, and shirt alterations',
      'Zipper, button, hook, and torn seam repairs',
      'School uniform fitting and basic stitching',
    ],
  },
  {
    id: 'svc-laundry',
    categoryId: 'laundry',
    title: 'Laundry & Ironing (धोबी / इस्त्री)',
    tagline: 'Clothes washing, steam & dry ironing',
    duration: '60 mins',
    tags: ['laundry', 'dhobi', 'धोबी', 'इस्त्री', 'ironing', 'pressing', 'istree', 'washing', 'clothes'],
    includes: [
      'Doorstep pickup/drop or on-site clothes washing',
      'Steam and dry ironing (pressing) of daily wear',
      'Bed sheet, curtain, and heavy blanket washing',
    ],
  },
  {
    id: 'svc-pest-control',
    categoryId: 'pest-control',
    title: 'Pest Control Technician (कीट नियंत्रण कर्मी)',
    tagline: 'Cockroach, termite & mosquito control',
    duration: '45 mins',
    tags: ['pest control', 'कीट नियंत्रण', 'cockroach', 'termite', 'ant', 'mosquito', 'bedbug', 'sanitization'],
    includes: [
      'Kitchen cockroach and ant gel treatment',
      'Termite, bedbug, and mosquito spray control',
      'Drain and balcony preventive barrier',
    ],
  },
  {
    id: 'svc-locksmith',
    categoryId: 'carpentry',
    title: 'Locksmith (चाबी वाला / ताला मिस्त्री)',
    tagline: 'Door locks, latches & duplicate keys',
    duration: '30 mins',
    cardBgClass: 'from-[#b45309] to-[#7c2d12]',
    tags: ['locksmith', 'key', 'lock', 'चाबी वाला', 'ताला मिस्त्री', 'chabi', 'door lock', 'almirah', 'duplicate key'],
    includes: [
      'Jammed main door, bedroom, or cupboard lock opening',
      'New mortise/padlock fitting and latch repair',
      'Duplicate key cutting help',
    ],
  },
  {
    id: 'svc-ro-technician',
    categoryId: 'plumbing',
    title: 'Water Purifier & RO Technician (आरओ और टंकी मिस्त्री)',
    tagline: 'RO filters, TDS check & tank cleaning',
    duration: '60 mins',
    cardBgClass: 'from-[#0284c7] to-[#0c4a6e]',
    tags: ['ro', 'water purifier', 'filter', 'आरओ', 'टंकी सफ़ाई', 'tank cleaner', 'drinking water', 'plumber'],
    includes: [
      'RO sediment, carbon filter, and membrane servicing',
      'Water TDS level and leakage check',
      'Overhead & underground water tank scrubbing',
    ],
  },
  {
    id: 'svc-gas-stove',
    categoryId: 'ac-appliance',
    title: 'Gas Stove & Chimney Technician (गैस चूल्हा मिस्त्री)',
    tagline: 'Burners, auto-ignition & chimney care',
    duration: '45 mins',
    cardBgClass: 'from-[#2563eb] to-[#1e3a8a]',
    tags: ['gas stove', 'chimney', 'गैस चूल्हा', 'burner', 'hob', 'kitchen', 'technician', 'repair'],
    includes: [
      'Gas burner cleaning, nozzle unclogging, and flame check',
      'Auto-ignition and gas pipe safety inspection',
      'Kitchen chimney motor and filter servicing',
    ],
  },
  {
    id: 'svc-welder',
    categoryId: 'masonry',
    title: 'Welder & Gate Fabricator (वेल्डर / लोहा मिस्त्री)',
    tagline: 'Gates, window grills & metal railings',
    duration: '90 mins',
    cardBgClass: 'from-[#475569] to-[#1e293b]',
    tags: ['welder', 'welding', 'वेल्डर', 'लोहा मिस्त्री', 'gate', 'grill', 'railing', 'iron', 'metal', 'shed'],
    includes: [
      'Main gate hinge, lock, and broken iron welding',
      'Balcony grill, window mesh, and railing repair',
      'Metal shed and staircase support fixes',
    ],
  },
  {
    id: 'svc-mover-helper',
    categoryId: 'moving-help',
    title: 'Shifting Helper / Loader (सामान उठाने वाला मददगार)',
    tagline: 'Furniture lifting, loading & relocation',
    duration: '90 mins',
    tags: ['helper', 'loader', 'मददगार', 'moving', 'shifting', 'packers', 'furniture', 'lifting', 'luggage'],
    includes: [
      'Heavy furniture, fridge, and almirah lifting & moving',
      'Room-to-room shifting or house relocation loading help',
      'Gas cylinder, water jar, and heavy parcel carrying',
    ],
  },
  {
    id: 'svc-errand-runner',
    categoryId: 'moving-help',
    title: 'Grocery, Milk & Medicine Runner (राशन और दवाई मददगार)',
    tagline: 'Milk, kirana, veggies & medicine pickup',
    duration: '45 mins',
    cardBgClass: 'from-[#9333ea] to-[#581c87]',
    tags: ['grocery', 'milk', 'vegetables', 'medicine', 'राशन', 'दवाई', 'pharmacy', 'errands', 'delivery', 'kirana'],
    includes: [
      'Daily milk, fresh vegetables, and kirana grocery pickup',
      'Pharmacy medicine pickup with store bill receipt',
      'Local bank, post office, or document drop errands',
    ],
  },
];

export const CATEGORY_SUGGESTED_SKILLS: Record<string, string[]> = {
  plumbing: [
    'Pipe Leak Repair',
    'Tap & Mixer Installation',
    'Drain & Sink Unblocking',
    'Water Tank Cleaning',
    'Bathroom Fittings',
    'Motor & Valve Fitting',
  ],
  electrical: [
    'Fan & Light Installation',
    'Switchboard & Socket Repair',
    'MCB & Fuse Troubleshooting',
    'Inverter & UPS Wiring',
    'Geyser & Appliance Point',
    'Complete House Wiring',
  ],
  carpentry: [
    'Door & Lock Alignment',
    'Cupboard & Hinge Repair',
    'Furniture Assembly',
    'Curtain Rod & Shelf Mounting',
    'Wood Polishing & Touch-Up',
    'Modular Kitchen Fix',
  ],
  painting: [
    'Interior Wall Painting',
    'Exterior Weathercoat',
    'Wall Putty & Primer',
    'Dampness & Crack Treatment',
    'Grill & Gate Enamel',
    'Texture & Accent Wall',
  ],
  cleaning: [
    'Daily Sweeping & Mopping',
    'Kitchen & Utensil Cleaning',
    'Bathroom Deep Cleaning',
    'Sofa & Mattress Dusting',
    'Balcony & Window Wash',
    'Post-Shift Deep Clean',
  ],
  cooking: [
    'North Indian Home Meals',
    'South Indian Breakfast',
    'Tiffin & Lunch Packing',
    'Vegetarian & Jain Cooking',
    'Roti, Dal & Sabzi',
    'Party & Guest Meals',
  ],
  'ac-appliance': [
    'AC Jet Servicing',
    'AC Gas Refill & Cooling Fix',
    'Refrigerator Repair',
    'Washing Machine Servicing',
    'RO Water Purifier Filter',
    'Geyser & Microwave Repair',
  ],
  masonry: [
    'Tile & Marble Fixing',
    'Wall Plaster & Patchwork',
    'Bathroom Waterproofing',
    'Granite & Kitchen Slab',
    'Gate & Grill Welding',
    'Brickwork & Boundary Fix',
  ],
  driver: [
    'Manual & Automatic Cars',
    'Daily Office Commute',
    'Outstation Highway Trips',
    'Airport Pickup & Drop',
    'Senior & Family Driving',
    'Defensive Safe Driving',
  ],
  gardening: [
    'Lawn Mowing & Trimming',
    'Pot Repotting & Soil Mix',
    'Balcony & Terrace Garden',
    'Organic Fertilizer Care',
    'Plant Pest Protection',
    'Seasonal Pruning',
  ],
  'elder-care': [
    'Senior Mobility Support',
    'Medicine Reminder & Vitals',
    'Childcare & Babysitting',
    'Meal Assistance',
    'Patient Attendant Care',
    'Companionship & Walks',
  ],
  'vehicle-care': [
    'Two-Wheeler Servicing',
    'Car Battery Jumpstart',
    'Puncture & Tyre Repair',
    'Doorstep Car Wash & Polish',
    'Brake & Clutch Inspection',
    'Engine Oil Change',
  ],
  tailoring: [
    'Blouse & Suit Stitching',
    'Pant & Shirt Alteration',
    'Zip, Button & Hemming',
    'Curtain & Cushion Covers',
    'School Uniform Fitting',
    'Saree Fall & Pico',
  ],
  laundry: [
    'Steam Ironing & Pressing',
    'Wash & Fold Service',
    'Delicate & Saree Care',
    'Stain Removal',
    'Curtain & Bedsheet Wash',
    'Same-Day Pickup & Drop',
  ],
  'pest-control': [
    'Cockroach Gel Treatment',
    'Termite Wood Treatment',
    'Mosquito & Fly Fogging',
    'Bedbug & Ant Spray',
    'Rodent Entry Sealing',
    'Odourless Safe Chemicals',
  ],
  'moving-help': [
    'Heavy Furniture Lifting',
    'House Shifting Loading',
    'Carton Packing & Labeling',
    'Grocery & Medicine Pickup',
    'Gas Cylinder & Water Jar',
    'Local Errand Delivery',
  ],
};

export const COMMON_WORKER_LANGUAGES: string[] = [
  'Hindi',
  'English',
  'Marathi',
  'Tamil',
  'Telugu',
  'Kannada',
  'Bengali',
  'Gujarati',
  'Punjabi',
  'Malayalam',
  'Odia',
  'Urdu',
];

export const WORKER_WORKING_DAYS: string[] = [
  'Mon',
  'Tue',
  'Wed',
  'Thu',
  'Fri',
  'Sat',
  'Sun',
];

export const WORKER_WORKING_HOURS_PRESETS: string[] = [
  '7:00 AM – 7:00 PM',
  '8:00 AM – 8:00 PM',
  '9:00 AM – 6:00 PM',
  '10:00 AM – 9:00 PM',
  '24/7 Emergency Support',
];

