export interface IndianCity {
  name: string;
  state: string;
  district?: string;
  pincode?: string;
  aliases?: string[];
}

export interface ParsedCityLabel {
  raw: string;
  locality: string;
  pincode?: string;
  district: string;
  state: string;
}

/**
 * Comprehensive directory of cities, district headquarters, and major towns
 * across all 28 States and 8 Union Territories of India.
 */
const RAW_CITIES_BY_STATE: Record<string, (string | { name: string; aliases?: string[] })[]> = {
  'Andhra Pradesh': [
    'Adoni', 'Amalapuram', 'Anakapalle', 'Anantapur', 'Bapatla', 'Bhimavaram',
    'Chilakaluripet', 'Chittoor', 'Dharmavaram', 'Eluru', 'Gudur', 'Guntakal',
    'Guntur', 'Hindupur', 'Kadapa', 'Kakinada', 'Kavali', 'Kurnool',
    'Machilipatnam', 'Madanapalle', 'Mangalagiri', 'Markapur', 'Nandyal',
    'Narasaraopet', 'Narsapur', 'Nellore', 'Ongole', 'Palakollu', 'Parvathipuram',
    'Proddatur', 'Rajamahendravaram', 'Rayachoti', 'Srikakulam', 'Tadepalligudem',
    'Tadipatri', 'Tenali', 'Tirupati', 'Tuni', 'Vijayawada', 'Visakhapatnam',
    'Vizianagaram',
  ],
  'Arunachal Pradesh': [
    'Aalo', 'Anini', 'Bomdila', 'Changlang', 'Daporijo', 'Deomali', 'Itanagar',
    'Khonsa', 'Naharlagun', 'Namsai', 'Pasighat', 'Roing', 'Seppa', 'Tawang',
    'Tezu', 'Yingkiong', 'Ziro',
  ],
  Assam: [
    'Barpeta', 'Bongaigaon', 'Dhemaji', 'Dhubri', 'Dibrugarh', 'Diphu',
    'Goalpara', 'Golaghat', 'Guwahati', 'Haflong', 'Hailakandi', 'Hojai',
    'Jorhat', 'Karimganj', 'Kokrajhar', 'Lakhimpur', 'Lumding', 'Mangaldoi',
    'Morigaon', 'Nagaon', 'Nalbari', 'North Lakhimpur', 'Sibsagar', 'Silchar',
    'Sivasagar', 'Tezpur', 'Tinsukia', 'Udalguri',
  ],
  Bihar: [
    'Araria', 'Arrah', 'Arwal', 'Aurangabad', 'Bagaha', 'Banka', 'Begusarai',
    'Bettiah', 'Bhabua', 'Bhagalpur', 'Bihar Sharif', 'Buxar', 'Chhapra',
    'Danapur', 'Darbhanga', 'Dehri', 'Gaya', 'Gopalganj', 'Hajipur',
    'Jamalpur', 'Jamui', 'Jehanabad', 'Katihar', 'Khagaria', 'Kishanganj',
    'Lakhisarai', 'Madhepura', 'Madhubani', 'Motihari', 'Munger', 'Muzaffarpur',
    'Nawada', 'Patna', 'Purnia', 'Saharsa', 'Samastipur', 'Sasaram',
    'Sheikhpura', 'Sheohar', 'Sitamarhi', 'Siwan', 'Supaul', 'Vaishali',
  ],
  Chhattisgarh: [
    'Ambikapur', 'Baikunthpur', 'Balod', 'Baloda Bazar', 'Bemetara', 'Bhilai',
    'Bijapur', 'Bilaspur', 'Chirmiri', 'Dantewada', 'Dhamtari', 'Durg',
    'Gariaband', 'Jagdalpur', 'Janjgir', 'Jashpur', 'Kanker', 'Kawardha',
    'Kondagaon', 'Korba', 'Mahasamund', 'Manendragarh', 'Mungeli', 'Narayanpur',
    'Raigarh', 'Raipur', 'Rajnandgaon', 'Sukma', 'Surajpur',
  ],
  Goa: [
    'Bicholim', 'Canacona', 'Cuncolim', 'Curchorem', 'Mapusa', 'Margao',
    'Mormugao', 'Panaji', 'Ponda', 'Quepem', 'Sanquelim', 'Valpoi',
    'Vasco da Gama',
  ],
  Gujarat: [
    'Ahmedabad', 'Amreli', 'Anand', 'Ankleshwar', 'Bharuch', 'Bhavnagar',
    'Bhuj', 'Botad', 'Chhota Udaipur', 'Dahod', 'Deesa', 'Dholka', 'Dhoraji',
    'Dwarka', 'Gandhidham', 'Gandhinagar', 'Godhra', 'Gondal', 'Himmatnagar',
    'Jamnagar', 'Jetpur', 'Junagadh', 'Kalol', 'Khambhat', 'Kheda', 'Mahesana',
    'Mahuva', 'Modasa', 'Morbi', 'Nadiad', 'Navsari', 'Palanpur', 'Patan',
    'Porbandar', 'Rajkot', 'Rajpipla', 'Savarkundla', 'Surat', 'Surendranagar',
    'Valsad', 'Vapi', 'Veraval', 'Vadodara', 'Vyara',
  ],
  Haryana: [
    'Ambala', 'Bahadurgarh', 'Bhiwani', 'Charkhi Dadri', 'Faridabad',
    'Fatehabad', 'Gohana', 'Gurugram', 'Hansi', 'Hisar', 'Jhajjar', 'Jind',
    'Kaithal', 'Karnal', 'Kurukshetra', 'Mahendragarh', 'Narnaul', 'Narwana',
    'Nuh', 'Palwal', 'Panchkula', 'Panipat', 'Pehowa', 'Rewari', 'Rohtak',
    'Sirsa', 'Sonipat', 'Thanesar', 'Tohana', 'Yamunanagar',
  ],
  'Himachal Pradesh': [
    'Baddi', 'Bilaspur', 'Chamba', 'Dalhousie', 'Dharamshala', 'Hamirpur',
    'Kangra', 'Keylong', 'Kullu', 'Manali', 'Mandi', 'Nahan', 'Palampur',
    'Paonta Sahib', 'Parwanoo', 'Reckong Peo', 'Rohru', 'Shimla', 'Solan',
    'Sundarnagar', 'Una',
  ],
  Jharkhand: [
    'Adityapur', 'Bokaro Steel City', 'Chaibasa', 'Chatra', 'Daltonganj',
    'Deoghar', 'Dhanbad', 'Dumka', 'Garhwa', 'Giridih', 'Godda', 'Gumla',
    'Hazaribagh', 'Jamshedpur', 'Jamtara', 'Khunti', 'Koderma', 'Latehar',
    'Lohardaga', 'Madhupur', 'Pakur', 'Phusro', 'Ramgarh', 'Ranchi',
    'Sahibganj', 'Seraikela', 'Simdega',
  ],
  Karnataka: [
    'Bagalkot', 'Ballari', 'Belagavi',
    { name: 'Bengaluru', aliases: ['Bangalore'] },
    'Bhadravati', 'Bidar', 'Chamarajanagar', 'Chikkaballapur', 'Chikkamagaluru',
    'Chitradurga', 'Davanagere', 'Dharwad', 'Gadag', 'Gangavathi', 'Gokak',
    'Hassan', 'Haveri', 'Hospet', 'Hubballi', 'Kalaburagi', 'Karwar', 'Kolar',
    'Koppal', 'Madikeri', 'Mandya', 'Mangaluru', 'Manipal', 'Mysuru', 'Raichur',
    'Ramanagara', 'Ranebennur', 'Robertsonpet', 'Shivamogga', 'Sirsi',
    'Tumakuru', 'Udupi', 'Vijayapura', 'Yadgir',
  ],
  Kerala: [
    'Adoor', 'Alappuzha', 'Aluva', 'Angamaly', 'Attingal', 'Chalakudy',
    'Changanassery', 'Chengannur', 'Cherthala', 'Guruvayur', 'Idukki',
    'Irinjalakuda', 'Kalpetta', 'Kanhangad', 'Kannur', 'Kasaragod',
    'Kayamkulam', 'Kochi', 'Kodungallur', 'Kollam', 'Kothamangalam',
    'Kottayam', 'Kozhikode', 'Kunnamkulam', 'Malappuram', 'Manjeri',
    'Muvattupuzha', 'Nedumangad', 'Neyyattinkara', 'Nilambur', 'Ottapalam',
    'Pala', 'Palakkad', 'Pathanamthitta', 'Payyanur', 'Perinthalmanna',
    'Ponnani', 'Punalur', 'Shoranur', 'Thalassery', 'Thiruvalla',
    'Thiruvananthapuram', 'Thodupuzha', 'Thrissur', 'Tirur', 'Vatakara',
    'Varkala',
  ],
  'Madhya Pradesh': [
    'Agar Malwa', 'Alirajpur', 'Anuppur', 'Ashoknagar', 'Balaghat', 'Barwani',
    'Betul', 'Bhind', 'Bhopal', 'Burhanpur', 'Chhatarpur', 'Chhindwara',
    'Damoh', 'Datia', 'Dewas', 'Dhar', 'Dindori', 'Guna', 'Gwalior', 'Harda',
    'Hoshangabad', 'Indore', 'Itarsi', 'Jabalpur', 'Jhabua', 'Katni',
    'Khandwa', 'Khargone', 'Maihar', 'Mandla', 'Mandsaur', 'Morena',
    'Nagda', 'Narsinghpur', 'Neemuch', 'Niwari', 'Panna', 'Pithampur',
    'Raisen', 'Rajgarh', 'Ratlam', 'Rewa', 'Sagar', 'Satna', 'Sehore',
    'Seoni', 'Shahdol', 'Shajapur', 'Sheopur', 'Shivpuri', 'Sidhi',
    'Singrauli', 'Tikamgarh', 'Ujjain', 'Umaria', 'Vidisha',
  ],
  Maharashtra: [
    'Ahmednagar', 'Akola', 'Alibag', 'Ambarnath', 'Amravati', 'Aurangabad',
    'Badlapur', 'Baramati', 'Barshi', 'Beed', 'Bhandara', 'Bhiwandi',
    'Bhusawal', 'Buldhana', 'Chalisgaon', 'Chandrapur', 'Chhatrapati Sambhajinagar',
    'Chiplun', 'Dhule', 'Dombivli', 'Gadchiroli', 'Gondia', 'Hingoli',
    'Ichalkaranji', 'Jalgaon', 'Jalna', 'Kalyan', 'Karad', 'Khamgaon',
    'Kolhapur', 'Latur', 'Malegaon', 'Mira-Bhayandar', 'Mumbai', 'Nagpur',
    'Nanded', 'Nandurbar', 'Nashik', 'Navi Mumbai', 'Osmanabad', 'Palghar',
    'Panvel', 'Parbhani', 'Pimpri-Chinchwad', 'Pune', 'Ratnagiri', 'Sangli',
    'Satara', 'Solapur', 'Thane', 'Udgir', 'Ulhasnagar', 'Vasai-Virar',
    'Wardha', 'Washim', 'Yavatmal',
  ],
  Manipur: [
    'Bishnupur', 'Chandel', 'Churachandpur', 'Imphal', 'Jiribam', 'Kakching',
    'Kangpokpi', 'Moirang', 'Moreh', 'Senapati', 'Tamenglong', 'Thoubal',
    'Ukhrul',
  ],
  Meghalaya: [
    'Baghmara', 'Jowai', 'Mairang', 'Nongpoh', 'Nongstoin', 'Resubelpara',
    'Shillong', 'Tura', 'Williamnagar',
  ],
  Mizoram: [
    'Aizawl', 'Champhai', 'Kolasib', 'Lawngtlai', 'Lunglei', 'Mamit',
    'Saiha', 'Serchhip',
  ],
  Nagaland: [
    'Chümoukedima', 'Dimapur', 'Kiphire', 'Kohima', 'Longleng', 'Mokokchung',
    'Mon', 'Peren', 'Phek', 'Tuensang', 'Wokha', 'Zunheboto',
  ],
  Odisha: [
    'Angul', 'Balangir', 'Balasore', 'Bargarh', 'Baripada', 'Bhadrak',
    'Bhawanipatna', 'Bhubaneswar', 'Boudh', 'Brahmapur', 'Cuttack',
    'Deogarh', 'Dhenkanal', 'Jajpur', 'Jeypore', 'Jharsuguda', 'Kendrapara',
    'Kendujhar', 'Koraput', 'Malkangiri', 'Nabarangpur', 'Nayagarh', 'Nuapada',
    'Paradeep', 'Paralakhemundi', 'Phulbani', 'Puri', 'Rayagada', 'Rourkela',
    'Sambalpur', 'Subarnapur', 'Sundargarh', 'Talcher',
  ],
  Punjab: [
    'Abohar', 'Amritsar', 'Barnala', 'Batala', 'Bathinda', 'Faridkot',
    'Fatehgarh Sahib', 'Fazilka', 'Firozpur', 'Gurdaspur', 'Hoshiarpur',
    'Jagraon', 'Jalandhar', 'Kapurthala', 'Khanna', 'Kharar', 'Kotkapura',
    'Ludhiana', 'Malerkotla', 'Malout', 'Mansa', 'Moga', 'Mohali',
    'Muktsar', 'Nabha', 'Nangal', 'Nawanshahr', 'Pathankot', 'Patiala',
    'Phagwara', 'Rajpura', 'Rupnagar', 'Sangrur', 'Sirhind', 'Tarn Taran',
    'Zirakpur',
  ],
  Rajasthan: [
    'Ajmer', 'Alwar', 'Banswara', 'Baran', 'Barmer', 'Beawar', 'Bharatpur',
    'Bhilwara', 'Bhiwadi', 'Bikaner', 'Bundi', 'Chittorgarh', 'Churu',
    'Dausa', 'Dholpur', 'Dungarpur', 'Gangapur City', 'Hanumangarh', 'Hindaun',
    'Jaipur', 'Jaisalmer', 'Jalore', 'Jhalawar', 'Jhunjhunu', 'Jodhpur',
    'Karauli', 'Kishangarh', 'Kota', 'Makrana', 'Nagaur', 'Pali', 'Pratapgarh',
    'Rajsamand', 'Sawai Madhopur', 'Sikar', 'Sirohi', 'Sri Ganganagar',
    'Sujangarh', 'Tonk', 'Udaipur',
  ],
  Sikkim: [
    'Gangtok', 'Gyalshing', 'Jorethang', 'Mangan', 'Namchi', 'Rangpo',
    'Singtam', 'Soreng',
  ],
  'Tamil Nadu': [
    'Ambur', 'Arakkonam', 'Ariyalur', 'Chengalpattu', 'Chennai', 'Chidambaram',
    'Coimbatore', 'Cuddalore', 'Dharmapuri', 'Dindigul', 'Erode', 'Gudiyatham',
    'Hosur', 'Kanchipuram', 'Kanyakumari', 'Karaikudi', 'Karur', 'Krishnagiri',
    'Kumbakonam', 'Madurai', 'Mayiladuthurai', 'Nagapattinam', 'Nagercoil',
    'Namakkal', 'Neyveli', 'Ooty', 'Palani', 'Paramakudi', 'Perambalur',
    'Pollachi', 'Pudukkottai', 'Rajapalayam', 'Ramanathapuram', 'Ranipet',
    'Salem', 'Sivakasi', 'Tenkasi', 'Thanjavur', 'Theni', 'Thoothukudi',
    'Tiruchirappalli', 'Tirunelveli', 'Tirupattur', 'Tiruppur', 'Tiruvallur',
    'Tiruvannamalai', 'Tiruvarur', 'Vellore', 'Viluppuram', 'Virudhunagar',
  ],
  Telangana: [
    'Adilabad', 'Bhadrachalam', 'Bhongir', 'Bodhan', 'Gadwal', 'Hyderabad',
    'Jagtial', 'Jangaon', 'Kamareddy', 'Karimnagar', 'Khammam', 'Kothagudem',
    'Mahabubnagar', 'Mancherial', 'Medak', 'Miryalaguda', 'Nagarkurnool',
    'Nalgonda', 'Nirmal', 'Nizamabad', 'Peddapalli', 'Ramagundam',
    'Sangareddy', 'Secunderabad', 'Siddipet', 'Sircilla', 'Suryapet',
    'Vikarabad', 'Wanaparthy', 'Warangal', 'Zahirabad',
  ],
  Tripura: [
    'Agartala', 'Ambassa', 'Belonia', 'Dharmanagar', 'Kailashahar', 'Khowai',
    'Sabroom', 'Sonamura', 'Teliamura', 'Udaipur',
  ],
  'Uttar Pradesh': [
    'Agra', 'Akbarpur', 'Aligarh', 'Ambedkar Nagar', 'Amethi', 'Amroha',
    'Auraiya', 'Ayodhya', 'Azamgarh', 'Baghpat', 'Bahraich', 'Ballia',
    'Balrampur', 'Banda', 'Barabanki', 'Bareilly', 'Basti', 'Bhadohi',
    'Bijnor', 'Budaun', 'Bulandshahr', 'Chandauli', 'Chitrakoot', 'Deoria',
    'Etah', 'Etawah', 'Farrukhabad', 'Fatehpur', 'Firozabad', 'Ghaziabad',
    'Ghazipur', 'Gonda', 'Gorakhpur', 'Greater Noida', 'Hamirpur', 'Hapur',
    'Hardoi', 'Hathras', 'Jalaun', 'Jaunpur', 'Jhansi', 'Kannauj', 'Kanpur',
    'Kasganj', 'Kaushambi', 'Kushinagar', 'Lakhimpur Kheri', 'Lalitpur',
    'Lucknow', 'Maharajganj', 'Mahoba', 'Mainpuri', 'Mathura', 'Mau',
    'Meerut', 'Mirzapur', 'Modinagar', 'Moradabad', 'Muzaffarnagar', 'Noida',
    'Orai', 'Pilibhit', 'Pratapgarh', 'Prayagraj', 'Raebareli', 'Rampur',
    'Saharanpur', 'Sambhal', 'Sant Kabir Nagar', 'Shahjahanpur', 'Shamli',
    'Shrawasti', 'Siddharthnagar', 'Sitapur', 'Sonbhadra', 'Sultanpur',
    'Unnao', 'Varanasi',
  ],
  Uttarakhand: [
    'Almora', 'Bageshwar', 'Champawat', 'Dehradun', 'Gopeshwar', 'Haldwani',
    'Haridwar', 'Kashipur', 'Khatima', 'Kotdwar', 'Mussoorie', 'Nainital',
    'Pauri', 'Pithoragarh', 'Ramnagar', 'Rishikesh', 'Roorkee', 'Rudraprayag',
    'Rudrapur', 'Tehri', 'Uttarkashi',
  ],
  'West Bengal': [
    'Alipurduar', 'Arambagh', 'Asansol', 'Baharampur', 'Balurghat', 'Bangaon',
    'Bankura', 'Barasat', 'Bardhaman', 'Barrackpore', 'Basirhat', 'Bishnupur',
    'Bolpur', 'Chinsurah', 'Cooch Behar', 'Darjeeling', 'Durgapur', 'Haldia',
    'Howrah', 'Jalpaiguri', 'Jhargram', 'Kalimpong', 'Kalyani', 'Kharagpur',
    'Kolkata', 'Krishnanagar', 'Malda', 'Medinipur', 'Nabadwip', 'Purulia',
    'Raiganj', 'Ranaghat', 'Santipur', 'Serampore', 'Siliguri', 'Suri',
    'Tamluk',
  ],
  'Andaman and Nicobar Islands': [
    'Car Nicobar', 'Diglipur', 'Mayabunder', 'Port Blair', 'Rangat',
  ],
  Chandigarh: ['Chandigarh'],
  'Dadra and Nagar Haveli and Daman and Diu': ['Daman', 'Diu', 'Silvassa'],
  Delhi: [
    'Central Delhi', 'Dwarka', 'East Delhi', 'New Delhi', 'North Delhi',
    'Rohini', 'South Delhi', 'West Delhi',
  ],
  'Jammu and Kashmir': [
    'Anantnag', 'Bandipora', 'Baramulla', 'Budgam', 'Doda', 'Ganderbal',
    'Jammu', 'Kathua', 'Kishtwar', 'Kulgam', 'Kupwara', 'Poonch', 'Pulwama',
    'Rajouri', 'Ramban', 'Reasi', 'Samba', 'Shopian', 'Srinagar', 'Udhampur',
  ],
  Ladakh: ['Drass', 'Kargil', 'Leh', 'Nubra', 'Zanskar'],
  Lakshadweep: ['Agatti', 'Amini', 'Andrott', 'Kavaratti', 'Minicoy'],
  Puducherry: ['Karaikal', 'Mahe', 'Puducherry', 'Yanam'],
};

