// ======================================
// ГЛОБАЛЬНЫЕ ПЕРЕМЕННЫЕ И ЭЛЕМЕНТЫ DOM
// ======================================
let currentPath = [{ id: 'root', type: 'root', name: 'Дома' }];
const contentDiv = document.getElementById('content');
const breadcrumbsDiv = document.getElementById('breadcrumbs');
const addItemForm = document.getElementById('addItemForm');
const itemTypeSelect = document.getElementById('type');
const errorMessageEl = document.getElementById('errorMessage');
const searchInput = document.getElementById('searchInput');
const searchBtn = document.getElementById('searchBtn');
const searchResultsBubble = document.getElementById('searchResultsBubble');
const themeToggleBtn = document.getElementById('theme-toggle');
const themeIcon = document.getElementById('theme-icon');
const mindmapContentEl = document.getElementById('mindmap-content');
const descriptionInput = document.getElementById('description');
const autocompleteResultsDiv = document.getElementById('autocompleteResults');
const cantFindBtn = document.getElementById('cantFindBtn');
const ghostLocationsDiv = document.getElementById('ghostLocationsDiv');
const ghostList = document.getElementById('ghostList');
let lastSearchedItemId = null;
let autocompleteItems = [];
let focusedAutocompleteIndex = -1;

// ======================================
// ФУНКЦИИ УПРАВЛЕНИЯ UI
// ======================================

function updateForm() {
    itemTypeSelect.innerHTML = '';
    descriptionInput.style.display = 'block';
    const lastStep = currentPath[currentPath.length - 1];

    if (lastStep.type === 'root') {
        itemTypeSelect.innerHTML = '<option value="house">Дом</option>';
        descriptionInput.style.display = 'none';
    } else if (lastStep.type === 'house') {
        itemTypeSelect.innerHTML = '<option value="room">Комната</option>';
        descriptionInput.style.display = 'none';
    } else if (lastStep.type === 'room') {
        itemTypeSelect.innerHTML = `
            <option value="item">Вещь</option>
            <option value="cabinet">Шкаф</option>
            <option value="container">Контейнер</option>
            <option value="pocket">Пакет</option>
        `;
    } else if (lastStep.type === 'cabinet') {
        itemTypeSelect.innerHTML = `
            <option value="shelf">Полка</option>
            <option value="container">Контейнер</option>
            <option value="pocket">Пакет</option>
            <option value="item">Вещь</option>
        `;
    } else if (lastStep.type === 'shelf' || lastStep.type === 'container' || lastStep.type === 'pocket') {
        itemTypeSelect.innerHTML = `<option value="item">Вещь</option>`;
    } else {
        itemTypeSelect.innerHTML = '';
        descriptionInput.style.display = 'none';
        document.getElementById('name').value = '';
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
        if (index < currentPath.length - 1) {
            link.onclick = () => {
                if (step.type === 'root') {
                    showHouses();
                } else if (step.type === 'house') {
                    showRooms(step.id, step.name);
                } else {
                    showItems(step.id, step.name, step.type);
                }
                currentPath = currentPath.slice(0, index + 1);
            };
        }
        breadcrumbsDiv.appendChild(link);
    });
}

function renderList(items, level) {
    contentDiv.innerHTML = '';
    if (items.length === 0) {
        contentDiv.innerHTML = '<p>Список пуст.</p>';
        return;
    }
    const ul = document.createElement('ul');
    ul.className = 'item-list';
    items.forEach(item => {
        const li = document.createElement('li');
        li.dataset.id = item.id;

        const nameContainer = document.createElement('div');
        nameContainer.style.display = 'flex';
        nameContainer.style.alignItems = 'center';
        nameContainer.style.gap = '5px';
        
        const nameElement = document.createElement('a');
        nameElement.textContent = item.name;
        nameElement.href = '#';
        nameElement.dataset.type = item.type;
        nameElement.dataset.id = item.id;

        if (level === 'house') {
            nameElement.onclick = () => showRooms(item.id, item.name);
        } else if (level === 'room') {
            nameElement.onclick = () => showItems(item.id, item.name, 'room');
        } else if (level === 'item') {
            nameElement.onclick = () => showItems(item.id, item.name, item.type);
        }

        const itemTypeSpan = document.createElement('span');
        let typeToDisplay = item.type;
        if (!typeToDisplay) {
            if (level === 'house') {
                typeToDisplay = 'house';
            } else if (level === 'room') {
                typeToDisplay = 'room';
            }
        }
        itemTypeSpan.textContent = ` (${typeToDisplay})`;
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
        editBtn.onclick = () => editItem(item, level);
        buttonContainer.appendChild(editBtn);

        const deleteBtn = document.createElement('button');
        deleteBtn.className = 'delete-btn';
        deleteBtn.innerHTML = '&#128465;';
        deleteBtn.title = 'Удалить';
        deleteBtn.onclick = () => deleteItem(item.id, level);
        buttonContainer.appendChild(deleteBtn);
        
        li.appendChild(nameContainer);
        li.appendChild(buttonContainer);
        
        ul.appendChild(li);
    });
    contentDiv.appendChild(ul);
}


