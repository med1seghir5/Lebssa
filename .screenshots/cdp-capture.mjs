import { readFileSync, writeFileSync } from "node:fs";

const [jarPath, outDesktop, outMobile] = process.argv.slice(2);

const cookies = readFileSync(jarPath, "utf8")
  .split(/\r?\n/)
  .filter((line) => line.includes("\t"))
  .map((line) => line.split("\t"))
  .filter((parts) => parts.length >= 7)
  .map((parts) => ({ name: parts[5], value: parts[6].trim() }));

const targets = await (await fetch("http://127.0.0.1:9222/json/list")).json();
const page = targets.find((t) => t.type === "page");
const ws = new WebSocket(page.webSocketDebuggerUrl);
let id = 0;
const pending = new Map();
ws.addEventListener("message", (e) => {
  const msg = JSON.parse(e.data);
  if (msg.id && pending.has(msg.id)) {
    pending.get(msg.id)(msg);
    pending.delete(msg.id);
  }
});
await new Promise((r) => ws.addEventListener("open", r));
function send(method, params = {}) {
  return new Promise((resolve, reject) => {
    const mid = ++id;
    pending.set(mid, (msg) =>
      msg.error ? reject(new Error(JSON.stringify(msg.error))) : resolve(msg.result),
    );
    ws.send(JSON.stringify({ id: mid, method, params }));
  });
}
async function evalJs(expression) {
  const r = await send("Runtime.evaluate", { expression, returnByValue: true });
  return r.result?.value;
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

await send("Page.enable");
await send("Runtime.enable");
await send("Network.enable");
await send("Network.setCookies", {
  cookies: cookies.map((c) => ({ ...c, url: "http://localhost:3000", path: "/", httpOnly: true })),
});
await send("Page.navigate", { url: "http://localhost:3000/fr/admin" });

let ready = false;
for (let i = 0; i < 120; i += 1) {
  await sleep(500);
  const text = await evalJs("document.body ? document.body.innerText : ''");
  if (text && text.includes("Commandes récentes") && text.includes("Revenus")) {
    ready = true;
    break;
  }
}
await sleep(1500);

async function capture(path) {
  const metrics = await send("Page.getLayoutMetrics");
  const { width, height } = metrics.cssContentSize;
  const shot = await send("Page.captureScreenshot", {
    format: "png",
    captureBeyondViewport: true,
    clip: { x: 0, y: 0, width, height, scale: 1 },
  });
  writeFileSync(path, Buffer.from(shot.data, "base64"));
}

await capture(outDesktop);
console.log("desktop ready=", ready);

await evalJs(`document.documentElement.classList.remove("dark"); document.documentElement.style.colorScheme = "light"; true`);
await sleep(800);
await capture(outDesktop.replace(".png", "-light.png"));

await send("Emulation.setDeviceMetricsOverride", {
  width: 390,
  height: 844,
  deviceScaleFactor: 1,
  mobile: true,
});
await sleep(1200);
await capture(outMobile);
console.log("mobile captured");
ws.close();