export const INDIAN_CITIES: IndianCity[] = Object.entries(RAW_CITIES_BY_STATE)
  .flatMap(([state, entries]) =>
    entries.map((entry) =>
      typeof entry === 'string'
        ? { name: entry, state }
        : { name: entry.name, state, aliases: entry.aliases }
    )
  )
  .sort((a, b) => a.name.localeCompare(b.name, 'en-IN'));

export function formatIndianCity(city: IndianCity): string {
  if (city.pincode) {
    const trimmedDistrict = city.district?.trim();
    if (
      trimmedDistrict &&
      trimmedDistrict.toLowerCase() !== city.name.trim().toLowerCase()
    ) {
      return `${city.name} (${city.pincode}), ${trimmedDistrict}, ${city.state}`;
    }
    return `${city.name} (${city.pincode}), ${city.state}`;
  }
  return `${city.name}, ${city.state}`;
}

export const ALL_INDIAN_CITY_LABELS: string[] = INDIAN_CITIES.map(
  formatIndianCity
);

export const DEFAULT_INDIAN_CITY = 'Mumbai, Maharashtra';

const PLACE_ALIAS_MAP: Record<string, string> = {
  bangalore: 'bengaluru',
  'bangalore urban': 'bengaluru',
  'bangalore rural': 'bengaluru',
  'bengaluru urban': 'bengaluru',
  'bengaluru rural': 'bengaluru',
  'bengaluru (urban)': 'bengaluru',
  'bengaluru (rural)': 'bengaluru',
  bombay: 'mumbai',
  'mumbai suburban': 'mumbai',
  'mumbai city': 'mumbai',
  greatermumbai: 'mumbai',
  gurgaon: 'gurugram',
  allahabad: 'prayagraj',
  mysore: 'mysuru',
  mangalore: 'mangaluru',
  belgaum: 'belagavi',
  gulbarga: 'kalaburagi',
  hubli: 'hubballi',
  bellary: 'ballari',
  bijapur: 'vijayapura',
  'bijapur(kar)': 'vijayapura',
  shimoga: 'shivamogga',
  tumkur: 'tumakuru',
  calcutta: 'kolkata',
  madras: 'chennai',
  trivandrum: 'thiruvananthapuram',
  cochin: 'kochi',
  pondicherry: 'puducherry',
  baroda: 'vadodara',
  benares: 'varanasi',
  banaras: 'varanasi',
  aurangabad: 'chhatrapati sambhajinagar',
  'aurangabad(bh)': 'aurangabad',
  osmanabad: 'dharashiv',
  faizabad: 'ayodhya',
  hoshangabad: 'narmadapuram',
  'sas nagar (sahibzada ajit singh nagar)': 'mohali',
  'kawardha (kabirdham)': 'kawardha',
  'bilaspur(cgh)': 'bilaspur',
  'keonjhar (kendujhar)': 'kendujhar',
  'kaimur (bhabua)': 'bhabua',
  'central delhi': 'delhi',
  'new delhi': 'delhi',
  'north delhi': 'delhi',
  'south delhi': 'delhi',
  'east delhi': 'delhi',
  'west delhi': 'delhi',
  'north west delhi': 'delhi',
  'north east delhi': 'delhi',
  'south west delhi': 'delhi',
  'south east delhi': 'delhi',
  shahdara: 'delhi',
  dwarka: 'delhi',
  rohini: 'delhi',
  'hyderabad': 'hyderabad',
  'secunderabad': 'hyderabad',
};

