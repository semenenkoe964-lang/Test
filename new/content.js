// Глобальный поиск всех элементов-ответов (радио, чекбоксы, контейнеры)
function findAllAnswerElements() {
    const selectors = [
        'input[type="radio"]',
        'input[type="checkbox"]',
        '.answer',
        '.option',
        '.r0', '.r1',
        'div[data-region="answer"]',
        'label.answer',
        'li.answer'
    ];
    for (const selector of selectors) {
        const elements = document.querySelectorAll(selector);
        if (elements.length > 0) return Array.from(elements);
    }
    return [];
}

// Подсветка элемента серой рамкой на 1.5 секунды
function highlightElement(el) {
    if (!el) return;
    const originalOutline = el.style.outline;
    el.style.outline = '1px solid gray';
    setTimeout(() => {
        el.style.outline = originalOutline;
    }, 1500);
}

// Обработка числового ответа: подсветка N-го варианта
function handleNumberAnswer(number) {
    const answers = findAllAnswerElements();
    const index = number - 1;
    if (answers[index]) {
        highlightElement(answers[index]);
    }
}

// Отслеживание активного текстового поля (фокус)
let activeTextField = null;

document.addEventListener('focus', (e) => {
    const target = e.target;
    if (target.matches('input[type="text"], input[type="number"], textarea, [contenteditable="true"]')) {
        activeTextField = target;
    }
}, true);

// Обработка текстового сообщения: вставка в активное поле
function handleTextAnswer(text) {
    if (!text || text.trim() === "") return; // игнорируем пустые сообщения
    if (activeTextField) {
        // Очищаем поле
        activeTextField.value = '';
        activeTextField.dispatchEvent(new Event('input', { bubbles: true }));
        // Вставляем текст
        activeTextField.value = text;
        activeTextField.dispatchEvent(new Event('input', { bubbles: true }));
        activeTextField.dispatchEvent(new Event('change', { bubbles: true }));
        // Потеря фокуса и возврат (чтобы сайт обработал)
        activeTextField.blur();
        activeTextField.dispatchEvent(new Event('blur', { bubbles: true }));
        activeTextField.focus();
    }
}

// Слушатель сообщений от фонового скрипта
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
    const payload = request.payload;
    // Если payload — число (пришло как число или строка-число), то это номер ответа
    if (typeof payload === 'number' || (typeof payload === 'string' && /^\d+$/.test(payload))) {
        const num = typeof payload === 'number' ? payload : parseInt(payload, 10);
        handleNumberAnswer(num);
    } else if (typeof payload === 'string') {
        handleTextAnswer(payload);
    }
    sendResponse({ status: 'ok' });
    return true;
});