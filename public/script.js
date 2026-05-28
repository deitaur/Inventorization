// ======================================
// ГЛОБАЛЬНЫЕ ПЕРЕМЕННЫЕ И ЭЛЕМЕНТЫ DOM
// ======================================
let currentPath = [{ id: 'root', type: 'root', name: 'Дома' }];

// отложенные переменные DOM — будут инициализированы в initDomElements()
let contentDiv = null;
let breadcrumbsDiv = null;
let addItemForm = null;
let itemTypeSelect = null;
let errorMessageEl = null;
let searchInput = null;
let searchBtn = null;
let searchResultsBubble = null;
let themeToggle = null;
let mindmapContentEl = null;
let descriptionInput = null;
let autocompleteResultsDiv = null;
let cantFindBtn = null;
let ghostLocationsDiv = null;
let ghostList = null;
let loginScreen = null;
let appContent = null;
let logoutButton = null;
let authStatusContainer = null;
let userMenuContainer = null;
let userMenuToggle = null;
let userDropdownMenu = null;
let userNameDisplay = null;
let addToStagingAreaCheckbox = null;


let lastSearchedItemId = null;
let autocompleteItems = [];
let focusedAutocompleteIndex = -1;
// КЭШ для автодополнения — заполняется в renderList
let lastLoadedItems = [];

// ======================================
// ВСПОМОГАТЕЛЬНЫЕ ФУНКЦИИ И КОНФИГУРАЦИЯ
// ======================================

const TYPE_CONFIG = {
    'root': {
        optionsHtml: `
            <option value="house">Дом</option>
            <option value="item">Вещь (Участок)</option>
            <option value="container">Контейнер (Участок)</option>
            <option value="pocket">Пакет (Участок)</option>
        `,
        hideDescription: true,
        apiMap: {
            'house': { url: '/api/houses', parentField: null },
            'item': { url: '/api/items', parentField: null },
            'container': { url: '/api/items', parentField: null },
            'pocket': { url: '/api/items', parentField: null }
        },
        viewAction: async () => await showHouses()
    },
    'house': {
        optionsHtml: `
            <option value="room">Комната</option>
            <option value="item">Вещь (На Участок)</option>
            <option value="container">Контейнер (На Участок)</option>
            <option value="pocket">Пакет (На Участок)</option>
        `,
        hideDescription: true,
        apiMap: {
            'room': { url: '/api/rooms', parentField: 'house_id' },
            'item': { url: '/api/items', parentField: 'house_id' },
            'container': { url: '/api/items', parentField: 'house_id' },
            'pocket': { url: '/api/items', parentField: 'house_id' }
        },
        viewAction: async (step) => await showRooms(step.id, step.name)
    },
    'room': {
        optionsHtml: `
            <option value="item">Вещь</option>
            <option value="cabinet">Шкаф</option>
            <option value="container">Контейнер</option>
            <option value="pocket">Пакет</option>
        `,
        hideDescription: false,
        apiMap: {
            'item': { url: '/api/items', parentField: 'room_id' },
            'cabinet': { url: '/api/items', parentField: 'room_id' },
            'container': { url: '/api/items', parentField: 'room_id' },
            'pocket': { url: '/api/items', parentField: 'room_id' }
        },
        viewAction: async (step) => await showItems(step.id, step.name, step.type)
    },
    'cabinet': {
        optionsHtml: `
            <option value="shelf">Полка</option>
            <option value="container">Контейнер</option>
            <option value="pocket">Пакет</option>
            <option value="item">Вещь</option>
        `,
        hideDescription: false,
        apiMap: {
            'shelf': { url: '/api/items', parentField: 'parent_item_id' },
            'container': { url: '/api/items', parentField: 'parent_item_id' },
            'pocket': { url: '/api/items', parentField: 'parent_item_id' },
            'item': { url: '/api/items', parentField: 'parent_item_id' }
        },
        viewAction: async (step) => await showItems(step.id, step.name, step.type)
    },
    'shelf': {
        optionsHtml: `<option value="item">Вещь</option>`,
        hideDescription: false,
        apiMap: {
            'item': { url: '/api/items', parentField: 'parent_item_id' }
        },
        viewAction: async (step) => await showItems(step.id, step.name, step.type)
    },
    'container': {
        optionsHtml: `<option value="item">Вещь</option>`,
        hideDescription: false,
        apiMap: {
            'item': { url: '/api/items', parentField: 'parent_item_id' }
        },
        viewAction: async (step) => await showItems(step.id, step.name, step.type)
    },
    'pocket': {
        optionsHtml: `<option value="item">Вещь</option>`,
        hideDescription: false,
        apiMap: {
            'item': { url: '/api/items', parentField: 'parent_item_id' }
        },
        viewAction: async (step) => await showItems(step.id, step.name, step.type)
    }
};

async function refreshView(step) {
    if (!step) {
        return await showHouses();
    }
    const config = TYPE_CONFIG[step.type];
    if (config && config.viewAction) {
        return await config.viewAction(step);
    }
    return await showItems(step.id, step.name, step.type);
}

/**
 * Определяет фактического родителя для нового предмета с учетом флага "Бросить на пол/Участок".
 * (Реализация принципов паттерна "Цепочка Обязанностей" для размещения)
 */
function determineEffectiveParent(lastStep, currentPath, addToStagingArea) {
    let effectiveParent = lastStep;

    // Логика Staging работает только если мы находимся глубоко (не root, house, room)
    if (addToStagingArea && effectiveParent.type !== 'root' && effectiveParent.type !== 'house' && effectiveParent.type !== 'room') {
        // Ищем ближайший 'room' (пол комнаты) или 'house' (участок дома)
        const nearestStaging = [...currentPath].reverse().find(step => 
            step.type === 'room' || step.type === 'house'
        );
        if (nearestStaging) {
            effectiveParent = nearestStaging;
        } else {
             // Если не нашли ни комнаты, ни дома, бросаем на 'root' (глобальный участок)
             effectiveParent = currentPath.find(step => step.type === 'root') || lastStep;
        }
    }
    // Если мы на root, house или room, effectiveParent остается lastStep
    return effectiveParent;
}


async function fetchData(url, options = {}) {
    try {
        errorMessageEl.textContent = '';
        const response = await fetch(url, options);
        if (!response.ok) {
            const contentType = response.headers.get("content-type");
            let errorText = 'Неизвестная ошибка сервера';
            if (contentType && contentType.includes("application/json")) {
                const errorJson = await response.json();
                errorText = errorJson.error || errorJson.message || errorText;
            } else {
                 errorText = response.statusText || 'Ошибка сети';
            }
            throw new Error(`[${response.status}] ${errorText}`);
        }
        return await response.json();
    } catch (error) {
        console.error('Ошибка:', error);
        errorMessageEl.textContent = error.message;
        return null;
    }
}


