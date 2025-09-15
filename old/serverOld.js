const express = require('express');
const { Pool } = require('pg');

const app = express();
const port = 3000;
app.use(express.json()); // Эта строка должна быть в вашем коде
app.use(express.static('public')); // Это тоже middleware


// Настройка подключения к базе данных
const pool = new Pool({
  user: 'my_app_user',
  host: 'localhost',
  database: 'my_app_db1',
  password: '123129', // Замените на ваш пароль
  port: 5432,
});

// Роут для получения всех записей
app.get('/inventories', async (req, res) => {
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
  // Теперь здесь будет доступен req.body
});
// Запуск сервера
app.listen(port, () => {
  console.log(`Server running at http://localhost:${port}`);
});