const express = require('express');
const { Pool } = require('pg');
const path = require('path');
const multer = require('multer');
const ExcelJS = require('exceljs');

const app = express();

app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// Настройка подключения к базе данных
const pool = new Pool({
    user: 'my_app_user',
    host: 'localhost',
    database: 'my_app_db1',
    password: '123129',
    port: 5432,
});

// Настройка multer для временного хранения файлов в памяти
const storage = multer.memoryStorage();
const upload = multer({ storage: storage });

// Вспомогательная функция для поиска ID по имени
async function findId(tableName, name) {
    if (!name) return null;
    const result = await pool.query(`SELECT id FROM ${tableName} WHERE name = $1`, [name]);
    return result.rows.length > 0 ? result.rows[0].id : null;
}

// Вспомогательная функция для построения пути
async function buildPath(itemId) {
    let path = [];
    let currentId = itemId;
    let limit = 10;
    while (currentId && limit > 0) {
        const itemResult = await pool.query('SELECT * FROM items WHERE id = $1', [currentId]);
        const item = itemResult.rows[0];
        if (!item) break;
        path.unshift(item.name);
        if (item.parent_item_id) {
            currentId = item.parent_item_id;
        } else if (item.room_id) {
            const roomResult = await pool.query('SELECT * FROM rooms WHERE id = $1', [item.room_id]);
            const room = roomResult.rows[0];
            if (room) {
                path.unshift(room.name);
                const houseResult = await pool.query('SELECT * FROM houses WHERE id = $1', [room.house_id]);
                const house = houseResult.rows[0];
                if (house) {
                    path.unshift(house.name);
                }
            }
            break;
        } else {
            break;
        }
        limit--;
    }
    return path.join(' > ');
}

// =========================================================
// CRUD роуты для Houses
// =========================================================

// GET /api/houses
app.get('/api/houses', async (req, res) => {
    try {
        const result = await pool.query('SELECT * FROM houses');
        res.status(200).json(result.rows);
    } catch (err) {
        console.error(err.stack);
        res.status(500).json({ error: 'Ошибка при получении списка домов.' });
    }
});

// POST /api/houses
app.post('/api/houses', async (req, res) => {
    try {
        const { name } = req.body;
        const newHouse = await pool.query('INSERT INTO houses(name) VALUES($1) RETURNING *', [name]);
        res.status(201).json(newHouse.rows[0]);
    } catch (err) {
        console.error(err.stack);
        res.status(500).json({ error: 'Ошибка при добавлении дома.' });
    }
});

// DELETE /api/houses/:id
app.delete('/api/houses/:id', async (req, res) => {
    try {
        const { id } = req.params;
        const result = await pool.query('DELETE FROM houses WHERE id = $1 RETURNING *', [id]);
        if (result.rowCount === 0) {
            return res.status(404).json({ error: 'Дом не найден.' });
        }
        res.status(200).json({ message: 'Дом успешно удален.' });
    } catch (err) {
        console.error(err.stack);
        res.status(500).json({ error: 'Ошибка при удалении дома.' });
    }
});

// =========================================================
// CRUD роуты для Rooms
// =========================================================

// GET /api/rooms
app.get('/api/rooms', async (req, res) => {
    try {
        const { house_id } = req.query;
        if (!house_id) {
            return res.status(400).json({ error: 'Не указан ID дома.' });
        }
        const result = await pool.query('SELECT * FROM rooms WHERE house_id = $1', [house_id]);
        res.status(200).json(result.rows);
    } catch (err) {
        console.error(err.stack);
        res.status(500).json({ error: 'Ошибка при получении списка комнат.' });
    }
});

// POST /api/rooms
app.post('/api/rooms', async (req, res) => {
    try {
        const { name, house_id } = req.body;
        const newRoom = await pool.query('INSERT INTO rooms(name, house_id) VALUES($1, $2) RETURNING *', [name, house_id]);
        const roomData = newRoom.rows[0];
        roomData.type = 'room';
        res.status(201).json(roomData);
    } catch (err) {
        console.error(err.stack);
        res.status(500).json({ error: 'Ошибка при добавлении комнаты.' });
    }
});

