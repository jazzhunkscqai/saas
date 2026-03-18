import { useQuery } from '@tanstack/react-query';
import { whatsappAPI } from '@/lib/api';

type ConnectionStatus = 'disconnected' | 'connected' | 'failed';

interface WhatsAppStatus {
  status: ConnectionStatus;
  phoneNumber?: string;
  displayName?: string;
  isPaused?: boolean;
  isConfigured: boolean;
}

/**
 * Hook to check WhatsApp connection status
 * Used throughout the app to disable message sending features when WhatsApp is not configured
 */
export function useWhatsAppStatus() {
  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['whatsapp-status'],
    queryFn: async () => {
      try {
        const res = await whatsappAPI.getStatus();
        return res.data as WhatsAppStatus;
      } catch (err) {
        // Return disconnected status if API fails
        return {
          status: 'disconnected' as ConnectionStatus,
          isConfigured: false,
        };
      }
    },
    refetchInterval: 60000, // Check every minute
    staleTime: 30000, // Consider data fresh for 30 seconds
    retry: 1,
  });

  const isConnected = data?.status === 'connected';
  const isConfigured = isConnected || data?.status === 'failed'; // Failed means configured but not working
  const isPaused = data?.isPaused || false;
  const canSendMessages = isConnected && !isPaused;

  return {
    status: data?.status || 'disconnected',
    phoneNumber: data?.phoneNumber,
    displayName: data?.displayName,
    isLoading,
    error,
    isConnected,
    isConfigured,
    isPaused,
    canSendMessages,
    refetch,
  };
}

export default useWhatsAppStatus;