const STATE_ALIAS_MAP: Record<string, string> = {
  orissa: 'odisha',
  pondicherry: 'puducherry',
  uttaranchal: 'uttarakhand',
  'nct of delhi': 'delhi',
  'delhi nct': 'delhi',
  'jammu & kashmir': 'jammu and kashmir',
  'andaman & nicobar islands': 'andaman and nicobar islands',
  'andaman & nicobar': 'andaman and nicobar islands',
  'dadra & nagar haveli': 'dadra and nagar haveli and daman and diu',
  'dadra and nagar haveli': 'dadra and nagar haveli and daman and diu',
  'daman & diu': 'dadra and nagar haveli and daman and diu',
  'daman and diu': 'dadra and nagar haveli and daman and diu',
  'dadra & nagar haveli and daman & diu':
    'dadra and nagar haveli and daman and diu',
};

export function normalizePlaceToken(value: string): string {
  const cleaned = value
    .replace(/\(\s*\d{6}\s*\)/g, '')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, ' ');
  return PLACE_ALIAS_MAP[cleaned] ?? cleaned;
}

export function normalizeStateToken(value: string): string {
  const cleaned = value
    .trim()
    .toLowerCase()
    .replace(/\s+/g, ' ');
  return STATE_ALIAS_MAP[cleaned] ?? cleaned;
}

