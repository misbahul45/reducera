import type { IncomingMessage, ServerResponse } from 'http';
import { createApp } from './bootstrap';

type RequestHandler = (req: IncomingMessage, res: ServerResponse) => void;

let booting: Promise<RequestHandler> | undefined;

async function boot(): Promise<RequestHandler> {
  const app = await createApp();
  await app.init();
  return app.getHttpAdapter().getInstance() as RequestHandler;
}

async function handler(req: IncomingMessage, res: ServerResponse): Promise<void> {
  booting ??= boot().catch((error: unknown) => {
    booting = undefined;
    throw error;
  });
  const serve = await booting;
  serve(req, res);
}

export = handler;
