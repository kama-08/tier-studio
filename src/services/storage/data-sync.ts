const CHANNEL_NAME = 'tier-studio:data';

type DataSyncMessage = { type: 'data-cleared' };

export function notifyDataCleared(): void {
  if (typeof BroadcastChannel === 'undefined') return;
  try {
    const channel = new BroadcastChannel(CHANNEL_NAME);
    channel.postMessage({ type: 'data-cleared' } satisfies DataSyncMessage);
    channel.close();
  } catch {
    // Cross-tab broadcast is best-effort; storage events and revision checks remain active.
  }
}

export function subscribeToDataCleared(listener: () => void): () => void {
  if (typeof BroadcastChannel === 'undefined') return () => {};
  try {
    const channel = new BroadcastChannel(CHANNEL_NAME);
    const onMessage = (event: MessageEvent<unknown>) => {
      const payload = event.data as Partial<DataSyncMessage> | null;
      if (payload?.type === 'data-cleared') listener();
    };
    channel.addEventListener('message', onMessage);
    return () => {
      channel.removeEventListener('message', onMessage);
      channel.close();
    };
  } catch {
    return () => {};
  }
}
