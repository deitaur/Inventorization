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

beforeAll(done => {
  server = app.listen(done);
});

afterAll(done => {
  server.close(() => {
    pool.end(done);
  });
});

describe('GET /api/search', () => {
    test('should return 400 when no name or id is provided', async () => {
        const response = await request(app).get('/api/search');
        expect(response.statusCode).toBe(400);
        expect(response.body.error).toBe('Не указано имя или ID предмета.');
    });
});

describe('GET /api/search with empty parameters', () => {
    test('should return 400 when name and id are empty strings', async () => {
        const response = await request(app).get('/api/search?name=&id=');
        expect(response.statusCode).toBe(400);
        expect(response.body.error).toBe('Не указано имя или ID предмета.');
    });
});
