import { adminAuth, db } from './config/firebase.js';
import { createApp } from './app.js';

const PORT = process.env.PORT ?? 3001;

const app = createApp({
  db,
  verifyToken: async (token) => (await adminAuth.verifyIdToken(token)).uid,
});

app.listen(PORT, () => {
  console.log(`OrganizaCash API rodando em http://localhost:${PORT}`);
});
