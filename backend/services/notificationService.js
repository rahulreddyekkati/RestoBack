/**
 * Notification Service - Email and SMS notifications
 * Handles order receipts, refund notifications, and order status alerts
 */

const nodemailer = require('nodemailer');
const twilio = require('twilio');

class NotificationService {
  constructor() {
    // Initialize email transporter
    this.emailTransporter = null;
    if (process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS) {
      this.emailTransporter = nodemailer.createTransport({
        host: process.env.SMTP_HOST,
        port: parseInt(process.env.SMTP_PORT || '587'),
        secure: process.env.SMTP_SECURE === 'true',
        auth: {
          user: process.env.SMTP_USER,
          pass: process.env.SMTP_PASS
        }
      });
      console.log('✅ Email service initialized');
    } else {
      console.log('⚠️  Email not configured - notifications will be logged only');
    }

    // Initialize Twilio SMS
    this.twilioClient = null;
    if (process.env.TWILIO_ACCOUNT_SID && process.env.TWILIO_AUTH_TOKEN) {
      this.twilioClient = twilio(
        process.env.TWILIO_ACCOUNT_SID,
        process.env.TWILIO_AUTH_TOKEN
      );
      console.log('✅ SMS service initialized');
    } else {
      console.log('⚠️  SMS not configured - notifications will be logged only');
    }

    this.twilioPhoneNumber = process.env.TWILIO_PHONE_NUMBER;
    this.fromEmail = process.env.SMTP_FROM_EMAIL || 'noreply@restaurant.com';
  }

  /**
   * Send payment receipt via email
   */
  async sendPaymentReceipt(receiptData) {
    const {
      customerEmail,
      customerPhone,
      restaurantName,
      tableNumber,
      orders,
      totalAmount,
      currency,
      paymentMethod,
      sessionId,
      timestamp
    } = receiptData;

    if (!customerEmail && !customerPhone) {
      console.log('⚠️  No customer contact info - skipping receipt');
      return { success: false, reason: 'No contact info' };
    }

    // Generate receipt HTML
    const receiptHtml = this.generateReceiptHtml(receiptData);

    // Send email if configured and email provided
    if (this.emailTransporter && customerEmail) {
      try {
        await this.emailTransporter.sendMail({
          from: this.fromEmail,
          to: customerEmail,
          subject: `Payment Receipt - ${restaurantName}`,
          html: receiptHtml
        });
        console.log(`✅ Receipt email sent to ${customerEmail}`);
      } catch (error) {
        console.error('Error sending receipt email:', error);
      }
    } else {
      console.log(`📧 [MOCK] Receipt email to ${customerEmail || 'N/A'}`);
      console.log(`   Restaurant: ${restaurantName}`);
      console.log(`   Table: ${tableNumber}`);
      console.log(`   Amount: ${currency} ${totalAmount}`);
    }

    return { success: true };
  }

  /**
   * Send SMS alert when order is ready
   */
  async sendOrderReadySMS(smsData) {
    const {
      customerPhone,
      restaurantName,
      tableNumber,
      orderNumber
    } = smsData;

    if (!customerPhone) {
      console.log('⚠️  No phone number - skipping SMS');
      return { success: false, reason: 'No phone number' };
    }

    const message = `🍽️ Your order #${orderNumber} at ${restaurantName} is ready! Please collect from Table ${tableNumber}. Thank you!`;

    if (this.twilioClient && this.twilioPhoneNumber) {
      try {
        const result = await this.twilioClient.messages.create({
          body: message,
          from: this.twilioPhoneNumber,
          to: customerPhone
        });
        console.log(`✅ SMS sent to ${customerPhone}: ${result.sid}`);
        return { success: true, sid: result.sid };
      } catch (error) {
        console.error('Error sending SMS:', error);
        return { success: false, error: error.message };
      }
    } else {
      console.log(`📱 [MOCK] SMS to ${customerPhone}:`);
      console.log(`   ${message}`);
      return { success: true, mock: true };
    }
  }

  /**
   * Send refund notification email
   */
  async sendRefundNotification(refundData) {
    const {
      customerEmail,
      restaurantName,
      amount,
      currency,
      reason,
      refundId,
      timestamp
    } = refundData;

    if (!customerEmail) {
      console.log('⚠️  No email - skipping refund notification');
      return { success: false, reason: 'No email' };
    }

    const refundHtml = this.generateRefundHtml(refundData);

    if (this.emailTransporter) {
      try {
        await this.emailTransporter.sendMail({
          from: this.fromEmail,
          to: customerEmail,
          subject: `Refund Processed - ${restaurantName}`,
          html: refundHtml
        });
        console.log(`✅ Refund notification sent to ${customerEmail}`);
        return { success: true };
      } catch (error) {
        console.error('Error sending refund email:', error);
        return { success: false, error: error.message };
      }
    } else {
      console.log(`📧 [MOCK] Refund email to ${customerEmail}`);
      console.log(`   Amount: ${currency} ${amount}`);
      console.log(`   Reason: ${reason}`);
      return { success: true, mock: true };
    }
  }

