import { createServer } from "node:net";

/**
 * Memastikan hanya satu yang jalan, dengan menempati satu port di laptop ini.
 * Kalau programnya mati, macOS melepas portnya sendiri, jadi tidak ada kunci yang tertinggal.
 */
export function claimOnlyOne(port: number): Promise<boolean> {
  return new Promise((resolve, reject) => {
    const server = createServer((socket) => socket.destroy());
    server.once("error", (error: NodeJS.ErrnoException) => {
      if (error.code === "EADDRINUSE") resolve(false);
      else reject(error);
    });
    server.listen({ port, host: "127.0.0.1", exclusive: true }, () => {
      server.unref();
      resolve(true);
    });
  });
}
