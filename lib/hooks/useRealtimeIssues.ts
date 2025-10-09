import { useEffect, useCallback } from 'react';
import { supabase } from '@/lib/supabase';

export function useRealtimeIssues(onUpdate: () => void) {
  // Memoize callback to prevent infinite re-subscriptions
  const handleUpdate = useCallback(() => {
    console.log('🔄 Real-time update triggered - refreshing data...');
    onUpdate();
  }, [onUpdate]);

  useEffect(() => {
    console.log('📡 Setting up real-time subscription for issues table...');

    // Subscribe to all changes on the issues table
    const channel = supabase
      .channel('issues-changes')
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
  }, [handleUpdate]);
}
