import nodemailer from 'nodemailer';

const escapeHtml = (value) =>
  String(value ?? "").replace(/[&<>"']/g, (character) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
  })[character]);

class EmailService {
  constructor() {
    this.transporter = null;
  }

  getSender() {
    return process.env.EMAIL_FROM || `"SlackIt" <${process.env.EMAIL_USER}>`;
  }

  getTransporter() {
    this.ensureEmailConfig();

    if (this.transporter) {
      return this.transporter;
    }

    this.transporter = nodemailer.createTransport({
      host: process.env.EMAIL_HOST,
      port: parseInt(process.env.EMAIL_PORT),
      secure: false,
      auth: {
        user: process.env.EMAIL_USER,
        pass: process.env.EMAIL_PASS
      }
    });

    return this.transporter;
  }

  ensureEmailConfig() {
    const missing = ['EMAIL_HOST', 'EMAIL_PORT', 'EMAIL_USER', 'EMAIL_PASS']
      .filter((key) => !process.env[key]);

    if (missing.length) {
      throw new Error(`Missing email configuration: ${missing.join(', ')}`);
    }
  }

  async sendHtmlEmail({ to, subject, heading, name, body, warning }) {
    if (!to) {
      throw new Error(`Cannot send "${subject}": recipient email is missing`);
    }

    this.ensureEmailConfig();

    const html = `
      <div style="font-family:Arial,sans-serif;max-width:600px;margin:auto;background:#f8f8f8;padding:20px;">
        <div style="background:white;padding:30px;border-radius:10px;">
          <h2 style="color:#ff875a;text-align:center;">${heading}</h2>
          <p>Hello <strong>${name || 'there'}</strong>,</p>
          ${body}
          ${warning ? `<p style="color:#c62828;font-weight:bold;">${warning}</p>` : ''}
          <hr>
          <p style="font-size:12px;color:#999;text-align:center;">
            SlackIt - ${new Date().getFullYear()}
          </p>
        </div>
      </div>
    `;

    const info = await this.getTransporter().sendMail({
      from: this.getSender(),
      to,
      subject,
      html,
    });

    console.log(`${subject} email sent:`, info.messageId);
    return info;
  }

  async sendOTP(email, otp, name) {
    const html = `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; background: #f9f9f9;">
        <div style="background: white; padding: 30px; border-radius: 10px; box-shadow: 0 2px 10px rgba(0,0,0,0.1);">
          <h2 style="color: #ff875a; text-align: center; margin-bottom: 20px;">Password Reset OTP</h2>
          <p style="color: #333; font-size: 16px;">Hello ${name},</p>
          <p style="color: #555; font-size: 15px;">You requested to reset your password. Use the OTP below to verify your identity:</p>
          <div style="text-align: center; margin: 30px 0;">
            <div style="display: inline-block; background: #f0f0f0; padding: 15px 30px; border-radius: 8px; font-size: 32px; font-weight: bold; letter-spacing: 5px; color: #ff875a;">
              ${otp}
            </div>
          </div>
          <p style="color: #777; font-size: 14px;">This OTP is valid for 10 minutes.</p>
          <p style="color: #777; font-size: 14px;">If you didn't request this, please ignore this email.</p>
          <hr style="border: none; border-top: 1px solid #eee; margin: 20px 0;" />
          <p style="text-align: center; color: #999; font-size: 12px;">© ${new Date().getFullYear()} SlackIt. All rights reserved.</p>
        </div>
      </div>
    `;

    this.ensureEmailConfig();
    await this.getTransporter().sendMail({
      from: this.getSender(),
      to: email,
      subject: 'Password Reset OTP',
      html
    });
  }

