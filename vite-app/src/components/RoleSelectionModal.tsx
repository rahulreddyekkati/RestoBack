import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { ChefHat, Settings, Lock, X } from 'lucide-react';
import toast from 'react-hot-toast';
import { useAuth } from '../context/AuthContext';

interface RoleSelectionModalProps {
    isOpen: boolean;
    onClose: () => void;
}

const RoleSelectionModal = ({ isOpen, onClose }: RoleSelectionModalProps) => {
    const navigate = useNavigate();
    const { restaurant } = useAuth();
    const [showPinModal, setShowPinModal] = useState(false);
    const [pin, setPin] = useState('');
    const [loading, setLoading] = useState(false);

    const handleKitchenAccess = () => {
        if (!restaurant) return;
        navigate(`/kitchen/${restaurant.slug}`);
        onClose();
    };

    const handleAdminAccess = () => {
        setShowPinModal(true);
    };

    const handlePinSubmit = async (e: React.FormEvent) => {
        e.preventDefault();

        if (!restaurant || !pin) {
            toast.error('Please enter PIN');
            return;
        }

        setLoading(true);

        try {
            const response = await fetch('http://localhost:5001/api/auth/verify-pin', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    restaurantId: restaurant.id,
                    pin
                }),
            });

            const data = await response.json();

            if (!response.ok) {
                throw new Error(data.error || 'Invalid PIN');
            }

            toast.success('PIN verified!');
            navigate(`/admin/${restaurant.slug}`);
            onClose();
        } catch (error: any) {
            toast.error(error.message || 'Invalid PIN');
            setPin('');
        } finally {
            setLoading(false);
        }
    };

    if (!isOpen) return null;

    return (
        <AnimatePresence>
            <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
                <motion.div
                    initial={{ opacity: 0, scale: 0.9 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.9 }}
                    className="bg-white rounded-2xl shadow-2xl p-8 w-full max-w-md relative"
                >
                    <button
                        onClick={onClose}
                        className="absolute top-4 right-4 text-gray-400 hover:text-gray-600"
                    >
                        <X className="w-6 h-6" />
                    </button>

                    {!showPinModal ? (
                        <>
                            <h2 className="text-2xl font-bold text-gray-900 mb-2">Select Access Type</h2>
                            <p className="text-gray-600 mb-6">Choose how you want to access your dashboard</p>

                            <div className="space-y-4">
                                {/* Kitchen Access */}
                                <button
                                    onClick={handleKitchenAccess}
                                    className="w-full bg-gradient-to-r from-orange-500 to-red-500 hover:from-orange-600 hover:to-red-600 text-white p-6 rounded-xl transition-all transform hover:scale-105 shadow-lg"
                                >
                                    <div className="flex items-center justify-center gap-3 mb-2">
                                        <ChefHat className="w-8 h-8" />
                                        <span className="text-2xl font-bold">Kitchen</span>
                                    </div>
                                    <p className="text-sm text-white/90">Manage orders and kitchen operations</p>
                                </button>

                                {/* Admin Access */}
                                <button
                                    onClick={handleAdminAccess}
                                    className="w-full bg-gradient-to-r from-blue-500 to-purple-500 hover:from-blue-600 hover:to-purple-600 text-white p-6 rounded-xl transition-all transform hover:scale-105 shadow-lg"
                                >
                                    <div className="flex items-center justify-center gap-3 mb-2">
                                        <Settings className="w-8 h-8" />
                                        <span className="text-2xl font-bold">Admin</span>
                                    </div>
                                    <p className="text-sm text-white/90">Full restaurant management (PIN required)</p>
                                </button>
                            </div>
                        </>
                    ) : (
                        <>
                            <div className="text-center mb-6">
                                <div className="inline-flex items-center justify-center w-16 h-16 bg-blue-100 rounded-full mb-4">
                                    <Lock className="w-8 h-8 text-blue-600" />
                                </div>
                                <h2 className="text-2xl font-bold text-gray-900 mb-2">Enter Admin PIN</h2>
                                <p className="text-gray-600">Enter your 4-digit PIN to access admin dashboard</p>
                                <p className="text-sm text-gray-500 mt-2">Default PIN: 1234</p>
                            </div>

                            <form onSubmit={handlePinSubmit} className="space-y-4">
                                <input
                                    type="password"
                                    value={pin}
                                    onChange={(e) => setPin(e.target.value)}
                                    maxLength={6}
                                    className="w-full text-center text-2xl tracking-widest px-4 py-3 border-2 border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                                    placeholder="••••"
                                    autoFocus
                                />

                                <div className="flex gap-3">
                                    <button
                                        type="button"
                                        onClick={() => {
                                            setShowPinModal(false);
                                            setPin('');
                                        }}
                                        className="flex-1 px-4 py-3 bg-gray-200 hover:bg-gray-300 text-gray-700 rounded-lg transition-colors"
                                    >
                                        Back
                                    </button>
                                    <button
                                        type="submit"
                                        disabled={loading || pin.length < 4}
                                        className="flex-1 px-4 py-3 bg-blue-600 hover:bg-blue-700 disabled:bg-gray-400 text-white rounded-lg transition-colors"
                                    >
                                        {loading ? 'Verifying...' : 'Verify PIN'}
                                    </button>
                                </div>
                            </form>
                        </>
                    )}
                </motion.div>
            </div>
        </AnimatePresence>
    );
};

export default RoleSelectionModal;
