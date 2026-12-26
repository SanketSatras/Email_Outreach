# Global Buyer Outreach Automation System (BowlMailer)

> **Find Public Business Contacts and Send Product Presentations Efficiently.**

BowlMailer is a production-quality, full-stack SaaS platform designed for Singing Bowl exporters to ethically identify public business contacts (e.g., yoga studios, meditation retreats, and wellness clinics) and automate outreach using personalized email presentation sequences via Gmail API (OAuth2) or custom SMTP channels.

---

## 🏗 System Architecture Diagram

The system follows an enterprise-ready layered Architecture, separating Frontend Client layers from Backend API Routers, Controllers, Services, and DB collections:

```mermaid
graph TD
    subgraph Client [React 19 / Vite App]
        A[Dashboard UI] --> B[AuthContext]
        B --> C[Axios Client Interceptors]
        A --> D[Discovery & Import Modules]
        A --> E[Email Campaign Composer]
    end

    subgraph Server [Express REST API]
        C --> F[JWT / protect Middleware]
        F --> G[API Routers]
        G --> H[Auth Controller]
        G --> I[Contacts Controller]
        G --> J[Email Controller]
        G --> K[Templates Controller]
        
        I --> L[Crawler/Scraper Service]
        J --> M[SMTP/OAuth2 Email Service]
        J --> N[Activity/Audit Log Service]
        
        O[node-cron Scheduler] --> M
    end

    subgraph Database [MongoDB Atlas]
        H --> Users[(Users Collection)]
        I --> Contacts[(Contacts Collection)]
        J --> EmailLogs[(EmailLogs Collection)]
        K --> Templates[(Templates Collection)]
        N --> ActivityLogs[(ActivityLogs Collection)]
    end
```

---

## ✨ Features

- **Interactive Landing Page**: Sleek hero design featuring a Web Audio API **Singing Bowl hum simulator** (custom signature element) generating realistic acoustic wave shapes and sound.
- **Sleek Admin Dashboard**: Real-time KPI metrics cards, recent activity timelines, and responsive ChartJS graphs mapping weekly outreach volumes.
- **Contact Scraper (Ethical)**: Safe public domain crawler scanning business homepages and contact sheets for emails without breaching platform rules.
- **Spreadsheet Import Wizard**: Auto-maps columns from XLSX/CSV files, running email format validation and database deduplication.
- **Outreach Campaign Composer**: Custom HTML/rich-text editor allowing cursor insertion of dynamic variables (`{{company}}`, `{{name}}`, `{{country}}`).
- **Flexible Mail Transport**: Configurable custom SMTP credentials or secure Google OAuth2 sign-in for Gmail API sending.
- **Outreach Queue & Chron**: Background task processing using `node-cron` with auto-scheduling, retry logs, and progress bars.
- **Settings Dashboard**: Password resets, profile details, theme switcher, and Gmail linkage credentials.
- **Robust Security**: Configured with Helmet headers, express-rate-limiters, MongoDB sanitization, CORS credentials, and input checks.

---

## 📁 Folder Structure

```text
client/                  # React 19 Frontend App
├── src/
│   ├── assets/          # Static assets & icons
│   ├── components/      # Reusable controls
│   ├── context/         # AuthContext state & Axios config
│   ├── layouts/         # Sidebar / Navbar shell
│   ├── pages/           # Landing, Login, Dashboard, Discovery, Emails
│   ├── index.css        # Custom CSS theme (variables, glassmorphism)
│   ├── main.jsx         # App bootstrap entry
│   └── App.jsx          # Route mappings
server/                  # Express Backend Service
├── config/              # MongoDB/Mongoose helpers
├── controllers/         # REST API controller handlers
├── middleware/          # JWT Auth, Upload (Multer), Rate Limiters
├── models/              # Mongoose collection schemas
├── routes/              # Routing layers
├── services/            # Scraper, Mail dispatch, Cron schedulers
├── uploads/             # Temporary multer spreadsheet storage
├── .env.example         # Template env configuration
└── server.js            # Express server entry
```

---

## 🛠 Installation & Setup

