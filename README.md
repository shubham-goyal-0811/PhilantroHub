# PhilantroHub

PhilantroHub is a website that connects donors with NGOs in India. NGOs create a listing and post what
they are raising money for. Donors browse NGOs by cause, read about them, and offer to help.

## How it works

1. An NGO signs up with its NGO Darpan ID, an ID proof and its registration certificate. NGO Darpan is
   the Government of India's portal where NGOs register and get a unique ID.
2. An admin looks up the ID, reviews the documents, and approves or rejects the NGO. Until it is
   approved, its listing stays hidden from the public.
3. The NGO posts fundraising tickets, each with one cause and one amount.
4. A donor finds an NGO and offers to help. The offer goes by email to the PhilantroHub team, who then
   connect the donor with the NGO.

PhilantroHub does not take payments. Donors do not need an account to offer help.

## Features

- A directory of NGOs across 14 causes, with search and filters
- A page for each NGO with its details, Darpan ID and open fundraising tickets
- Separate accounts for donors, NGOs and admins
- Listing and ticket management for NGOs
- An admin dashboard to approve NGOs and manage users, listings and tickets
- Private storage for identity documents
- Server-rendered public pages, a sitemap and page descriptions for search engines

## Tech stack

**Frontend:** React 19, React Router 7 with server rendering, TypeScript, Tailwind CSS 4, Vite

**Backend:** Node.js, Express 4, MongoDB with Mongoose

**Login and security:** JSON Web Tokens in httpOnly cookies, bcrypt for passwords, limits on failed logins

**File uploads:** Multer and Cloudinary

**Hosting:** set up for Render, with the database on MongoDB Atlas

## Project structure

```
PhilantroHub/
├── remix-app/            Frontend
├── server-side/server/   Backend API
├── client-side/client/   Old frontend, kept for reference
└── render.yaml           Render setup
```

## Running it locally

You need Node.js, MongoDB and a Cloudinary account.

Start the backend:

```bash
cd server-side/server
npm install
cp .env.sample .env
npm run dev
```

Fill in `.env` before running the last command. Set `PORT` to `8000`, and for a local database set
`MONGODB_URL` to `mongodb://127.0.0.1:27017/`. The API then runs at http://localhost:8000.

In a second terminal, start the frontend:

```bash
cd remix-app
npm install
npm run dev
```

The website runs at http://localhost:5173.

To approve NGOs you need an admin account. Create one from the backend folder:

```bash
npm run create-admin -- --email you@example.com --username admin --password yourpassword --mobileNo 9876543210
```

## Deployment

The steps for putting the site online are in [remix-app/README.md](remix-app/README.md).
