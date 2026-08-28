// Central Application Constants & Configuration - Single Source of Truth

export const TMDB_KEY = 'b445400ff2b0b33483ea4974026293e3';
export const TMDB_BASE = 'https://api.themoviedb.org/3';
export const IMG_W342 = 'https://image.tmdb.org/t/p/w342';
export const IMG_W500 = 'https://image.tmdb.org/t/p/w500';
export const IMG_W780 = 'https://image.tmdb.org/t/p/w780';
export const IMG_ORI = 'https://image.tmdb.org/t/p/original';

export const EN_MONTHS = ['January','February','March','April','May','June','July','August','September','October','November','December'];
export const BN_DIGITS = '০১২৩৪৫৬৭৮৯';

export const CATS = [
  { id:'hi', label:'হিন্দি মুভি', cls:'cat-hi', type:'lang', lang:'hi' },
  { id:'ta', label:'তামিল মুভি', cls:'cat-ta', type:'lang', lang:'ta' },
  { id:'te', label:'তেলেগু মুভি', cls:'cat-te', type:'lang', lang:'te' },
  { id:'bn', label:'বাংলা মুভি', cls:'cat-bn', type:'lang', lang:'bn' },
  { id:'en', label:'ইংলিশ মুভি', cls:'cat-en', type:'lang', lang:'en' },
];

export const ALL_CATS = [
  {id:'hi', label:'Bollywood (Hindi)', iconType:'lang-in', type:'lang', lang:'hi'},
  {id:'bn', label:'Bengali Cinema', iconType:'lang-bn', type:'lang', lang:'bn'},
  {id:'en', label:'Hollywood (English)', iconType:'lang-us', type:'lang', lang:'en'},
  {id:'ko', label:'Korean Cinema', iconType:'film', type:'lang', lang:'ko'},
  {id:'ja', label:'Japanese Cinema', iconType:'film', type:'lang', lang:'ja'},
  {id:'zh', label:'Chinese Cinema', iconType:'film', type:'lang', lang:'zh'},
  {id:'ta', label:'Tamil Cinema', iconType:'film', type:'lang', lang:'ta'},
  {id:'te', label:'Telugu Cinema', iconType:'film', type:'lang', lang:'te'},
  {id:'ml', label:'Malayalam Cinema', iconType:'film', type:'lang', lang:'ml'},
  {id:'kn', label:'Kannada Cinema', iconType:'film', type:'lang', lang:'kn'},
  {id:'tr', label:'Turkish Cinema', iconType:'film', type:'lang', lang:'tr'},
  {id:'es', label:'Spanish Cinema', iconType:'film', type:'lang', lang:'es'},
  {id:'th', label:'Thai Cinema', iconType:'film', type:'lang', lang:'th'},
  {id:'mr', label:'Marathi Cinema', iconType:'film', type:'lang', lang:'mr'},
  {id:'top', label:'IMDb 7+ Top Rated', iconType:'star', type:'top'},
  {id:'4k', label:'4K Ultra HD', iconType:'sparkles', type:'quality', vote_gte:7},
  {id:'marvel', label:'Marvel & DC Universe', iconType:'film', type:'genre', keyword_ids:'180547|849'},
  {id:'anime', label:'Anime Movies', iconType:'sparkles', type:'anime'},
  {id:'action', label:'Action', iconType:'flame', type:'genre_id', genre_id:28},
  {id:'adventure', label:'Adventure', iconType:'compass', type:'genre_id', genre_id:12},
  {id:'animation', label:'Animation', iconType:'sparkles', type:'genre_id', genre_id:16},
  {id:'comedy', label:'Comedy', iconType:'smile', type:'genre_id', genre_id:35},
  {id:'crime', label:'Crime & Mystery', iconType:'shield', type:'genre_id', genre_id:80},
  {id:'documentary', label:'Documentary', iconType:'video', type:'genre_id', genre_id:99},
  {id:'drama', label:'Drama', iconType:'film', type:'genre_id', genre_id:18},
  {id:'family', label:'Family', iconType:'users', type:'genre_id', genre_id:10751},
  {id:'fantasy', label:'Fantasy & Sci-Fi', iconType:'sparkles', type:'genre_id', genre_id:14},
  {id:'horror', label:'Horror & Thriller', iconType:'flame', type:'genre_id', genre_id:27},
  {id:'music', label:'Music & Musical', iconType:'music', type:'genre_id', genre_id:10402},
  {id:'mystery', label:'Mystery', iconType:'search', type:'genre_id', genre_id:9648},
  {id:'romance', label:'Romance', iconType:'heart', type:'genre_id', genre_id:10749},
  {id:'scifi', label:'Sci-Fi', iconType:'sparkles', type:'genre_id', genre_id:878},
  {id:'thriller', label:'Thriller', iconType:'flame', type:'genre_id', genre_id:53},
  {id:'war', label:'War & Military', iconType:'shield', type:'genre_id', genre_id:10752},
  {id:'western', label:'Western', iconType:'compass', type:'genre_id', genre_id:37},
  {id:'scififantasy', label:'Sci-Fi & Fantasy', iconType:'sparkles', type:'genre_id', genre_id:'878|14'},
  {id:'historywar', label:'Historical & War', iconType:'shield', type:'genre_id', genre_id:'36|10752'},
  {id:'adult', label:'18+ Movies', iconType:'shield-alert', type:'adult'},
];