// ======================================
// ФУНКЦИИ УПРАВЛЕНИЯ UI (ОБНОВЛЕННЫЙ updateForm)
// ======================================

function updateForm() {
    itemTypeSelect.innerHTML = '';
    descriptionInput.style.display = 'block';
    const lastStep = currentPath[currentPath.length - 1];
    
    // --- Настройка типов элементов ---
    const config = TYPE_CONFIG[lastStep.type];

    if (config) {
        itemTypeSelect.innerHTML = config.optionsHtml;
        if (config.hideDescription) {
            descriptionInput.style.display = 'none';
        }
    } else {
        itemTypeSelect.innerHTML = '';
        descriptionInput.style.display = 'none';
        document.getElementById('name').value = '';
    }
    
    // --- Настройка чекбокса "Бросить на пол" ---
    if (addToStagingAreaCheckbox && addToStagingAreaCheckbox.parentNode) {
        // Показываем чекбокс только при нахождении в глубоких контейнерах (Cabinet, Shelf, Container, Pocket)
        const showStagingCheckbox = lastStep.type !== 'root' && lastStep.type !== 'house' && lastStep.type !== 'room';

        if (showStagingCheckbox) {
            addToStagingAreaCheckbox.parentNode.style.display = 'block';
        } else {
            addToStagingAreaCheckbox.parentNode.style.display = 'none';
            addToStagingAreaCheckbox.checked = false; 
        }
    }
}


function renderBreadcrumbs() {
    breadcrumbsDiv.innerHTML = '';
    currentPath.forEach((step, index) => {
        if (index > 0) {
            const span = document.createElement('span');
            span.textContent = ' > ';
            breadcrumbsDiv.appendChild(span);
        }
        const link = document.createElement('a');
        link.textContent = step.name;
        link.dataset.id = step.id;
        link.dataset.type = step.type;
        link.dataset.index = index;
        breadcrumbsDiv.appendChild(link);
    });
}

function renderList(items, defaultLevel) {
    contentDiv.innerHTML = '';
    if (items.length === 0) {
        contentDiv.innerHTML = '<p>Список пуст.</p>';
        return;
    }
    const ul = document.createElement('ul');
    ul.className = 'item-list';
    items.forEach(item => {
        const itemType = item.type || defaultLevel;
        const li = document.createElement('li');
        li.dataset.id = item.id;

        const nameContainer = document.createElement('div');
        nameContainer.style.display = 'flex';
        nameContainer.style.alignItems = 'center';
        nameContainer.style.gap = '5px';

        const nameElement = document.createElement('a');
        nameElement.textContent = item.name;
        nameElement.href = '#';
        nameElement.dataset.id = item.id;
        nameElement.dataset.type = itemType;
        
        const itemTypeSpan = document.createElement('span');
        itemTypeSpan.textContent = ` (${itemType})`;
        itemTypeSpan.style.color = '#888';
        itemTypeSpan.style.fontSize = '0.9em';

        nameContainer.appendChild(nameElement);
        nameContainer.appendChild(itemTypeSpan);

        const buttonContainer = document.createElement('div');
        buttonContainer.className = 'item-actions';
        
        const editBtn = document.createElement('button');
        editBtn.className = 'edit-btn';
        editBtn.innerHTML = '&#9998;';
        editBtn.title = 'Редактировать';
        editBtn.onclick = () => editItem(item, itemType); 
        buttonContainer.appendChild(editBtn);

        const deleteBtn = document.createElement('button');
        deleteBtn.className = 'delete-btn';
        deleteBtn.innerHTML = '&#128465;';
        deleteBtn.title = 'Удалить';
        deleteBtn.onclick = () => deleteItem(item.id, itemType); 
        buttonContainer.appendChild(deleteBtn);

        li.appendChild(nameContainer);
        li.appendChild(buttonContainer);
        ul.appendChild(li);
    });
    contentDiv.appendChild(ul);

    // Обновляем локальный кэш элементов для автодополнения (используется как fallback)
    try {
        lastLoadedItems = items.map(it => ({
            id: it.id,
            name: it.name,
            type: it.type || defaultLevel,
            room_id: it.room_id,
            parent_item_id: it.parent_item_id
        }));
    } catch (e) {
        lastLoadedItems = [];
    }
}


// ======================================
// ФУНКЦИИ УПРАВЛЕНИЯ ДАННЫМИ (НАВИГАЦИЯ)
// ======================================

async function showRooms(houseId, houseName) {
    const rooms = await fetchData(`/api/rooms?house_id=${houseId}`);
    if (!rooms) return;
    
    // 🔥 ИСПРАВЛЕНИЕ: Управление currentPath
    const houseIndex = currentPath.findIndex(step => String(step.id) === String(houseId) && step.type === 'house');
    if (houseIndex === -1) {
         // Если Дом не найден, добавляем его в путь
         currentPath.push({ id: houseId, type: 'house', name: houseName });
    } else {
         // Если Дом найден (например, вернулись из поиска), обрезаем путь до него
         currentPath = currentPath.slice(0, houseIndex + 1);
    }
    
    renderBreadcrumbs();
    renderList(rooms, 'room');
    document.getElementById('name').focus();
    if (houseId) renderMindMap(houseId); 
    updateForm();
}

async function showItems(itemId, itemName, itemType) {
    const url = itemType === 'room' ? `/api/items?room_id=${itemId}` : `/api/items?parent_item_id=${itemId}`;
    const items = await fetchData(url);
    if (!items) return;
    
    // 🔥 ИСПРАВЛЕНИЕ: Управление currentPath
    const itemIndex = currentPath.findIndex(step => String(step.id) === String(itemId));
    if (itemIndex === -1) {
         // Если элемент не найден, добавляем его в путь
         currentPath.push({ id: itemId, type: itemType, name: itemName });
    } else {
         // Если элемент найден, обрезаем путь до него
         currentPath = currentPath.slice(0, itemIndex + 1);
    }
    
    renderBreadcrumbs();
    renderList(items, 'item');
    document.getElementById('name').focus();
    if (currentPath[1] && currentPath[1].type === 'house') renderMindMap(currentPath[1].id); 
    updateForm();
}

