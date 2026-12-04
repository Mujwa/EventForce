import type { CountryGeo, CountyGeo } from '../types/domain';

export const COUNTRIES: CountryGeo[] = [
  {
    isoCode: 'KE',
    name: 'Kenya',
    callingCode: '+254',
    labels: {
      region: 'Administrative Region',
      county: 'County',
      constituency: 'Constituency',
      ward: 'Ward',
      town: 'Nearest Town / Locality',
    },
    regions: [
      { code: 'NBO', name: 'Nairobi' },
      { code: 'CEN', name: 'Central' },
      { code: 'CST', name: 'Coast' },
      { code: 'EST', name: 'Eastern' },
      { code: 'NEP', name: 'North Eastern' },
      { code: 'NYZ', name: 'Nyanza' },
      { code: 'RFT', name: 'Rift Valley' },
      { code: 'WST', name: 'Western' },
    ],
  },
  {
    isoCode: 'UG',
    name: 'Uganda',
    callingCode: '+256',
    labels: {
      region: 'Region',
      county: 'District',
      constituency: 'Constituency',
      ward: 'Sub-county / Parish',
      town: 'Nearest Town',
    },
    regions: [
      { code: 'UGA-C', name: 'Central Region' },
      { code: 'UGA-E', name: 'Eastern Region' },
      { code: 'UGA-N', name: 'Northern Region' },
      { code: 'UGA-W', name: 'Western Region' },
    ],
  },
  {
    isoCode: 'TZ',
    name: 'Tanzania',
    callingCode: '+255',
    labels: {
      region: 'Zone',
      county: 'Region',
      constituency: 'District / Constituency',
      ward: 'Ward',
      town: 'Nearest Town',
    },
    regions: [
      { code: 'TZA-CST', name: 'Coastal Zone' },
      { code: 'TZA-NTH', name: 'Northern Zone' },
      { code: 'TZA-LKE', name: 'Lake Zone' },
    ],
  },
  {
    isoCode: 'RW',
    name: 'Rwanda',
    callingCode: '+250',
    labels: {
      region: 'Province',
      county: 'District',
      constituency: 'Sector',
      ward: 'Cell',
      town: 'Nearest Town / Trading Centre',
    },
    regions: [
      { code: 'RWA-KGL', name: 'Kigali City' },
      { code: 'RWA-EST', name: 'Eastern Province' },
      { code: 'RWA-STH', name: 'Southern Province' },
    ],
  },
  {
    isoCode: 'NG',
    name: 'Nigeria',
    callingCode: '+234',
    labels: {
      region: 'Geopolitical Zone',
      county: 'State',
      constituency: 'Local Government Area (LGA)',
      ward: 'Ward',
      town: 'Nearest City / Town',
    },
    regions: [
      { code: 'NGA-SW', name: 'South West' },
      { code: 'NGA-NC', name: 'North Central' },
    ],
  },
  {
    isoCode: 'ZA',
    name: 'South Africa',
    callingCode: '+27',
    labels: {
      region: 'Region',
      county: 'Province',
      constituency: 'Municipality',
      ward: 'Ward',
      town: 'Nearest Town / Suburb',
    },
    regions: [
      { code: 'ZAF-GP', name: 'Gauteng' },
      { code: 'ZAF-WC', name: 'Western Cape' },
    ],
  },
  {
    isoCode: 'GB',
    name: 'United Kingdom',
    callingCode: '+44',
    labels: {
      region: 'Nation / Region',
      county: 'County / Council Area',
      constituency: 'Parliamentary Constituency',
      ward: 'Electoral Ward',
      town: 'Nearest Town / City',
    },
    regions: [
      { code: 'GBR-LDN', name: 'Greater London' },
      { code: 'GBR-NW', name: 'North West England' },
      { code: 'GBR-SCT', name: 'Scotland' },
    ],
  },
  {
    isoCode: 'US',
    name: 'United States',
    callingCode: '+1',
    labels: {
      region: 'Census Region',
      county: 'State',
      constituency: 'County / Congressional District',
      ward: 'Precinct / Locality',
      town: 'Nearest City / Town',
    },
    regions: [
      { code: 'USA-NE', name: 'Northeast' },
      { code: 'USA-W', name: 'West' },
      { code: 'USA-S', name: 'South' },
    ],
  },
];