export const LANG_ROWS = [
  {lang:'hi', label:'Bollywood Hindi', iconType:'film'},
  {lang:'bn', label:'Bengali Cinema', iconType:'film'},
  {lang:'en', label:'Hollywood English', iconType:'film'},
  {lang:'ko', label:'Korean Cinema', iconType:'film'},
  {lang:'ja', label:'Japanese Cinema', iconType:'film'},
  {lang:'zh', label:'Chinese Cinema', iconType:'film'},
  {lang:'ta', label:'Tamil Cinema', iconType:'film'},
  {lang:'te', label:'Telugu Cinema', iconType:'film'},
  {lang:'ml', label:'Malayalam Cinema', iconType:'film'},
  {lang:'kn', label:'Kannada Cinema', iconType:'film'},
  {lang:'tr', label:'Turkish Cinema', iconType:'film'},
  {lang:'es', label:'Spanish Cinema', iconType:'film'},
  {lang:'th', label:'Thai Cinema', iconType:'film'},
  {lang:'mr', label:'Marathi Cinema', iconType:'film'},
];

export const NR_LANGS = [
  {lang:'hi', name:'Bollywood (Hindi)', sub:'Latest Hindi Releases & Blockbusters', theme:'#ff5722'},
  {lang:'bn', name:'Bengali Movies', sub:'Bangla Cinema, Kolkata & Dhallywood', theme:'#00b894'},
  {lang:'en', name:'Hollywood (English)', sub:'Global & International Blockbusters', theme:'#0984e3'},
  {lang:'ko', name:'Korean Cinema', sub:'K-Drama, Thrillers & Romantic Movies', theme:'#6c5ce7'},
  {lang:'ja', name:'Japanese Cinema', sub:'Anime Movies & Japanese Cinema', theme:'#fd79a8'},
  {lang:'ta', name:'Tamil Movies', sub:'Kollywood Action & Mass Entertainers', theme:'#e17055'},
  {lang:'te', name:'Telugu Movies', sub:'Tollywood Cinema & Mega Blockbusters', theme:'#00cec9'},
  {lang:'ml', name:'Malayalam Movies', sub:'Mollywood Realistic & Thriller Cinema', theme:'#a29bfe'},
  {lang:'kn', name:'Kannada Movies', sub:'Sandalwood Action & Drama Cinema', theme:'#e84393'},
  {lang:'zh', name:'Chinese Cinema', sub:'Hong Kong Martial Arts & Blockbusters', theme:'#d63031'},
  {lang:'tr', name:'Turkish Cinema', sub:'Turkish Movies & Popular Drama', theme:'#00b4d8'},
  {lang:'es', name:'Spanish Cinema', sub:'Spain & Latin America Cinema', theme:'#ff7675'},
  {lang:'th', name:'Thai Cinema', sub:'Thailand Action, Comedy & Horror', theme:'#55efc4'},
  {lang:'mr', name:'Marathi Movies', sub:'Marathi Regional Masterpieces', theme:'#b2bec3'},
];

