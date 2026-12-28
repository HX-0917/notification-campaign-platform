import { useEffect } from 'react';
import { Client } from '@stomp/stompjs';
import { useQueryClient } from '@tanstack/react-query';
import { useDashboardStore } from '../store/useDashboardStore';

export function useCampaignWebSocket() {
  const queryClient = useQueryClient();
  const setWsConnected = useDashboardStore((s) => s.setWsConnected);

  useEffect(() => {
    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const wsBase = import.meta.env.VITE_WS_URL || `${protocol}//${window.location.host}/ws`;

    const client = new Client({
      brokerURL: wsBase,
      reconnectDelay: 5000,
      onConnect: () => {
        setWsConnected(true);
        client.subscribe('/topic/campaigns', (message) => {
          try {
            const payload = JSON.parse(message.body) as { campaignId?: string };
            queryClient.invalidateQueries({ queryKey: ['campaigns'] });
            if (payload.campaignId) {
              queryClient.invalidateQueries({ queryKey: ['campaign', payload.campaignId] });
            }
          } catch {
            queryClient.invalidateQueries({ queryKey: ['campaigns'] });
          }
        });
      },
      onDisconnect: () => setWsConnected(false),
      onWebSocketError: () => setWsConnected(false)
    });

    client.activate();
    return () => {
      client.deactivate();
      setWsConnected(false);
    };
  }, [queryClient, setWsConnected]);
}
