const nodemailer = require('nodemailer');

const transporter = nodemailer.createTransport({
  host: process.env.EMAIL_HOST,
  port: process.env.EMAIL_PORT,
  secure: false,
  auth: {
    user: process.env.EMAIL_USER,
    pass: process.env.EMAIL_PASSWORD,
  },
});

const sendEmail = async (to, subject, htmlContent) => {
  try {
    const mailOptions = {
      from: `"Smart IP Tracker" <${process.env.EMAIL_USER}>`,
      to,
      subject,
      html: htmlContent,
    };

    const info = await transporter.sendMail(mailOptions);
    console.log('Email sent:', info.messageId);
    return { success: true, messageId: info.messageId };
  } catch (error) {
    console.error('Error sending email:', error);
    return { success: false, error: error.message };
  }
};

const sendAlertEmail = async (to, alertType, details) => {
  const templates = {
    conflict: {
      subject: '⚠️ IP Conflict Detected',
      html: `
        <h2 style="color: #dc2626;">IP Address Conflict Detected</h2>
        <p>An IP conflict has been detected in your network:</p>
        <ul>
          <li><strong>IP Address:</strong> ${details.ip}</li>
          <li><strong>Devices:</strong> ${details.devices}</li>
          <li><strong>Time:</strong> ${new Date().toLocaleString()}</li>
        </ul>
        <p>Please investigate and resolve this conflict immediately.</p>
      `
    },
    new_device: {
      subject: '🆕 New Device Detected',
      html: `
        <h2 style="color: #059669;">New Device Detected on Network</h2>
        <p>A new device has been discovered:</p>
        <ul>
          <li><strong>IP Address:</strong> ${details.ip}</li>
          <li><strong>MAC Address:</strong> ${details.mac}</li>
          <li><strong>Time:</strong> ${new Date().toLocaleString()}</li>
        </ul>
      `
    },
    reservation_expiry: {
      subject: '⏰ IP Reservation Expiring Soon',
      html: `
        <h2 style="color: #ea580c;">IP Reservation Expiring</h2>
        <p>The following IP reservation will expire soon:</p>
        <ul>
          <li><strong>IP Address:</strong> ${details.ip}</li>
          <li><strong>Reserved For:</strong> ${details.reservedFor}</li>
          <li><strong>Expiry Date:</strong> ${details.expiryDate}</li>
        </ul>
        <p>Please renew if necessary.</p>
      `
    }
  };

  const template = templates[alertType] || {
    subject: 'Smart IP Tracker Alert',
    html: `<p>${details.message}</p>`
  };

  return await sendEmail(to, template.subject, template.html);
};

module.exports = {
  sendEmail,
  sendAlertEmail
};
