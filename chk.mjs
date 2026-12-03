import { chromium } from "playwright";
const browser = await chromium.launch({ channel: "chrome" });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
await page.goto("http://localhost:4211/", { waitUntil: "domcontentloaded" });
await page.evaluate(() => document.querySelector(".service-card__gallery video").scrollIntoView({block:"center"}));
await page.waitForTimeout(2500);
const svc = await page.evaluate(() => {
  const v = document.querySelector(".service-card__gallery video");
  const c = v.closest(".service-card");
  const b = v.getBoundingClientRect();
  return { title: (c.querySelector("h3")||{}).textContent.trim(),
    src: decodeURIComponent(v.currentSrc.split("/").pop()), natural: v.videoWidth+"x"+v.videoHeight,
    dur: v.duration? +v.duration.toFixed(1):null, ready: v.readyState, audio: v.webkitAudioDecodedByteCount,
    poster: (v.getAttribute("poster")||"").split("/").pop(), box: Math.round(b.width)+"x"+Math.round(b.height),
    list: v.getAttribute("controlslist") };
});
await page.evaluate(() => document.querySelector("#summer .videos").scrollIntoView({block:"center"}));
await page.waitForTimeout(2500);
const sum = await page.evaluate(() => [...document.querySelectorAll("#summer .video-block video")].map(v => {
  const b = v.getBoundingClientRect();
  return { src: decodeURIComponent(v.currentSrc.split("/").pop()), natural: v.videoWidth+"x"+v.videoHeight,
    dur: v.duration? +v.duration.toFixed(1):null, ready: v.readyState,
    poster: (v.getAttribute("poster")||"").split("/").pop(), box: Math.round(b.width)+"x"+Math.round(b.height),
    cap: v.closest(".video-block").querySelector(".video-block__caption").textContent.trim() };
}));
console.log(JSON.stringify({ services: svc, summer: sum }, null, 1));
await browser.close();