// DELETE /api/rooms/:id
app.delete('/api/rooms/:id', async (req, res) => {
    try {
        const { id } = req.params;
        const result = await pool.query('DELETE FROM rooms WHERE id = $1 RETURNING *', [id]);
        if (result.rowCount === 0) {
            return res.status(404).json({ error: 'Комната не найдена.' });
        }
        res.status(200).json({ message: 'Комната успешно удалена.' });
    } catch (err) {
        console.error(err.stack);
        res.status(500).json({ error: 'Ошибка при удалении комнаты.' });
    }
});

// =========================================================
// CRUD роуты для Items
// =========================================================

// GET /api/items
app.get('/api/items', async (req, res) => {
    try {
        const { room_id, parent_item_id } = req.query;
        let query = 'SELECT * FROM items WHERE ';
        let params = [];

        if (room_id) {
            query += 'room_id = $1 AND parent_item_id IS NULL';
            params.push(room_id);
        } else if (parent_item_id) {
            query += 'parent_item_id = $1';
            params.push(parent_item_id);
        } else {
            return res.status(400).json({ error: 'Не указан ID комнаты или предмета.' });
        }

        const result = await pool.query(query, params);
        res.status(200).json(result.rows);
    } catch (err) {
        console.error(err.stack);
        res.status(500).json({ error: 'Ошибка при получении списка предметов.' });
    }
});

// POST /api/items
app.post('/api/items', async (req, res) => {
    const { name, type, description, room_id, parent_item_id } = req.body;
    try {
        // Убедитесь, что 'type' находится в деструктуризации объекта req.body
        const { name, type, description, room_id, parent_item_id } = req.body; 

        if (!room_id && !parent_item_id) {
            return res.status(400).json({ error: 'Предмет должен находиться либо в комнате, либо в другом предмете.' });
        }

        const newItem = await pool.query(
            // Передайте 'type' в запрос
            'INSERT INTO items(name, type, description, room_id, parent_item_id) VALUES($1, $2, $3, $4, $5) RETURNING *',
            [name, type, description, room_id, parent_item_id]
        );
        res.status(201).json(newItem.rows[0]);
    } catch (err) {
        console.error(err.stack);
        res.status(500).json({ error: 'Ошибка при добавлении предмета.' });
    }
});

// DELETE /api/items/:id
app.delete('/api/items/:id', async (req, res) => {
    try {
        const { id } = req.params;
        const result = await pool.query('DELETE FROM items WHERE id = $1 RETURNING *', [id]);
        if (result.rowCount === 0) {
            return res.status(404).json({ error: 'Предмет не найден.' });
        }
        res.status(200).json({ message: 'Предмет успешно удален.' });
    } catch (err) {
        console.error(err.stack);
        res.status(500).json({ error: 'Ошибка при удалении предмета.' });
    }
});

// =========================================================
// GET /api/houses/:id
app.get('/api/houses/:id', async (req, res) => {
    try {
        const { id } = req.params;
        const result = await pool.query('SELECT * FROM houses WHERE id = $1', [id]);
        if (result.rowCount === 0) {
            return res.status(404).json({ error: 'Дом не найден.' });
        }
        res.status(200).json(result.rows[0]);
    } catch (err) {
        console.error(err.stack);
        res.status(500).json({ error: 'Ошибка сервера.' });
    }
});

// GET /api/ghost_locations
app.get('/api/ghost_locations', async (req, res) => {
    try {
        const { item_id } = req.query;
        if (!item_id) {
            return res.status(400).json({ error: 'Не указан ID предмета.' });
        }
        
        const result = await pool.query('SELECT location_name FROM ghost_locations WHERE item_id = $1', [item_id]);
        
        res.status(200).json({ locations: result.rows });
    } catch (err) {
        console.error(err.stack);
        res.status(500).json({ error: 'Ошибка при получении мест-призраков.' });
    }
});

// POST /api/ghost_locations
app.post('/api/ghost_locations', async (req, res) => {
    try {
        const { item_id, location_name } = req.body;
        if (!item_id || !location_name) {
            return res.status(400).json({ error: 'Отсутствует ID предмета или название места.' });
        }
        
        const result = await pool.query('INSERT INTO ghost_locations (item_id, location_name) VALUES ($1, $2) RETURNING id', [item_id, location_name]);
        
        res.status(201).json({ success: true, newId: result.rows[0].id });
    } catch (err) {
        console.error(err.stack);
        res.status(500).json({ error: 'Ошибка при добавлении места-призрака.' });
    }
});
// =========================================================
// Роут для поиска
// =========================================================

