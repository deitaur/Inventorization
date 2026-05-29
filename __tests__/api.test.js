const request = require('supertest');

jest.mock('passport', () => {
    return {
        use: jest.fn(),
        initialize: () => (req, res, next) => next(),
        session: () => (req, res, next) => {
            req.isAuthenticated = () => true;
            req.user = { id: 1 };
            next();
        },
        serializeUser: jest.fn(),
        deserializeUser: jest.fn(),
        authenticate: jest.fn(() => (req, res, next) => next()),
    };
});

const { app, pool } = require('../app');

let server;

// Перед выполнением всех тестов, запускаем сервер
beforeAll(done => {
  server = app.listen(done);
});

// После выполнения всех тестов, закрываем сервер и пул соединений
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
