import mongoose from 'mongoose';

const DB_STATES = {
  0: 'disconnected',
  1: 'connected',
  2: 'connecting',
  3: 'disconnecting',
};

export function getHealth(_req, res) {
  const dbState = DB_STATES[mongoose.connection.readyState] || 'unknown';

  res.set('Cache-Control', 'no-store');
  res.status(200).json({
    success: true,
    status: 'ok',
    service: 'weblivo-desk-api',
    database: dbState,
    uptime: Math.round(process.uptime()),
    timestamp: new Date().toISOString(),
  });
}
