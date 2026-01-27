/**
 * Escalation Service
 * 
 * Monitors waiter calls and escalates unacknowledged calls to managers
 * after a specified timeout period.
 */

class EscalationService {
  constructor(io, prisma) {
    this.io = io;
    this.prisma = prisma;
    this.escalationThreshold = 5 * 60 * 1000; // 5 minutes in milliseconds
    this.checkInterval = 60 * 1000; // Check every minute
    this.intervalId = null;
  }

  /**
   * Start monitoring for unacknowledged calls
   */
  startMonitoring() {
    if (this.intervalId) {
      console.log('⚠️ Escalation service already running');
      return;
    }

    console.log('🚀 Starting escalation service...');
    this.intervalId = setInterval(() => this.checkForEscalation(), this.checkInterval);
    
    // Run initial check immediately
    this.checkForEscalation();
  }

  /**
   * Stop monitoring
   */
  stopMonitoring() {
    if (this.intervalId) {
      clearInterval(this.intervalId);
      this.intervalId = null;
      console.log('🛑 Escalation service stopped');
    }
  }

  /**
   * Check for calls that need escalation
   */
  async checkForEscalation() {
    try {
      const fiveMinutesAgo = new Date(Date.now() - this.escalationThreshold);

      // Find unacknowledged calls older than 5 minutes
      const oldCalls = await this.prisma.waiterCall.findMany({
        where: {
          status: 'pending',
          createdAt: {
            lt: fiveMinutesAgo
          }
        },
        include: {
          restaurant: true
        }
      });

      // Escalate each old call
      for (const call of oldCalls) {
        await this.escalateCall(call);
      }
    } catch (error) {
      console.error('❌ Error checking for escalation:', error);
    }
  }

  /**
   * Escalate a specific call to managers
   */
  async escalateCall(call) {
    try {
      const minutesWaiting = Math.floor((Date.now() - call.createdAt.getTime()) / 60000);

      // Emit escalation event to managers in the restaurant
      this.io.to(`restaurant:${call.restaurantId}`).emit('waiter:escalated', {
        id: call.id,
        tableNumber: call.tableNumber,
        customerName: call.customerName,
        reason: call.reason,
        minutesWaiting,
        priority: 'high',
        createdAt: call.createdAt
      });

      console.log(`⚠️ Escalated waiter call ${call.id} - ${minutesWaiting} minutes waiting`);
    } catch (error) {
      console.error(`❌ Error escalating call ${call.id}:`, error);
    }
  }

  /**
   * Get badge count for pending calls
   */
  async getBadgeCount(restaurantId) {
    try {
      const count = await this.prisma.waiterCall.count({
        where: {
          restaurantId,
          status: 'pending'
        }
      });

      return count;
    } catch (error) {
      console.error('❌ Error getting badge count:', error);
      return 0;
    }
  }

  /**
   * Emit badge count update to restaurant
   */
  async emitBadgeCount(restaurantId) {
    try {
      const count = await this.getBadgeCount(restaurantId);
      
      this.io.to(`restaurant:${restaurantId}`).emit('waiter:badge-count', {
        count
      });

      return count;
    } catch (error) {
      console.error('❌ Error emitting badge count:', error);
      return 0;
    }
  }
}

module.exports = EscalationService;