// GET /api/search
// GET /api/search - Обновленный код
app.get('/api/search', async (req, res) => {
    try {
        // Извлекаем и name, и id из запроса
        const { name, id } = req.query;
        
        // Проверяем, что хотя бы один из параметров присутствует
        if (!name && !id) {
            return res.status(400).json({ error: 'Не указано имя или ID предмета.' });
        }

        let searchResults;
        
        if (id) {
            // Если есть ID, делаем точный поиск только по нему
            searchResults = await pool.query('SELECT id, name, type FROM items WHERE id = $1', [id]);
        } else {
            // Если ID нет, делаем неточный поиск по имени
            searchResults = await pool.query('SELECT id, name, type FROM items WHERE name ILIKE $1', [`%${name}%`]);
        }

        if (searchResults.rows.length === 0) {
            // Меняем статус ответа на 404, если ничего не найдено
            return res.status(404).json({ message: 'Предмет не найден.' });
        }

        const foundItemsWithPaths = [];

        // Перебираем найденные элементы и строим для них пути
        for (const item of searchResults.rows) {
            const path = await buildPath(item.id);
            foundItemsWithPaths.push({
                id: item.id,
                name: item.name,
                type: item.type,
                path: path
            });
        }

        res.status(200).json({ items: foundItemsWithPaths });
        
    } catch (err) {
        console.error(err.stack);
        res.status(500).json({ error: 'Ошибка при поиске.' });
    }
});

// Дополнительный код для `buildPath` (если он еще не определен)
async function buildPath(itemId) {
    const path = [];
    let currentId = itemId;

    // Цикл для прохода по родительским элементам
    while (currentId) {
        // Запрос к базе данных для получения информации о текущем элементе
        const result = await pool.query(
            'SELECT name, type, room_id, parent_item_id FROM items WHERE id = $1',
            [currentId]
        );
        const item = result.rows[0];

        if (!item) break; // Если элемент не найден, выходим из цикла

        path.unshift(item.name); // Добавляем имя в начало пути

        // Определяем следующий родительский ID
        if (item.parent_item_id) {
            currentId = item.parent_item_id;
        } else if (item.room_id) {
            // Если у элемента есть room_id, добавляем комнату и дом
            const roomResult = await pool.query('SELECT name, house_id FROM rooms WHERE id = $1', [item.room_id]);
            const room = roomResult.rows[0];
            if (room) {
                path.unshift(room.name);
                const houseResult = await pool.query('SELECT name FROM houses WHERE id = $1', [room.house_id]);
                const house = houseResult.rows[0];
                if (house) {
                    path.unshift(house.name);
                }
            }
            currentId = null; // Завершаем путь после дома
        } else {
            currentId = null; // Конечный элемент
        }
    }

    return path.join(' > ');
}
// =========================================================
// Роуты для импорта/экспорта (полная реализация)
// =========================================================

app.post('/api/upload-excel', upload.single('excelFile'), async (req, res) => {
    try {
        if (!req.file) {
            return res.status(400).json({ error: 'Файл не загружен.' });
        }

        const workbook = new ExcelJS.Workbook();
        await workbook.xlsx.load(req.file.buffer);
        const worksheet = workbook.getWorksheet(1);
        const rows = worksheet.getRows(2, worksheet.rowCount); // Начинаем с 2-й строки, чтобы пропустить заголовок

        const client = await pool.connect();
        try {
            await client.query('BEGIN');
            for (const row of rows) {
                const name = row.getCell(1).value;
                const type = row.getCell(2).value;
                const description = row.getCell(3).value;
                const houseName = row.getCell(4).value;
                const roomName = row.getCell(5).value;
                const parentItemName = row.getCell(6).value;

                let houseId = null;
                let roomId = null;
                let parentItemId = null;

                if (houseName) {
                    houseId = await findId('houses', houseName);
                    if (!houseId) {
                        const newHouse = await client.query('INSERT INTO houses(name) VALUES($1) RETURNING id', [houseName]);
                        houseId = newHouse.rows[0].id;
                    }
                }

                if (roomName && houseId) {
                    roomId = await findId('rooms', roomName);
                    if (!roomId) {
                        const newRoom = await client.query('INSERT INTO rooms(name, house_id) VALUES($1, $2) RETURNING id', [roomName, houseId]);
                        roomId = newRoom.rows[0].id;
                    }
                }

                if (parentItemName) {
                    parentItemId = await findId('items', parentItemName);
                }

                if (name) {
                    await client.query(
                        'INSERT INTO items(name, type, description, room_id, parent_item_id) VALUES($1, $2, $3, $4, $5)',
                        [name, type, description, roomId, parentItemId]
                    );
                }
            }
            await client.query('COMMIT');
            res.status(200).json({ message: 'Данные успешно импортированы.' });
        } catch (dbError) {
            await client.query('ROLLBACK');
            throw dbError;
        } finally {
            client.release();
        }
    } catch (err) {
        console.error(err.stack);
        res.status(500).json({ error: 'Ошибка при импорте данных.' });
    }
});

