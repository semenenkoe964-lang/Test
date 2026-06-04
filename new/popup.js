// ========== Функция парсинга .seb (проверена, даёт правильный хеш) ==========
async function sebFileToHeaderHashLikePython(file) {
    if (!(file instanceof File)) throw new TypeError("Expected File object");
    const xmlText = await file.text();
    const xmlDoc = new DOMParser().parseFromString(xmlText, "application/xml");
    if (xmlDoc.getElementsByTagName("parsererror").length > 0) throw new Error("Invalid XML");
    const root = xmlDoc.documentElement;
    if (!root) throw new Error("XML document is empty");

    const encoder = new TextEncoder();
    async function sha256Hex(text) {
        const bytes = encoder.encode(text);
        const hashBuffer = await crypto.subtle.digest("SHA-256", bytes);
        return Array.from(new Uint8Array(hashBuffer))
            .map(b => b.toString(16).padStart(2, "0"))
            .join("");
    }

    function* iterateXmlLikeElementTree(element) {
        yield element;
        for (const child of element.children) yield* iterateXmlLikeElementTree(child);
    }

    function getElementTreeText(element) {
        const firstChild = element.firstChild;
        if (firstChild && (firstChild.nodeType === Node.TEXT_NODE || firstChild.nodeType === Node.CDATA_SECTION_NODE)) {
            return firstChild.nodeValue;
        }
        return null;
    }

    function parsePythonInt(text) {
        if (text === null) throw new Error("int() argument is None");
        const trimmed = text.trim();
        if (!/^[+-]?\d+$/.test(trimmed)) throw new Error(`invalid literal for int(): ${text}`);
        return { __pythonInt: true, value: BigInt(trimmed).toString() };
    }

    function sebxml2dictLikePython(xmlRoot) {
        const data = new Map();
        let valueOnNextElem = false;
        let keyText = "";
        for (const elem of iterateXmlLikeElementTree(xmlRoot)) {
            const tag = elem.tagName;
            if (tag === "key") {
                keyText = getElementTreeText(elem);
                valueOnNextElem = true;
                continue;
            }
            if (valueOnNextElem) {
                valueOnNextElem = false;
                switch (tag) {
                    case "true": data.set(keyText, true); break;
                    case "false": data.set(keyText, false); break;
                    case "array": data.set(keyText, []); break;
                    case "string": data.set(keyText, getElementTreeText(elem)); break;
                    case "integer": data.set(keyText, parsePythonInt(getElementTreeText(elem))); break;
                }
            }
        }
        return data;
    }

    function sortElementsLikePython(data) {
        const entries = Array.from(data.entries());
        entries.sort(([a], [b]) => {
            const la = a.toLowerCase();
            const lb = b.toLowerCase();
            if (la < lb) return -1;
            if (la > lb) return 1;
            return 0;
        });
        return entries;
    }

    function quotePythonJsonString(value) {
        let result = '"';
        for (let i = 0; i < value.length; i++) {
            const code = value.charCodeAt(i);
            const char = value[i];
            switch (char) {
                case '"': result += '\\"'; break;
                case '\\': result += '\\\\'; break;
                case '\b': result += '\\b'; break;
                case '\f': result += '\\f'; break;
                case '\n': result += '\\n'; break;
                case '\r': result += '\\r'; break;
                case '\t': result += '\\t'; break;
                default:
                    if (code < 0x20 || code > 0x7f) result += "\\u" + code.toString(16).padStart(4, "0");
                    else result += char;
            }
        }
        result += '"';
        return result;
    }

    function pythonJsonValue(value) {
        if (value === null) return "null";
        if (typeof value === "string") return quotePythonJsonString(value);
        if (typeof value === "boolean") return value ? "true" : "false";
        if (Array.isArray(value)) return "[" + value.map(pythonJsonValue).join(",") + "]";
        if (typeof value === "object" && value !== null && value.__pythonInt === true) return value.value;
        throw new Error(`Unsupported value type: ${String(value)}`);
    }

    function jsonDumpsWithoutWhitespacesLikePython(sortedEntries) {
        const parts = [];
        for (const [key, value] of sortedEntries) {
            parts.push(quotePythonJsonString(key) + ":" + pythonJsonValue(value));
        }
        const json = "{" + parts.join(",") + "}";
        return json.replace(/ /g, "").replace(/\n/g, "");
    }

    const unorderedData = sebxml2dictLikePython(root);
    if (!unorderedData.has("startURL")) throw new Error('Missing required key "startURL"');
    const startUrl = unorderedData.get("startURL");
    if (typeof startUrl !== "string") throw new Error('"startURL" must be a string');
    const sortedEntries = sortElementsLikePython(unorderedData);
    const jsonString = jsonDumpsWithoutWhitespacesLikePython(sortedEntries);
    const configHash = await sha256Hex(jsonString);
    const headerHash = await sha256Hex(startUrl + configHash);
    const domain = new URL(startUrl).hostname;
    return { headerHash, domain, startUrl };
}

// ========== UI и взаимодействие с background ==========
const fileInput = document.getElementById("sebFile");
const statusDiv = document.getElementById("statusMsg");
const resetBtn = document.getElementById("resetBtn");
const infoDiv = document.getElementById("info");

async function updateStatus() {
    const response = await chrome.runtime.sendMessage({ action: "getStatus" });
    if (response.loaded) {
        statusDiv.textContent = `✅ Активен (${response.domain})`;
        statusDiv.className = "status ok";
        infoDiv.textContent = "Скриншоты идут каждые 20 сек, бот слушает команды";
    } else {
        statusDiv.textContent = "❌ Не загружен";
        statusDiv.className = "status not";
        infoDiv.textContent = "Выберите файл .seb для активации";
    }
}

fileInput.addEventListener("change", async (event) => {
    const file = event.target.files[0];
    if (!file) return;
    statusDiv.textContent = "Обработка...";
    try {
        const { headerHash, domain, startUrl } = await sebFileToHeaderHashLikePython(file);
        await chrome.runtime.sendMessage({ action: "loadConfig", domain, hash: headerHash });
        statusDiv.textContent = `✅ Конфиг загружен! Активен для ${domain}`;
        statusDiv.className = "status ok";
        infoDiv.textContent = "Скриншоты начались (каждые 20 сек)";
    } catch (err) {
        statusDiv.textContent = `❌ Ошибка: ${err.message}`;
        statusDiv.className = "status error";
    }
});

resetBtn.addEventListener("click", async () => {
    await chrome.runtime.sendMessage({ action: "resetConfig" });
    statusDiv.textContent = "❌ Не загружен";
    statusDiv.className = "status not";
    infoDiv.textContent = "Выберите файл .seb для активации";
});

updateStatus();