// ======================================
// ФУНКЦИИ УДАЛЕНИЯ И РЕДАКТИРОВАНИЯ
// ======================================
async function deleteItem(id, level) {
    if (!confirm('Вы уверены, что хотите удалить этот элемент?')) {
        return;
    }
    try {
        let url;
        if (level === 'house') {
            url = `/api/houses/${id}`;
        } else if (level === 'room') {
            url = `/api/rooms/${id}`;
        } else {
            url = `/api/items/${id}`;
        }
        const response = await fetch(url, { method: 'DELETE' });
        if (!response.ok) {
            const error = await response.json();
            throw new Error(error.error || 'Ошибка при удалении.');
        }
        const lastStep = currentPath[currentPath.length - 1];
        await refreshView(lastStep);
    } catch (error) {
        console.error('Ошибка:', error);
        errorMessageEl.textContent = error.message;
    }
}

async function editItem(item, level) {
    const li = document.querySelector(`li[data-id="${item.id}"]`);
    if (!li) return;

    const nameContainer = li.querySelector('div'); // контейнер с именем и типом
    if (!nameContainer) return;

    // Найдём кнопку редактирования/контейнер действий (чтобы не потерять)
    const buttonContainer = li.querySelector('.item-actions');

    // Сохраняем старое состояние на случай отмены
    const originalName = item.name;
    const originalType = item.type || '';

    // Очистим контейнер и создадим поля для редактирования
    nameContainer.innerHTML = '';

    const nameInput = document.createElement('input');
    nameInput.type = 'text';
    nameInput.value = originalName;
    nameInput.style.minWidth = '140px';
    nameInput.className = 'inline-name-input';

    nameContainer.appendChild(nameInput);

    // Показываем селект типа только для объектов, у которых тип можно менять (не house/room)
    let typeSelect = null;
    const editableTypes = ['item', 'container', 'pocket', 'cabinet', 'shelf'];
    if (level !== 'house' && level !== 'room') {
        typeSelect = document.createElement('select');
        typeSelect.className = 'inline-type-select';
        editableTypes.forEach(t => {
            const opt = document.createElement('option');
            opt.value = t;
            opt.textContent = t;
            if (t === originalType) opt.selected = true;
            typeSelect.appendChild(opt);
        });
        nameContainer.appendChild(typeSelect);
    } else {
        // если тип не редактируемый, показываем текущий тип как span
        const typeSpan = document.createElement('span');
        typeSpan.textContent = ` (${originalType || level})`;
        typeSpan.style.color = '#888';
        typeSpan.style.marginLeft = '6px';
        nameContainer.appendChild(typeSpan);
    }

    // Кнопки сохранить / отмена
    const saveBtn = document.createElement('button');
    saveBtn.textContent = 'Сохранить';
    saveBtn.className = 'save-inline-btn';
    saveBtn.style.marginLeft = '8px';

    const cancelBtn = document.createElement('button');
    cancelBtn.textContent = 'Отмена';
    cancelBtn.className = 'cancel-inline-btn';
    cancelBtn.style.marginLeft = '4px';

    nameContainer.appendChild(saveBtn);
    nameContainer.appendChild(cancelBtn);

    // Фокус
    nameInput.focus();
    nameInput.select();

    const makeNameAndTypeNodes = (nameText, typeText) => {
        nameContainer.innerHTML = ''; // очистим перед восстановлением
        const link = document.createElement('a');
        link.textContent = nameText;
        link.href = '#';
        link.dataset.id = item.id;
        link.dataset.type = typeText;
        link.style.textDecoration = 'none';
        link.style.color = ''; // используем стилевую систему страницы

        const itemTypeSpan = document.createElement('span');
        itemTypeSpan.textContent = ` (${typeText})`;
        itemTypeSpan.style.color = '#888';
        itemTypeSpan.style.fontSize = '0.9em';
        itemTypeSpan.style.marginLeft = '6px';

        // Вставляем в контейнер
        nameContainer.appendChild(link);
        nameContainer.appendChild(itemTypeSpan);

        // Если тип — контейнер/компонент, оставляем ссылку кликабельной (handler уже есть на parent)
        // Добавляем класс, чтобы CSS мог подсветить ссылки- контейнеры
        const containerTypes = ['room','cabinet','container','pocket','shelf','house'];
        if (containerTypes.includes(typeText)) {
            link.classList.add('clickable-item');
        } else {
            link.classList.remove('clickable-item');
        }
    };

    const restoreView = async () => {
        // Восстановим отображение в текущем контексте — но без перезагрузки данных, если уже обновили DOM
        const lastStep = currentPath[currentPath.length - 1];
        await refreshView(lastStep);
    };

    const handleSave = async () => {
        const newName = nameInput.value.trim();
        const newType = typeSelect ? typeSelect.value : originalType;

        if (newName === '') {
            if (errorMessageEl) errorMessageEl.textContent = 'Название не может быть пустым.';
            return;
        }

        try {
            let url;
            if (level === 'house') {
                url = `/api/houses/${item.id}`;
            } else if (level === 'room') {
                url = `/api/rooms/${item.id}`;
            } else {
                url = `/api/items/${item.id}`;
            }

            const payload = { name: newName };
            if (typeSelect) payload.type = newType;

            const response = await fetch(url, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload)
            });

            if (!response.ok) {
                const err = await response.json().catch(()=>({ error: 'Ошибка' }));
                throw new Error(err.error || err.message || 'Ошибка при сохранении.');
            }

            // Оптимистичное обновление: обновим локальный объект и DOM без полной перезагрузки
            item.name = newName;
            if (typeSelect) item.type = newType;

            makeNameAndTypeNodes(newName, item.type || level);

            // Кнопки остаются в buttonContainer, ничего не трогаем
            // Слегка подсветим изменения
            if (buttonContainer) {
                buttonContainer.style.transition = 'background 0.25s';
                buttonContainer.style.background = 'rgba(200,255,200,0.3)';
                setTimeout(()=> buttonContainer.style.background = '', 600);
            }

            // Если тип стал контейнером — можно сразу открыть его при клике (click handler на parent обработает)
            return;
        } catch (error) {
            console.error(error);
            if (errorMessageEl) errorMessageEl.textContent = error.message || 'Ошибка при сохранении.';
            // В случае ошибки восстановим прежний вид
            makeNameAndTypeNodes(originalName, originalType || level);
        }
    };

    const handleCancel = () => {
        // Восстановим исходный вид
        makeNameAndTypeNodes(originalName, originalType || level);
    };

    saveBtn.addEventListener('click', (e) => { e.preventDefault(); handleSave(); });
    cancelBtn.addEventListener('click', (e) => { e.preventDefault(); handleCancel(); });

    // клавиши Enter/Escape
    const keyHandler = (e) => {
        if (e.key === 'Enter') { e.preventDefault(); handleSave(); }
        if (e.key === 'Escape') { e.preventDefault(); handleCancel(); }
    };
    nameInput.addEventListener('keydown', keyHandler);
    if (typeSelect) typeSelect.addEventListener('keydown', keyHandler);
}

