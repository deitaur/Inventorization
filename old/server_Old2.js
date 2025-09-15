const express = require('express');
const { Pool } = require('pg');

const app = express();
const port = 3000;

// Middleware для обработки JSON-запросов и статических файлов
app.use(express.json());
app.use(express.static('public')); // Создайте папку 'public' для файлов фронтенда

// Настройка подключения к базе данных
const pool = new Pool({
  user: 'my_app_user', // имя пользователя БД
  host: 'localhost',
  database: 'my_app_db1', //  имя БД
  password: '123129', //  пароль
  port: 5432,
});

// Роут для получения всех записей
app.get('/api/inventories', async (req, res) => {
  try {
    const result = await pool.query('SELECT * FROM inventories');
    res.json(result.rows);
  } catch (err) {
    console.error(err);
    res.status(500).send('Server Error');
  }
});

// Новый эндпоинт для добавления вещи
app.post('/api/add-item', async (req, res) => {
  const { name, item_type, room_name, location_type, container_id } = req.body;

  // Проверка на обязательные поля
  if (!name || !item_type || !room_name || !location_type) {
    return res.status(400).json({ error: 'Необходимо заполнить все обязательные поля.' });
  }

  const queryText = `
    INSERT INTO inventories (name, item_type, room_name, location_type, container_id)
    VALUES ($1, $2, $3, $4, $5)
    RETURNING *;
  `;
  const values = [name, item_type, room_name, location_type, container_id || null];

  try {
    await pool.query(queryText, values);
    res.status(201).json({ message: 'Вещь успешно добавлена' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Ошибка сервера при добавлении вещи.' });
  }
});

// Запуск сервера
app.listen(port, () => {
  console.log(`Server running at http://localhost:${port}`);
});