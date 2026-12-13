export interface IndianCity {
  name: string;
  state: string;
  aliases?: string[];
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
  return `${city.name}, ${city.state}`;
}

export const ALL_INDIAN_CITY_LABELS: string[] = INDIAN_CITIES.map(
  formatIndianCity
);

export const DEFAULT_INDIAN_CITY = 'Mumbai, Maharashtra';