// ======================================
// ФУНКЦИИ ВЗАИМОДЕЙСТВИЯ С API
// ======================================

async function fetchData(url) {
    try {
        const response = await fetch(url);
        if (!response.ok) {
            const error = await response.json();
            throw new Error(error.error || 'Ошибка сети');
        }
        return await response.json();
    } catch (error) {
        console.error('Ошибка:', error);
        errorMessageEl.textContent = error.message;
        return null;
    }
}

async function showHouses() {
    const houses = await fetchData('/api/houses');
    if (!houses) return;
    currentPath = [{ id: 'root', type: 'root', name: 'Дома' }];
    renderBreadcrumbs();
    renderList(houses, 'house');
    updateForm();
}

async function showRooms(houseId, houseName) {
    const rooms = await fetchData(`/api/rooms?house_id=${houseId}`);
    if (!rooms) return;
    
    const houseIndex = currentPath.findIndex(item => item.id === houseId && item.type === 'house');
    if (houseIndex === -1) {
        currentPath.push({ id: houseId, type: 'house', name: houseName });
    } else {
        currentPath = currentPath.slice(0, houseIndex + 1);
    }

    renderBreadcrumbs();
    renderList(rooms, 'room');
    document.getElementById('name').focus();
    renderMindMap(houseId);
    updateForm();
}

async function showItems(itemId, itemName, itemType) {
    const url = itemType === 'room' ? `/api/items?room_id=${itemId}` : `/api/items?parent_item_id=${itemId}`;
    const items = await fetchData(url);
    if (!items) return;

    const itemIndex = currentPath.findIndex(item => item.id === itemId && item.type === itemType);
    if (itemIndex === -1) {
        currentPath.push({ id: itemId, type: itemType, name: itemName });
    } else {
        currentPath = currentPath.slice(0, itemIndex + 1);
    }

    renderBreadcrumbs();
    renderList(items, 'item');
    document.getElementById('name').focus();
    renderMindMap(currentPath[1].id);
    updateForm();
}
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
        if (lastStep.type === 'root') {
            showHouses();
        } else if (lastStep.type === 'house') {
            showRooms(lastStep.id, lastStep.name);
        } else {
            showItems(lastStep.id, lastStep.name, lastStep.type);
        }
    } catch (error) {
        console.error('Ошибка:', error);
        errorMessageEl.textContent = error.message;
    }
}

async function editItem(item, level) {
    const li = document.querySelector(`li[data-id="${item.id}"]`);
    if (!li) return;
    const nameElement = li.querySelector('a');
    if (!nameElement) return;
    const originalName = item.name;
    nameElement.contentEditable = true;
    nameElement.focus();
    nameElement.classList.add('editable-name');
    document.execCommand('selectAll', false, null);
    const handleSave = async () => {
        const newName = nameElement.textContent.trim();
        if (newName === originalName || newName === '') {
            nameElement.textContent = originalName;
        } else {
            try {
                let url;
                if (level === 'house') {
                    url = `/api/houses/${item.id}`;
                } else if (level === 'room') {
                    url = `/api/rooms/${item.id}`;
                } else {
                    url = `/api/items/${item.id}`;
                }
                const response = await fetch(url, {
                    method: 'PUT',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ name: newName })
                });
                if (!response.ok) {
                    const error = await response.json();
                    throw new Error(error.error || 'Ошибка при сохранении.');
                }
                item.name = newName;
            } catch (error) {
                console.error(error);
                errorMessageEl.textContent = error.message;
                nameElement.textContent = originalName;
            }
        }
        nameElement.contentEditable = false;
        nameElement.classList.remove('editable-name');
    };
    nameElement.onblur = handleSave;
    nameElement.onkeydown = (e) => {
        if (e.key === 'Enter') {
            e.preventDefault();
            handleSave();
        }
    };
}
 
