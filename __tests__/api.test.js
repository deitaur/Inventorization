const request = require('supertest');
const http = require('http');

// Override IncomingMessage.prototype.isAuthenticated BEFORE app is required
http.IncomingMessage.prototype.isAuthenticated = function() {
    return true;
};
Object.defineProperty(http.IncomingMessage.prototype, 'user', {
    get: function() {
        return { id: 1 };
    }
});

const { app, pool } = require('../app');

let server;

beforeAll(async () => {
    // Setup dummy user in DB
    await pool.query('CREATE TABLE IF NOT EXISTS users (id SERIAL PRIMARY KEY, google_id VARCHAR(255) UNIQUE, display_name VARCHAR(255), email VARCHAR(255))');
    await pool.query('INSERT INTO users(id, google_id, display_name, email) VALUES(1, \'dummy\', \'Test\', \'test@test.com\') ON CONFLICT DO NOTHING');

    server = app.listen();
});

afterAll(done => {
  server.close(() => {
    pool.end(done);
  });
});

describe('API Tests', () => {
  test('POST /api/houses должен создавать новый дом', async () => {
    const response = await request(app)
      .post('/api/houses')
      .send({ name: 'Тестовый дом' });
    expect(response.statusCode).toBe(201);
    expect(response.body.name).toBe('Тестовый дом');
  });

  test('GET /api/houses должен возвращать список домов', async () => {
    const response = await request(app).get('/api/houses');
    expect(response.statusCode).toBe(200);
    expect(Array.isArray(response.body)).toBe(true);
  });
});