export const MENU_MOVIES_ITEMS = [
  { id: '1080p', label: '1080p', type: '1080p' },
  { id: '4k', label: '4K UHD', type: '4k' },
  { id: 'bangla_dub', label: 'Bangla Dubbed', type: 'dub_bn' },
  { id: 'bn', label: 'Bengali Movies', type: 'lang', lang: 'bn' },
  { id: 'hi', label: 'Bollywood Movies', type: 'lang', lang: 'hi' },
  { id: 'multi_audio', label: 'Dual/Multi Audio', type: 'multi_audio' },
  { id: 'en', label: 'Hollywood Movies', type: 'lang', lang: 'en' },
  { id: 'hindi_dub', label: 'Hindi Dubbed', type: 'dub_hi' },
  { id: 'ta', label: 'Tamil Movies', type: 'lang', lang: 'ta' },
  { id: 'te', label: 'Telugu Movies', type: 'lang', lang: 'te' },
  { id: 'cartoon', label: 'Cartoon Movies', type: 'genre_id', genre_id: 16 },
  { id: 'horror_m', label: 'Horror Movies', type: 'genre_id', genre_id: 27 },
  { id: 'mr', label: 'Marathi Movies', type: 'lang', lang: 'mr' },
  { id: 'ml', label: 'Malayalam Movies', type: 'lang', lang: 'ml' },
  { id: 'kn', label: 'Kannada Movies', type: 'lang', lang: 'kn' },
  { id: 'ko', label: 'Korean Movies/Drama', type: 'lang', lang: 'ko' },
  { id: 'pa', label: 'Panjabi Movies', type: 'lang', lang: 'pa' },
  { id: 'zh', label: 'Chinese Movies', type: 'lang', lang: 'zh' },
  { id: 'ja', label: 'Japanese Movie', type: 'lang', lang: 'ja' },
  { id: 'tl', label: 'Filipino Movies', type: 'lang', lang: 'tl' },
  { id: 'ru', label: 'Russian Movies', type: 'lang', lang: 'ru' },
  { id: 'es', label: 'Spanish Movies', type: 'lang', lang: 'es' },
  { id: 'tr', label: 'Turkish Movies', type: 'lang', lang: 'tr' },
];

export const MENU_GENRES_ITEMS = [
  { id: 'anime', label: 'Anime', type: 'anime' },
  { id: 'animation', label: 'Animation', type: 'genre_id', genre_id: 16 },
  { id: 'adult', label: 'Adult', type: 'adult' },
  { id: 'action', label: 'Action', type: 'genre_id', genre_id: 28 },
  { id: 'adventure', label: 'Adventure', type: 'genre_id', genre_id: 12 },
  { id: 'biography', label: 'Biography', type: 'biography' },
  { id: 'comedy', label: 'Comedy', type: 'genre_id', genre_id: 35 },
  { id: 'crime', label: 'Crime', type: 'genre_id', genre_id: 80 },
  { id: 'drama', label: 'Drama', type: 'genre_id', genre_id: 18 },
  { id: 'family', label: 'Family', type: 'genre_id', genre_id: 10751 },
  { id: 'fantasy', label: 'Fantasy', type: 'genre_id', genre_id: 14 },
  { id: 'romance', label: 'Romance', type: 'genre_id', genre_id: 10749 },
  { id: 'detective', label: 'Detective', type: 'genre_id', genre_id: 9648 },
  { id: 'documentary', label: 'Documentary', type: 'genre_id', genre_id: 99 },
  { id: 'history', label: 'History', type: 'genre_id', genre_id: 36 },
  { id: 'thriller', label: 'Thriller', type: 'genre_id', genre_id: 53 },
  { id: 'mystery', label: 'Mystery', type: 'genre_id', genre_id: 9648 },
  { id: 'horror', label: 'Horror', type: 'genre_id', genre_id: 27 },
  { id: 'scifi', label: 'Sci-Fi', type: 'genre_id', genre_id: 878 },
  { id: 'war', label: 'War', type: 'genre_id', genre_id: 10752 },
  { id: 'sports', label: 'Sports', type: 'sports' },
];