async function renderMindMap(houseId) {
    mindmapContentEl.innerHTML = '<p>Загрузка интеллект-карты...</p>';
    const house = await fetchData(`/api/houses/${houseId}`);
    if (!house) {
        mindmapContentEl.innerHTML = '<p>Не удалось загрузить данные.</p>';
        return;
    }
    const houseNode = document.createElement('div');
    houseNode.className = 'mindmap-node';
    houseNode.innerHTML = `<span class="mindmap-node-label">${house.name}</span>`;
    const rooms = await fetchData(`/api/rooms?house_id=${houseId}`);
    if (rooms && rooms.length > 0) {
        const roomList = document.createElement('ul');
        roomList.className = 'mindmap-list';
        for (const room of rooms) {
            const roomNode = await buildNode(room.id, room.name, 'room');
            roomList.appendChild(roomNode);
        }
        houseNode.appendChild(roomList);
    }
    mindmapContentEl.innerHTML = '';
    mindmapContentEl.appendChild(houseNode);
}
 
async function buildNode(id, name, type) {
    const node = document.createElement('li');
    node.className = 'mindmap-node';
    node.innerHTML = `<span class="mindmap-node-label">${name}</span><br><span style="color:#888; font-size:0.9em;">(${type})</span>`;
    const url = type === 'room' ? `/api/items?room_id=${id}` : `/api/items?parent_item_id=${id}`;
    const items = await fetchData(url);
    if (items && items.length > 0) {
        const itemList = document.createElement('ul');
        itemList.className = 'mindmap-list';
        for (const item of items) {
            const itemNode = await buildNode(item.id, item.name, item.type);
            itemList.appendChild(itemNode);
        }
        node.appendChild(itemList);
    }
    return node;
}


// ======================================
// ГЛАВНАЯ ФУНКЦИЯ ПОИСКА (ИСПРАВЛЕННАЯ ВЕРСИЯ)
// ======================================
async function performSearch(query, id = null) {
    // 1. Сбрасываем и скрываем все блоки с результатами
    searchResultsBubble.innerHTML = '';
    searchResultsBubble.style.display = 'none';
    autocompleteResultsDiv.innerHTML = '';
    cantFindBtn.style.display = 'none';
    ghostLocationsDiv.style.display = 'none';

    if (!query && !id) {
        return;
    }

    let url;
    if (id) {
        url = `/api/search?id=${encodeURIComponent(id)}`;
    } else {
        url = `/api/search?name=${encodeURIComponent(query)}`;
    }

    const result = await fetchData(url);

    // 2. Обрабатываем результат
    if (!result || !result.items || result.items.length === 0) {
        // Если ничего не найдено
        searchResultsBubble.textContent = `Вещь "${query}" не найдена.`;
        lastSearchedItemId = null;
    } else {
        // Если что-то найдено
        const item = result.items[0];
        lastSearchedItemId = item.id;
        
        if (id || result.items.length === 1) {
            searchResultsBubble.innerHTML = `Найдено: <strong>${item.name}</strong><br/>Путь: ${item.path}`;
        } else {
            const itemList = result.items.map(it => `<li>${it.name} (${it.type})<br/>Путь: ${it.path}</li>`).join('');
            searchResultsBubble.innerHTML = `Найдено несколько совпадений для "<strong>${query}</strong>":<ul>${itemList}</ul>`;
        }
        
        // Показываем кнопку "Не могу найти?" только если нашли предмет
        cantFindBtn.style.display = 'block';
    }

    // 3. Всегда показываем блок с результатами после выполнения поиска
    searchResultsBubble.style.display = 'block';
}

