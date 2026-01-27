import { useState, useEffect } from 'react';
import { Bell, Check, Clock } from 'lucide-react';
import toast from 'react-hot-toast';
import io from 'socket.io-client';

interface WaiterCall {
  id: string;
  tableNumber?: number;
  customerName?: string;
  reason?: string;
  createdAt: string;
  status: 'pending' | 'acknowledged' | 'resolved';
}

interface WaiterNotificationPanelProps {
  restaurantId: string;
}

export default function WaiterNotificationPanel({
  restaurantId
}: WaiterNotificationPanelProps) {
  const [calls, setCalls] = useState<WaiterCall[]>([]);
  const [loading, setLoading] = useState(true);
  const [badgeCount, setBadgeCount] = useState(0);
  const [socket, setSocket] = useState<any>(null);

  useEffect(() => {
    fetchCalls();

    // Connect to Socket.IO
    const newSocket = io('http://localhost:5001', {
      reconnection: true,
      reconnectionDelay: 1000,
      reconnectionDelayMax: 5000,
      reconnectionAttempts: 5
    });

    newSocket.on('connect', () => {
      newSocket.emit('join:restaurant', restaurantId);
    });

    newSocket.on('waiter:called', (data: any) => {
      setCalls((prev) => [data, ...prev]);
      playNotificationSound();
      toast.success('New waiter call!');
    });

    newSocket.on('waiter:acknowledged', (data: any) => {
      setCalls((prev) => prev.filter((call) => call.id !== data.id));
      toast('Call acknowledged');
    });

    newSocket.on('waiter:badge-count', (data: any) => {
      setBadgeCount(data.count);
    });

    setSocket(newSocket);

    return () => {
      newSocket.disconnect();
    };
  }, [restaurantId]);

  const fetchCalls = async () => {
    try {
      setLoading(true);
      const response = await fetch(`http://localhost:5001/api/waiter-calls/${restaurantId}/pending`);
      if (!response.ok) throw new Error('Failed to fetch calls');
      const data = await response.json();
      setCalls(data);
      setBadgeCount(data.length);
    } catch (error) {
      console.error('Error fetching calls:', error);
      toast.error('Failed to load waiter calls');
    } finally {
      setLoading(false);
    }
  };

  const playNotificationSound = () => {
    const audio = new Audio('/sounds/notification.mp3');
    audio.volume = 0.7;
    audio.play().catch((err) => console.error('Error playing sound:', err));
  };

  const handleAcknowledge = async (callId: string) => {
    try {
      const response = await fetch(`http://localhost:5001/api/waiter-calls/${callId}/acknowledge`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ waiterId: 'current-waiter-id' })
      });

      if (!response.ok) throw new Error('Failed to acknowledge call');
      toast.success('Call acknowledged');
      fetchCalls();
    } catch (error) {
      console.error('Error acknowledging call:', error);
      toast.error('Failed to acknowledge call');
    }
  };

  const getTimeElapsed = (createdAt: string) => {
    const now = new Date();
    const created = new Date(createdAt);
    const minutes = Math.floor((now.getTime() - created.getTime()) / 60000);
    return minutes > 0 ? `${minutes}m ago` : 'Just now';
  };

  const isEscalated = (createdAt: string) => {
    const now = new Date();
    const created = new Date(createdAt);
    const minutes = Math.floor((now.getTime() - created.getTime()) / 60000);
    return minutes > 5;
  };

  if (loading) {
    return <div className="text-center py-8">Loading waiter calls...</div>;
  }

  return (
    <div className="space-y-4">
      <div className="flex justify-between items-center">
        <h2 className="text-2xl font-bold">Waiter Calls</h2>
        {badgeCount > 0 && (
          <span className="inline-block px-3 py-1 bg-red-500 text-white rounded-full text-sm font-bold">
            {badgeCount}
          </span>
        )}
      </div>

      {calls.length === 0 ? (
        <div className="text-center py-12 bg-gray-50 rounded-lg">
          <Bell size={48} className="mx-auto text-gray-300 mb-4" />
          <p className="text-gray-500">No pending waiter calls</p>
        </div>
      ) : (
        <div className="grid gap-4">
          {calls.map((call) => {
            const escalated = isEscalated(call.createdAt);
            return (
              <div
                key={call.id}
                className={`p-4 rounded-lg border-2 ${
                  escalated
                    ? 'bg-red-50 border-red-300'
                    : 'bg-yellow-50 border-yellow-300'
                }`}
              >
                <div className="flex justify-between items-start mb-3">
                  <div className="flex-1">
                    <div className="flex items-center gap-2 mb-1">
                      <h3 className="font-bold text-lg">
                        {call.tableNumber
                          ? `Table ${call.tableNumber}`
                          : call.customerName || 'Unknown'}
                      </h3>
                      {escalated && (
                        <span className="px-2 py-1 bg-red-500 text-white text-xs font-bold rounded">
                          URGENT
                        </span>
                      )}
                    </div>
                    {call.reason && (
                      <p className="text-sm text-gray-600 mb-2">
                        Reason: {call.reason}
                      </p>
                    )}
                    <div className="flex items-center gap-2 text-sm text-gray-500">
                      <Clock size={16} />
                      {getTimeElapsed(call.createdAt)}
                    </div>
                  </div>

                  <button
                    onClick={() => handleAcknowledge(call.id)}
                    className="flex items-center gap-2 px-4 py-2 bg-green-600 text-white rounded hover:bg-green-700 font-medium"
                  >
                    <Check size={18} />
                    Acknowledge
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
