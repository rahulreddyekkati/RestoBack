import { motion, AnimatePresence } from 'framer-motion'
import { WifiOff } from 'lucide-react'
import { useOnlineStatus } from '../hooks/useOnlineStatus'

export function OfflineIndicator() {
  const { isOnline } = useOnlineStatus()

  return (
    <AnimatePresence>
      {!isOnline && (
        <motion.div
          initial={{ y: -100, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: -100, opacity: 0 }}
          className="fixed top-0 left-0 right-0 z-50 bg-red-500 text-white py-3 px-4 shadow-lg"
        >
          <div className="max-w-6xl mx-auto flex items-center justify-center gap-2">
            <WifiOff size={20} />
            <span className="font-medium">You're offline. Some features may not work.</span>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