export const MENU_SPECIAL_ITEMS = [
  // ── Special Collections ──────────────────────────────
  { id: '_g_collections', label: 'Special Collections', type: 'group_header' },
  { id: 'top250',    label: 'IMDb Top 250',  type: 'top250' },
  { id: 'oscar',     label: 'Oscar Winners', type: 'oscar' },
  { id: 'marvel_dc', label: 'All Marvel/DC', type: 'marvel_dc' },
  { id: 'kdrama',    label: 'K-Drama',       type: 'lang', lang: 'ko' },
  { id: 'web_movies',label: 'Web Movies',    type: 'web_movies' },
  { id: 'anime',     label: 'Anime',         type: 'anime' },
  { id: 'jiocinemna',label: 'JioCinema',     type: 'provider', watch_provider_id: '531' },
  { id: 'classic',   label: 'Classic Movies',type: 'classic' },
  // ── Bangladeshi OTT ──────────────────────────────────
  { id: '_g_bd_ott', label: 'Bangladeshi OTT', type: 'group_header' },
  { id: 'hoichoi',   label: 'Hoichoi',   type: 'network', lang: 'bn', provider_name: 'Hoichoi' },
  { id: 'chorki',    label: 'Chorki',    type: 'network', lang: 'bn', provider_name: 'Chorki' },
  { id: 'bongobd',   label: 'Bongo BD',  type: 'network', lang: 'bn', provider_name: 'Bongo BD' },
  { id: 'addatimes', label: 'Addatimes', type: 'network', lang: 'bn', provider_name: 'Addatimes' },
  { id: 'klikk',     label: 'KLiKK',    type: 'network', lang: 'bn', provider_name: 'KLiKK' },
  { id: 'bioscope',  label: 'Bioscope', type: 'network', lang: 'bn', provider_name: 'Bioscope' },
  { id: 'binge',     label: 'Binge',    type: 'network', lang: 'bn', provider_name: 'Binge' },
  // ── Indian OTT ───────────────────────────────────────
  { id: '_g_in_ott', label: 'Indian OTT', type: 'group_header' },
  { id: 'sonyliv',   label: 'SonyLIV',   type: 'provider', watch_provider_id: '237', lang: 'hi' },
  { id: 'zee5',      label: 'ZEE5',      type: 'provider', watch_provider_id: '232', lang: 'hi' },
  { id: 'altbalaji', label: 'ALT Balaji',type: 'network',  lang: 'hi', provider_name: 'ALTBalaji' },
  { id: 'mxplayer',  label: 'MX Player', type: 'provider', watch_provider_id: '515', lang: 'hi' },
  // ── International ────────────────────────────────────
  { id: '_g_intl', label: 'International', type: 'group_header' },
  { id: 'netflix',    label: 'Netflix',      type: 'provider', watch_provider_id: '8' },
  { id: 'primevideo', label: 'Prime Video',  type: 'provider', watch_provider_id: '119|9' },
  { id: 'hotstar',    label: 'Hotstar',      type: 'provider', watch_provider_id: '122|390' },
  { id: 'disney',     label: 'Disney+',      type: 'provider', watch_provider_id: '337' },
];

export const MENU_LANGS = [
  {lang:'hi', native:'हिन्दी', english:'Bollywood (Hindi)', tag:'Multi-Audio', sub:'Hindi Original & Dual Audio Dubbed'},
  {lang:'bn', native:'বাংলা', english:'Bengali Cinema', tag:'Bangla Audio', sub:'Tollywood & Dhallywood Bangla Movies'},
  {lang:'en', native:'English', english:'Hollywood & Global', tag:'Dual Audio', sub:'English & Hindi Dubbed Cinema'},
  {lang:'ko', native:'한국어', english:'Korean & K-Drama', tag:'Multi-Audio', sub:'K-Drama, Thrillers & Dual Dubbed'},
  {lang:'ja', native:'日本語', english:'Japanese & Anime', tag:'Multi-Audio', sub:'Anime & Japanese Multi-Dubbing'},
  {lang:'ta', native:'தமிழ்', english:'Tamil Cinema', tag:'Kollywood', sub:'Tamil Original & Multi-Audio Dubbed'},
  {lang:'te', native:'తెలుగు', english:'Telugu Cinema', tag:'Tollywood', sub:'Telugu Mass & Hindi Multi-Audio'},
  {lang:'ml', native:'മലയാളം', english:'Malayalam Movies', tag:'Mollywood', sub:'Mollywood Thrillers & Multi-Audio'},
  {lang:'kn', native:'ಕನ್ನಡ', english:'Kannada Movies', tag:'Sandalwood', sub:'Sandalwood Hits & Multi-Audio'},
  {lang:'zh', native:'中文', english:'Chinese & HK', tag:'Dual Audio', sub:'Martial Arts & Multi-Language Tracks'},
  {lang:'tr', native:'Türkçe', english:'Turkish Cinema', tag:'Dubbed', sub:'Turkish Drama & Romance Dubbed'},
  {lang:'es', native:'Español', english:'Spanish & Latin', tag:'Multi-Audio', sub:'Spanish Movies & Dual Audio'},
  {lang:'th', native:'ภาษาไทย', english:'Thai Cinema', tag:'Dubbed', sub:'Thai Action, Comedy & Dual Audio'},
  {lang:'mr', native:'मराठी', english:'Marathi Cinema', tag:'Regional', sub:'Marathi Classics & Hindi Dubbed'},
];

