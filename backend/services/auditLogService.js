/**
 * Audit Log Service
 * 
 * Provides centralized audit logging for administrative actions,
 * employee management, theme changes, and access control events.
 */

class AuditLogService {
  constructor(prisma) {
    this.prisma = prisma;
  }

  /**
   * Log an action to the audit log
   * 
   * @param {Object} params - Audit log parameters
   * @param {string} params.restaurantId - Restaurant ID
   * @param {string} params.employeeId - Employee who performed the action (optional)
   * @param {string} params.userId - User who performed the action (optional)
   * @param {string} params.action - Action type (e.g., 'employee.created', 'theme.updated')
   * @param {string} params.resourceType - Type of resource affected (e.g., 'Employee', 'MenuTheme')
   * @param {string} params.resourceId - ID of the affected resource (optional)
   * @param {Object} params.changes - Before/after values (optional)
   * @param {string} params.ipAddress - IP address of the requester (optional)
   * @param {string} params.userAgent - User agent string (optional)
   */
  async logAction({
    restaurantId,
    employeeId = null,
    userId = null,
    action,
    resourceType,
    resourceId = null,
    changes = null,
    ipAddress = null,
    userAgent = null
  }) {
    try {
      const auditLog = await this.prisma.auditLog.create({
        data: {
          restaurantId,
          employeeId,
          userId,
          action,
          resourceType,
          resourceId,
          changes,
          ipAddress,
          userAgent
        }
      });

      console.log(`📝 Audit log created: ${action} on ${resourceType} by ${employeeId || userId || 'system'}`);
      
      return auditLog;
    } catch (error) {
      console.error('❌ Error creating audit log:', error);
      // Don't throw - audit logging should not break the main operation
      return null;
    }
  }

  /**
   * Log employee creation
   */
  async logEmployeeCreated(restaurantId, employeeId, createdBy, employeeData) {
    return this.logAction({
      restaurantId,
      employeeId: createdBy,
      action: 'employee.created',
      resourceType: 'Employee',
      resourceId: employeeId,
      changes: {
        after: {
          name: employeeData.name,
          email: employeeData.email,
          role: employeeData.role
        }
      }
    });
  }

  /**
   * Log employee update
   */
  async logEmployeeUpdated(restaurantId, employeeId, updatedBy, before, after) {
    return this.logAction({
      restaurantId,
      employeeId: updatedBy,
      action: 'employee.updated',
      resourceType: 'Employee',
      resourceId: employeeId,
      changes: { before, after }
    });
  }

  /**
   * Log employee deletion
   */
  async logEmployeeDeleted(restaurantId, employeeId, deletedBy, employeeData) {
    return this.logAction({
      restaurantId,
      employeeId: deletedBy,
      action: 'employee.deleted',
      resourceType: 'Employee',
      resourceId: employeeId,
      changes: {
        before: {
          name: employeeData.name,
          email: employeeData.email,
          role: employeeData.role
        }
      }
    });
  }

  /**
   * Log employee deactivation
   */
  async logEmployeeDeactivated(restaurantId, employeeId, deactivatedBy) {
    return this.logAction({
      restaurantId,
      employeeId: deactivatedBy,
      action: 'employee.deactivated',
      resourceType: 'Employee',
      resourceId: employeeId
    });
  }

  /**
   * Log employee activation
   */
  async logEmployeeActivated(restaurantId, employeeId, activatedBy) {
    return this.logAction({
      restaurantId,
      employeeId: activatedBy,
      action: 'employee.activated',
      resourceType: 'Employee',
      resourceId: employeeId
    });
  }

  /**
   * Log role permission change
   */
  async logRolePermissionChanged(restaurantId, changedBy, role, before, after) {
    return this.logAction({
      restaurantId,
      employeeId: changedBy,
      action: 'role.permissions.updated',
      resourceType: 'RolePermission',
      resourceId: role,
      changes: { before, after }
    });
  }

  /**
   * Log theme change
   */
  async logThemeChanged(restaurantId, changedBy, themeId, before, after) {
    return this.logAction({
      restaurantId,
      employeeId: changedBy,
      action: 'theme.updated',
      resourceType: 'MenuTheme',
      resourceId: themeId,
      changes: { before, after }
    });
  }

  /**
   * Log theme published
   */
  async logThemePublished(restaurantId, publishedBy, themeId) {
    return this.logAction({
      restaurantId,
      employeeId: publishedBy,
      action: 'theme.published',
      resourceType: 'MenuTheme',
      resourceId: themeId
    });
  }

  /**
   * Log theme reset
   */
  async logThemeReset(restaurantId, resetBy, themeId) {
    return this.logAction({
      restaurantId,
      employeeId: resetBy,
      action: 'theme.reset',
      resourceType: 'MenuTheme',
      resourceId: themeId
    });
  }

  /**
   * Log access denied event
   */
  async logAccessDenied(restaurantId, employeeId, resource, permission, ipAddress = null) {
    return this.logAction({
      restaurantId,
      employeeId,
      action: 'access.denied',
      resourceType: 'Permission',
      resourceId: resource,
      changes: {
        requiredPermission: permission,
        resource
      },
      ipAddress
    });
  }

  /**
   * Get audit logs for a restaurant
   * 
   * @param {string} restaurantId - Restaurant ID
   * @param {Object} filters - Filter options
   * @param {string} filters.action - Filter by action type
   * @param {string} filters.employeeId - Filter by employee
   * @param {string} filters.resourceType - Filter by resource type
   * @param {Date} filters.startDate - Filter by start date
   * @param {Date} filters.endDate - Filter by end date
   * @param {number} filters.limit - Limit number of results (default: 100)
   * @param {number} filters.offset - Offset for pagination (default: 0)
   */
  async getAuditLogs(restaurantId, filters = {}) {
    try {
      const {
        action,
        employeeId,
        resourceType,
        startDate,
        endDate,
        limit = 100,
        offset = 0
      } = filters;

      const where = {
        restaurantId
      };

      if (action) {
        where.action = action;
      }

      if (employeeId) {
        where.employeeId = employeeId;
      }

      if (resourceType) {
        where.resourceType = resourceType;
      }

      if (startDate || endDate) {
        where.createdAt = {};
        if (startDate) {
          where.createdAt.gte = startDate;
        }
        if (endDate) {
          where.createdAt.lte = endDate;
        }
      }

      const [logs, total] = await Promise.all([
        this.prisma.auditLog.findMany({
          where,
          orderBy: {
            createdAt: 'desc'
          },
          take: limit,
          skip: offset,
          include: {
            employee: {
              select: {
                id: true,
                name: true,
                email: true,
                role: true
              }
            }
          }
        }),
        this.prisma.auditLog.count({ where })
      ]);

      return {
        logs,
        total,
        limit,
        offset
      };
    } catch (error) {
      console.error('❌ Error fetching audit logs:', error);
      throw error;
    }
  }
}

module.exports = AuditLogService;
