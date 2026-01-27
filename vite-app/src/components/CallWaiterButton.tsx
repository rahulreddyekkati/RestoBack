import { useState, useEffect } from 'react';
import { Bell, Check } from 'lucide-react';
import toast from 'react-hot-toast';
import io from 'socket.io-client';

interface CallWaiterButtonProps {
  restaurantId: string;
  tableNumber?: number;
  customerName?: string;
}

export default function CallWaiterButton({
  restaurantId,
  tableNumber,
  customerName
}: CallWaiterButtonProps) {
  const [isLoading, setIsLoading] = useState(false);
  const [isPending, setIsPending] = useState(false);
  const [showConfirmation, setShowConfirmation] = useState(false);
  const [reason, setReason] = useState('');
  const [socket, setSocket] = useState<any>(null);

  useEffect(() => {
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

    newSocket.on('waiter:acknowledged', (data: any) => {
      if (data.id) {
        setIsPending(false);
        toast.success('Waiter is on the way!');
      }
    });

    setSocket(newSocket);

    return () => {
      newSocket.disconnect();
    };
  }, [restaurantId]);

  const handleCallWaiter = async () => {
    if (!tableNumber && !customerName) {
      toast.error('Table number or customer name is required');
      return;
    }

    try {
      setIsLoading(true);
      const response = await fetch('http://localhost:5001/api/waiter-calls/request', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          restaurantId,
          tableNumber: tableNumber || null,
          customerName: customerName || null,
          reason: reason || null
        })
      });

      if (!response.ok) throw new Error('Failed to call waiter');

      setIsPending(true);
      setShowConfirmation(true);
      setReason('');

      // Auto-dismiss confirmation after 5 seconds
      setTimeout(() => {
        setShowConfirmation(false);
      }, 5000);

      toast.success('Waiter has been notified!');
    } catch (error) {
      console.error('Error calling waiter:', error);
      toast.error('Failed to call waiter');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="fixed bottom-6 right-6 z-40">
      {/* Confirmation Message */}
      {showConfirmation && (
        <div className="mb-4 p-4 bg-green-50 border border-green-200 rounded-lg shadow-lg max-w-xs">
          <div className="flex items-start gap-3">
            <Check size={20} className="text-green-600 mt-0.5 flex-shrink-0" />
            <div>
              <p className="font-medium text-green-900">Waiter Notified</p>
              <p className="text-sm text-green-700">
                A waiter will be with you shortly
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Call Waiter Button */}
      <button
        onClick={() => {
          if (isPending) {
            toast('A waiter is already on the way');
          } else {
            handleCallWaiter();
          }
        }}
        disabled={isLoading || isPending}
        className={`flex items-center justify-center gap-2 px-6 py-3 rounded-full font-medium shadow-lg transition-all ${
          isPending
            ? 'bg-gray-400 text-white cursor-not-allowed'
            : isLoading
            ? 'bg-blue-400 text-white'
            : 'bg-blue-600 text-white hover:bg-blue-700 active:scale-95'
        }`}
      >
        <Bell size={20} />
        {isPending ? 'Waiter Coming' : 'Call Waiter'}
      </button>

      {/* Optional Reason Input */}
      {!isPending && (
        <div className="mt-4 p-4 bg-white rounded-lg shadow-lg max-w-xs">
          <label className="block text-sm font-medium mb-2">Reason (optional)</label>
          <input
            type="text"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="e.g., Need menu, Ready to order"
            className="w-full px-3 py-2 border rounded mb-3 text-sm"
          />
          <button
            onClick={handleCallWaiter}
            disabled={isLoading}
            className="w-full bg-blue-600 text-white px-4 py-2 rounded hover:bg-blue-700 disabled:bg-gray-400 text-sm font-medium"
          >
            {isLoading ? 'Calling...' : 'Call Waiter'}
          </button>
        </div>
      )}
    </div>
  );
}
