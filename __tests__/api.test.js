const request = require('supertest');

// Мокаем pg
jest.mock('pg', () => {
  const mPool = {
    connect: jest.fn(),
    query: jest.fn(),
    end: jest.fn(),
  };
  return { Pool: jest.fn(() => mPool) };
});

// Мокаем middleware ensureAuthenticated
jest.mock('../app', () => {
  const original = jest.requireActual('../app');
  // Переопределяем ensureAuthenticated
  original.ensureAuthenticated = (req, res, next) => {
    req.user = { id: 1, name: 'Test User' };
    next();
  };
  return original;
});

const { app, pool, ensureAuthenticated } = require('../app');

// Мокаем middleware аутентификации
jest.mock('passport', () => ({
  initialize: () => (req, res, next) => next(),
  session: () => (req, res, next) => next(),
  use: jest.fn(),
  serializeUser: jest.fn(),
  deserializeUser: jest.fn(),
  authenticate: () => (req, res, next) => next()
}));

// Поскольку app.js уже инициализировал роуты со старым ensureAuthenticated,
// мока ensureAuthenticated недостаточно для уже созданных роутов.
// Мы должны подменить isAuthenticated и user прямо в middleware, который
// выполнится *до* роутов. Но так как роуты уже добавлены, мы можем встроить
// middleware в самое начало стека Express, либо использовать jest.spyOn
// на passport или express-session, но проще подменить req в app.request.
const express = require('express');
app.request.isAuthenticated = function() { return true; };
Object.defineProperty(app.request, 'user', {
  get: function() { return { id: 1, name: 'Test User' }; },
  configurable: true
});

let server;

beforeAll(done => {
  server = app.listen(done);
});

afterAll(done => {
  server.close(() => {
    done();
  });
});

describe('API Tests', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test('POST /api/houses должен создавать новый дом', async () => {
    pool.query.mockResolvedValueOnce({ rows: [{ id: 1 }] });

    const response = await request(app)
      .post('/api/houses')
      .send({ name: 'Тестовый дом' });

    expect(response.statusCode).toBe(201);
    expect(response.body.name).toBe('Тестовый дом');
    expect(response.body.id).toBe(1);
    expect(pool.query).toHaveBeenCalledWith(
      'INSERT INTO houses (user_id, name) VALUES ($1, $2) RETURNING id',
      [1, 'Тестовый дом']
    );
  });

  test('GET /api/houses должен возвращать список домов', async () => {
    pool.query.mockResolvedValueOnce({ rows: [{ id: 1, name: 'Дом 1' }, { id: 2, name: 'Дом 2' }] });

    const response = await request(app).get('/api/houses');

    expect(response.statusCode).toBe(200);
    expect(Array.isArray(response.body)).toBe(true);
    expect(response.body.length).toBe(2);
    expect(pool.query).toHaveBeenCalledWith('SELECT * FROM houses WHERE user_id = $1', [1]);
  });
});