/**
 * Выполняет поиск по API, пробуя несколько имён параметра и делая локальный fallback.
 * @param {string} query
 */
async function handleSearch(query) {
    if (!query || !query.trim()) {
        if (searchResultsBubble) searchResultsBubble.style.display = 'none';
        return;
    }

    const houseStep = currentPath.find(step => step.type === 'house');
    const houseId = houseStep ? houseStep.id : null;

    const paramCandidates = ['name', 'q', 'query'];
    let results = null;

    for (const key of paramCandidates) {
        const url = `/api/search?${encodeURIComponent(key)}=${encodeURIComponent(query)}${houseId ? `&house_id=${encodeURIComponent(houseId)}` : ''}`;
        try {
            const resp = await fetch(url);
            if (!resp.ok) {
                // попробуем следующий ключ
                console.warn('Search', url, '->', resp.status);
                continue;
            }
            const data = await resp.json();
            // поддерживаем оба варианта: массив напрямую или { items: [...] }
            if (Array.isArray(data)) {
                results = data;
            } else if (Array.isArray(data.items)) {
                results = data.items;
            } else if (Array.isArray(data.results)) {
                results = data.results;
            } else {
                // иногда сервер возвращает объект с одиночным item (при поиске по id)
                results = data.items ? data.items : (data.results ? data.results : (data ? [data] : []));
            }
            break;
        } catch (err) {
            console.warn('Search fetch error', err);
            continue;
        }
    }

    // fallback на локальный кэш
    if (!results || results.length === 0) {
        const q = query.trim().toLowerCase();
        const matches = lastLoadedItems.filter(it => it.name && it.name.toLowerCase().includes(q)).slice(0, 30);
        if (matches.length > 0) {
            const mapped = matches.map(m => ({
                id: m.id,
                name: m.name,
                type: m.type || '',
                room_id: m.room_id,
                parent_item_id: m.parent_item_id,
                location_name: ''
            }));
            renderSearchResults(mapped);
            return;
        }
        if (searchResultsBubble) {
            searchResultsBubble.innerHTML = '<p>Ничего не найдено.</p>';
            searchResultsBubble.style.display = 'block';
        }
        return;
    }

    // отрисовка результатов (нормализуем поле пути)
    const normalized = results.map(item => ({
        id: item.id,
        name: item.name,
        type: item.type || '',
        room_id: item.room_id,
        parent_item_id: item.parent_item_id,
        location_name: item.location_name || '',
        full_path: item.full_path || item.path || null
    }));
    renderSearchResults(normalized);
}

// ======================================
// ФУНКЦИИ ВЗАИМОДЕЙСТВИЯ С API (ОТПРАВКА С ЛОГИКОЙ УЧАСТКА)
// ======================================

async function handleSubmitItemForm(e) {
    e.preventDefault();
    errorMessageEl.textContent = ''; 
    
    const name = document.getElementById('name').value.trim();
    const type = itemTypeSelect.value;
    const description = document.getElementById('description').value.trim();
    // Проверяем наличие чекбокса, чтобы не вызвать ошибку
    const addToStagingArea = addToStagingAreaCheckbox ? addToStagingAreaCheckbox.checked : false; 

    if (name === '') {
        errorMessageEl.textContent = 'Название не может быть пустым.';
        return;
    }

    let lastStep = currentPath[currentPath.length - 1];
    let finalPayload = { name, type, description };
    let url = '';
    
    // 1. Определение эффективного родителя (Участок / Пол / Контейнер)
    // Используем логику определения родителя только для предметов/контейнеров,
    // создаваемых в глубоких уровнях, если включен флаг Staging.
    const effectiveParent = determineEffectiveParent(lastStep, currentPath, addToStagingArea);


    // 2. ФОРМИРОВАНИЕ ЗАПРОСА В ЗАВИСИМОСТИ ОТ ЭФФЕКТИВНОГО РОДИТЕЛЯ

    const config = TYPE_CONFIG[effectiveParent.type];
    if (!config || !config.apiMap[type]) {
        errorMessageEl.textContent = 'Невозможно добавить элемент выбранного типа на текущем уровне.';
        return;
    }

    const apiConfig = config.apiMap[type];
    url = apiConfig.url;
    if (apiConfig.parentField) {
        finalPayload[apiConfig.parentField] = effectiveParent.id;
    }

    // 3. Отправка данных
    try {
        const response = await fetch(url, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(finalPayload)
        });

        if (!response.ok) {
            // Ошибка уже обрабатывается в fetchData, но можно добавить более детальную обработку
            return;
        }

        // 4. Обновление списка
        document.getElementById('name').value = ''; 
        document.getElementById('description').value = '';
        
        // Перезагрузка текущего содержимого (возвращаемся к effectiveParent)
        await refreshView(effectiveParent);

    } catch (error) {
        console.error('Ошибка при отправке формы:', error);
        errorMessageEl.textContent = error.message;
    }
}


// ======================================
// ФУНКЦИИ ДЛЯ МЕНЮ, КАРТЫ И ПОИСКА (реализация)
// ======================================

// debounce
function debounce(fn, wait) {
    let t = null;
    return function(...args) {
        clearTimeout(t);
        t = setTimeout(()=> fn.apply(this, args), wait);
    };
}

// Простая экранировка текста для вставки в HTML
function escapeHtml(s) {
    return String(s).replace(/[&<>"']/g, (c) => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":"&#39;"}[c]));
}

// Рекурсивно загружает дочерние элементы для item
async function fetchChildrenRecursive(item) {
    const children = await fetchData(`/api/items?parent_item_id=${encodeURIComponent(item.id)}`);
    if (!children) return [];
    const mapped = [];
    for (const ch of children) {
        const chCopy = { ...ch };
        chCopy.children = await fetchChildrenRecursive(chCopy);
        mapped.push(chCopy);
    }
    return mapped;
}

