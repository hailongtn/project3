# Showroom Car Management System - Frontend

Frontend application for Showroom Car Management System built with Next.js 16.

## Prerequisites

- Node.js 18+ 
- npm, yarn, pnpm, or bun
- Backend API running (see backend setup)
- MySQL database configured

## Setup

### 1. Install Dependencies

```bash
npm install
# or
yarn install
# or
pnpm install
```

### 2. Configure Environment Variables

Create a `.env` file in the root directory:

```env
BACKEND_URL=http://localhost:5015
```

**Note:** Update `BACKEND_URL` to match your backend API URL. Default backend runs on port `5015`.

### 3. Run Development Server

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

## Authentication

The application uses JWT authentication with the backend API:

1. **Login**: Navigate to `/admin-login` or `/admin/login`
2. **Credentials**: Use username/password from your database
3. **Token Storage**: JWT token is stored in `localStorage` as `admin_token`
4. **Auto Redirect**: Authenticated users are automatically redirected to `/admin`

## Backend Integration

The frontend communicates with the .NET backend API:

- **Login Endpoint**: `POST /api/auth/login`
- **Auth Verification**: Uses `/api/vehicles` as fallback (requires authentication)
- **Request Format**: 
  ```json
  {
    "usernameOrEmail": "string",
    "password": "string"
  }
  ```
- **Response Format**:
  ```json
  {
    "AccessToken": "string",
    "Username": "string",
    "Roles": ["string"]
  }
  ```

## Project Structure

```
showroom/
├── app/
│   ├── (admin)/          # Admin route group
│   │   ├── login/        # Login page
│   │   └── admin/         # Admin dashboard
│   ├── api/               # Next.js API routes
│   │   └── admin/
│   │       ├── login/     # Login proxy endpoint
│   │       └── auth/      # Auth verification endpoint
│   └── layout.jsx        # Root layout
├── contexts/
│   └── AuthContext.jsx    # Authentication context
└── components/            # Reusable components
```

## Troubleshooting

### Login Not Working

1. **Check Backend**: Ensure backend is running on `BACKEND_URL`
2. **Check Database**: Verify database connection in backend
3. **Check .env**: Ensure `BACKEND_URL` is set correctly
4. **Check Console**: Open browser console (F12) for error messages

### 401 Unauthorized

- Token may be expired or invalid
- Clear `localStorage` and login again
- Check backend JWT configuration

### Backend Connection Error

- Verify `BACKEND_URL` in `.env` file
- Check if backend is running
- Verify CORS settings in backend

## Learn More

- [Next.js Documentation](https://nextjs.org/docs)
- [Next.js App Router](https://nextjs.org/docs/app)