  /**
   * Generate receipt HTML
   */
  generateReceiptHtml(data) {
    const {
      restaurantName,
      tableNumber,
      orders,
      totalAmount,
      currency,
      paymentMethod,
      sessionId,
      timestamp
    } = data;

    const orderItems = orders.map(order => 
      order.items.map(item => `
        <tr>
          <td style="padding: 8px; border-bottom: 1px solid #eee;">${item.nameSnapshot}</td>
          <td style="padding: 8px; border-bottom: 1px solid #eee; text-align: center;">${item.quantity}</td>
          <td style="padding: 8px; border-bottom: 1px solid #eee; text-align: right;">${currency} ${(item.priceSnapshot * item.quantity).toFixed(2)}</td>
        </tr>
      `).join('')
    ).join('');

    return `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="utf-8">
        <title>Payment Receipt</title>
      </head>
      <body style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
        <div style="background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); color: white; padding: 30px; border-radius: 10px 10px 0 0; text-align: center;">
          <h1 style="margin: 0; font-size: 28px;">🍽️ ${restaurantName}</h1>
          <p style="margin: 10px 0 0 0; opacity: 0.9;">Payment Receipt</p>
        </div>
        
        <div style="background: white; padding: 30px; border: 1px solid #eee; border-top: none; border-radius: 0 0 10px 10px;">
          <div style="margin-bottom: 20px; padding-bottom: 20px; border-bottom: 2px solid #eee;">
            <p style="margin: 5px 0; color: #666;"><strong>Table:</strong> ${tableNumber}</p>
            <p style="margin: 5px 0; color: #666;"><strong>Date:</strong> ${new Date(timestamp).toLocaleString()}</p>
            <p style="margin: 5px 0; color: #666;"><strong>Payment Method:</strong> ${paymentMethod}</p>
            <p style="margin: 5px 0; color: #666; font-size: 12px;"><strong>Session ID:</strong> ${sessionId}</p>
          </div>

          <h2 style="color: #333; font-size: 18px; margin-bottom: 15px;">Order Details</h2>
          <table style="width: 100%; border-collapse: collapse;">
            <thead>
              <tr style="background: #f8f9fa;">
                <th style="padding: 10px; text-align: left; border-bottom: 2px solid #dee2e6;">Item</th>
                <th style="padding: 10px; text-align: center; border-bottom: 2px solid #dee2e6;">Qty</th>
                <th style="padding: 10px; text-align: right; border-bottom: 2px solid #dee2e6;">Amount</th>
              </tr>
            </thead>
            <tbody>
              ${orderItems}
            </tbody>
          </table>

          <div style="margin-top: 20px; padding-top: 20px; border-top: 2px solid #eee; text-align: right;">
            <p style="font-size: 24px; color: #667eea; margin: 0;"><strong>Total: ${currency} ${totalAmount.toFixed(2)}</strong></p>
          </div>

          <div style="margin-top: 30px; padding: 20px; background: #f8f9fa; border-radius: 8px; text-align: center;">
            <p style="margin: 0; color: #666;">Thank you for dining with us! 🙏</p>
            <p style="margin: 10px 0 0 0; color: #999; font-size: 14px;">We hope to see you again soon!</p>
          </div>
        </div>

        <div style="margin-top: 20px; text-align: center; color: #999; font-size: 12px;">
          <p>This is an automated receipt. Please do not reply to this email.</p>
        </div>
      </body>
      </html>
    `;
  }

  /**
   * Generate refund notification HTML
   */
  generateRefundHtml(data) {
    const {
      restaurantName,
      amount,
      currency,
      reason,
      refundId,
      timestamp
    } = data;

    return `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="utf-8">
        <title>Refund Processed</title>
      </head>
      <body style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
        <div style="background: linear-gradient(135deg, #f093fb 0%, #f5576c 100%); color: white; padding: 30px; border-radius: 10px 10px 0 0; text-align: center;">
          <h1 style="margin: 0; font-size: 28px;">💰 Refund Processed</h1>
          <p style="margin: 10px 0 0 0; opacity: 0.9;">${restaurantName}</p>
        </div>
        
        <div style="background: white; padding: 30px; border: 1px solid #eee; border-top: none; border-radius: 0 0 10px 10px;">
          <div style="background: #fff3cd; border-left: 4px solid #ffc107; padding: 15px; margin-bottom: 20px; border-radius: 4px;">
            <p style="margin: 0; color: #856404;"><strong>⚠️ A refund has been processed for your recent order.</strong></p>
          </div>

          <div style="margin-bottom: 20px;">
            <p style="margin: 10px 0; color: #666;"><strong>Refund Amount:</strong> <span style="font-size: 24px; color: #f5576c;">${currency} ${amount.toFixed(2)}</span></p>
            <p style="margin: 10px 0; color: #666;"><strong>Reason:</strong> ${reason}</p>
            <p style="margin: 10px 0; color: #666;"><strong>Date:</strong> ${new Date(timestamp).toLocaleString()}</p>
            <p style="margin: 10px 0; color: #999; font-size: 12px;"><strong>Refund ID:</strong> ${refundId}</p>
          </div>

          <div style="background: #e7f3ff; border-left: 4px solid #2196F3; padding: 15px; margin: 20px 0; border-radius: 4px;">
            <p style="margin: 0; color: #0c5460;"><strong>ℹ️ Processing Time:</strong></p>
            <p style="margin: 10px 0 0 0; color: #0c5460; font-size: 14px;">
              The refund will appear in your account within 5-7 business days, depending on your bank or payment provider.
            </p>
          </div>

          <div style="margin-top: 30px; padding: 20px; background: #f8f9fa; border-radius: 8px; text-align: center;">
            <p style="margin: 0; color: #666;">We apologize for any inconvenience.</p>
            <p style="margin: 10px 0 0 0; color: #999; font-size: 14px;">If you have any questions, please contact us.</p>
          </div>
        </div>

        <div style="margin-top: 20px; text-align: center; color: #999; font-size: 12px;">
          <p>This is an automated notification. Please do not reply to this email.</p>
        </div>
      </body>
      </html>
    `;
  }

  /**
   * Check if email service is configured
   */
  isEmailConfigured() {
    return !!this.emailTransporter;
  }

  /**
   * Check if SMS service is configured
   */
  isSMSConfigured() {
    return !!this.twilioClient;
  }
}

module.exports = new NotificationService();
