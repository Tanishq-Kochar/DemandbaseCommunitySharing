const express = require('express');
const cors = require('cors');
const { seedIfEmpty } = require('./db/seed');

const authRoutes = require('./routes/authRoutes');
const itemRoutes = require('./routes/itemRoutes');
const requestRoutes = require('./routes/requestRoutes');
const userRoutes = require('./routes/userRoutes');

const app = express();
const PORT = process.env.PORT || 5000;
const frontendOrigins = ['http://localhost:5173', 'http://127.0.0.1:5173'];
if (process.env.CAMPUSSHARE_FRONTEND_ORIGIN) {
  frontendOrigins.push(process.env.CAMPUSSHARE_FRONTEND_ORIGIN);
}

// Initialize schema and idempotent seed data automatically on startup
seedIfEmpty();

// Permit the default Vite origin and an optional origin for an isolated test server.
app.use(
  cors({
    origin: frontendOrigins,
    credentials: true,
  })
);

app.use(express.json());

// Health check
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', service: 'CampusShare Backend' });
});

// API Routes
app.use('/api/auth', authRoutes);
app.use('/api/items', itemRoutes);
app.use('/api/requests', requestRoutes);
app.use('/api/users', userRoutes);

// 404 handler for unknown API routes
app.use('/api', (req, res) => {
  res.status(404).json({ error: `Route not found: ${req.method} ${req.originalUrl}` });
});

// Global error handler
app.use((err, req, res, next) => {
  console.error('[Unhandled Server Error]', err);
  res.status(500).json({ error: 'Internal server error.' });
});

if (require.main === module) {
  app.listen(PORT, () => {
    console.log(`[CampusShare] Backend server listening on http://localhost:${PORT}`);
  });
}

module.exports = app;