// Рекурсивно строит DOM-узел для элемента и его детей
async function buildNode(item) {
    const li = document.createElement('li');
    const label = document.createElement('span');
    label.textContent = `${item.name} (${item.type || 'item'})`;
    label.className = 'mindmap-node';
    li.appendChild(label);

    const children = item.children || await fetchData(`/api/items?parent_item_id=${encodeURIComponent(item.id)}`) || [];

    if (children.length > 0) {
        const ul = document.createElement('ul');
        for (const ch of children) {
            const chWithChildren = { ...ch };
            chWithChildren.children = await fetchChildrenRecursive(chWithChildren);
            const childNode = await buildNode(chWithChildren);
            ul.appendChild(childNode);
        }
        li.appendChild(ul);
    }
    return li;
}

// Строит интеллект-карту по дому: пытается получить от сервера, иначе собирает локально
async function renderMindMap(houseId) {
    if (!mindmapContentEl) return;
    mindmapContentEl.innerHTML = '<p>Загрузка карты...</p>';
    try {
        const serverResp = await fetch(`/api/mindmap?house_id=${encodeURIComponent(houseId)}`);
        if (serverResp.ok) {
            const tree = await serverResp.json();
            mindmapContentEl.innerHTML = '';
            const rootUl = document.createElement('ul');
            rootUl.className = 'mindmap-root';
            (tree.rooms || []).forEach(room => {
                const roomLi = document.createElement('li');
                roomLi.textContent = room.name;
                if (room.items && room.items.length) {
                    const itemsUl = document.createElement('ul');
                    room.items.forEach(it => {
                        const li = document.createElement('li');
                        li.textContent = `${it.name} (${it.type})`;
                        itemsUl.appendChild(li);
                    });
                    roomLi.appendChild(itemsUl);
                }
                rootUl.appendChild(roomLi);
            });
            mindmapContentEl.appendChild(rootUl);
            return;
        }
    } catch (e) {
        // fallback to client build
    }

    try {
        const rooms = await fetchData(`/api/rooms?house_id=${encodeURIComponent(houseId)}`);
        if (!rooms) {
            mindmapContentEl.innerHTML = '<p>Не удалось загрузить комнаты для карты.</p>';
            return;
        }
        mindmapContentEl.innerHTML = '';
        const rootUl = document.createElement('ul');
        rootUl.className = 'mindmap-root';
        for (const room of rooms) {
            const roomLi = document.createElement('li');
            const roomLabel = document.createElement('strong');
            roomLabel.textContent = room.name || `Комната ${room.id}`;
            roomLi.appendChild(roomLabel);

            const topItems = await fetchData(`/api/items?room_id=${encodeURIComponent(room.id)}`) || [];
            if (topItems.length > 0) {
                const itemsUl = document.createElement('ul');
                for (const it of topItems) {
                    it.children = await fetchChildrenRecursive(it);
                    const node = await buildNode(it);
                    itemsUl.appendChild(node);
                }
                roomLi.appendChild(itemsUl);
            }
            rootUl.appendChild(roomLi);
        }
        mindmapContentEl.appendChild(rootUl);
    } catch (err) {
        console.error('Ошибка построения карты:', err);
        mindmapContentEl.innerHTML = '<p>Ошибка при построении интеллект-карты.</p>';
    }
}

// Рендер результатов поиска
function renderSearchResults(results) {
    if (!searchResultsBubble) return;
    if (!results || results.length === 0) {
        searchResultsBubble.innerHTML = `<div>Ничего не найдено</div>`;
        searchResultsBubble.style.display = 'block';
        return;
    }
    const ul = document.createElement('ul');
    ul.className = 'search-results-list';
    results.forEach(r => {
        const li = document.createElement('li');
        const a = document.createElement('a');
        a.href = '#';
        a.textContent = `${r.name} ${r.type ? `(${r.type})` : ''}`;
        a.dataset.id = r.id;
        a.dataset.type = r.type || '';
        a.addEventListener('click', (e) => {
            e.preventDefault();
            const t = a.dataset.type;
            const id = a.dataset.id;
            if (t === 'house') {
                showRooms(id, r.name);
            } else if (t === 'room') {
                showItems(id, r.name, 'room');
            } else {
                if (r.room_id) showItems(r.room_id, r.room_name || 'Комната', 'room');
                else if (r.parent_item_id) showItems(r.parent_item_id, r.parent_item_name || 'Предмет', r.parent_item_type || 'container');
                else showHouses();
            }
            searchResultsBubble.style.display = 'none';
        });
        li.appendChild(a);
        ul.appendChild(li);
    });
    searchResultsBubble.innerHTML = '';
    searchResultsBubble.appendChild(ul);
    searchResultsBubble.style.display = 'block';
}

// Поиск: сначала /api/search, fallback сообщение
async function performSearch(query, id = null) {
    // delegate to handleSearch (handleSearch учитывает house_id и формат ?q=)
    return handleSearch(query);
}

// Автодополнение — сначала /api/autocomplete, fallback скрытие
const doAutocomplete = debounce(async (query) => {
    if (!autocompleteResultsDiv) return;
    autocompleteResultsDiv.innerHTML = '';
    if (!query || query.trim().length < 2) {
        autocompleteResultsDiv.style.display = 'none';
        return;
    }

    // 1) Попробуем серверный endpoint /api/autocomplete
    try {
        const resp = await fetch(`/api/autocomplete?query=${encodeURIComponent(query)}`);
        console.log('autocomplete status', resp.status);
        if (resp.ok) {
            const items = await resp.json();
            if (!items || items.length === 0) {
                autocompleteResultsDiv.style.display = 'none';
                return;
            }
            const ul = document.createElement('ul');
            ul.className = 'autocomplete-list';
            items.forEach(it => {
                const li = document.createElement('li');
                li.textContent = it.name + (it.type ? ` (${it.type})` : '');
                li.addEventListener('click', () => {
                    if (searchInput) searchInput.value = it.name;
                    autocompleteResultsDiv.style.display = 'none';
                    handleSearch(it.name); // <-- было performSearch
                });
                ul.appendChild(li);
            });
            autocompleteResultsDiv.appendChild(ul);
            autocompleteResultsDiv.style.display = 'block';
            return;
        } else {
            console.warn('/api/autocomplete returned', resp.status);
        }
    } catch (e) {
        console.warn('autocomplete fetch error', e);
    }

    // 2) FALLBACK: локальный поиск по последнему загруженному списку элементов
    try {
        const q = query.trim().toLowerCase();
        const matches = lastLoadedItems.filter(it => it.name && it.name.toLowerCase().includes(q)).slice(0, 10);
        if (matches.length === 0) {
            autocompleteResultsDiv.style.display = 'none';
            return;
        }
        const ul = document.createElement('ul');
        ul.className = 'autocomplete-list';
        matches.forEach(it => {
            const li = document.createElement('li');
            li.textContent = it.name + (it.type ? ` (${it.type})` : '');
            li.addEventListener('click', () => {
                if (searchInput) searchInput.value = it.name;
                autocompleteResultsDiv.style.display = 'none';
                handleSearch(it.name); // <-- было performSearch
            });
            ul.appendChild(li);
        });
        autocompleteResultsDiv.appendChild(ul);
        autocompleteResultsDiv.style.display = 'block';
        return;
    } catch (e) {
        console.error('autocomplete fallback error', e);
        autocompleteResultsDiv.style.display = 'none';
    }
}, 250);

