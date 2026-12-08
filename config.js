// =====================================================================
//  config.js  -  THE ONLY FILE YOU EDIT FOR EACH NEW CAFE
//  Change the cafe details, the menu, and paste the Firebase keys.
// =====================================================================

export const CONFIG = {
  // ---- Cafe details -------------------------------------------------
  cafe: {
    name: "Demo Cafe",
    nameAm: "ዴሞ ካፌ",
    tagline: "Fresh juice, good food, good vibes",
    taglineAm: "ትኩስ ጁስ፣ ጥሩ ምግብ",
    phone: "+251900000000",          // used by the "Call to Order" button
    address: "Bole, Addis Ababa",
    hours: "Every day 7:00 AM - 10:00 PM",
    mapLink: "",                      // optional Google Maps link
    logo: "",                         // optional: "logo.png" (leave empty for a letter logo)
    color: "#14532d",                 // main brand color
    accent: "#f59e0b"                 // accent color
  },

  // ---- How many tables the cafe has (QR codes are made for 1..tables)
  tables: 10,

  // ---- Firebase keys (Firebase console > Project settings > Your apps > Web app)
  firebase: {
    apiKey: "AIzaSyAfkJLRRP_Q5WbcG6SORmpd3xLG1NnHuGg",
  authDomain: "table-testing-d2f34.firebaseapp.com",
  projectId: "table-testing-d2f34",
  storageBucket: "table-testing-d2f34.firebasestorage.app",
  messagingSenderId: "807466197157",
  appId: "1:807466197157:web:198223fe3f488801592d4c",
  measurementId: "G-QKEN1KTR9D"
  },

  // ---- Cloudflare Worker address (sends the Telegram messages)
  //      Example: "https://cafe-telegram.yourname.workers.dev"
  //      Leave "" to skip Telegram (the cashier web page still works).
  workerUrl: "",

  // ---- Menu (10 sample items). Add or remove lines freely.
  //      img: optional photo file, e.g. "photos/mango.jpg"
  categories: [
    { id: "juice",    en: "Juice",    am: "ጁስ" },
    { id: "smoothie", en: "Smoothie", am: "ስሙዚ" },
    { id: "food",     en: "Food",     am: "ምግብ" }
  ],
  menu: [
    { id: "j1", cat: "juice",    en: "Mango Juice",      am: "የማንጎ ጁስ",     desc: "Fresh ripe mango",             price: 80,  img: "" },
    { id: "j2", cat: "juice",    en: "Avocado Juice",    am: "የአቮካዶ ጁስ",    desc: "Thick and creamy, with lemon", price: 90,  img: "" },
    { id: "j3", cat: "juice",    en: "Orange Juice",     am: "የብርቱካን ጁስ",   desc: "Freshly squeezed",             price: 70,  img: "" },
    { id: "j4", cat: "juice",    en: "Papaya Juice",     am: "የፓፓያ ጁስ",     desc: "Sweet and cool",               price: 75,  img: "" },
    { id: "s1", cat: "smoothie", en: "Banana Smoothie",  am: "የሙዝ ስሙዚ",     desc: "Banana, milk and honey",       price: 110, img: "" },
    { id: "s2", cat: "smoothie", en: "Strawberry Smoothie", am: "የእንጆሪ ስሙዚ", desc: "Strawberry and yogurt",       price: 120, img: "" },
    { id: "f1", cat: "food",     en: "Burger",           am: "በርገር",          desc: "Beef burger with fries",       price: 250, img: "" },
    { id: "f2", cat: "food",     en: "Club Sandwich",    am: "ሳንዱዊች",         desc: "Chicken, egg and veggies",     price: 180, img: "" },
    { id: "f3", cat: "food",     en: "Pasta",            am: "ፓስታ",            desc: "Pasta with tomato sauce",      price: 160, img: "" },
    { id: "f4", cat: "food",     en: "Special Firfir",   am: "ልዩ ፍርፍር",       desc: "Traditional breakfast",        price: 140, img: "" }
  ]
};