//  роут для главной страницы
app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'index.html'));
});
// =========================================================
// PUT роуты для обновления имени
// =========================================================

// PUT /api/houses/:id
app.put('/api/houses/:id', async (req, res) => {
    try {
        const { id } = req.params;
        const { name } = req.body;
        const result = await pool.query('UPDATE houses SET name = $1 WHERE id = $2 RETURNING *', [name, id]);
        if (result.rowCount === 0) {
            return res.status(404).json({ error: 'Дом не найден.' });
        }
        res.status(200).json(result.rows[0]);
    } catch (err) {
        console.error(err.stack);
        res.status(500).json({ error: 'Ошибка при обновлении дома.' });
    }
});

// PUT /api/rooms/:id
app.put('/api/rooms/:id', async (req, res) => {
    try {
        const { id } = req.params;
        const { name } = req.body;
        const result = await pool.query('UPDATE rooms SET name = $1 WHERE id = $2 RETURNING *', [name, id]);
        if (result.rowCount === 0) {
            return res.status(404).json({ error: 'Комната не найдена.' });
        }
        res.status(200).json(result.rows[0]);
    } catch (err) {
        console.error(err.stack);
        res.status(500).json({ error: 'Ошибка при обновлении комнаты.' });
    }
});

// PUT /api/items/:id
app.put('/api/items/:id', async (req, res) => {
    try {
        const { id } = req.params;
        const { name } = req.body;
        const result = await pool.query('UPDATE items SET name = $1 WHERE id = $2 RETURNING *', [name, id]);
        if (result.rowCount === 0) {
            return res.status(404).json({ error: 'Предмет не найден.' });
        }
        res.status(200).json(result.rows[0]);
    } catch (err) {
        console.error(err.stack);
        res.status(500).json({ error: 'Ошибка при обновлении предмета.' });
    }
});


app.get('/api/export-excel', async (req, res) => {
    try {
        const items = await pool.query('SELECT * FROM items');
        const workbook = new ExcelJS.Workbook();
        const worksheet = workbook.addWorksheet('Инвентаризация');

        worksheet.columns = [
            { header: 'Название', key: 'name', width: 30 },
            { header: 'Тип', key: 'type', width: 15 },
            { header: 'Описание', key: 'description', width: 40 },
            { header: 'Дом', key: 'house', width: 20 },
            { header: 'Комната', key: 'room', width: 20 },
            { header: 'Родительский элемент', key: 'parent_item', width: 20 }
        ];

        for (const item of items.rows) {
            let roomName = '';
            let houseName = '';
            let parentItemName = '';

            if (item.room_id) {
                const room = await pool.query('SELECT name, house_id FROM rooms WHERE id = $1', [item.room_id]);
                if (room.rows[0]) {
                    roomName = room.rows[0].name;
                    const house = await pool.query('SELECT name FROM houses WHERE id = $1', [room.rows[0].house_id]);
                    if (house.rows[0]) {
                        houseName = house.rows[0].name;
                    }
                }
            }

            if (item.parent_item_id) {
                const parentItem = await pool.query('SELECT name FROM items WHERE id = $1', [item.parent_item_id]);
                if (parentItem.rows[0]) {
                    parentItemName = parentItem.rows[0].name;
                }
            }

            worksheet.addRow({
                name: item.name,
                type: item.type,
                description: item.description,
                house: houseName,
                room: roomName,
                parent_item: parentItemName
            });
        }

        res.setHeader(
            'Content-Type',
            'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
        );
        res.setHeader(
            'Content-Disposition',
            'attachment; filename=' + 'inventory_export.xlsx'
        );

        await workbook.xlsx.write(res);
        res.end();
    } catch (err) {
        console.error(err.stack);
        res.status(500).json({ error: 'Ошибка при экспорте данных.' });
    }
});


module.exports = { app, pool };