// ======================================
// ФУНКЦИИ ДЛЯ АВТОЗАПОЛНЕНИЯ
// ======================================
function renderAutocompleteResults(items) {
    autocompleteResultsDiv.innerHTML = '';
    autocompleteItems = items;
    if (items.length === 0) {
        return;
    }

    const ul = document.createElement('ul');
    ul.classList.add('autocomplete-list');

    items.forEach((item, index) => {
        const li = document.createElement('li');
        li.textContent = `${item.name} (${item.type})`;
        li.dataset.itemId = item.id;
        li.addEventListener('click', () => {
            searchInput.value = item.name;
            autocompleteResultsDiv.innerHTML = '';
            performSearch(item.name, item.id);
        });
        ul.appendChild(li);
    });

    autocompleteResultsDiv.appendChild(ul);
}


// ======================================
// ФУНКЦИИ ДЛЯ МЕСТ-ПРИЗРАКОВ
// ======================================

// Привязываем обработчик к ссылке "Где вы её нашли?"
function bindFoundElsewhereHandler() {
    const foundElsewhereLink = document.getElementById('foundElsewhereLink');
    if (foundElsewhereLink) {
        foundElsewhereLink.addEventListener('click', handleFoundElsewhere);
    }
}

async function handleFoundElsewhere() {
    const newLocation = prompt('Где вы её нашли?');
    if (newLocation) {
        try {
            await fetch('/api/ghost_locations', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ item_id: lastSearchedItemId, location_name: newLocation })
            });
            alert(`Место "${newLocation}" добавлено.`);
            cantFindBtn.click(); // Обновляем список мест-призраков
        } catch (err) {
            console.error('Ошибка при добавлении места-призрака:', err);
            alert('Не удалось добавить место-призрак.');
        }
    }
}

// ======================================
// ОБРАБОТЧИКИ СОБЫТИЙ
// ======================================
// Обработчик для кнопки "Не могу найти?"
cantFindBtn.addEventListener('click', async () => {
    // 1. Проверка наличия ID предмета.
    if (!lastSearchedItemId) {
        searchResultsBubble.textContent = "Сначала найдите вещь.";
        searchResultsBubble.style.display = 'block';
        return;
    }

    try {
        const response = await fetch(`/api/ghost_locations?item_id=${lastSearchedItemId}`);
        if (!response.ok) {
            const error = await response.json();
            throw new Error(error.error || 'Не удалось получить места-призраки.');
        }
        const data = await response.json();

        // 2. Скрываем результаты поиска и показываем места-призраки
        searchResultsBubble.style.display = 'none';
        cantFindBtn.style.display = 'none';
        ghostLocationsDiv.style.display = 'block';
        ghostList.innerHTML = '';

        if (data.locations && data.locations.length > 0) {
            data.locations.forEach(loc => {
                const li = document.createElement('li');
                li.textContent = loc.location_name;
                ghostList.appendChild(li);
            });
            const foundElsewhereLinkHtml = `<hr><p><span id="foundElsewhereLink" style="cursor: pointer; text-decoration: underline;">Нашли ее в другом месте?</span></p>`;
            ghostLocationsDiv.innerHTML += foundElsewhereLinkHtml;
            bindFoundElsewhereHandler();
        } else {
            ghostLocationsDiv.innerHTML = '<h3>Нет известных призрачных мест.</h3><p>Нигде нет?</p><span id="foundElsewhereLink" style="cursor: pointer; text-decoration: underline;">Где вы её нашли?</span>';
            bindFoundElsewhereHandler();
        }
    } catch (err) {
        console.error('Ошибка:', err);
        searchResultsBubble.textContent = err.message;
        searchResultsBubble.style.display = 'block';
    }
});

// Обработчик для автодополнения и навигации
searchInput.addEventListener('input', async (e) => {
    const query = e.target.value;
    if (query.length > 1) {
        const url = `/api/search?name=${encodeURIComponent(query)}`;
        const result = await fetchData(url);
        if (result && result.items) {
            renderAutocompleteResults(result.items);
            focusedAutocompleteIndex = -1; // Сбрасываем фокус
        }
    } else {
        autocompleteResultsDiv.innerHTML = '';
    }
});

