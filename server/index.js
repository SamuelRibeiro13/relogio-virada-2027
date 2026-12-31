const express = require('express');
const path = require('path');
const fs = require('fs');

const app = express();
const PORT = Number(process.env.PORT) || 3000;
const DIST = path.join(__dirname, '..', 'client', 'dist');

app.disable('x-powered-by');

app.get('/api/time', (_req, res) => {
  const now = Date.now();
  res.set({
    'Cache-Control': 'no-store, no-cache, must-revalidate, proxy-revalidate',
    Pragma: 'no-cache',
    Expires: '0',
  });
  res.json({ serverTime: now, iso: new Date(now).toISOString() });
});

app.get('/api/health', (_req, res) => {
  res.set('Cache-Control', 'no-store');
  res.json({ status: 'ok' });
});

app.use('/api', (_req, res) => res.status(404).json({ error: 'not_found' }));

if (fs.existsSync(DIST)) {
  app.use(express.static(DIST, { index: false, maxAge: '1h' }));
  app.get('*', (_req, res) => {
    res.set('Cache-Control', 'no-cache');
    res.sendFile(path.join(DIST, 'index.html'));
  });
} else {
  app.get('/', (_req, res) =>
    res.status(503).send('Frontend não compilado. Rode "npm run build" em client/.')
  );
}

app.listen(PORT, '0.0.0.0', () => {
  console.log(`[virada-2027] servidor ouvindo em 0.0.0.0:${PORT}`);
});