  async sendWelcomeEmail(email, name) {
    const html = `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; background: #f9f9f9;">
        <div style="background: white; padding: 30px; border-radius: 10px; box-shadow: 0 2px 10px rgba(0,0,0,0.1);">
          <h2 style="color: #ff875a; text-align: center; margin-bottom: 20px;">Welcome to SlackIt!</h2>
          <p style="color: #333; font-size: 16px;">Hello ${name},</p>
          <p style="color: #555; font-size: 15px;">Thank you for registering with SlackIt. We're excited to have you on board!</p>
          <p style="color: #555; font-size: 15px;">Start exploring our courses and begin your learning journey today.</p>
          <div style="text-align: center; margin: 30px 0;">
            <a href="${process.env.FRONTEND_URL}" style="background: #ff875a; color: white; padding: 12px 30px; border-radius: 25px; text-decoration: none; font-weight: bold;">
              Get Started
            </a>
          </div>
          <hr style="border: none; border-top: 1px solid #eee; margin: 20px 0;" />
          <p style="text-align: center; color: #999; font-size: 12px;">© ${new Date().getFullYear()} SlackIt. All rights reserved.</p>
        </div>
      </div>
    `;

    this.ensureEmailConfig();
    await this.getTransporter().sendMail({
      from: this.getSender(),
      to: email,
      subject: 'Welcome to SlackIt!',
      html
    });
  }

//   async sendPasswordChangedEmail(email, name) {
//   const html = `
//     <div style="font-family: Arial, sans-serif; max-width:600px; margin:auto; padding:20px; background:#f9f9f9;">
//       <div style="background:#fff; padding:30px; border-radius:10px;">
//         <h2 style="color:#ff875a;">Password Changed Successfully</h2>

//         <p>Hello ${name},</p>

//         <p>Your SlackIt account password has been changed successfully.</p>

//         <p>If you made this change, no further action is required.</p>

//         <p style="color:red;">
//           If you did NOT change your password, please reset your password immediately and contact support.
//         </p>

//         <hr>

//         <p style="font-size:12px;color:#999;">
//           © ${new Date().getFullYear()} SlackIt
//         </p>
//       </div>
//     </div>
//   `;

//   await this.transporter.sendMail({
//     from: `"SlackIt" <${process.env.EMAIL_USER}>`,
//     to: email,
//     subject: "Your SlackIt password has been changed",
//     html,
//   });
// }

async sendPasswordChangedEmail(email, name) {
  if (!email) {
    throw new Error("Cannot send password changed email: recipient email is missing");
  }

  this.ensureEmailConfig();

  const html = `
  <div style="font-family:Arial,sans-serif;max-width:600px;margin:auto;background:#f8f8f8;padding:20px;">
    <div style="background:white;padding:30px;border-radius:10px;">
      <h2 style="color:#ff875a;text-align:center;">
        Password Changed Successfully
      </h2>

      <p>Hello <strong>${name}</strong>,</p>

      <p>
        Your SlackIt account password has been changed successfully.
      </p>

      <p>
        If you made this change, you can safely ignore this email.
      </p>

      <p style="color:red;font-weight:bold;">
        If you did NOT change your password,
        please reset your password immediately.
      </p>

      <hr>

      <p style="font-size:12px;color:#999;text-align:center;">
        © ${new Date().getFullYear()} SlackIt
      </p>
    </div>
  </div>
  `;

  const info = await this.getTransporter().sendMail({
    from: this.getSender(),
    to: email,
    subject: "Password Changed Successfully",
    html,
  });

  console.log("Password changed email sent:", info.messageId);
  return info;
}

async sendEmailChangeOTP(email, otp, name) {
  return this.sendHtmlEmail({
    to: email,
    name,
    subject: 'Verify your new SlackIt email address',
    heading: 'Verify Your New Email',
    body: `
      <p>Use the code below to confirm this email address for your SlackIt account:</p>
      <p style="text-align:center;font-size:30px;font-weight:bold;letter-spacing:6px;color:#ff875a;">${otp}</p>
      <p>This code expires in 10 minutes. Your account email will not change until you enter this code.</p>
    `,
    warning: 'If you did not request this change, you can safely ignore this email.'
  });
}

async sendEmailChangedEmail(email, name) {
  return this.sendHtmlEmail({
    to: email,
    name,
    subject: 'Your SlackIt email address was changed',
    heading: 'Email Address Updated',
    body: `
      <p>Your SlackIt account email address was updated successfully.</p>
      <p>If you made this change, no further action is required.</p>
    `,
    warning: 'If you did not make this change, contact support immediately.'
  });
}

async sendAdminInvitationEmail(email, role, token) {
  const frontendUrl = process.env.FRONTEND_URL;
  if (!frontendUrl) {
    throw new Error("FRONTEND_URL is required to send administrator invitations.");
  }
  const invitationUrl = `${frontendUrl.replace(/\/$/, "")}/admin/invitation/accept?token=${encodeURIComponent(token)}`;
  return this.sendHtmlEmail({
    to: email,
    name: "there",
    subject: "Invitation to join SlackIt Administration",
    heading: "Administrator Invitation",
    body: `
      <p>You have been invited to join the SlackIt Administration Portal as a <strong>${role === "SUPER_ADMIN" ? "Superadmin" : "Admin"}</strong>.</p>
      <p>Use the secure link below to complete your account setup and choose your password.</p>
      <p style="text-align:center;margin:28px 0;">
        <a href="${invitationUrl}" style="background:#ff875a;color:white;padding:12px 24px;border-radius:8px;text-decoration:none;font-weight:bold;">Accept invitation</a>
      </p>
      <p>This link expires in 48 hours and can only be used once.</p>
    `,
    warning: "If you were not expecting this invitation, you can ignore this email.",
  });
}

async sendAdminAccountCreatedEmail(email, name) {
  const loginUrl = `${(process.env.FRONTEND_URL || "").replace(/\/$/, "")}/admin/login`;
  return this.sendHtmlEmail({
    to: email,
    name: escapeHtml(name),
    subject: "Your SlackIt administrator account",
    heading: "Administrator Account Created",
    body: `
      <p>A SlackIt administrator account has been created for you.</p>
      <p>Sign in using the temporary password shared with you by your Superadmin. You will be required to set a new password before accessing the portal.</p>
      ${loginUrl ? `<p style="text-align:center;margin:28px 0;"><a href="${loginUrl}" style="background:#ff875a;color:white;padding:12px 24px;border-radius:8px;text-decoration:none;font-weight:bold;">Open Admin Login</a></p>` : ""}
    `,
    warning: "If you did not expect this account, contact your SlackIt Superadmin.",
  });
}

async sendProfileUpdatedEmail(email, name) {
  return this.sendHtmlEmail({
    to: email,
    name,
    subject: "Your SlackIt profile was updated",
    heading: "Profile Updated",
    body: `
      <p>Your SlackIt profile information was updated successfully.</p>
      <p>If you made this change, no further action is required.</p>
    `,
    warning: "If you did not update your profile, please change your password immediately."
  });
}

async sendAccountDeactivatedEmail(email, name) {
  return this.sendHtmlEmail({
    to: email,
    name,
    subject: "Your SlackIt account was deactivated",
    heading: "Account Deactivated",
    body: `
      <p>Your SlackIt account has been deactivated.</p>
      <p>You will not be able to access protected SlackIt features until the account is reactivated.</p>
    `,
    warning: "If you did not request this, contact support immediately."
  });
}

async sendAccountReactivatedEmail(email, name) {
  return this.sendHtmlEmail({
    to: email,
    name,
    subject: "Your SlackIt account was reactivated",
    heading: "Account Reactivated",
    body: `
      <p>Your SlackIt account has been reactivated successfully.</p>
      <p>You can now sign in and continue using SlackIt.</p>
    `
  });
}

async sendAccountDeletedEmail(email, name) {
  return this.sendHtmlEmail({
    to: email,
    name,
    subject: "Your SlackIt account was deleted",
    heading: "Account Deleted",
    body: `
      <p>Your SlackIt account has been permanently deleted.</p>
      <p>This action removes your account access and cannot be undone from the app.</p>
    `,
    warning: "If you did not request deletion, contact support immediately."
  });
}

async sendNewBrowserLoginEmail(email, name, metadata = {}) {
  return this.sendHtmlEmail({
    to: email,
    name,
    subject: "New browser sign-in to SlackIt",
    heading: "New Browser Login",
    body: `
      <p>We noticed a sign-in from a browser or device we have not seen before.</p>
      <p><strong>IP:</strong> ${metadata.ip || 'Unknown'}</p>
      <p><strong>Browser:</strong> ${metadata.userAgent || 'Unknown'}</p>
      <p><strong>Time:</strong> ${new Date().toLocaleString()}</p>
    `,
    warning: "If this was not you, change your password immediately."
  });
}

async sendUnusualActivityEmail(email, name, details = {}) {
  return this.sendHtmlEmail({
    to: email,
    name,
    subject: "Unusual activity detected on SlackIt",
    heading: "Unusual Activity",
    body: `
      <p>We detected unusual activity on your SlackIt account.</p>
      <p><strong>Activity:</strong> ${details.activity || 'Security-sensitive account activity'}</p>
      <p><strong>IP:</strong> ${details.ip || 'Unknown'}</p>
      <p><strong>Time:</strong> ${new Date().toLocaleString()}</p>
    `,
    warning: "If this was not you, secure your account immediately."
  });
}

async sendFailedLoginAlertEmail(email, name, metadata = {}) {
  return this.sendHtmlEmail({
    to: email,
    name,
    subject: "Failed login attempt on SlackIt",
    heading: "Failed Login Attempt",
    body: `
      <p>Someone attempted to sign in to your SlackIt account with an incorrect password.</p>
      <p><strong>IP:</strong> ${metadata.ip || 'Unknown'}</p>
      <p><strong>Browser:</strong> ${metadata.userAgent || 'Unknown'}</p>
      <p><strong>Time:</strong> ${new Date().toLocaleString()}</p>
    `,
    warning: "If this was not you, consider changing your password."
  });
}

async sendMultipleFailedLoginAttemptsEmail(email, name, metadata = {}) {
  return this.sendHtmlEmail({
    to: email,
    name,
    subject: "Multiple failed login attempts on SlackIt",
    heading: "Multiple Failed Login Attempts",
    body: `
      <p>There have been multiple failed login attempts on your SlackIt account.</p>
      <p><strong>Attempts:</strong> ${metadata.attempts || 'Multiple'}</p>
      <p><strong>IP:</strong> ${metadata.ip || 'Unknown'}</p>
      <p><strong>Browser:</strong> ${metadata.userAgent || 'Unknown'}</p>
      <p><strong>Time:</strong> ${new Date().toLocaleString()}</p>
    `,
    warning: "Please reset your password if you do not recognize this activity."
  });
}
}

export default new EmailService();
