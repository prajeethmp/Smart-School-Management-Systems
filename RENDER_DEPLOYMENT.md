# 🚀 Render Deployment Guide

Follow these steps to deploy the **Smart School Management System** to Render:

## 1. MongoDB Atlas Setup
1. Create a free cluster at [MongoDB Atlas](https://www.mongodb.com/cloud/atlas).
2. Add your database user and allow network access (`0.0.0.0/0` for Render dynamic IPs).
3. Copy your `MONGO_URI` connection string.

## 2. Backend & Frontend Web Service
- **Root Directory**: `.` (workspace root)
- **Build Command**: `npm install && npm run build`
- **Start Command**: `npm run start`
- **Environment Variables**:
  - `NODE_ENV=production`
  - `MONGO_URI=<your-atlas-connection-string>`
  - `JWT_SECRET=<strong-random-secret>`
  - `AI_PROVIDER=gemini` (optional: `gemini`, `anthropic`, `openai`)
  - `GEMINI_API_KEY=<optional-key>`
  - `ANTHROPIC_API_KEY=<optional-key>`
  - `OPENAI_API_KEY=<optional-key>`

The Express server automatically serves `client/dist` in production once built, deploying both the API and the React frontend together under a single Render Web Service URL.
