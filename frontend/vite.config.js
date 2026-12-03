import { defineConfig } from 'vite';

const loopbackAddresses = new Set(['127.0.0.1', '::1', '::ffff:127.0.0.1']);
const backendProxy = {
  target: process.env.BOOK_LAB_BACKEND_URL || 'http://127.0.0.1:8000',
  bypass(request) {
    // The backend sees this proxy as its peer, so check the browser's connection here.
    if (!loopbackAddresses.has(request.socket.remoteAddress)) return false;
    delete request.headers['x-forwarded-for'];
    request.headers['x-forwarded-proto'] = request.socket.encrypted ? 'https' : 'http';
  },
};

export default defineConfig({
  server: {
    proxy: {
      '/api/settings/keys': backendProxy,
      '/generate': backendProxy,
    },
  },
});