/**
 * Parses either "City, State", "Locality (PIN), State", or "Locality (PIN), District, State".
 */
export function parseCityLabel(label: string): ParsedCityLabel {
  const raw = label.trim();
  const parts = raw
    .split(',')
    .map((part) => part.trim())
    .filter(Boolean);

  const firstPart = parts[0] ?? '';
  const pinMatch = raw.match(/\b([1-9]\d{5})\b/);
  const pincode = pinMatch?.[1];
  const locality = firstPart.replace(/\(\s*[1-9]\d{5}\s*\)/g, '').trim();

  if (parts.length >= 3) {
    return {
      raw,
      locality,
      pincode,
      district: parts[parts.length - 2].replace(/\(\s*[1-9]\d{5}\s*\)/g, '').trim(),
      state: parts[parts.length - 1],
    };
  }

  if (parts.length === 2) {
    return {
      raw,
      locality,
      pincode,
      district: locality,
      state: parts[1],
    };
  }

  return {
    raw,
    locality,
    pincode,
    district: locality,
    state: '',
  };
}

/**
 * Scores how closely two city/PIN-code labels match:
 * 3 = exact string match, 2 = same 6-digit PIN, 1 = same city/district & state (when neither specifies a PIN), 0 = no match.
 */
export function getCityMatchScore(cityA: string, cityB: string): number {
  const aRaw = cityA.trim();
  const bRaw = cityB.trim();
  if (!aRaw || !bRaw) return 0;
  if (aRaw.toLowerCase() === bRaw.toLowerCase()) return 3;

  const a = parseCityLabel(aRaw);
  const b = parseCityLabel(bRaw);

  // Enforce strict postal-code matching whenever either location has a 6-digit PIN
  if (a.pincode || b.pincode) {
    return a.pincode && b.pincode && a.pincode === b.pincode ? 2 : 0;
  }

  const aState = normalizeStateToken(a.state);
  const bState = normalizeStateToken(b.state);
  if (aState && bState && aState !== bState) {
    return 0;
  }

  const aDistrict = normalizePlaceToken(a.district);
  const bDistrict = normalizePlaceToken(b.district);
  const aLocality = normalizePlaceToken(a.locality);
  const bLocality = normalizePlaceToken(b.locality);

  if (
    (aDistrict && bDistrict && aDistrict === bDistrict) ||
    (aLocality && bLocality && aLocality === bLocality) ||
    (aDistrict && bLocality && aDistrict === bLocality) ||
    (aLocality && bDistrict && aLocality === bDistrict)
  ) {
    return 1;
  }

  return 0;
}

export function doCitiesMatch(cityA: string, cityB: string): boolean {
  return getCityMatchScore(cityA, cityB) > 0;
}
