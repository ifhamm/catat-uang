import { app } from './app';
import type { WorkerBindings } from './types';

const SHARE_CACHE = 'catat-uang-share';
const SHARE_KEY = '/__share__/pending';

export default {
  async fetch(
    request: Request,
    env: WorkerBindings,
    ctx: ExecutionContext
  ): Promise<Response> {
    const url = new URL(request.url);

    // Web Share Target: Android membagikan tangkapan layar ke aplikasi
    // terpasang lewat POST multipart ke halaman utama.
    if (request.method === 'POST' && (url.pathname === '/' || url.pathname === '/index.html')) {
      const redirect = (path: string) =>
        Response.redirect(new URL(path, url.origin).toString(), 303);

      try {
        const form = await request.formData();
        const file = form.get('screenshot');
        if (file && typeof file !== 'string') {
          const cacheKey = new URL(SHARE_KEY, url.origin).toString();
          const cache = await caches.open(SHARE_CACHE);
          // Hapus dulu agar crash di tengah tidak membuat berkas yang sama
          // terus menerus menjadi draf baru.
          await cache.delete(cacheKey);
          await cache.put(
            cacheKey,
            new Response(await file.arrayBuffer(), {
              headers: { 'content-type': file.type || 'image/png' },
            })
          );
          return redirect('/?shared=1');
        }
        return redirect('/?shared=empty');
      } catch (err) {
        console.warn(
          JSON.stringify({
            message: 'Gagal menyimpan berkas dibagikan',
            error: err instanceof Error ? err.message : String(err),
          })
        );
        return redirect('/?shared=unavailable');
      }
    }

    if (
      url.pathname === '/health' ||
      url.pathname === '/api' ||
      url.pathname.startsWith('/api/')
    ) {
      return app.fetch(request, env, ctx);
    }

    return env.ASSETS.fetch(request);
  },
} satisfies ExportedHandler<WorkerBindings>;
