const path = require('path');
const fs = require('fs');
require('dotenv').config({ path: path.join(__dirname, '..', '.env') });

const express = require('express');
const cors = require('cors');
const { connectDB } = require('./config/db');
const { seedDemoSchoolIfEmpty } = require('./utils/seedDemo');

const authRoutes = require('./routes/auth');
const adminRoutes = require('./routes/admin');
const teacherRoutes = require('./routes/teacher');
const studentRoutes = require('./routes/student');
const commonRoutes = require('./routes/common');
const aiRoutes = require('./routes/ai');
const mlRoutes = require('./routes/ml');

const app = express();
app.use(cors());
app.use(express.json({ limit: '5mb' }));

app.use('/api/auth', authRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/teacher', teacherRoutes);
app.use('/api/student', studentRoutes);
app.use('/api/common', commonRoutes);
app.use('/api/ai', aiRoutes);
app.use('/api/ml', mlRoutes);

// Serve built client in production
const clientDistPath = path.join(__dirname, '..', '..', 'client', 'dist');
if (fs.existsSync(clientDistPath)) {
  app.use(express.static(clientDistPath));
  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api')) return next();
    return res.sendFile(path.join(clientDistPath, 'index.html'));
  });
}

const PORT = Number(process.env.PORT) || 5000;

async function startServer() {
  await connectDB();
  await seedDemoSchoolIfEmpty(false);
  const server = app.listen(PORT, () => {
    console.log(`[server] Smart School Management API listening on http://localhost:${PORT}`);
  });
  server.on('error', (err) => {
    if (err.code === 'EADDRINUSE') {
      console.error(`[server] Port ${PORT} is already in use. Stop the other running server instance first.`);
      process.exit(1);
    }
    throw err;
  });
}

startServer().catch((err) => {
  console.error('[server] Fatal startup error:', err);
  process.exit(1);
});
