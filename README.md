# MailHire — Job Application Email Automator

A full-stack app that generates personalised job application emails using Claude AI and sends them directly to recruiters (with your resume attached) via Nodemailer.

---

## Project Structure

```
mailhire/
├── server/          ← Node.js + Express + Nodemailer backend
│   ├── index.js
│   ├── .env.example
│   └── package.json
├── client/          ← React frontend
│   ├── src/
│   │   ├── App.js
│   │   ├── App.css
│   │   └── index.js
│   ├── public/index.html
│   └── package.json
└── package.json     ← Root scripts (runs both together)
```

---

## Quick Start

### 1. Install dependencies

```bash
npm install                  # installs root deps (concurrently)
npm run install:all          # installs server + client deps
```

### 2. Configure the backend

```bash
cd server
cp .env.example .env
```

Edit `.env` and choose your email provider (see options below).

### 3. Run in development

```bash
# From the root folder — starts both server (port 5000) and client (port 3000)
npm run dev
```

Open **http://localhost:3000** in your browser.

---

## Email Provider Setup

### Option A — Ethereal (free, for testing — no real emails sent)
```env
SMTP_SERVICE=ethereal
```
After sending, a preview link appears in the app and in your terminal.

### Option B — Gmail
1. Enable 2-Step Verification on your Google account
2. Generate an **App Password**: myaccount.google.com → Security → App Passwords
3. Set in `.env`:
```env
SMTP_SERVICE=gmail
SMTP_USER=yourname@gmail.com
SMTP_PASS=xxxx xxxx xxxx xxxx    # 16-char app password (no spaces)
```

### Option C — SendGrid (recommended for production)
1. Sign up at sendgrid.com (free tier: 100 emails/day)
2. Create an API key with "Mail Send" permission
3. Set in `.env`:
```env
SMTP_HOST=smtp.sendgrid.net
SMTP_PORT=587
SMTP_USER=apikey
SMTP_PASS=SG.your_api_key_here
```

### Option D — Mailgun
```env
SMTP_HOST=smtp.mailgun.org
SMTP_PORT=587
SMTP_USER=postmaster@mg.yourdomain.com
SMTP_PASS=your_mailgun_smtp_password
```

---

## Features

- **AI email generation** — Claude AI writes a personalised, professional email based on your name, role, and recruiter info
- **Real email delivery** — No mailto: popups; emails are sent directly from the server with your resume attached
- **Resume attachment** — PDF/DOCX files up to 5 MB
- **Beautiful HTML emails** — Recruiter receives a styled HTML email with a plain-text fallback
- **Ethereal preview** — In dev mode, view sent emails in a browser inbox
- **Step tracker** — Visual progress sidebar guides you through the form

---

## API Endpoints

| Method | Path | Description |
|--------|------|-------------|
| `GET` | `/api/health` | Health check |
| `POST` | `/api/send-email` | Send email with optional resume attachment |

### POST /api/send-email

Form data fields:
- `senderName` (string, required)
- `senderEmail` (string, required)
- `recruiterEmail` (string, required)
- `subject` (string, required)
- `body` (string, required)
- `resume` (file, optional) — PDF/DOCX up to 5 MB

---

## Environment Variables

| Variable | Description | Default |
|----------|-------------|---------|
| `PORT` | Server port | `5000` |
| `CLIENT_ORIGIN` | Frontend URL for CORS | `http://localhost:3000` |
| `SMTP_SERVICE` | `gmail`, `ethereal`, or omit for custom | — |
| `SMTP_HOST` | SMTP host (custom SMTP) | — |
| `SMTP_PORT` | SMTP port | `587` |
| `SMTP_USER` | SMTP username / email | — |
| `SMTP_PASS` | SMTP password / API key | — |
| `SMTP_SECURE` | Use TLS on port 465 | `false` |

---

## Tech Stack

| Layer | Tech |
|-------|------|
| Frontend | React 18, CSS custom properties |
| AI | Anthropic Claude (claude-sonnet-4) |
| Backend | Node.js, Express |
| Email | Nodemailer |
| File upload | Multer (memory storage) |
| Dev tooling | concurrently, nodemon |