searchInput.addEventListener('keydown', (e) => {
    const items = autocompleteResultsDiv.querySelectorAll('li');
    if (items.length === 0) return;

    if (e.key === 'ArrowDown') {
        e.preventDefault();
        if (focusedAutocompleteIndex < items.length - 1) {
            focusedAutocompleteIndex++;
        } else {
            focusedAutocompleteIndex = 0; // Возвращаемся в начало списка
        }
        updateAutocompleteFocus(items);
    } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        if (focusedAutocompleteIndex > 0) {
            focusedAutocompleteIndex--;
        } else {
            focusedAutocompleteIndex = items.length - 1; // Переходим в конец списка
        }
        updateAutocompleteFocus(items);
    } else if (e.key === 'Enter') {
        e.preventDefault();
        if (focusedAutocompleteIndex > -1) {
            items[focusedAutocompleteIndex].click();
        } else {
            performSearch(searchInput.value);
            autocompleteResultsDiv.innerHTML = '';
        }
    }
});

function updateAutocompleteFocus(items) {
    items.forEach((item, index) => {
        if (index === focusedAutocompleteIndex) {
            item.classList.add('focused');
            searchInput.value = item.textContent.split(' (')[0];
        } else {
            item.classList.remove('focused');
        }
    });
}

// Обработчик для кнопки "Найти"
searchBtn.addEventListener('click', (e) => {
    e.preventDefault();
    autocompleteResultsDiv.innerHTML = '';
    performSearch(searchInput.value);
});

// Обработчик для переключения темы
themeToggleBtn.addEventListener('click', () => {
    document.body.classList.toggle('dark-theme');
    if (document.body.classList.contains('dark-theme')) {
        themeIcon.textContent = '🌙';
    } else {
        themeIcon.textContent = '☀️';
    }
});
// Обработчик для формы добавления
addItemForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    let name = document.getElementById('name').value;
    const description = document.getElementById('description').value;
    let selectedType = itemTypeSelect.value;
    errorMessageEl.textContent = '';
    
    if (selectedType !== 'house' && selectedType !== 'room') {
        const triggers = {
            'шкаф': 'cabinet',
            'полка': 'shelf',
            'коробка': 'container',
            'пакет': 'pocket'
        };
        const lowerCaseName = name.toLowerCase();
        let inferredType = null;
        for (const trigger in triggers) {
            if (lowerCaseName.includes(trigger)) {
                inferredType = triggers[trigger];
                break;
            }
        }
        if (selectedType === 'item' && inferredType) {
            selectedType = inferredType;
        }
    }
    
    const lastStep = currentPath[currentPath.length - 1];
    let url, data;

    if (selectedType === 'house') {
        url = '/api/houses';
        data = { name };
    } else if (selectedType === 'room') {
        if (lastStep.type !== 'house') {
            errorMessageEl.textContent = 'Чтобы добавить комнату, выберите дом.';
            return;
        }
        url = '/api/rooms';
        data = { name, house_id: lastStep.id };
    } else if (selectedType === 'cabinet' || selectedType === 'container' || selectedType === 'pocket' || selectedType === 'shelf' || selectedType === 'item') {
        if (lastStep.type === 'item') {
            errorMessageEl.textContent = 'Вещь не может содержать другие элементы.';
            return;
        }
        if (selectedType === 'shelf' && lastStep.type !== 'cabinet') {
            errorMessageEl.textContent = 'Полки могут быть только в шкафах.';
            return;
        }
        
        url = '/api/items';
        data = {
            name,
            description,
            type: selectedType,
            room_id: lastStep.type === 'room' ? lastStep.id : null,
            parent_item_id: (lastStep.type === 'cabinet' || lastStep.type === 'container' || lastStep.type === 'pocket' || lastStep.type === 'shelf') ? lastStep.id : null
        };
    } else {
        errorMessageEl.textContent = 'Неизвестный тип элемента.';
        return;
    }
    
    try {
        const response = await fetch(url, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(data)
        });

        if (!response.ok) {
            const error = await response.json();
            throw new Error(error.error || 'Не удалось добавить элемент.');
        }

        document.getElementById('name').value = '';
        document.getElementById('description').value = '';
        
        if (lastStep.type === 'root') {
            showHouses();
        } else if (lastStep.type === 'house') {
            showRooms(lastStep.id, lastStep.name);
        } else {
            showItems(lastStep.id, lastStep.name, lastStep.type);
        }
    } catch (error) {
        console.error('Ошибка:', error);
        errorMessageEl.textContent = error.message;
    }
});


// Запускаем приложение при загрузке страницы
document.addEventListener('DOMContentLoaded', () => {
    showHouses();
});