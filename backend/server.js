const express = require('express');
const cors = require('cors');
const path = require('path');
const crypto = require('crypto');
const app = express();
const FRONTEND_ORIGIN = process.env.FRONTEND_ORIGIN || 'http://localhost:8080';
app.use(cors({ origin: FRONTEND_ORIGIN, credentials: true }));
app.use(express.json());
const db = {
  users: [{ id: 'u1', email: 'demo@example.com', created_at: new Date().toISOString() }],
  media: [
    { id: 'a1', user_id: 'u1', title: 'Demo Song', kind: 'audio', status: 'ready', duration_s: 210 },
    { id: 'v7', user_id: 'u1', title: 'Beach Clip', kind: 'video', status: 'ready', duration_s: 45 },
  ],
  playlists: [],
};
function auth(req, res, next) { req.user = db.users[0]; next(); }
app.get('/healthz', (req, res) => res.json({ ok: true }));
app.post('/api/auth/signup', (req, res) => {
  const { email } = req.body || {};
  if (!email) return res.status(400).json({ error: 'email required' });
  const user = { id: 'u' + crypto.randomUUID().slice(0,8), email, created_at: new Date().toISOString() };
  db.users.push(user);
  return res.status(201).json({ user });
});
app.post('/api/auth/login', (req, res) => res.json({ user: db.users[0] }));
app.post('/api/auth/logout', (req, res) => res.json({ ok: true }));
app.get('/api/me', auth, (req, res) => res.json({ user: req.user }));
app.get('/api/media', auth, (req, res) => {
  const q = (req.query.q || '').toString().toLowerCase();
  const items = db.media.filter(m => m.user_id === req.user.id && (!q || (m.title||'').toLowerCase().includes(q)));
  res.json({ items });
});
app.delete('/api/media/:id', auth, (req, res) => {
  const i = db.media.findIndex(m => m.user_id === req.user.id && m.id === req.params.id);
  if (i === -1) return res.status(404).json({ error: 'not found' });
  db.media.splice(i, 1);
  res.json({ ok: true });
});
app.post('/api/upload/init', auth, (req, res) => {
  const { filename = 'file.bin', size = 0, type = '' } = req.body || {};
  const MAX_AUDIO = 200*1024*1024; // 200MB
  const MAX_VIDEO = 5*1024*1024*1024; // 5GB
  const isVideo = (type||'').startsWith('video');
  const isAudio = (type||'').startsWith('audio');
  if (!isAudio && !isVideo) return res.status(415).json({ error: 'unsupported type' });
  if ((isAudio && size > MAX_AUDIO) || (isVideo && size > MAX_VIDEO)) return res.status(413).json({ error: 'too large' });
  const objectKey = `u/${req.user.id}/orig/${crypto.randomUUID()}${path.extname(filename)}`;
  return res.json({ uploadUrl: 'https://example-storage.local/upload', objectKey, maxBytes: isAudio ? MAX_AUDIO : MAX_VIDEO });
});
app.post('/api/upload/commit', auth, (req, res) => {
  const { objectKey, title = 'Untitled', kind = 'audio' } = req.body || {};
  if (!objectKey) return res.status(400).json({ error: 'objectKey required' });
  const id = crypto.randomUUID().slice(0,8);
  db.media.unshift({ id, user_id: req.user.id, title, kind, status: 'ready', duration_s: kind==='audio'?180:60 });
  res.status(201).json({ id });
});
app.get('/api/playlists', auth, (req, res) => {
  const items = db.playlists.filter(p => p.user_id === req.user.id).map(p => ({ ...p, items: p.items || [] }));
  res.json({ items });
});
app.post('/api/playlists', auth, (req, res) => {
  const { name = 'New Playlist' } = req.body || {};
  const id = 'p' + crypto.randomUUID().slice(0,8);
  const p = { id, user_id: req.user.id, name, items: [] };
  db.playlists.push(p);
  res.status(201).json(p);
});
app.post('/api/playlists/:id/items', auth, (req, res) => {
  const p = db.playlists.find(p => p.user_id === req.user.id && p.id === req.params.id);
  if (!p) return res.status(404).json({ error: 'playlist not found' });
  const { mediaId } = req.body || {};
  const m = db.media.find(m => m.user_id === req.user.id && m.id === mediaId);
  if (!m) return res.status(404).json({ error: 'media not found' });
  p.items.push({ mediaId: m.id });
  res.status(201).json({ ok: true });
});
app.delete('/api/playlists/:id', auth, (req, res) => {
  const i = db.playlists.findIndex(p => p.user_id === req.user.id && p.id === req.params.id);
  if (i === -1) return res.status(404).json({ error: 'not found' });
  if ((db.playlists[i].items||[]).length > 0) return res.status(400).json({ error: 'only empty playlists can be deleted in prototype' });
  db.playlists.splice(i, 1);
  res.json({ ok: true });
});
app.get('/api/stream/:id', auth, (req, res) => {
  const m = db.media.find(m => m.user_id === req.user.id && m.id === req.params.id);
  if (!m) return res.status(404).json({ error: 'not found' });
  if (m.kind === 'audio') {
    res.set('Content-Type', 'audio/mpeg');
    return res.sendFile(path.join(__dirname, 'demo', 'demo.mp3'));
  }
  res.set('Content-Type', 'video/mp4');
  return res.sendFile(path.join(__dirname, 'demo', 'demo.mp4'));
});
const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`Backend listening on http://localhost:${PORT}; FRONTEND_ORIGIN=${FRONTEND_ORIGIN}`));
