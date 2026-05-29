const fs = require('fs');
const path = require('path');
const request = require('supertest');

const http = require('http');

// Override IncomingMessage.prototype.isAuthenticated
http.IncomingMessage.prototype.isAuthenticated = function() {
    return true;
};

// Also we need to ensure req.user exists
Object.defineProperty(http.IncomingMessage.prototype, 'user', {
    get: function() {
        return { id: 1 };
    }
});

const { app, pool } = require('./app');

async function setup() {
    await pool.query(`
        CREATE TABLE IF NOT EXISTS users (
            id SERIAL PRIMARY KEY,
            google_id VARCHAR(255) UNIQUE,
            display_name VARCHAR(255),
            email VARCHAR(255)
        );
        CREATE TABLE IF NOT EXISTS houses (
            id SERIAL PRIMARY KEY,
            name VARCHAR(255) NOT NULL,
            user_id INTEGER REFERENCES users(id) ON DELETE CASCADE
        );
        CREATE TABLE IF NOT EXISTS rooms (
            id SERIAL PRIMARY KEY,
            name VARCHAR(255) NOT NULL,
            house_id INTEGER REFERENCES houses(id) ON DELETE CASCADE,
            user_id INTEGER REFERENCES users(id) ON DELETE CASCADE
        );
        CREATE TABLE IF NOT EXISTS items (
            id SERIAL PRIMARY KEY,
            name VARCHAR(255) NOT NULL,
            type VARCHAR(255),
            description TEXT,
            room_id INTEGER REFERENCES rooms(id) ON DELETE SET NULL,
            parent_item_id INTEGER REFERENCES items(id) ON DELETE SET NULL,
            user_id INTEGER REFERENCES users(id) ON DELETE CASCADE
        );
    `);

    // Create a dummy user
    const res = await pool.query('INSERT INTO users(id, google_id, display_name, email) VALUES(1, $1, $2, $3) ON CONFLICT (id) DO UPDATE SET email=EXCLUDED.email RETURNING id', ['dummy_google_id', 'Test User', 'test@example.com']);
    return res.rows[0].id;
}

async function run() {
    await setup();

    // Clear tables before run
    await pool.query('DELETE FROM items');
    await pool.query('DELETE FROM rooms');
    await pool.query('DELETE FROM houses');

    console.log("Starting benchmark...");
    const start = process.hrtime.bigint();

    const agent = request.agent(app);
    const response = await agent
        .post('/api/upload-excel')
        .attach('excelFile', path.join(__dirname, 'test_large_5000.xlsx'));

    const end = process.hrtime.bigint();
    const durationMs = Number(end - start) / 1_000_000;

    console.log(`Status: ${response.status}`);
    console.log(`Response: ${JSON.stringify(response.body)}`);
    console.log(`Duration: ${durationMs.toFixed(2)} ms`);

    const itemsCount = await pool.query('SELECT count(*) FROM items');
    console.log(`Items inserted: ${itemsCount.rows[0].count}`);

    process.exit(0);
}

run().catch(console.error);