// All 47 Kenyan Counties (codes 001–047) with coordinates, regions, constituencies, wards, and towns
export const KENYA_COUNTIES: CountyGeo[] = [
  { code: '001', name: 'Mombasa', countryIso: 'KE', regionCode: 'CST', regionName: 'Coast', lat: -4.0435, lng: 39.6682, targetDefault: 450, constituencies: [
    { code: '001-1', name: 'Mvita', wards: ['Mji Wa Kale / Makadara', 'Tudor', 'Tononoka', 'Shimanzi / Ganjoni', 'Majengo'], towns: ['Mombasa CBD', 'Tudor', 'Ganjoni'] },
    { code: '001-2', name: 'Nyali', wards: ['Frere Town', 'Ziwa La Ng\'ombe', 'Mkomani', 'Kongowea', 'Kadzandani'], towns: ['Nyali', 'Kongowea', 'Bamburi'] },
    { code: '001-3', name: 'Likoni', wards: ['Mtongwe', 'Shika Adabu', 'Bofu', 'Likoni', 'Timbwani'], towns: ['Likoni', 'Mtongwe'] },
    { code: '001-4', name: 'Kisauni', wards: ['Mjambere', 'Junda', 'Bamburi', 'Mwakirunge', 'Mtopanga', 'Magogoni', 'Shanzu'], towns: ['Bamburi', 'Shanzu', 'Mtwapa Border'] },
  ]},
  { code: '002', name: 'Kwale', countryIso: 'KE', regionCode: 'CST', regionName: 'Coast', lat: -4.1737, lng: 39.4521, targetDefault: 220, constituencies: [
    { code: '002-1', name: 'Msambweni', wards: ['Gombato Bongwe', 'Ukunda', 'Kinondo', 'Ramisi'], towns: ['Ukunda', 'Diani', 'Msambweni'] },
    { code: '002-2', name: 'Matuga', wards: ['Tsimba Golini', 'Waa', 'Tiwi', 'Kubo South', 'Mkongani'], towns: ['Kwale Town', 'Tiwi'] },
  ]},
  { code: '003', name: 'Kilifi', countryIso: 'KE', regionCode: 'CST', regionName: 'Coast', lat: -3.6305, lng: 39.8499, targetDefault: 300, constituencies: [
    { code: '003-1', name: 'Kilifi North', wards: ['Tezo', 'Sokoni', 'Kibarani', 'Dabaso', 'Matsangoni', 'Watamu', 'Mnarani'], towns: ['Kilifi Town', 'Watamu'] },
    { code: '003-2', name: 'Malindi', wards: ['Jilore', 'Kakuyuni', 'Ganda', 'Malindi Town', 'Shella'], towns: ['Malindi', 'Ganda'] },
  ]},
  { code: '004', name: 'Tana River', countryIso: 'KE', regionCode: 'CST', regionName: 'Coast', lat: -1.5067, lng: 40.0329, targetDefault: 150, constituencies: [
    { code: '004-1', name: 'Galole', wards: ['Wayu', 'Kinakomba', 'Mikinduni', 'Chewani'], towns: ['Hola', 'Wayu'] },
  ]},
  { code: '005', name: 'Lamu', countryIso: 'KE', regionCode: 'CST', regionName: 'Coast', lat: -2.2717, lng: 40.902, targetDefault: 120, constituencies: [
    { code: '005-1', name: 'Lamu West', wards: ['Shella', 'Mkomani', 'Hindi', 'Mkunumbi', 'Hongwe', 'Witu', 'Bahari'], towns: ['Lamu Town', 'Mpeketoni', 'Witu'] },
  ]},
  { code: '006', name: 'Taita-Taveta', countryIso: 'KE', regionCode: 'CST', regionName: 'Coast', lat: -3.3161, lng: 38.485, targetDefault: 180, constituencies: [
    { code: '006-1', name: 'Voi', wards: ['Mbololo', 'Sagalla', 'Kaloleni', 'Marungu', 'Kasigau', 'Ngolia'], towns: ['Voi', 'Maungu'] },
  ]},
  { code: '007', name: 'Garissa', countryIso: 'KE', regionCode: 'NEP', regionName: 'North Eastern', lat: -0.4532, lng: 39.646, targetDefault: 200, constituencies: [
    { code: '007-1', name: 'Garissa Township', wards: ['Waberi', 'Galbet', 'Township', 'Iftin'], towns: ['Garissa Town', 'Bula Mzuri'] },
  ]},
  { code: '008', name: 'Wajir', countryIso: 'KE', regionCode: 'NEP', regionName: 'North Eastern', lat: 1.7471, lng: 40.0573, targetDefault: 180, constituencies: [
    { code: '008-1', name: 'Wajir East', wards: ['Wagberi', 'Township', 'Barwago', 'Khorof/Harar'], towns: ['Wajir Town'] },
  ]},
  { code: '009', name: 'Mandera', countryIso: 'KE', regionCode: 'NEP', regionName: 'North Eastern', lat: 3.9366, lng: 41.867, targetDefault: 180, constituencies: [
    { code: '009-1', name: 'Mandera East', wards: ['Arabia', 'Bulla Mpya', 'Khalalio', 'Neboi', 'Township'], towns: ['Mandera Town'] },
  ]},
  { code: '010', name: 'Marsabit', countryIso: 'KE', regionCode: 'EST', regionName: 'Eastern', lat: 2.3284, lng: 37.9899, targetDefault: 150, constituencies: [
    { code: '010-1', name: 'Saku', wards: ['Sagante/Jaldesa', 'Karare', 'Marsabit Central'], towns: ['Marsabit Town', 'Karare'] },
  ]},
  { code: '011', name: 'Isiolo', countryIso: 'KE', regionCode: 'EST', regionName: 'Eastern', lat: 0.3546, lng: 37.5822, targetDefault: 140, constituencies: [
    { code: '011-1', name: 'Isiolo North', wards: ['Wabera', 'Bulla Pesa', 'Burat', 'Ngaremara', 'Oldonyiro'], towns: ['Isiolo Town'] },
  ]},
  { code: '012', name: 'Meru', countryIso: 'KE', regionCode: 'EST', regionName: 'Eastern', lat: 0.0463, lng: 37.6559, targetDefault: 360, constituencies: [
    { code: '012-1', name: 'Imenti North', wards: ['Municipality', 'Ntima East', 'Ntima West', 'Nyaki West', 'Nyaki East'], towns: ['Meru Town', 'Makutano'] },
    { code: '012-2', name: 'Igembe South', wards: ['Maua', 'Kiegoi/Antubochiu', 'Athiru Gaiti', 'Akachiu', 'Kanuni'], towns: ['Maua', 'Kangeta'] },
  ]},
  { code: '013', name: 'Tharaka-Nithi', countryIso: 'KE', regionCode: 'EST', regionName: 'Eastern', lat: -0.3072, lng: 38.068, targetDefault: 180, constituencies: [
    { code: '013-1', name: 'Chuka/Igambang\'ombe', wards: ['Mariani', 'Karingani', 'Magumoni', 'Mugwe', 'Igambang\'ombe'], towns: ['Chuka', 'Kathwana'] },
  ]},
  { code: '014', name: 'Embu', countryIso: 'KE', regionCode: 'EST', regionName: 'Eastern', lat: -0.5389, lng: 37.4583, targetDefault: 220, constituencies: [
    { code: '014-1', name: 'Manyatta', wards: ['Ruguru/Ngandori', 'Kithimu', 'Nginda', 'Mbeti North', 'Kirimari', 'Gaturi South'], towns: ['Embu Town', 'Kangaru'] },
  ]},
  { code: '015', name: 'Kitui', countryIso: 'KE', regionCode: 'EST', regionName: 'Eastern', lat: -1.367, lng: 38.0106, targetDefault: 280, constituencies: [
    { code: '015-1', name: 'Kitui Central', wards: ['Miambani', 'Township', 'Kyangwithya West', 'Mulango', 'Kyangwithya East'], towns: ['Kitui Town', 'Kalundu'] },
  ]},
  { code: '016', name: 'Machakos', countryIso: 'KE', regionCode: 'EST', regionName: 'Eastern', lat: -1.5177, lng: 37.2634, targetDefault: 340, constituencies: [
    { code: '016-1', name: 'Machakos Town', wards: ['Kalama', 'Mua', 'Mutituni', 'Machakos Central', 'Mumbuni North', 'Muvuti/Kiima-Kimwe', 'Kola'], towns: ['Machakos Town', 'Katoloni'] },
    { code: '016-2', name: 'Mavoko', wards: ['Athi River', 'Kinanie', 'Muthwani', 'Syokimau/Mulolongo'], towns: ['Athi River', 'Syokimau', 'Mlolongo'] },
  ]},
  { code: '017', name: 'Makueni', countryIso: 'KE', regionCode: 'EST', regionName: 'Eastern', lat: -1.8041, lng: 37.6203, targetDefault: 260, constituencies: [
    { code: '017-1', name: 'Makueni', wards: ['Wote', 'Muvau/Kikuumini', 'Mavindini', 'Kitise/Kithuki', 'Kathonzweni', 'Nzaui/Kilili/Kalamba', 'Mbitini'], towns: ['Wote', 'Emali'] },
  ]},
  { code: '018', name: 'Nyandarua', countryIso: 'KE', regionCode: 'CEN', regionName: 'Central', lat: -0.1804, lng: 36.3822, targetDefault: 210, constituencies: [
    { code: '018-1', name: 'Ol Kalou', wards: ['Karau', 'Kanjuiri Range', 'Mirangine', 'Kaimbaga', 'Rurii'], towns: ['Ol Kalou', 'Mirangine'] },
  ]},
  { code: '019', name: 'Nyeri', countryIso: 'KE', regionCode: 'CEN', regionName: 'Central', lat: -0.4197, lng: 36.9553, targetDefault: 280, constituencies: [
    { code: '019-1', name: 'Nyeri Town', wards: ['Kiganjo/Mathari', 'Rware', 'Gatitu/Muruguru', 'Ruring\'u', 'Kamakwa/Mukaro'], towns: ['Nyeri Town', 'Kiganjo', 'Ruring\'u'] },
  ]},
  { code: '020', name: 'Kirinyaga', countryIso: 'KE', regionCode: 'CEN', regionName: 'Central', lat: -0.6591, lng: 37.3827, targetDefault: 220, constituencies: [
    { code: '020-1', name: 'Kirinyaga Central', wards: ['Mutira', 'Kanyeki-Ini', 'Kerugoya', 'Inoi'], towns: ['Kerugoya', 'Kutus'] },
  ]},
  { code: '021', name: 'Murang\'a', countryIso: 'KE', regionCode: 'CEN', regionName: 'Central', lat: -0.7839, lng: 37.04, targetDefault: 290, constituencies: [
    { code: '021-1', name: 'Kiharu', wards: ['Wangu', 'Mugoiri', 'Mbiri', 'Township', 'Murarandia', 'Gaturi'], towns: ['Murang\'a Town', 'Kenol'] },
  ]},
  { code: '022', name: 'Kiambu', countryIso: 'KE', regionCode: 'CEN', regionName: 'Central', lat: -1.1714, lng: 36.8356, targetDefault: 480, constituencies: [
    { code: '022-1', name: 'Thika Town', wards: ['Township', 'Kamenu', 'Hospital', 'Gatuanyaga', 'Ngoliba'], towns: ['Thika', 'Makongeni'] },
    { code: '022-2', name: 'Ruiru', wards: ['Gitothua', 'Biashara', 'Gatongora', 'Kahawa Sukari', 'Kahawa Wendani', 'Kiuu', 'Mwiki', 'Mwihoko'], towns: ['Ruiru', 'Kahawa Sukari', 'Kimbo'] },
    { code: '022-3', name: 'Kikuyu', wards: ['Karai', 'Nachu', 'Sigona', 'Kikuyu', 'Kinoo'], towns: ['Kikuyu', 'Kinoo'] },
  ]},
  { code: '023', name: 'Turkana', countryIso: 'KE', regionCode: 'RFT', regionName: 'Rift Valley', lat: 3.119, lng: 35.5964, targetDefault: 200, constituencies: [
    { code: '023-1', name: 'Turkana Central', wards: ['Kerio Delta', 'Kang\'atotha', 'Kalokol', 'Lodwar Township', 'Kanamkemer'], towns: ['Lodwar', 'Kalokol'] },
  ]},
  { code: '024', name: 'West Pokot', countryIso: 'KE', regionCode: 'RFT', regionName: 'Rift Valley', lat: 1.621, lng: 35.119, targetDefault: 170, constituencies: [
    { code: '024-1', name: 'Kapenguria', wards: ['Riwo', 'Kapenguria', 'Mnagei', 'Siyoi', 'Endugh', 'Sook'], towns: ['Kapenguria', 'Makutano'] },
  ]},
  { code: '025', name: 'Samburu', countryIso: 'KE', regionCode: 'RFT', regionName: 'Rift Valley', lat: 1.2155, lng: 36.9541, targetDefault: 140, constituencies: [
    { code: '025-1', name: 'Samburu West', wards: ['Lodokejek', 'Suguta Marmar', 'Maralal', 'Loosuk', 'Poro'], towns: ['Maralal'] },
  ]},
  { code: '026', name: 'Trans Nzoia', countryIso: 'KE', regionCode: 'RFT', regionName: 'Rift Valley', lat: 1.0157, lng: 35.0062, targetDefault: 260, constituencies: [
    { code: '026-1', name: 'Kiminini', wards: ['Kiminini', 'Waitaluk', 'Sirende', 'Hospital', 'Sikhendu', 'Nabiswa'], towns: ['Kitale', 'Kiminini'] },
  ]},
  { code: '027', name: 'Uasin Gishu', countryIso: 'KE', regionCode: 'RFT', regionName: 'Rift Valley', lat: 0.5143, lng: 35.2698, targetDefault: 380, constituencies: [
    { code: '027-1', name: 'Kapseret', wards: ['Simat/Kapseret', 'Kipkenyo', 'Ngeria', 'Megun', 'Langas'], towns: ['Eldoret', 'Langas'] },
    { code: '027-2', name: 'Ainabkoi', wards: ['Kapsoya', 'Kaptagat', 'Ainabkoi/Olare'], towns: ['Eldoret East', 'Kapsoya'] },
  ]},
  { code: '028', name: 'Elgeyo-Marakwet', countryIso: 'KE', regionCode: 'RFT', regionName: 'Rift Valley', lat: 0.6703, lng: 35.5083, targetDefault: 180, constituencies: [
    { code: '028-1', name: 'Keiyo North', wards: ['Emsoo', 'Kamariny', 'Kapchemutwa', 'Tambach'], towns: ['Iten', 'Tambach'] },
  ]},
  { code: '029', name: 'Nandi', countryIso: 'KE', regionCode: 'RFT', regionName: 'Rift Valley', lat: 0.1836, lng: 35.1269, targetDefault: 240, constituencies: [
    { code: '029-1', name: 'Emgwen', wards: ['Chepkumia', 'Kapkangani', 'Kapsabet', 'Kilibwoni'], towns: ['Kapsabet'] },
  ]},
  { code: '030', name: 'Baringo', countryIso: 'KE', regionCode: 'RFT', regionName: 'Rift Valley', lat: 0.4667, lng: 35.9667, targetDefault: 200, constituencies: [
    { code: '030-1', name: 'Baringo Central', wards: ['Kabarnet', 'Sacho', 'Tenges', 'Ewalel Chapchap', 'Kapropita'], towns: ['Kabarnet'] },
  ]},
  { code: '031', name: 'Laikipia', countryIso: 'KE', regionCode: 'RFT', regionName: 'Rift Valley', lat: 0.3606, lng: 36.7819, targetDefault: 210, constituencies: [
    { code: '031-1', name: 'Laikipia East', wards: ['Ngobit', 'Tigithi', 'Thingithu', 'Nanyuki', 'Umande'], towns: ['Nanyuki'] },
  ]},
  { code: '032', name: 'Nakuru', countryIso: 'KE', regionCode: 'RFT', regionName: 'Rift Valley', lat: -0.3031, lng: 36.08, targetDefault: 460, constituencies: [
    { code: '032-1', name: 'Nakuru Town East', wards: ['Biashara', 'Kivumbini', 'Flamingo', 'Menengai', 'Nakuru East'], towns: ['Nakuru City', 'Lanet'] },
    { code: '032-2', name: 'Naivasha', wards: ['Biashara', 'Hells Gate', 'Lake View', 'Mai Mahiu', 'Maiella', 'Olkaria', 'Naivasha East', 'Viwandani'], towns: ['Naivasha', 'Mai Mahiu'] },
  ]},
  { code: '033', name: 'Narok', countryIso: 'KE', regionCode: 'RFT', regionName: 'Rift Valley', lat: -1.0783, lng: 35.8601, targetDefault: 230, constituencies: [
    { code: '033-1', name: 'Narok North', wards: ['Olpusimoru', 'Olokurto', 'Narok Town', 'Nkareta', 'Olorropil', 'Melili'], towns: ['Narok Town'] },
  ]},
  { code: '034', name: 'Kajiado', countryIso: 'KE', regionCode: 'RFT', regionName: 'Rift Valley', lat: -1.8524, lng: 36.7768, targetDefault: 310, constituencies: [
    { code: '034-1', name: 'Kajiado North', wards: ['Olkeri', 'Ongata Rongai', 'Nkaimurunya', 'Oloolua', 'Ngong'], towns: ['Ongata Rongai', 'Ngong', 'Kiserian'] },
    { code: '034-2', name: 'Kajiado East', wards: ['Kaputiei North', 'Kitengela', 'Oloosirkon/Sholinke', 'Kenyawa-Poka', 'Imaroro'], towns: ['Kitengela', 'Isinya'] },
  ]},
  { code: '035', name: 'Kericho', countryIso: 'KE', regionCode: 'RFT', regionName: 'Rift Valley', lat: -0.3689, lng: 35.2863, targetDefault: 260, constituencies: [
    { code: '035-1', name: 'Ainamoi', wards: ['Kapsoit', 'Ainamoi', 'Kapkugerwet', 'Kipchebor', 'Kipchimchim', 'Kapsaos'], towns: ['Kericho Town'] },
  ]},
  { code: '036', name: 'Bomet', countryIso: 'KE', regionCode: 'RFT', regionName: 'Rift Valley', lat: -0.7813, lng: 35.3416, targetDefault: 240, constituencies: [
    { code: '036-1', name: 'Bomet Central', wards: ['Silibwet Township', 'Ndaraweta', 'Singorwet', 'Chesoen', 'Mutarakwa'], towns: ['Bomet Town', 'Silibwet'] },
  ]},
  { code: '037', name: 'Kakamega', countryIso: 'KE', regionCode: 'WST', regionName: 'Western', lat: 0.2827, lng: 34.7519, targetDefault: 400, constituencies: [
    { code: '037-1', name: 'Lurambi', wards: ['Butsotso East', 'Butsotso South', 'Butsotso Central', 'Sheywe', 'Mahiakalo', 'Shirere'], towns: ['Kakamega Town'] },
  ]},
  { code: '038', name: 'Vihiga', countryIso: 'KE', regionCode: 'WST', regionName: 'Western', lat: 0.0768, lng: 34.7078, targetDefault: 200, constituencies: [
    { code: '038-1', name: 'Vihiga', wards: ['Lugaga-Wamuluma', 'South Maragoli', 'Central Maragoli', 'Mungoma'], towns: ['Mbale', 'Chavakali'] },
  ]},
  { code: '039', name: 'Bungoma', countryIso: 'KE', regionCode: 'WST', regionName: 'Western', lat: 0.5635, lng: 34.5606, targetDefault: 340, constituencies: [
    { code: '039-1', name: 'Kanduyi', wards: ['Bukembe West', 'Bukembe East', 'Township', 'Khalaba', 'Musikoma', 'East Sang\'alo', 'Marakaru/Tuuti', 'West Sang\'alo'], towns: ['Bungoma Town', 'Kanduyi'] },
  ]},
  { code: '040', name: 'Busia', countryIso: 'KE', regionCode: 'WST', regionName: 'Western', lat: 0.4608, lng: 34.1115, targetDefault: 220, constituencies: [
    { code: '040-1', name: 'Matayos', wards: ['Bukhayo West', 'Mayenje', 'Matayos South', 'Busibwabo', 'Burumba'], towns: ['Busia Town'] },
  ]},
  { code: '041', name: 'Siaya', countryIso: 'KE', regionCode: 'NYZ', regionName: 'Nyanza', lat: 0.0617, lng: 34.2881, targetDefault: 260, constituencies: [
    { code: '041-1', name: 'Alego Usonga', wards: ['Usonga', 'West Alego', 'Central Alego', 'Siaya Township', 'North Alego', 'South East Alego'], towns: ['Siaya Town'] },
  ]},
  { code: '042', name: 'Kisumu', countryIso: 'KE', regionCode: 'NYZ', regionName: 'Nyanza', lat: -0.0917, lng: 34.768, targetDefault: 420, constituencies: [
    { code: '042-1', name: 'Kisumu Central', wards: ['Railways', 'Migosi', 'Shaurimoyo Kaloleni', 'Market Milimani', 'Kondele', 'Nyalenda B'], towns: ['Kisumu City', 'Kondele', 'Milimani'] },
    { code: '042-2', name: 'Kisumu East', wards: ['Kajulu', 'Kolwa East', 'Manyatta B', 'Nyalenda A', 'Kolwa Central'], towns: ['Mamboleo', 'Manyatta'] },
  ]},
  { code: '043', name: 'Homa Bay', countryIso: 'KE', regionCode: 'NYZ', regionName: 'Nyanza', lat: -0.5273, lng: 34.4571, targetDefault: 270, constituencies: [
    { code: '043-1', name: 'Homa Bay Town', wards: ['Homa Bay Central', 'Homa Bay Arujo', 'Homa Bay West', 'Homa Bay East'], towns: ['Homa Bay Town'] },
  ]},
  { code: '044', name: 'Migori', countryIso: 'KE', regionCode: 'NYZ', regionName: 'Nyanza', lat: -1.0634, lng: 34.4731, targetDefault: 250, constituencies: [
    { code: '044-1', name: 'Suna East', wards: ['God Jope', 'Suna Central', 'Kakrao', 'Kwa'], towns: ['Migori Town'] },
  ]},
  { code: '045', name: 'Kisii', countryIso: 'KE', regionCode: 'NYZ', regionName: 'Nyanza', lat: -0.6817, lng: 34.7667, targetDefault: 320, constituencies: [
    { code: '045-1', name: 'Kitutu Chache South', wards: ['Bogusero', 'Bogeka', 'Nyakoe', 'Kitutu Central', 'Nyatieko'], towns: ['Kisii Town'] },
  ]},
  { code: '046', name: 'Nyamira', countryIso: 'KE', regionCode: 'NYZ', regionName: 'Nyanza', lat: -0.5633, lng: 34.9358, targetDefault: 210, constituencies: [
    { code: '046-1', name: 'West Mugirango', wards: ['Nyamaiya', 'Bogichora', 'Bosamaro', 'Bonyamatuta', 'Township'], towns: ['Nyamira Town'] },
  ]},
  { code: '047', name: 'Nairobi', countryIso: 'KE', regionCode: 'NBO', regionName: 'Nairobi', lat: -1.2921, lng: 36.8219, targetDefault: 800, constituencies: [
    { code: '047-1', name: 'Westlands', wards: ['Kitisuru', 'Parklands/Highridge', 'Karura', 'Kangemi', 'Mountain View'], towns: ['Westlands', 'Parklands', 'Kangemi'] },
    { code: '047-2', name: 'Langata', wards: ['Karen', 'Nairobi West', 'Mugumo-Ini', 'South C', 'Nyayo Highrise'], towns: ['Karen', 'South C', 'Nairobi West'] },
    { code: '047-3', name: 'Starehe', wards: ['Nairobi Central', 'Ngara', 'Pangani', 'Ziwani/Kariokor', 'Landimawe', 'Nairobi South'], towns: ['Nairobi CBD', 'Ngara', 'Pangani'] },
    { code: '047-4', name: 'Kasarani', wards: ['Clay City', 'Mwiki', 'Kasarani', 'Njiru', 'Ruai'], towns: ['Kasarani', 'Roysambu', 'Ruai'] },
    { code: '047-5', name: 'Embakasi East', wards: ['Upper Savanna', 'Lower Savanna', 'Embakasi', 'Utawala', 'Mihango'], towns: ['Utawala', 'Embakasi', 'Donholm'] },
    { code: '047-6', name: 'Kibra', wards: ['Laini Saba', 'Lindi', 'Makina', 'Woodley/Kenyatta Golf Course', 'Sarang\'ombe'], towns: ['Kibra', 'Woodley'] },
  ]},
];