// Подключаем автодополнение к полю поиска, если есть
if (typeof document !== 'undefined') {
    document.addEventListener('DOMContentLoaded', () => {
        if (searchInput) {
            searchInput.addEventListener('input', (e) => {
                doAutocomplete(searchInput.value);
            });
        }
    });
}

// ======================================
// ФУНКЦИЯ ПРОВЕРКИ АУТЕНТИФИКАЦИИ ПОЛЬЗОВАТЕЛЯ
// ======================================
async function checkAuthStatus() {
    try {
        const response = await fetch('/api/check-auth');
        
        if (response.ok) {
            const data = await response.json();
            
            loginScreen.style.display = 'none';
            if (userMenuContainer) userMenuContainer.style.display = 'block'; 
            if (userNameDisplay) userNameDisplay.textContent = data.user.name; 
            
            if (appContent) appContent.style.display = 'flex';
            showHouses(); 
        } else {
    if (loginScreen) loginScreen.style.display = 'block'; 
    if (userMenuContainer) userMenuContainer.style.display = 'none';
    if (appContent) appContent.style.display = 'none';
}
} catch (error) {
console.error('Ошибка проверки аутентификации:', error);
        if (loginScreen) loginScreen.style.display = 'block';
        if (appContent) appContent.style.display = 'none';
        if (userMenuContainer) userMenuContainer.style.display = 'none'; 
    }
}

// ======================================
// РОЛИ И ЧЛЕНСТВО ПОЛЬЗОВАТЕЛЯ
// ======================================
let myMemberships = []; // [{house_id, role, house_name}, ...]
const userRoleTextEl = () => document.getElementById('userRoleText');

// Получить все membership текущего пользователя
async function fetchMyMemberships() {
    try {
        const resp = await fetch('/api/houses/my');
        if (!resp.ok) return;
        myMemberships = await resp.json();
    } catch (e) {
        console.warn('fetchMyMemberships error', e);
    }
}

// Получить роль для конкретного дома (обновляет myMemberships при необходимости)
async function fetchRoleForHouse(houseId) {
    try {
        const resp = await fetch(`/api/houses/${encodeURIComponent(houseId)}/role`);
        if (!resp.ok) return null;
        const data = await resp.json();
        // Обновим локальный кэш если есть роль
        if (data && data.role) {
            const idx = myMemberships.findIndex(m => String(m.house_id) === String(houseId));
            if (idx === -1) myMemberships.push({ house_id: houseId, role: data.role, house_name: null });
            else myMemberships[idx].role = data.role;
        }
        return data.role || null;
    } catch (e) {
        console.warn('fetchRoleForHouse error', e);
        return null;
    }
}

// Обновить отображение роли в UI (использует currentPath)
async function updateRoleDisplay() {
    const el = userRoleTextEl();
    if (!el) return;
    const houseStep = currentPath && currentPath.slice().reverse().find(s => s.type === 'house');
    if (!houseStep) {
        el.textContent = '—';
        return;
    }
    const houseId = houseStep.id;
    // сначала попытка найти в локальном кэше
    const cached = myMemberships.find(m => String(m.house_id) === String(houseId));
    if (cached && cached.role) {
        el.textContent = cached.role;
        return;
    }
    // иначе запрос на сервер для конкретного дома
    const role = await fetchRoleForHouse(houseId);
    el.textContent = role || 'нет доступа';
}

// Инициировать загрузку ролей при старте и предоставить функцию для ручного обновления.
// Рекомендуется вызывать updateRoleDisplay() после навигации (например в showRooms/showHouse).
document.addEventListener('DOMContentLoaded', () => {
    fetchMyMemberships().then(() => updateRoleDisplay());
    // экспортим для использования в других скриптах
    window.updateRoleDisplay = updateRoleDisplay;
    window.myMemberships = myMemberships;
});

