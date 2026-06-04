// ========== НАСТРОЙКИ VK (замените на свои) ==========
const VK_TOKEN = "vk1.a.AaBkyzuLIsynQvDXqtLxgU3ZbSS5R8e85XWw7PMd_B8YEesTdxTHriWCI9dgJScUZnLMwqE8dv1jQYct2RdhaQDGxJpnt_N7VOWCDlEA-VwIU03sraZZc0B7Y6ulPUYjoANIeByJTnhx_LceHipkIx_pCmOgLZrIzgykw9g3pSUIWPbS6OIUX6g1ttEjnQc58q0yyKpVeA7PPI31EgZPVQ";
const VK_PEER_ID = 2000000001;  // замените на число

// ========== Глобальные переменные ==========
let currentDomain = null;
let currentHash = null;
let currentRequestHash = null;
let configLoaded = false;

// ========== 1. Генерация случайного хеша (64 символа hex) ==========
function generateRandomHash() {
  const bytes = new Uint8Array(32);
  crypto.getRandomValues(bytes);
  return Array.from(bytes).map(b => b.toString(16).padStart(2, '0')).join('');
}

// ========== 2. Управление заголовками ==========
async function setHeaderRule(domain, hash, requestHash) {
  const ruleId = 1;
  await chrome.declarativeNetRequest.updateDynamicRules({ removeRuleIds: [ruleId] });
  if (!domain || !hash) return;

  // Точный User-Agent из лога SEB 3.10.1
  const sebUserAgent = "Mozilla/5.0 (Windows NT 10.0) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/139.0.7258.139 SEB/3.10.1 (x64)";

  const newRule = {
    id: ruleId,
    priority: 1,
    action: {
      type: "modifyHeaders",
      requestHeaders: [
        {
          header: "X-SafeExamBrowser-ConfigKeyHash",
          operation: "set",
          value: hash
        },
        {
          header: "X-SafeExamBrowser-RequestHash",
          operation: "set",
          value: requestHash
        },
        {
          header: "User-Agent",
          operation: "set",
          value: sebUserAgent
        }
      ]
    },
    condition: {
      urlFilter: domain,
      resourceTypes: ["main_frame", "xmlhttprequest", "sub_frame"]
    }
  };
  await chrome.declarativeNetRequest.updateDynamicRules({ addRules: [newRule] });
  console.log(`Header rule set for ${domain}`);
  console.log(`  ConfigKeyHash: ${hash}`);
  console.log(`  RequestHash: ${requestHash}`);
  console.log(`  User-Agent: ${sebUserAgent}`);
}

// ========== 3. Скриншот и отправка в ВК ==========
async function captureAndSendToVK() {
  if (!configLoaded) return;
  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (!tab) return;
    const dataUrl = await chrome.tabs.captureVisibleTab(tab.windowId, { format: "png" });
    const blob = await (await fetch(dataUrl)).blob();

    const uploadUrlResp = await fetch(`https://api.vk.com/method/photos.getMessagesUploadServer?peer_id=${VK_PEER_ID}&access_token=${VK_TOKEN}&v=5.199`);
    const uploadData = await uploadUrlResp.json();
    if (uploadData.error) throw new Error(uploadData.error.error_msg);
    const uploadUrl = uploadData.response.upload_url;

    const formData = new FormData();
    formData.append("photo", blob, "screenshot.png");
    const uploadResp = await fetch(uploadUrl, { method: "POST", body: formData });
    const uploadResult = await uploadResp.json();

    const saveResp = await fetch(`https://api.vk.com/method/photos.saveMessagesPhoto?photo=${uploadResult.photo}&server=${uploadResult.server}&hash=${uploadResult.hash}&access_token=${VK_TOKEN}&v=5.199`);
    const saveData = await saveResp.json();
    const photo = saveData.response[0];
    const attachment = `photo${photo.owner_id}_${photo.id}`;

    await fetch(`https://api.vk.com/method/messages.send?peer_id=${VK_PEER_ID}&attachment=${attachment}&random_id=${Date.now()}&access_token=${VK_TOKEN}&v=5.199`);
    console.log("Screenshot sent to VK");
  } catch (error) {
    console.error("Capture or send failed:", error);
  }
}

// ========== 4. Long Poll для получения команд ==========
async function longPollLoop() {
  if (!configLoaded) return;
  try {
    const resp = await fetch(`https://api.vk.com/method/messages.getLongPollServer?access_token=${VK_TOKEN}&v=5.199`);
    const data = await resp.json();
    if (data.error) {
      console.error("Long Poll server error:", data.error);
      setTimeout(longPollLoop, 5000);
      return;
    }
    const { server, key, ts } = data.response;
    const url = `https://${server}?act=a_check&key=${key}&ts=${ts}&wait=25&mode=2&version=3`;

    const pollResp = await fetch(url);
    const pollData = await pollResp.json();
    if (pollData.failed) {
      console.log("Long Poll session expired, restarting...");
      setTimeout(longPollLoop, 1000);
      return;
    }
    if (pollData.updates && pollData.updates.length) {
        for (const update of pollData.updates) {
            if (Array.isArray(update) && update[0] === 4) { // новое сообщение
                const peer_id = update[3];
                const text = update[5]; // может быть undefined или пустая строка
                // Фильтруем: только непустой текст и только от нужного peer_id
                if (text && text.trim() !== "" && peer_id == VK_PEER_ID) {
                    // Отправляем во все вкладки exam1.urfu.ru
                    const tabs = await chrome.tabs.query({ url: "https://exam1.urfu.ru/*" });
                    for (const tab of tabs) {
                        chrome.tabs.sendMessage(tab.id, { type: 'ANSWER_NUMBER', payload: text });
                    }
                }
            }
        }
    }
    setTimeout(longPollLoop, 100);
  } catch (err) {
    console.error("Long Poll error:", err);
    setTimeout(longPollLoop, 5000);
  }
}

// ========== 5. Таймер скриншотов ==========
chrome.alarms.create("screenshotAlarm", { periodInMinutes: 20 / 60 });
chrome.alarms.onAlarm.addListener((alarm) => {
  if (alarm.name === "screenshotAlarm") {
    captureAndSendToVK();
  }
});

// ========== 6. Обработка сообщений от popup ==========
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  if (request.action === "loadConfig") {
    currentDomain = request.domain;
    currentHash = request.hash;
    currentRequestHash = generateRandomHash(); // новый случайный хеш для этой сессии
    configLoaded = true;
    setHeaderRule(currentDomain, currentHash, currentRequestHash);
    longPollLoop(); // запускаем прослушку команд
    sendResponse({ status: "ok" });
  } else if (request.action === "resetConfig") {
    currentDomain = null;
    currentHash = null;
    currentRequestHash = null;
    configLoaded = false;
    setHeaderRule(null, null, null);
    sendResponse({ status: "ok" });
  } else if (request.action === "getStatus") {
    sendResponse({ loaded: configLoaded, domain: currentDomain });
  }
  return true;
});