### Prerequisites
- Node.js (v18+)
- MongoDB (Local instance or MongoDB Atlas Connection String)
- Google Cloud Console Client ID & Secret (Optional, for Gmail OAuth2)

### 1. Clone & Set Up Server
Go to the `server` directory, copy the example environment file and install packages:
```bash
cd server
cp .env.example .env
npm install
```
Edit `server/.env` to configure your MongoDB database URI, JWT secret, and Google OAuth parameters.

### 2. Set Up Client
Go to the `client` directory and install packages:
```bash
cd ../client
npm install
```

### 3. Running Locally
Launch both packages concurrently using the workspace script from the root directory:
```bash
cd ..
npm run dev
```
- Frontend will serve on: `http://localhost:5173`
- Backend API will listen on: `http://localhost:5000`

---

## 🔑 Environment Variables

Inside `server/.env`:
| Variable | Description | Example |
| :--- | :--- | :--- |
| `PORT` | Backend port listener | `5000` |
| `MONGODB_URI` | Mongo DB Connection | `mongodb://localhost:27017/buyer-outreach` |
| `JWT_SECRET` | Secret key for JWT hashing | `a_long_cryptographic_secret` |
| `GOOGLE_CLIENT_ID` | Google OAuth Client ID | `xxx-yyy.apps.googleusercontent.com` |
| `GOOGLE_CLIENT_SECRET` | Google OAuth Secret key | `GOCSPX-xxxxxx` |
| `GOOGLE_REDIRECT_URI` | OAuth callback endpoint | `http://localhost:5000/api/auth/google/callback` |
| `FRONTEND_URL` | Frontend client root URL | `http://localhost:5173` |

---

## 🔌 API Documentation

All request payloads and responses use standard JSON format. Authentication headers require `Authorization: Bearer <jwt-token>`.

### Authentication
- `POST /api/auth/register`: Create User Account.
- `POST /api/auth/login`: Login (returns JWT).
- `GET /api/auth/profile`: Fetch current user info.
- `PUT /api/auth/profile`: Update details or SMTP credentials.
- `GET /api/auth/google`: Get Google OAuth consent URL.
- `POST /api/auth/google/disconnect`: Unlink Google account.

### Contacts
- `GET /api/contacts`: Retrieve paginated list (supports sorting, filtering, searching).
- `POST /api/contacts`: Add contact manually.
- `PUT /api/contacts/:id`: Edit contact details.
- `DELETE /api/contacts/:id`: Delete contact (returns deleted item for Undo).
- `POST /api/contacts/scrape`: Crawl homepage for emails.
- `POST /api/contacts/import`: Import Excel/CSV files.
- `GET /api/contacts/export`: Download Excel database.

### Emails & Templates
- `GET /api/emails/logs`: Get outreach log queue history.
- `POST /api/emails/test`: Send verification email.
- `POST /api/emails/bulk`: Start bulk campaign (immediate or scheduled).
- `POST /api/emails/retry/:id`: Redeliver failed queue logs.
- `GET /api/templates`: Fetch templates.
- `POST /api/templates`: Save new template.
- `POST /api/templates/:id/duplicate`: Copy template.

---

## 🚀 Deployment Instructions

### Frontend (Vercel)
1. Install Vercel CLI or link GitHub repository to Vercel dashboard.
2. Set Build command: `npm run build`.
3. Set Output directory: `dist`.
4. Configure environment variable: `VITE_API_URL` pointing to your hosted Express Server API URL (e.g. `https://api.yourdomain.com/api`).

### Backend (Render / Heroku)
1. Host Node application. Set start script: `node server/server.js` or run from root.
2. Bind Environment variables (as listed in table above).
3. Ensure server port binds to `process.env.PORT`.

---

## 🔮 Future Improvements

1. **Email Open Tracking**: Pixel tracker mapping email opens.
2. **AI Email Optimizer**: NLP prompt generation analyzing singing bowl details and recommending subject lines.
3. **Follow-up Triggers**: Automatic follow-up sequence drafts when buyer does not reply in 5 days.
