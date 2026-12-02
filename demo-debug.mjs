import { chromium } from "@playwright/test";
const browser = await chromium.launch();
const page = await browser.newPage();
page.on("console", (m) => console.log("CONSOLE", m.type(), m.text()));
page.on("pageerror", (e) => console.log("PAGEERROR", e.message));
await page.goto("http://127.0.0.1:5175/demo");
await page.waitForURL("**/hosanna-demo/calendar", { timeout: 30000 }).catch(e=>console.log("WAITURL", e.message));
await page.waitForTimeout(2000);
console.log("URL", page.url());
const dbs = await page.evaluate(async () => {
  const list = await indexedDB.databases();
  return list.map(d=>d.name);
});
console.log("DBS", dbs);
const dump = await page.evaluate(async () => {
  const out = {};
  for (const name of ["hosana_idb_demo","hosana_idb"]) {
    const dbs = await indexedDB.databases();
    if (!dbs.some(d=>d.name===name)) continue;
    const db = await new Promise((res, rej) => { const r = indexedDB.open(name); r.onsuccess=()=>res(r.result); r.onerror=()=>rej(r.error); });
    out[name] = {};
    for (const store of db.objectStoreNames) {
      out[name][store] = await new Promise((res, rej) => { const tx=db.transaction(store,"readonly"); const r=tx.objectStore(store).getAll(); r.onsuccess=()=>res(r.result.length); r.onerror=()=>rej(r.error); });
    }
    db.close();
  }
  return out;
});
console.log("STORE COUNTS", JSON.stringify(dump,null,2));
const body = await page.evaluate(() => document.body.innerText.slice(0, 2000));
console.log("BODY", body);
await browser.close();
