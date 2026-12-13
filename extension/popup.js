// Spara till jobhunt: läser sidan du har öppen (bara när du klickar) och skickar
// texten till din jobhunt-app, som läser ut annonsen. Tillägget hämtar aldrig något på egen hand.

const $ = (id) => document.getElementById(id);

async function getAppUrl() {
  const { appUrl } = await chrome.storage.sync.get("appUrl");
  return appUrl || "";
}

function show(section) {
  $("setup").hidden = section !== "setup";
  $("main").hidden = section !== "main";
}

/** Körs inne på annonssidan. Returnerar sidans text och en ren länk till annonsen. */
function readPage() {
  let url = location.href;
  // LinkedIn: i söklistan ligger vald annons i currentJobId, gör om till en direktlänk.
  const m = url.match(/linkedin\.com\/.*[?&]currentJobId=(\d+)/);
  if (m) url = `https://www.linkedin.com/jobs/view/${m[1]}/`;
  // På LinkedIn räcker detaljpanelen om den finns, annars hela sidan.
  const detail =
    document.querySelector(".jobs-search__job-details--container") ||
    document.querySelector(".job-view-layout") ||
    document.querySelector(".jobs-details") ||
    document.querySelector("main") ||
    document.body;
  const text = (detail.innerText || document.body.innerText || "").slice(0, 60000);
  return { url, title: document.title, text };
}

async function save() {
  const appUrl = await getAppUrl();
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!tab?.id || !/^https?:/.test(tab.url || "")) {
    $("info").textContent = "Det går inte att spara den här sidan.";
    $("info").className = "err";
    return;
  }
  $("save").disabled = true;
  $("save").textContent = "Läser sidan…";
  try {
    const [{ result }] = await chrome.scripting.executeScript({ target: { tabId: tab.id }, func: readPage });
    if (!result?.text || result.text.length < 200) throw new Error("För lite text på sidan.");
    // Texten skickas i adressens #-del, som aldrig skickas till någon server, bara till appen i din webbläsare.
    const payload = encodeURIComponent(JSON.stringify(result));
    await chrome.tabs.create({ url: `${appUrl.replace(/\/$/, "")}/jobb/ny#import=${payload}` });
    window.close();
  } catch (e) {
    $("info").textContent = "Kunde inte läsa sidan: " + (e.message || e);
    $("info").className = "err";
    $("save").disabled = false;
    $("save").textContent = "Försök igen";
  }
}

$("saveUrl").addEventListener("click", async () => {
  const v = $("appUrl").value.trim();
  if (!/^https?:\/\/.+/.test(v)) return;
  await chrome.storage.sync.set({ appUrl: v });
  show("main");
});
$("save").addEventListener("click", save);
$("change").addEventListener("click", async () => {
  $("appUrl").value = await getAppUrl();
  show("setup");
});

getAppUrl().then((u) => show(u ? "main" : "setup"));
