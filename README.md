# EduSphere — Learning Management System

A full-stack Learning Management System with separate **admin**, **teacher** and **student** workspaces.

| Part | Stack | Folder | Dev port |
|------|-------|--------|----------|
| Frontend | Next.js 16 (App Router), React 19, Tailwind CSS 4 | [`frontend/`](frontend) | 3000 |
| Backend API | Express 4, Mongoose 9, MongoDB Atlas, Cloudinary | [`backend/`](backend) | 5000 |

## Repository layout

```
.
├── frontend/          # Next.js application (UI, server components, /api proxy)
├── backend/           # Express REST API (auth, courses, quizzes, uploads, ...)
├── .editorconfig      # Editor defaults shared by everyone
├── .gitattributes     # Line-ending normalisation
└── .gitignore         # Ignores secrets, build output and dependencies
```

## Prerequisites

- Node.js **20 or newer** (`node -v`)
- npm 10+
- A MongoDB Atlas cluster (or a local MongoDB)
- A Cloudinary account for file and avatar uploads (optional for basic use)

## Getting started

### 1. Install dependencies

```bash
cd backend  && npm ci
cd ../frontend && npm ci
```

### 2. Configure environment variables

Copy the examples and fill in your own values. **Never commit real `.env` files.**

```bash
cp backend/.env.example backend/.env
cp frontend/.env.example frontend/.env.local
```

| File | Required keys |
|------|---------------|
| `backend/.env` | `MONGODB_URI`, `JWT_SECRET`, `FRONTEND_URL`, Cloudinary keys |
| `frontend/.env.local` | `BACKEND_URL`, `NEXT_PUBLIC_SITE_URL`, `JWT_SECRET` (must match the backend) |

### 3. Run in development

Start the API and the web app in two terminals:

```bash
# terminal 1
cd backend && npm run dev

# terminal 2
cd frontend && npm run dev
```

Open <http://localhost:3000>.

## Scripts

| Location | Command | What it does |
|----------|---------|--------------|
| `backend` | `npm run dev` | Starts the API with file watching |
| `backend` | `npm start` | Starts the API in production mode |
| `frontend` | `npm run dev` | Starts the Next.js dev server |
| `frontend` | `npm run build` | Creates a production build |
| `frontend` | `npm start` | Serves the production build |
| `frontend` | `npm run lint` | Runs ESLint |

## Deployment

- **Frontend** is deployed on Vercel. Set the project **Root Directory** to `frontend`.
- Set every variable from `frontend/.env.example` and `backend/.env.example` in the hosting provider's dashboard. Do not commit them.
- Production builds need a valid `MONGODB_URI`, because some pages query the database while Next.js prerenders them.

## Security notes

- Secrets live only in local `.env` files or the hosting provider's environment settings.
- If a secret is ever committed by mistake, rotate it immediately (database password, JWT secret, Cloudinary API secret). Deleting the file in a later commit is not enough.
- Passwords are hashed with bcrypt. Auth uses an httpOnly JWT cookie.

## Contributing

1. Create a branch from `main`: `git checkout -b feature/short-description`.
2. Keep commits small and use clear messages (for example `feat: add quiz timer`, `fix: handle expired token`).
3. Run `npm run lint` in `frontend/` before opening a pull request.
4. Open a pull request into `main`.