// ======================================
// ГЛАВНЫЙ БЛОК ЗАПУСКА СКРИПТА
// ======================================
document.addEventListener('DOMContentLoaded', () => {
    // Инициализируем DOM-переменные до любой логики
    initDomElements();

    // --- ИНИЦИАЛИЗАЦИЯ ТЕМЫ ---
    const savedTheme = localStorage.getItem('theme') || 'light'; 
    if (themeToggle) {
        if (savedTheme === 'dark') {
            document.body.classList.add('dark-theme');
            themeToggle.checked = true;
        } else {
            document.body.classList.remove('dark-theme');
            themeToggle.checked = false;
        }

        themeToggle.addEventListener('change', () => {
            if (themeToggle.checked) {
                document.body.classList.add('dark-theme');
                document.body.classList.remove('light-theme');
                localStorage.setItem('theme', 'dark');
            } else {
                document.body.classList.remove('dark-theme');
                document.body.classList.add('light-theme');
                localStorage.setItem('theme', 'light');
            }
        });
    }

    // --- ЛОГИКА ГРАФИЧЕСКОГО РЕЖИМА (заглушка) ---
    const graphicModeBtn = document.getElementById('graphic-mode-toggle');
    if (graphicModeBtn) {
        graphicModeBtn.addEventListener('click', () => {
            window.location.href = 'graphic.html';
        });
    }
    
    // --- НАВИГАЦИЯ (ХЛЕБНЫЕ КРОШКИ) ---
    if (breadcrumbsDiv) {
        breadcrumbsDiv.addEventListener('click', async (e) => {
            if (e.target.tagName === 'A') {
                const link = e.target;
                const index = parseInt(link.dataset.index);
                e.preventDefault();

                currentPath = currentPath.slice(0, index + 1);
                const step = currentPath[currentPath.length - 1];

                await refreshView(step);
            }
        });
    }
// --- НАВИГАЦИЯ (СПИСОК ЭЛЕМЕНТОВ) ---
if (contentDiv) {
    contentDiv.addEventListener('click', async (e) => {
        const link = e.target.closest('a'); 
        
        if (link && link.dataset.id && link.closest('.item-list')) {
            const id = link.dataset.id;
            const name = link.textContent.trim().replace(/\s\([^)]*\)$/, ''); 
            const type = link.dataset.type;
            e.preventDefault();

            // ⚠️ ВАЖНО: Удаляем эту проверку, так как она уже реализована 
            // в showRooms/showItems, что делает код чище и избегает дублирования
            // currentPath.push({ id: id, type: type, name: name }); 
            
            await refreshView({ id, name, type });
        }
    });
}

    // --- ФОРМА И ПОИСК ---
    if (addItemForm) addItemForm.addEventListener('submit', handleSubmitItemForm);

    if (itemTypeSelect) {
        itemTypeSelect.addEventListener('change', updateForm); // Обновление формы при смене типа
    }
    
    // --- ПОИСК (заглушки) ---
    if (searchBtn && searchInput) {
        searchBtn.addEventListener('click', () => handleSearch(searchInput.value)); // <-- было performSearch
        searchInput.addEventListener('keydown', (e) => {
             if (e.key === 'Enter') {
                 e.preventDefault();
                 handleSearch(searchInput.value); // <-- было performSearch
             }
        });
    }
    
    // --- МЕНЮ ПОЛЬЗОВАТЕЛЯ ---
    if (userMenuToggle && userDropdownMenu) {
        userMenuToggle.addEventListener('click', (e) => {
            e.stopPropagation();
            userDropdownMenu.classList.toggle('active');
        });

        document.addEventListener('click', (e) => {
            if (userDropdownMenu.classList.contains('active') && userMenuToggle && !userMenuToggle.contains(e.target) && !userDropdownMenu.contains(e.target)) {
                userDropdownMenu.classList.remove('active');
            }
        });
    }
    if (logoutButton) {
        logoutButton.addEventListener('click', async (e) => {
            e.preventDefault();
            try {
                // Сервер в коде обрабатывает GET /logout — используем переход или GET fetch
                // safer: просто перейти на /logout, чтобы сессия корректно очистилась
                window.location.href = '/logout';
            } catch (error) {
                console.error("Ошибка при выходе:", error);
            }
        });
    }
    
    // --- ЗАГРУЗКА ДАННЫХ ---
    checkAuthStatus();
});

// Функция инициализации отложенных DOM-переменных
function initDomElements() {
    contentDiv = document.getElementById('content');
    breadcrumbsDiv = document.getElementById('breadcrumbs');
    addItemForm = document.getElementById('addItemForm');
    itemTypeSelect = document.getElementById('type');
    errorMessageEl = document.getElementById('errorMessage') || { textContent: '' };
    searchInput = document.getElementById('searchInput');
    searchBtn = document.getElementById('searchBtn');
    searchResultsBubble = document.getElementById('searchResultsBubble');
    themeToggle = document.getElementById('theme-toggle');
    mindmapContentEl = document.getElementById('mindmap-content');
    descriptionInput = document.getElementById('description');
    autocompleteResultsDiv = document.getElementById('autocompleteResults');
    cantFindBtn = document.getElementById('cantFindBtn');
    ghostLocationsDiv = document.getElementById('ghostLocationsDiv');
    ghostList = document.getElementById('ghostList');
    loginScreen = document.getElementById('loginScreen');
    appContent = document.querySelector('.content-wrapper');
    logoutButton = document.getElementById('logoutButtonDropdown');
    authStatusContainer = document.getElementById('authStatusContainer');
    userMenuContainer = document.getElementById('userMenuContainer');
    userMenuToggle = document.getElementById('userMenuToggle');
    userDropdownMenu = document.getElementById('userDropdownMenu');
    userNameDisplay = document.getElementById('userNameDisplay');
    addToStagingAreaCheckbox = document.getElementById('addToStagingArea');

    // расширение initDomElements — добавим новые элементы
    inviteInput = document.getElementById('inviteInput');
    applyInviteBtn = document.getElementById('applyInviteBtn');
    shareHouseBtn = document.getElementById('shareHouseBtn');
    shareRoleSelect = document.getElementById('shareRoleSelect');
    inviteResult = document.getElementById('inviteResult');
    inviteLink = document.getElementById('inviteLink');
    copyInviteBtn = document.getElementById('copyInviteBtn');
}

// Простая реализация showHouses (нужна для начального рендера)
async function showHouses() {
    const houses = await fetchData('/api/houses');
    if (!houses) return;
    currentPath = [{ id: 'root', type: 'root', name: 'Дома' }];
    renderBreadcrumbs();
    renderList(houses, 'house');
    const nameEl = document.getElementById('name');
    if (nameEl) nameEl.focus();
    updateForm();
}

// Функция отправляет запрос на сервер, чтобы сгенерировать приглашение для дома.
// Возвращаем invite_url в ответе.
async function createInvite(houseId, role = 'viewer') {
    try {
        const resp = await fetch(`/api/houses/${encodeURIComponent(houseId)}/invite`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ role })
        });
        if (!resp.ok) {
            const err = await resp.json().catch(()=>({ error: 'Ошибка' }));
            throw new Error(err.error || `Ошибка ${resp.status}`);
        }
        const data = await resp.json();
        return data; // { token, invite_url, expires_at, created_by }
    } catch (err) {
        console.error('createInvite error', err);
        errorMessageEl.textContent = err.message || 'Не удалось создать приглашение';
        return null;
    }
}

// Присоединиться к дому по токену (вызывается после логина или при вводе токена)
async function joinHouseByInvite(houseId, token) {
    try {
        const resp = await fetch(`/api/houses/${encodeURIComponent(houseId)}/join`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ token })
        });
        if (!resp.ok) {
            const err = await resp.json().catch(()=>({ error: 'Ошибка' }));
            errorMessageEl.textContent = err.error || `Не удалось присоединиться (${resp.status})`;
            return null;
        }
        const result = await resp.json();
        // После успешного join — перейдём в дом и покажем сообщение
        if (result && result.house_id) {
            showRooms(result.house_id, result.house_name || 'Дом');
        }
        // показать краткое уведомление пользователю, кто пригласил (если возвращено)
        if (result && result.invited_by_name) {
            alert(`Вы присоединились к дому. Пригласил: ${result.invited_by_name}. Роль: ${result.role || 'viewer'}`);
        } else {
            alert('Вы успешно присоединились к дому.');
        }
        return result;
    } catch (e) {
        console.error('joinHouseByInvite error', e);
        errorMessageEl.textContent = 'Ошибка сети при присоединении к дому.';
        return null;
    }
}

