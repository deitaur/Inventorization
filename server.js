const { app, pool } = require('./app');
const port = 3000;

// Функция для инициализации таблиц
const initDb = async () => {
  try {
    const client = await pool.connect();
    console.log("Попытка инициализации таблиц...");
    await client.query(`
        CREATE TABLE IF NOT EXISTS houses (
            id SERIAL PRIMARY KEY,
            name TEXT,
            zip_code TEXT
        );
    `);
    await client.query(`
        CREATE TABLE IF NOT EXISTS rooms (
            id SERIAL PRIMARY KEY,
            name TEXT,
            house_id INTEGER REFERENCES houses(id) ON DELETE CASCADE
        );
    `);
    await client.query(`
        CREATE TABLE IF NOT EXISTS items (
            id SERIAL PRIMARY KEY,
            name TEXT,
            description TEXT,
            type TEXT,
            room_id INTEGER REFERENCES rooms(id) ON DELETE CASCADE,
            parent_item_id INTEGER REFERENCES items(id) ON DELETE CASCADE
        );
    `);
    client.release();
    console.log("Таблицы успешно инициализированы или уже существуют.");
  } catch (err) {
    console.error('Ошибка инициализации базы данных:', err.stack);
  }
};

const startServer = async () => {
  await initDb();
  app.listen(port, () => {
    console.log(`Server running at http://localhost:${port}`);
  });
};

startServer();