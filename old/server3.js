const express = require('express');
const { Pool } = require('pg');
const path = require('path');

const app = express();
const port = 3000;

// Middleware для обработки JSON-запросов
app.use(express.json());

// Middleware для отдачи статических файлов (например, index.html)
app.use(express.static(path.join(__dirname, 'public')));

// Настройка подключения к базе данных
const pool = new Pool({
  user: 'my_app_user', // Замените на ваше имя пользователя БД
  host: 'localhost',
  database: 'my_app_db1', // Замените на ваше имя БД
  password: '123129', // Замените на ваш пароль
  port: 5432,
});

// Роут для получения всех записей из таблицы inventories
app.get('/api/inventories', async (req, res) => {
  try {
    const result = await pool.query('SELECT * FROM inventories');
    res.json(result.rows);
  } catch (err) {
    console.error(err);
    res.status(500).send('Server Error');
  }
});

// Роут для добавления новой записи в таблицу inventories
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
    const result = await pool.query(queryText, values);
    res.status(201).json(result.rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Ошибка сервера при добавлении вещи.' });
  }
});

// Запуск сервера
app.listen(port, () => {
  console.log(`Server running at http://localhost:${port}`);
});