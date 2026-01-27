/**
 * Role-Based Access Control (RBAC) Middleware
 * Implements permission checking for employee access to protected routes
 * 
 * Requirements validated: 2.1, 2.2
 */

// Get audit log service from app.locals if available
function getAuditLogService(req) {
  return req.app.locals.auditLogService || null;
}

/**
 * Middleware to require specific permission for route access
 * 
 * @param {string} permission - The required permission (e.g., 'orders.view', 'menu.edit')
 * @returns {Function} Express middleware function
 * 
 * Behavior:
 * 1. Checks if employee is authenticated (has employeeId in session/request)
 * 2. Checks if employee is active
 * 3. Checks if employee has the required permission
 * 4. Returns 403 if access is denied
 * 5. Allows ADMIN role to bypass permission checks
 * 6. Logs access denied attempts to audit log
 */
function requirePermission(permission) {
  return async (req, res, next) => {
    const { prisma } = req.app.locals;
    const auditLogService = getAuditLogService(req);
    
    // Check if employee is authenticated
    // Support both session-based and JWT-based authentication
    const employeeId = req.session?.employeeId || req.employee?.id || req.employeeId;
    
    if (!employeeId) {
      return res.status(401).json({ 
        error: 'Authentication required',
        message: 'Employee must be logged in to access this resource'
      });
    }
    
    try {
      // Fetch employee with their permissions
      const employee = await prisma.employee.findUnique({
        where: { id: employeeId },
        include: { 
          user: true,
          restaurant: true
        }
      });
      
      // Check if employee exists
      if (!employee) {
        return res.status(403).json({ 
          error: 'Access denied',
          message: 'Employee not found'
        });
      }
      
      // Check if employee is active
      if (!employee.isActive) {
        // Log access attempt by deactivated employee
        if (auditLogService) {
          await auditLogService.logAccessDenied(
            employee.restaurantId,
            employee.id,
            req.path,
            permission,
            req.ip
          );
        }
        
        return res.status(403).json({ 
          error: 'Access denied',
          message: 'Employee account has been deactivated'
        });
      }
      
      // ADMIN role bypasses all permission checks
      if (employee.role === 'ADMIN') {
        req.employee = employee;
        return next();
      }
      
      // Check if employee has the required permission
      const hasPermission = employee.permissions.includes(permission);
      
      if (!hasPermission) {
        // Log access denied attempt
        if (auditLogService) {
          await auditLogService.logAccessDenied(
            employee.restaurantId,
            employee.id,
            req.path,
            permission,
            req.ip
          );
        }
        
        return res.status(403).json({ 
          error: 'Insufficient permissions',
          message: `This action requires the '${permission}' permission`,
          required: permission,
          userRole: employee.role,
          userPermissions: employee.permissions
        });
      }
      
      // Attach employee to request for use in route handlers
      req.employee = employee;
      next();
      
    } catch (error) {
      console.error('Error checking permissions:', error);
      return res.status(500).json({ 
        error: 'Internal server error',
        message: 'Failed to verify permissions'
      });
    }
  };
}

/**
 * Middleware to require employee authentication without specific permission
 * Useful for routes that need to know who the employee is but don't require specific permissions
 * 
 * @returns {Function} Express middleware function
 */
function requireEmployee() {
  return async (req, res, next) => {
    const { prisma } = req.app.locals;
    
    const employeeId = req.session?.employeeId || req.employee?.id || req.employeeId;
    
    if (!employeeId) {
      return res.status(401).json({ 
        error: 'Authentication required',
        message: 'Employee must be logged in to access this resource'
      });
    }
    
    try {
      const employee = await prisma.employee.findUnique({
        where: { id: employeeId },
        include: { 
          user: true,
          restaurant: true
        }
      });
      
      if (!employee) {
        return res.status(403).json({ 
          error: 'Access denied',
          message: 'Employee not found'
        });
      }
      
      if (!employee.isActive) {
        return res.status(403).json({ 
          error: 'Access denied',
          message: 'Employee account has been deactivated'
        });
      }
      
      req.employee = employee;
      next();
      
    } catch (error) {
      console.error('Error authenticating employee:', error);
      return res.status(500).json({ 
        error: 'Internal server error',
        message: 'Failed to authenticate employee'
      });
    }
  };
}

/**
 * Middleware to require ADMIN role
 * Shorthand for routes that only admins should access
 * 
 * @returns {Function} Express middleware function
 */
function requireAdmin() {
  return async (req, res, next) => {
    const { prisma } = req.app.locals;
    
    const employeeId = req.session?.employeeId || req.employee?.id || req.employeeId;
    
    if (!employeeId) {
      return res.status(401).json({ 
        error: 'Authentication required',
        message: 'Employee must be logged in to access this resource'
      });
    }
    
    try {
      const employee = await prisma.employee.findUnique({
        where: { id: employeeId },
        include: { 
          user: true,
          restaurant: true
        }
      });
      
      if (!employee) {
        return res.status(403).json({ 
          error: 'Access denied',
          message: 'Employee not found'
        });
      }
      
      if (!employee.isActive) {
        return res.status(403).json({ 
          error: 'Access denied',
          message: 'Employee account has been deactivated'
        });
      }
      
      if (employee.role !== 'ADMIN') {
        return res.status(403).json({ 
          error: 'Access denied',
          message: 'This action requires ADMIN role',
          userRole: employee.role
        });
      }
      
      req.employee = employee;
      next();
      
    } catch (error) {
      console.error('Error checking admin access:', error);
      return res.status(500).json({ 
        error: 'Internal server error',
        message: 'Failed to verify admin access'
      });
    }
  };
}

module.exports = {
  requirePermission,
  requireEmployee,
  requireAdmin
};
