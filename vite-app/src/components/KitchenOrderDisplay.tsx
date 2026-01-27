import { AlertCircle } from 'lucide-react';

interface OrderItem {
  id: string;
  nameSnapshot: string;
  priceSnapshot: number;
  quantity: number;
  chefInstructions?: string;
  hasAllergyWarning?: boolean;
}

interface Order {
  id: string;
  tableNumberSnapshot?: number;
  customerNameSnapshot?: string;
  status: 'received' | 'cooking' | 'ready' | 'served';
  items: OrderItem[];
  createdAt: string;
}

interface KitchenOrderDisplayProps {
  order: Order;
  onStatusChange?: (orderId: string, status: string) => void;
}

export default function KitchenOrderDisplay({
  order,
  onStatusChange
}: KitchenOrderDisplayProps) {
  const getStatusColor = (status: string) => {
    switch (status) {
      case 'received':
        return 'bg-blue-100 border-blue-300 text-blue-900';
      case 'cooking':
        return 'bg-yellow-100 border-yellow-300 text-yellow-900';
      case 'ready':
        return 'bg-green-100 border-green-300 text-green-900';
      case 'served':
        return 'bg-gray-100 border-gray-300 text-gray-900';
      default:
        return 'bg-gray-100 border-gray-300 text-gray-900';
    }
  };

  const getNextStatus = (status: string) => {
    switch (status) {
      case 'received':
        return 'cooking';
      case 'cooking':
        return 'ready';
      case 'ready':
        return 'served';
      default:
        return status;
    }
  };

  return (
    <div className={`p-6 rounded-lg border-2 ${getStatusColor(order.status)}`}>
      {/* Header */}
      <div className="flex justify-between items-start mb-4">
        <div>
          <h3 className="text-2xl font-bold">
            {order.tableNumberSnapshot
              ? `Table ${order.tableNumberSnapshot}`
              : order.customerNameSnapshot || 'Order'}
          </h3>
          <p className="text-sm opacity-75">
            Order ID: {order.id.substring(0, 8)}
          </p>
        </div>
        <span className="px-3 py-1 bg-white bg-opacity-50 rounded-full font-bold text-sm">
          {order.status.toUpperCase()}
        </span>
      </div>

      {/* Items */}
      <div className="space-y-4 mb-4">
        {order.items.map((item) => (
          <div key={item.id} className="bg-white bg-opacity-50 p-4 rounded">
            <div className="flex justify-between items-start mb-2">
              <div>
                <h4 className="font-bold text-lg">{item.nameSnapshot}</h4>
                <p className="text-sm opacity-75">Qty: {item.quantity}</p>
              </div>
              <span className="font-bold">${item.priceSnapshot.toFixed(2)}</span>
            </div>

            {/* Chef Instructions */}
            {item.chefInstructions && (
              <div
                className={`mt-3 p-3 rounded ${
                  item.hasAllergyWarning
                    ? 'bg-red-100 border-2 border-red-500'
                    : 'bg-blue-100 border-2 border-blue-300'
                }`}
              >
                <div className="flex items-start gap-2">
                  {item.hasAllergyWarning && (
                    <AlertCircle size={20} className="text-red-600 flex-shrink-0 mt-0.5" />
                  )}
                  <div className="flex-1">
                    {item.hasAllergyWarning && (
                      <p className="font-bold text-red-700 text-sm mb-1">⚠️ ALLERGY WARNING</p>
                    )}
                    <p
                      className={`text-sm font-medium ${
                        item.hasAllergyWarning ? 'text-red-700' : 'text-blue-700'
                      }`}
                      style={{ fontSize: '14pt' }}
                    >
                      {item.chefInstructions}
                    </p>
                  </div>
                </div>
              </div>
            )}

            {!item.chefInstructions && (
              <p className="text-sm text-gray-500 italic mt-2">No special instructions</p>
            )}
          </div>
        ))}
      </div>

      {/* Status Update Button */}
      {order.status !== 'served' && onStatusChange && (
        <button
          onClick={() => onStatusChange(order.id, getNextStatus(order.status))}
          className="w-full px-4 py-2 bg-white bg-opacity-75 hover:bg-opacity-100 rounded font-bold transition"
        >
          Mark as {getNextStatus(order.status).toUpperCase()}
        </button>
      )}
    </div>
  );
}
