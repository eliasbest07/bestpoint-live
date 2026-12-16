import Pusher from "pusher";
import PusherClient from "pusher-js";

// Tiempo real opcional: sin las claves de Pusher la app funciona igual, solo sin actualizaciones en vivo.
const serverConfigured = !!(process.env.PUSHER_APP_ID && process.env.PUSHER_KEY && process.env.PUSHER_SECRET && process.env.PUSHER_CLUSTER);

const realServer = serverConfigured
  ? new Pusher({
      appId: process.env.PUSHER_APP_ID!,
      key: process.env.PUSHER_KEY!,
      secret: process.env.PUSHER_SECRET!,
      cluster: process.env.PUSHER_CLUSTER!,
      useTLS: true,
    })
  : null;

export const pusherServer = {
  async trigger(channel: string, event: string, data: unknown) {
    if (!realServer) return;
    try {
      await realServer.trigger(channel, event, data);
    } catch (e) {
      // Un fallo de Pusher no debe romper la acción que ya se guardó en la base.
      console.error("[pusher]", e);
    }
  },
};

let clientSingleton: PusherClient | null = null;
export function getPusherClient() {
  if (typeof window === "undefined") return null;
  const key = process.env.NEXT_PUBLIC_PUSHER_KEY;
  const cluster = process.env.NEXT_PUBLIC_PUSHER_CLUSTER;
  if (!key || !cluster) return null;
  if (!clientSingleton) {
    try {
      clientSingleton = new PusherClient(key, { cluster });
    } catch (e) {
      console.error("[pusher]", e);
      return null;
    }
  }
  return clientSingleton;
}

export const CHANNELS = {
  feed: "feed",
  club: (id: string) => `club-${id}`,
  post: (id: string) => `post-${id}`,
};
