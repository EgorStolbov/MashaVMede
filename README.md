# Pomogator.med / mashavmede.ru — Backend

## Быстрый старт

### 1. Запуск через Docker Compose

```bash
# Клонируйте исходный сайт в корень проекта (если ещё не сделано)
# Путь: ./Pomogator.med_полный_сайт/

# Запуск всех контейнеров
docker compose up -d --build

# Создание миграций и seed данных
docker compose exec backend npx prisma migrate dev --name init
docker compose exec backend npm run seed
```

### 2. Доступ

- **Сайт**: http://localhost
- **API**: http://localhost/api
- **Админ**: логин `admin`, пароль `admin123`

### 3. Локальная разработка

```bash
# Backend
cd backend
npm install
npx prisma migrate dev
npm run seed
npm run dev

# Frontend (отдельный терминал)
cd frontend
npm install
npm run dev
```

## Структура

```
pomogator/
├── docker-compose.yml        # Оркестрация: nginx + backend + postgres
├── nginx/                    # Nginx: reverse proxy + статика
├── backend/                  # Node.js/Express API + Prisma
│   ├── prisma/schema.prisma  # Модель БД
│   └── src/
│       ├── routes/auth.ts    # Регистрация/вход
│       ├── routes/courses.ts # Публичное API курсов
│       ├── routes/admin.ts   # Админ: управление курсами/пользователями
│       └── seed.ts           # Загрузка данных из HTML
└── frontend/                 # React + TypeScript + Ant Design
    └── src/
        ├── pages/            # Login, Register, Catalog, CourseView
        └── pages/admin/      # Админ-панель
```

## API Endpoints

### Auth
- `POST /api/auth/register` — регистрация
- `POST /api/auth/login` — вход
- `GET /api/auth/me` — текущий пользователь

### Курсы
- `GET /api/courses` — список курсов
- `GET /api/courses/my` — доступные пользователю
- `GET /api/courses/:slug` — структура курса
- `GET /api/courses/:slug/sections/:s/tabs/:t` — контент вкладки

### Админ
- `GET /api/admin/courses` — все курсы + пагинация
- `POST/PUT/DELETE /api/admin/courses/:id` — CRUD курсов
- `GET /api/admin/users` — пользователи + пагинация
- `POST /api/admin/users/:id/grant` — выдать курс
- `DELETE /api/admin/users/:id/grant/:courseId` — отозвать доступ

## Роли

- **ADMIN**: доступ ко всем курсам, управление курсами и пользователями
- **USER**: доступ только к выданным курсам