export const BG_COLORS = {
  en:'#5c1a1a', ja:'#1a3d2e', ko:'#1a2a4a', hi:'#4a1a2d',
  bn:'#6b2d3a', ta:'#3a2d1a', te:'#1a3a2d', ml:'#2d1a4a',
  kn:'#3a1a1a', zh:'#1a1a4a', tr:'#2d3a1a', es:'#6b1a1a',
  th:'#1a3a3a', mr:'#4a2d1a',
};

export const LANG_NAMES = {
  en:'English', hi:'Hindi', ta:'Tamil', te:'Telugu', bn:'Bengali',
  ml:'Malayalam', kn:'Kannada', mr:'Marathi', pa:'Punjabi', ur:'Urdu',
  es:'Spanish', fr:'French', de:'German', ja:'Japanese', ko:'Korean',
  zh:'Chinese', ru:'Russian', th:'Thai', tr:'Turkish'
};

export const AUDIO_LANG = {
  hi:'Hindi', en:'Eng', bn:'Ben', ko:'Kor', ja:'Jpn', zh:'Chi',
  ta:'Tamil', te:'Telugu', ml:'Mal', kn:'Kan', tr:'Tur', es:'Esp',
  th:'Thai', fr:'Fre', ar:'Ara', ru:'Rus', id:'Ind',
};

export const ALL_LANG_CODES = Object.keys(LANG_NAMES).join(',');

export const SANDBOX = 'allow-scripts allow-same-origin allow-forms allow-presentation allow-fullscreen';

export const SERVERS = [
  {name:'Server 1', dubSupport:true, sandbox:SANDBOX, build:(id)=>`https://nxsha.space/embed/movie/${id}?disable_dl_button=true&disable_app_ad=true`},
  {name:'Server 2', sandbox:SANDBOX, build:(id)=>`https://screenscape.me/embed?tmdb=${id}&type=movie`},
  {name:'Server 3', dubSupport:true, sandbox:'allow-same-origin allow-scripts allow-popups allow-forms allow-presentation allow-fullscreen', build:(id)=>`https://pvrplay.online/watch/movie/${id}`},
  {name:'Server 4', sandbox:SANDBOX, build:(id)=>`https://cinesrc.st/embed/movie/${id}`},
  {name:'Server 5', sandbox:SANDBOX, build:(id)=>`https://vidlux.xyz/embed/movie/${id}?color=3b82f6`},
  {name:'Server 6', build:(id)=>`https://apiplayer.ru/embed/movie/${id}`},
  {name:'Server 7', dubSupport:true, build:(id)=>`https://player.videasy.net/movie/${id}`},
  {name:'Server 8', dubSupport:true, build:(id)=>`https://vidfast.pro/movie/${id}`},
  {name:'Server 9', build:(id)=>`https://multiembed.mov/?video_id=${id}&tmdb=1`},
  {name:'Server 10', build:(id)=>`https://toustream.xyz/tou/movies/${id}`},
  {name:'Server 11', build:(id)=>`https://vidlink.pro/movie/${id}`},
  {name:'Server 12', build:(id)=>`https://www.vidking.net/embed/movie/${id}`},
  {name:'Server 13', build:(id)=>`https://player.vidzee.wtf/embed/movie/${id}`},
  {name:'Server 14', sandbox:SANDBOX, build:(id)=>`https://vidsrc.xyz/embed/movie?tmdb=${id}`},
  {name:'Server 15', sandbox:SANDBOX, build:(id)=>`https://nhdapi.com/movie/${id}`},
  {name:'Server 16', build:(id)=>`https://peachify.pro/embed/movie/${id}?dub=Hindi`},
  {name:'Server 17', sandbox:SANDBOX, build:(id)=>`https://embed.smashystream.com/playere.php?tmdb=${id}&type=movie`},
  {name:'Server 18', sandbox:SANDBOX, build:(id)=>`https://moviesapi.to/movie/${id}?theme=8b5cf6`},
  {name:'Server 19', sandbox:SANDBOX, build:(id)=>`https://cinextream.cc/api/embed/movie/${id}`},
  {name:'Server 20', sandbox:SANDBOX, build:(id)=>`https://player.moonflix.website/movie/${id}`},
  {name:'Server 21', build:(id)=>`https://vidnest.fun/movie/${id}`},
  {name:'Server 22', build:(id)=>`https://www.viduki.net/2/movie/${id}?color=e01621`},
  {name:'Server 23', build:(id)=>`https://www.viduki.net/4/movie/${id}?color=e01621`},
  {name:'Server 24', sandbox:SANDBOX, build:(id)=>`https://novera.tv/watch/movie/${id}`},
];

