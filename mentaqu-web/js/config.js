// Kunci proyek Firebase (Web API Key bersifat publik; keamanan data dijaga oleh Firestore Rules).
export const FIREBASE = {
  apiKey: 'AIzaSyB4KXDqr-_rrcHkxG47ZY1zKIsywyKx1ec',
  projectId: 'mentaqu-sman1mhs'
};

// Pengaturan bawaan (dapat ditimpa pengaturan guru di server: config/app)
export const DEFAULTS = {
  appName: 'MENTA-QU',
  appTagline: "Media Edukasi dan Teknologi Al-Qur'an",
  institution: 'SMA Negeri 1 Mentaya Hilir Selatan',
  dailyPointCap: 80,
  thSangatBaik: 90, thBaik: 75, thCukup: 60,
  wMatch: 50, wPron: 30, wFluency: 20
};

export const VERSION = '1.0.0';