// International Administrative Divisions so non-Kenyan users get native local divisions
export const INTERNATIONAL_DIVISIONS: Record<string, CountyGeo[]> = {
  UG: [
    { code: 'UG-KLA', name: 'Kampala', countryIso: 'UG', regionCode: 'UGA-C', regionName: 'Central Region', lat: 0.3476, lng: 32.5825, targetDefault: 300, constituencies: [
      { code: 'UG-KLA-1', name: 'Kampala Central', wards: ['Nakasero', 'Kololo', 'Kamwokya'], towns: ['Kampala CBD', 'Kololo'] },
      { code: 'UG-KLA-2', name: 'Makindye', wards: ['Kabalagala', 'Muyenga', 'Nsambya'], towns: ['Kabalagala', 'Muyenga'] },
    ]},
    { code: 'UG-WAK', name: 'Wakiso', countryIso: 'UG', regionCode: 'UGA-C', regionName: 'Central Region', lat: 0.4044, lng: 32.4594, targetDefault: 220, constituencies: [
      { code: 'UG-WAK-1', name: 'Entebbe Municipality', wards: ['Entebbe Central', 'Kiwafu'], towns: ['Entebbe'] },
    ]},
  ],
  TZ: [
    { code: 'TZ-DAR', name: 'Dar es Salaam', countryIso: 'TZ', regionCode: 'TZA-CST', regionName: 'Coastal Zone', lat: -6.7924, lng: 39.2083, targetDefault: 320, constituencies: [
      { code: 'TZ-DAR-1', name: 'Ilala', wards: ['Kariakoo', 'Upanga', 'Kivukoni'], towns: ['Dar es Salaam CBD', 'Kariakoo'] },
      { code: 'TZ-DAR-2', name: 'Kinondoni', wards: ['Msasani', 'Mikocheni', 'Oysterbay'], towns: ['Msasani', 'Mikocheni'] },
    ]},
    { code: 'TZ-ARU', name: 'Arusha', countryIso: 'TZ', regionCode: 'TZA-NTH', regionName: 'Northern Zone', lat: -3.3869, lng: 36.683, targetDefault: 200, constituencies: [
      { code: 'TZ-ARU-1', name: 'Arusha Urban', wards: ['Sekei', 'Kaloleni', 'Themi'], towns: ['Arusha City'] },
    ]},
  ],
  RW: [
    { code: 'RW-GAS', name: 'Gasabo', countryIso: 'RW', regionCode: 'RWA-KGL', regionName: 'Kigali City', lat: -1.9441, lng: 30.0619, targetDefault: 240, constituencies: [
      { code: 'RW-GAS-1', name: 'Kimihurura', wards: ['Kamukina', 'Kimihurura', 'Rugando'], towns: ['Kigali Heights', 'Kimihurura'] },
    ]},
  ],
  NG: [
    { code: 'NG-LA', name: 'Lagos State', countryIso: 'NG', regionCode: 'NGA-SW', regionName: 'South West', lat: 6.5244, lng: 3.3792, targetDefault: 450, constituencies: [
      { code: 'NG-LA-1', name: 'Eti-Osa', wards: ['Victoria Island', 'Ikoyi', 'Lekki Phase 1'], towns: ['Victoria Island', 'Lekki'] },
    ]},
  ],
  ZA: [
    { code: 'ZA-JHB', name: 'Gauteng', countryIso: 'ZA', regionCode: 'ZAF-GP', regionName: 'Gauteng', lat: -26.2041, lng: 28.0473, targetDefault: 300, constituencies: [
      { code: 'ZA-JHB-1', name: 'City of Johannesburg', wards: ['Sandton', 'Rosebank', 'Braamfontein'], towns: ['Johannesburg', 'Sandton'] },
    ]},
  ],
  GB: [
    { code: 'GB-LDN', name: 'Greater London', countryIso: 'GB', regionCode: 'GBR-LDN', regionName: 'Greater London', lat: 51.5072, lng: -0.1276, targetDefault: 250, constituencies: [
      { code: 'GB-LDN-1', name: 'Cities of London and Westminster', wards: ['West End', 'St James\'s', 'Marylebone'], towns: ['Central London', 'Westminster'] },
    ]},
  ],
  US: [
    { code: 'US-CA', name: 'California', countryIso: 'US', regionCode: 'USA-W', regionName: 'West', lat: 37.7749, lng: -122.4194, targetDefault: 280, constituencies: [
      { code: 'US-CA-1', name: 'San Francisco County', wards: ['District 3', 'District 6', 'Mission'], towns: ['San Francisco'] },
    ]},
  ],
};

export function getDivisionsForCountry(countryIso: string): CountyGeo[] {
  if (countryIso === 'KE') return KENYA_COUNTIES;
  return INTERNATIONAL_DIVISIONS[countryIso] ?? [];
}

export function getCountryByIso(countryIso: string): CountryGeo {
  return COUNTRIES.find((c) => c.isoCode === countryIso) ?? COUNTRIES[0];
}
