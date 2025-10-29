const { app, pool, ensureAuthenticated } = require('./app');
const port = 3000;

// Функция для инициализации таблиц
const initDb = async () => {
    try {
        const client = await pool.connect();
        console.log("Попытка инициализации таблиц...");

        // 1. ТАБЛИЦА USERS
        await client.query(`
            CREATE TABLE IF NOT EXISTS users (
                id SERIAL PRIMARY KEY,
                google_id VARCHAR(255) UNIQUE NOT NULL,
                email VARCHAR(255) UNIQUE NOT NULL,
                name VARCHAR(255),
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            );
        `);

        // 2. ТАБЛИЦА HOUSES
        await client.query(`
            CREATE TABLE IF NOT EXISTS houses (
                id SERIAL PRIMARY KEY,
                name TEXT NOT NULL,
                zip_code TEXT,
                user_id INTEGER REFERENCES users(id) ON DELETE CASCADE NOT NULL
            );
        `);

        // 3. ТАБЛИЦА ROOMS
        await client.query(`
            CREATE TABLE IF NOT EXISTS rooms (
                id SERIAL PRIMARY KEY,
                name TEXT NOT NULL,
                house_id INTEGER REFERENCES houses(id) ON DELETE CASCADE,
                user_id INTEGER REFERENCES users(id) ON DELETE CASCADE NOT NULL
            );
        `);

        // 4. ТАБЛИЦА ITEMS
        await client.query(`
            CREATE TABLE IF NOT EXISTS items (
                id SERIAL PRIMARY KEY,
                name TEXT NOT NULL,
                description TEXT,
                type TEXT NOT NULL,
                room_id INTEGER REFERENCES rooms(id) ON DELETE CASCADE,
                parent_item_id INTEGER REFERENCES items(id) ON DELETE CASCADE,
                is_on_floor BOOLEAN DEFAULT FALSE,
                user_id INTEGER REFERENCES users(id) ON DELETE CASCADE NOT NULL
            );
        `);

        // 5. ТАБЛИЦА GHOST_LOCATIONS
        await client.query(`
            CREATE TABLE IF NOT EXISTS ghost_locations (
                id SERIAL PRIMARY KEY,
                item_id INTEGER REFERENCES items(id) ON DELETE CASCADE NOT NULL,
                location_name VARCHAR(255) NOT NULL,
                user_id INTEGER REFERENCES users(id) ON DELETE CASCADE NOT NULL,
                UNIQUE (item_id, location_name)
            );
        `);

        client.release();
        console.log("Таблицы успешно инициализированы или уже существуют.");
    } catch (err) {
        console.error('Ошибка инициализации базы данных:', err.stack);
        // Не вызываем throw, чтобы сервер мог запуститься, но это плохая практика
    }
};

const startServer = async () => {
    await initDb();
    app.listen(port, () => {
        console.log(`Server running at http://localhost:${port}`);
    });
};

startServer();