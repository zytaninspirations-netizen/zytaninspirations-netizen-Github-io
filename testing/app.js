import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import { getAuth, signInWithEmailAndPassword, onAuthStateChanged, signOut } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import { getFirestore, collection, doc, onSnapshot, writeBatch, runTransaction } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

const app = initializeApp({
  apiKey: "AIzaSyCwq1VpX8Kpm4rvw1M95gx2RvHEzpYLT7o",
  authDomain: "zaytan-store-project.firebaseapp.com",
  projectId: "zaytan-store-project",
  storageBucket: "zaytan-store-project.firebasestorage.app",
  messagingSenderId: "680709017373",
  appId: "1:680709017373:web:24b38abd007eed99fc9bf4"
});
const auth = getAuth(app), db = getFirestore(app);
const ROLE = document.body.dataset.role;
const EMAIL = { shop: "zeki8king@gmail.com", supplier: "zeki6king@gmail.com" };

// name, supplier price (birr), shop selling price (birr)
const ITEMS = [["Milk",90,110],["Cheese",220,270],["Beef",700,850],["Mozzarella",420,500],["Yogurt",160,195],
  ["Butter",200,240],["Cream",130,160],["Ayib",150,190],["Flavored milk",60,75],["Ghee",550,650]];
const $ = id => document.getElementById(id);
let items = [], seen = [], stop = null, audio = null;
function beep() {
  navigator.vibrate?.(300);
  if (!audio) return;
  const o = audio.createOscillator();
  o.connect(audio.destination); o.frequency.value = 880;
  o.start(); o.stop(audio.currentTime + 0.4);
}
const say = t => { $("msg").textContent = t; };
const fail = e => say("Error: " + e.message);

$("login").onsubmit = e => {
  e.preventDefault();
  audio ||= new AudioContext();
  audio.resume();
  say("Logging in...");
  signInWithEmailAndPassword(auth, $("email").value.trim(), $("password").value).catch(fail);
};
$("logout").onclick = () => { say(""); signOut(auth); };

onAuthStateChanged(auth, user => {
  if (stop) { stop(); stop = null; }
  items = []; seen = []; $("view").replaceChildren(); $("alert").hidden = true;
  if (user && user.email !== EMAIL[ROLE]) { say("Wrong account for this site."); signOut(auth); return; }
  $("login").hidden = !!user; $("logout").hidden = !user;
  if (!user) return;
  say("Connecting...");
  stop = onSnapshot(collection(db, "products"), snap => {
    items = snap.docs.map(d => ({ id: d.id, ...d.data() })).sort((a, b) => a.id.localeCompare(b.id));
    say("Live"); render();
  }, fail);
});

function el(tag, text = "", cls = "") {
  const e = document.createElement(tag);
  e.textContent = text; e.className = cls;
  return e;
}
function button(text, fn, off) {
  const b = el("button", text);
  b.disabled = !!off; b.onclick = fn;
  return b;
}
const change = (id, fn) => runTransaction(db, async tx => {
  const ref = doc(db, "products", id);
  const update = fn((await tx.get(ref)).data());
  if (update) tx.update(ref, update);
}).catch(fail);

function load() {
  if (!confirm("Set all 10 items to starting stock?")) return;
  const batch = writeBatch(db);
  ITEMS.forEach(([name, price, sell], i) => batch.set(doc(db, "products", "p" + String(i).padStart(2, "0")),
    { name, price, sell, supplierQty: 100, supplierLow: 20, shopQty: 10, shopLow: 2, incoming: 0 }));
  batch.commit().catch(fail);
}

function render() {
  const shop = ROLE === "shop";
  const low = items.filter(p => p.shopQty <= p.shopLow);
  const ownLow = shop ? [] : items.filter(p => p.supplierQty <= p.supplierLow);
  const names = list => list.map(p => p.name).join(", ");
  const lines = [];
  if (low.length) lines.push((shop ? "Running low: " : "Shop is running low: ") + names(low));
  if (ownLow.length) lines.push("Your warehouse is low: " + names(ownLow));
  $("alert").textContent = lines.join(" | ");
  $("alert").hidden = !lines.length;
  const keys = low.map(p => "s" + p.id).concat(ownLow.map(p => "w" + p.id));
  if (keys.some(k => !seen.includes(k))) beep();
  seen = keys;

  const view = $("view");
  view.replaceChildren();
  if (!items.length) view.append(el("p", shop ? "No items yet. The supplier must load them." : "No items yet."));
  for (const p of items) {
    const isLow = p.shopQty <= p.shopLow || (!shop && p.supplierQty <= p.supplierLow);
    const card = el("div", "", "card" + (isLow ? " low" : ""));
    card.append(el("b", p.name));
    if (shop) {
      card.append(el("div", `In shop: ${p.shopQty} | Buy ${p.price} / Sell ${p.sell} birr`));
      card.append(button("Sold 1", () => change(p.id, c => c.shopQty > 0 && { shopQty: c.shopQty - 1 }), p.shopQty < 1));
      if (p.incoming) card.append(button(`Received ${p.incoming}`, () =>
        change(p.id, c => c.incoming > 0 && { shopQty: c.shopQty + c.incoming, incoming: 0 })));
    } else {
      card.append(el("div", `Warehouse: ${p.supplierQty} | Shop has: ${p.shopQty}`));
      if (p.incoming) card.append(el("div", `${p.incoming} on the way`));
      else card.append(button("Send 8", () => change(p.id, c =>
        !c.incoming && c.supplierQty >= 8 && { supplierQty: c.supplierQty - 8, incoming: 8 }), p.supplierQty < 8));
      card.append(button("Restock +10", () => change(p.id, c => ({ supplierQty: c.supplierQty + 10 }))));
    }
    view.append(card);
  }
  if (!shop) view.append(button(items.length ? "Reset test" : "Load 10 test items", load));
}