// Обработка вставленного вручную значения поля inviteInput
async function handleApplyInviteFromField() {
    const raw = (inviteInput && inviteInput.value || '').trim();
    if (!raw) return;
    // поддерживаем как полную ссылку, так и просто token или house_id+token
    let token = raw;
    let houseId = null;
    try {
        if (raw.startsWith('http')) {
            const u = new URL(raw);
            houseId = u.searchParams.get('house_id') || u.searchParams.get('house');
            token = u.searchParams.get('invite') || u.searchParams.get('token') || token;
        } else if (raw.includes(':')) {
            // формат houseId:token
            const [h, t] = raw.split(':');
            houseId = h;
            token = t;
        }
    } catch (e) { /* ignore */ }

    if (!houseId) {
        // если дом не указан — попробуем только токен (сервер может найти по токену)
        // join endpoint принимает houseId in path, поэтому делаем best-effort: try to find invite by token server-side
        // мы поддержим route POST /api/houses/join-by-token
        const resp = await fetch(`/api/houses/join-by-token`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ token })
        });
        if (resp.ok) {
            const data = await resp.json();
            await joinHouseByInvite(data.house_id, token);
            return;
        } else {
            // fallback: покажем ошибку
            const err = await resp.json().catch(()=>({ error: 'Ошибка' }));
            errorMessageEl.textContent = err.error || 'Не удалось применить приглашение';
            return;
        }
    } else {
        await joinHouseByInvite(houseId, token);
    }
}

// UI: создание и показ приглашения (для администратора)
async function handleShareHouseClick() {
    const houseStep = currentPath.find(s => s.type === 'house');
    if (!houseStep) {
        errorMessageEl.textContent = 'Сначала откройте дом, которым хотите поделиться.';
        return;
    }
    const role = (shareRoleSelect && shareRoleSelect.value) || 'viewer';
    const res = await createInvite(houseStep.id, role);
    if (!res) return;
    if (inviteResult && inviteLink) {
        inviteResult.style.display = '';
        inviteLink.value = res.invite_url || `${window.location.origin}/?house_id=${houseStep.id}&invite=${res.token}`;
    }
}

// Копирование ссылки в буфер
function handleCopyInvite() {
    if (!inviteLink) return;
    inviteLink.select();
    try { document.execCommand('copy'); } catch(e) { /* noop */ }
    copyInviteBtn.textContent = 'Скопировано';
    setTimeout(()=> copyInviteBtn.textContent = 'Копировать', 1500);
}

// Небольшая функция опроса уведомлений (пингует /api/notifications)
let lastNotificationCheck = 0;
async function pollNotifications() {
    if (!window.currentUser) return;
    try {
        const resp = await fetch('/api/notifications?unread_only=1');
        if (!resp.ok) return;
        const notes = await resp.json();
        if (Array.isArray(notes) && notes.length > 0) {
            notes.forEach(n => {
                // краткий toast/alert; можно заменить на nicer UI
                alert(`Уведомление: ${n.message}`);
            });
        }
    } catch(e) {
        console.warn('pollNotifications error', e);
    } finally {
        setTimeout(pollNotifications, 30_000); // опрашиваем каждые 30s
    }
}

// Вставьте привязку событий в DOMContentLoaded (после initDomElements вызова)
document.addEventListener('DOMContentLoaded', () => {
    // ...existing initDomElements call ensures inviteInput etc. exist
    if (applyInviteBtn && inviteInput) applyInviteBtn.addEventListener('click', handleApplyInviteFromField);
    if (shareHouseBtn) shareHouseBtn.addEventListener('click', handleShareHouseClick);
    if (copyInviteBtn) copyInviteBtn.addEventListener('click', handleCopyInvite);

    // Если при загрузке в URL есть invite — сохраним и обработаем после auth
    const params = new URLSearchParams(window.location.search);
    const inv = params.get('invite') || params.get('token');
    const hid = params.get('house_id') || params.get('house');
    if (inv) {
        // если пользователь уже аутентифицирован, попробуем применить сразу
        if (window.currentUser) {
            if (hid) joinHouseByInvite(hid, inv);
            else {
                // попытка join-by-token
                fetch('/api/houses/join-by-token', {
                    method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify({ token: inv })
                }).then(r=>r.ok ? r.json().then(d=>joinHouseByInvite(d.house_id, inv)) : null);
            }
        } else {
            // запомним в поле, чтобы юзер мог нажать Apply после регистрации
            if (inviteInput) inviteInput.value = inv;
        }
    }

    // запустим опрос уведомлений
    setTimeout(pollNotifications, 5000);
});

// --- Ensure updateRoleDisplay exists (minimal fallback) ---
if (typeof updateRoleDisplay !== 'function') {
    async function updateRoleDisplay() {
        const el = document.getElementById('userRoleText');
        if (!el) return;
        const houseStep = (currentPath || []).slice().reverse().find(s => s.type === 'house');
        if (!houseStep) { el.textContent = '—'; return; }
        try {
            const resp = await fetch(`/api/houses/${encodeURIComponent(houseStep.id)}/role`);
            if (!resp.ok) { el.textContent = '—'; return; }
            const data = await resp.json();
            el.textContent = data && data.role ? data.role : 'нет доступа';
        } catch (e) {
            console.warn('updateRoleDisplay error', e);
            el.textContent = '—';
        }
    }
    window.updateRoleDisplay = updateRoleDisplay;
}

// --- Wrap showRooms to call updateRoleDisplay after navigation ---
// If showRooms is defined, wrap it. If not yet defined, defer until DOMContentLoaded.
function attachRoleUpdaterToShowRooms() {
    if (typeof showRooms === 'function') {
        const _orig = showRooms;
        showRooms = async function(...args) {
            const result = _orig.apply(this, args);
            // call updateRoleDisplay shortly after DOM updates
            setTimeout(() => { if (typeof updateRoleDisplay === 'function') updateRoleDisplay(); }, 50);
            return result;
        };
    } else {
        // try again later
        setTimeout(attachRoleUpdaterToShowRooms, 200);
    }
}
attachRoleUpdaterToShowRooms();

// Also call on initial load
document.addEventListener('DOMContentLoaded', () => {
    if (typeof updateRoleDisplay === 'function') updateRoleDisplay();
});