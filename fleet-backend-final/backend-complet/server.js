const express = require('express');
const http    = require('http');
const { Server } = require('socket.io');
const cors    = require('cors');
const path    = require('path');
const cron    = require('node-cron');
require('dotenv').config();

const app    = express();
const server = http.createServer(app);

// ── Socket.io ─────────────────────────────────────────────
const io = new Server(server, { cors: { origin: '*', methods: ['GET', 'POST'] } });
app.set('io', io);
io.on('connection', (socket) => {
  console.log('📡 Client connecté:', socket.id);
  socket.on('disconnect', () => console.log('❌ Client déconnecté:', socket.id));
});

// ── Middlewares ───────────────────────────────────────────
app.use(cors({ origin: process.env.FRONTEND_URL || '*' }));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

// ── Routes ────────────────────────────────────────────────
const { catRouter, maintRouter, factRouter, gpsRouter } = require('./routes/allRoutes');

app.use('/api/auth',         require('./routes/auth'));
app.use('/api/camions',      require('./routes/camions'));
app.use('/api/chauffeurs',   require('./routes/chauffeurs'));
app.use('/api/finances',     require('./routes/finances'));
app.use('/api/categories',   catRouter);
app.use('/api/maintenances', maintRouter);
app.use('/api/factures',     factRouter);
app.use('/api/gps',          gpsRouter);

// ── Route test ────────────────────────────────────────────
app.get('/', (req, res) => {
  res.json({ message: '🚛 Fleet Management API - En ligne', version: '1.0.0' });
});
app.get('/api/health', (req, res) => {
  res.json({ status: 'OK', timestamp: new Date() });
});

// ── 404 ──────────────────────────────────────────────────
app.use((req, res) => {
  res.status(404).json({ success: false, message: 'Route non trouvée' });
});

// ── Erreur globale ────────────────────────────────────────
app.use((err, req, res, next) => {
  console.error(err.stack);
  res.status(500).json({ success: false, message: 'Erreur serveur interne' });
});

// ── CRON — Snapshot GPS isaky ny 3 ora ───────────────────
const gpsRapport = require('./controllers/gpsRapportController');
cron.schedule('0 0,3,6,9,12,15,18,21 * * *', async () => {
  console.log(`\n📸 Snapshot GPS — ${new Date().toLocaleString('fr-FR')}`);
  await gpsRapport.saveSnapshot();
}, { timezone: 'Indian/Antananarivo' });

console.log('⏰ Cron GPS activé — snapshot toutes les 3 heures');

// ── Démarrage ─────────────────────────────────────────────
const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
  console.log(`\n🚀 Serveur démarré sur le port ${PORT}`);
  console.log(`📌 URL: http://localhost:${PORT}`);
  console.log(`🗄️  Base: ${process.env.DB_NAME}@${process.env.DB_HOST}\n`);
});
