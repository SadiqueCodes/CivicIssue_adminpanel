import { useEffect, useCallback, useRef } from 'react';
import { supabase } from '@/lib/supabase';

export function useRealtimeIssues(onUpdate: () => void) {
  // Keep latest callback without changing effect dependencies
  const onUpdateRef = useRef(onUpdate);
  useEffect(() => {
    onUpdateRef.current = onUpdate;
  }, [onUpdate]);

  const handleUpdate = useCallback(() => {
    console.log('🔄 Real-time update triggered - refreshing data...');
    onUpdateRef.current?.();
  }, []);

  useEffect(() => {
    console.log('📡 Setting up real-time subscription for issues table...');

    // Subscribe to all changes on the issues table
    const channelName = 'issues-changes';
    // Prevent duplicate subscriptions in dev (React StrictMode double-mount)
    const existing = (supabase as any).getChannels?.()
      ?.find((ch: any) => ch?.topic === channelName);
    if (existing) {
      try {
        console.log('♻️ Removing existing channel to avoid duplicates:', channelName);
        supabase.removeChannel(existing);
      } catch (e) {
        console.warn('Could not remove existing channel:', e);
      }
    }

    const channel = supabase
      .channel(channelName)
      .on(
        'postgres_changes',
        {
          event: '*', // Listen to all events (INSERT, UPDATE, DELETE)
          schema: 'public',
          table: 'issues'
        },
        (payload) => {
          console.log('✅ Real-time change detected:', payload.eventType, payload);
          handleUpdate();
        }
      )
      .subscribe((status) => {
        console.log('📡 Subscription status:', status);
      });

    // Cleanup subscription on unmount
    return () => {
      console.log('🔌 Cleaning up real-time subscription...');
      supabase.removeChannel(channel);
    };
  }, []);
}