export const DOWNLOAD_QUALITIES = [
  {label:'360p', sub:'SD Quality'},
  {label:'480p', sub:'SD Quality'},
  {label:'720p HEVC', sub:'HD Quality'},
  {label:'720p x264', sub:'HD Quality'},
  {label:'1080p HEVC', sub:'Full HD'},
  {label:'1080p x264', sub:'Full HD'},
  {label:'4K UHD', sub:'Ultra HD'},
];

export const SEARCH_GENRES = [
  { id: 'all', name: 'All' },
  { id: 28, name: 'Action' },
  { id: 12, name: 'Adventure' },
  { id: 16, name: 'Animation' },
  { id: 35, name: 'Comedy' },
  { id: 80, name: 'Crime' },
  { id: 99, name: 'Documentary' },
  { id: 18, name: 'Drama' },
  { id: 10751, name: 'Family' },
  { id: 14, name: 'Fantasy' },
  { id: 27, name: 'Horror' },
  { id: 9648, name: 'Mystery' },
  { id: 10749, name: 'Romance' },
  { id: 878, name: 'Sci-Fi' },
  { id: 53, name: 'Thriller' },
  { id: 10752, name: 'War' },
];

export const YEAR_FILTERS = [
  { id: 'y-2026', label: '2026 Movies', year: 2026, tag: 'Latest 2026', type: 'year' },
  { id: 'y-2025', label: '2025 Blockbusters', year: 2025, tag: '2025', type: 'year' },
  { id: 'y-2024', label: '2024 Hits', year: 2024, tag: '2024', type: 'year' },
  { id: 'y-2023', label: '2023 Cinema', year: 2023, tag: '2023', type: 'year' },
  { id: 'y-2022', label: '2022 Releases', year: 2022, tag: '2022', type: 'year' },
  { id: 'y-2021', label: '2021 Releases', year: 2021, tag: '2021', type: 'year' },
  { id: 'y-2020s', label: '2020s Decade', startDate: '2020-01-01', endDate: '2029-12-31', tag: '2020s', type: 'decade' },
  { id: 'y-2010s', label: '2010s Hits', startDate: '2010-01-01', endDate: '2019-12-31', tag: '2010s', type: 'decade' },
  { id: 'y-2000s', label: '2000s Classics', startDate: '2000-01-01', endDate: '2009-12-31', tag: '2000s', type: 'decade' },
  { id: 'y-90s', label: '90s Golden Era', startDate: '1990-01-01', endDate: '1999-12-31', tag: '90s', type: 'decade' },
];

export const DL_SERVERS = [
  {name:'Server 1', label:'High-Speed Primary', sub:'', tag:'rec', url:id=>`https://nxsha.space/dl/movie/${id}`},
  {name:'Server 2', label:'Alternate Server 1', sub:'[High Stability]', tag:'rec', url:id=>`https://vidvault.ru/movie/${id}`},
  {name:'Server 3', label:'Mirror Link', sub:'', tag:'rec', url:id=>`https://ddl.cinextream.cc/movie/${id}`},
  {name:'Server 4', label:'P2P Download', sub:'[Ad-Free]', tag:'adfree', url:id=>`https://bunnyddl.termsandconditionshere.workers.dev/movie/${id}`},
];
