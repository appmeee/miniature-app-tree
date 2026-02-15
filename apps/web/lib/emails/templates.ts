// Email templates for AppMeee
// All templates use table-based layout for maximum email client compatibility

const baseStyles = {
  body: 'margin: 0; padding: 0; background-color: #f8fafa; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;',
  heading: "margin: 0; font-size: 32px; font-weight: 600; color: #0f172a;",
  text: "margin: 0; font-size: 16px; line-height: 1.6; color: #64748b;",
  smallText: "margin: 0; font-size: 13px; color: #94a3b8; line-height: 1.6;",
  button:
    "display: inline-block; padding: 14px 28px; font-size: 15px; font-weight: 600; color: #ffffff; text-decoration: none; background-color: #3B6F54; border-radius: 8px;",
};

function emailWrapper(content: string): string {
  return `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
</head>
<body style="${baseStyles.body}">
  <table width="100%" cellspacing="0" cellpadding="0" border="0" style="background-color: #f8fafa;">
    <tbody>
      <tr>
        <td align="center" valign="top" style="padding: 60px 20px;">
          <table width="480" cellspacing="0" cellpadding="0" border="0" style="width: 480px;">
            <tbody>
              <tr>
                <td align="center" style="padding-bottom: 40px;">
                  <img src="https://appmeee.com/apple-icon.png" alt="AppMeee" width="56" height="56" style="display: block; border-radius: 14px;">
                </td>
              </tr>
              ${content}
            </tbody>
          </table>
        </td>
      </tr>
    </tbody>
  </table>
</body>
</html>
`;
}

// ============================================
// WAITLIST CONFIRMATION
// ============================================
export function waitlistConfirmationEmail(position?: number): string {
  const isFirst = position === 1;
  const positionText = position
    ? isFirst
      ? `<p style="margin: 0 0 8px 0; font-size: 48px; font-weight: 700; color: #3B6F54;">🏆 #1</p>
         <p style="${baseStyles.text}">You're our very first sign-up! You'll be the first to know when we launch.</p>`
      : `<p style="margin: 0 0 8px 0; font-size: 36px; font-weight: 700; color: #3B6F54;">#${position}</p>
         <p style="${baseStyles.text}">You're number ${position} on the waitlist!</p>`
    : "";

  return emailWrapper(`
    <tr>
      <td align="center" style="padding-bottom: 16px;">
        <h1 style="${baseStyles.heading}">You're on the list!</h1>
      </td>
    </tr>
    ${
      position
        ? `
    <tr>
      <td align="center" style="padding-bottom: 24px;">
        <table cellspacing="0" cellpadding="0" border="0">
          <tr>
            <td align="center" style="background-color: #F0F5F2; border: 2px solid #4A8968; border-radius: 12px; padding: 24px 48px;">
              ${positionText}
            </td>
          </tr>
        </table>
      </td>
    </tr>
    `
        : ""
    }
    <tr>
      <td align="center" style="padding-bottom: 40px;">
        <p style="${baseStyles.text}">Thanks for joining the AppMeee waitlist.<br>We'll notify you as soon as we're ready to launch.</p>
      </td>
    </tr>
    <tr>
      <td align="center" style="padding-bottom: 60px;">
        <a href="https://appmeee.com" style="${baseStyles.button}">Visit AppMeee</a>
      </td>
    </tr>
    <tr>
      <td align="center">
        <p style="${baseStyles.smallText}">© 2025 AppMeee. All rights reserved.<br>You're receiving this because you joined our waitlist.</p>
      </td>
    </tr>
  `);
}

// ============================================
// WAITLIST INVITE (Onboarding)
// ============================================
export function waitlistInviteEmail(name?: string): string {
  return emailWrapper(`
    <tr>
      <td align="center" style="padding-bottom: 16px;">
        <h1 style="${baseStyles.heading}">You're invited! 🎉</h1>
      </td>
    </tr>
    <tr>
      <td align="center" style="padding-bottom: 32px;">
        <p style="${baseStyles.text}">${name ? `Hi ${name},<br><br>` : ""}Great news! You've been selected to download<br><strong style="color: #0f172a;">AppMeee for Mac</strong>.</p>
      </td>
    </tr>
    <tr>
      <td align="center" style="padding-bottom: 32px;">
        <a href="https://appmeee.com/download" style="${baseStyles.button}">Download Now</a>
      </td>
    </tr>
    <tr>
      <td align="center" style="padding-bottom: 16px;">
        <p style="margin: 0; font-size: 11px; font-weight: 600; color: #94a3b8; text-transform: uppercase; letter-spacing: 1.5px;">Getting started</p>
      </td>
    </tr>
    <tr>
      <td align="center" style="padding-bottom: 12px;">
        <table width="100%" cellspacing="0" cellpadding="0" border="0" style="background-color: #F0F5F2; border-radius: 8px;">
          <tr>
            <td width="40" align="center" style="padding: 12px 0 12px 16px; color: #3B6F54; font-weight: 700;">1.</td>
            <td style="padding: 12px 16px 12px 8px; font-size: 15px; color: #374151;">Download and install AppMeee for Mac</td>
          </tr>
        </table>
      </td>
    </tr>
    <tr>
      <td align="center" style="padding-bottom: 12px;">
        <table width="100%" cellspacing="0" cellpadding="0" border="0" style="background-color: #F0F5F2; border-radius: 8px;">
          <tr>
            <td width="40" align="center" style="padding: 12px 0 12px 16px; color: #3B6F54; font-weight: 700;">2.</td>
            <td style="padding: 12px 16px 12px 8px; font-size: 15px; color: #374151;">Connect your messaging platforms (iMessage, Discord, Slack)</td>
          </tr>
        </table>
      </td>
    </tr>
    <tr>
      <td align="center" style="padding-bottom: 40px;">
        <table width="100%" cellspacing="0" cellpadding="0" border="0" style="background-color: #F0F5F2; border-radius: 8px;">
          <tr>
            <td width="40" align="center" style="padding: 12px 0 12px 16px; color: #3B6F54; font-weight: 700;">3.</td>
            <td style="padding: 12px 16px 12px 8px; font-size: 15px; color: #374151;">Enjoy all your messages in one unified inbox!</td>
          </tr>
        </table>
      </td>
    </tr>
    <tr>
      <td align="center">
        <p style="${baseStyles.smallText}">© 2025 AppMeee. All rights reserved.<br>Questions? Just reply to this email.</p>
      </td>
    </tr>
  `);
}

// ============================================
// EMAIL VERIFICATION
// ============================================
export function verifyEmailTemplate(code: string, verifyLink: string): string {
  return emailWrapper(`
    <tr>
      <td align="center" style="padding-bottom: 16px;">
        <h1 style="${baseStyles.heading}">Verify your email</h1>
      </td>
    </tr>
    <tr>
      <td align="center" style="padding-bottom: 32px;">
        <p style="${baseStyles.text}">Thanks for signing up! Use this code to verify your email.</p>
      </td>
    </tr>
    <tr>
      <td align="center" style="padding-bottom: 24px;">
        <table cellspacing="0" cellpadding="0" border="0">
          <tr>
            <td align="center" style="background-color: #f1f5f9; border: 2px dashed #cbd5e1; border-radius: 12px; padding: 24px 48px;">
              <p style="margin: 0 0 8px 0; font-size: 11px; font-weight: 600; color: #94a3b8; text-transform: uppercase; letter-spacing: 1.5px;">Your code</p>
              <p style="margin: 0; font-size: 36px; font-weight: 700; color: #3B6F54; letter-spacing: 8px; font-family: monospace;">${code}</p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
    <tr>
      <td align="center" style="padding-bottom: 24px;">
        <p style="margin: 0; font-size: 13px; color: #94a3b8;">or click the button below</p>
      </td>
    </tr>
    <tr>
      <td align="center" style="padding-bottom: 32px;">
        <a href="${verifyLink}" style="${baseStyles.button}">Verify Email</a>
      </td>
    </tr>
    <tr>
      <td align="center" style="padding-bottom: 40px;">
        <p style="margin: 0; font-size: 14px; color: #94a3b8;">This code expires in <strong style="color: #64748b;">24 hours</strong></p>
      </td>
    </tr>
    <tr>
      <td align="center">
        <p style="${baseStyles.smallText}">© 2025 AppMeee. All rights reserved.<br>Didn't sign up? Ignore this email.</p>
      </td>
    </tr>
  `);
}

// ============================================
// WELCOME (Account Created)
// ============================================
export function welcomeEmail(name?: string): string {
  return emailWrapper(`
    <tr>
      <td align="center" style="padding-bottom: 16px;">
        <h1 style="${baseStyles.heading}">Welcome to AppMeee!</h1>
      </td>
    </tr>
    <tr>
      <td align="center" style="padding-bottom: 40px;">
        <p style="${baseStyles.text}">${name ? `Hi ${name},<br><br>` : ""}Your account is ready. Start unifying all your<br>messages in one place.</p>
      </td>
    </tr>
    <tr>
      <td align="center" style="padding-bottom: 16px;">
        <p style="margin: 0; font-size: 11px; font-weight: 600; color: #94a3b8; text-transform: uppercase; letter-spacing: 1.5px;">Get started</p>
      </td>
    </tr>
    <tr>
      <td align="center" style="padding-bottom: 12px;">
        <table width="100%" cellspacing="0" cellpadding="0" border="0" style="background-color: #f8fafa; border-radius: 8px;">
          <tr>
            <td width="40" align="center" style="padding: 12px 0 12px 16px; color: #3B6F54; font-weight: 700;">1.</td>
            <td style="padding: 12px 16px 12px 8px; font-size: 15px; color: #374151;">Connect your first messaging platform</td>
          </tr>
        </table>
      </td>
    </tr>
    <tr>
      <td align="center" style="padding-bottom: 12px;">
        <table width="100%" cellspacing="0" cellpadding="0" border="0" style="background-color: #f8fafa; border-radius: 8px;">
          <tr>
            <td width="40" align="center" style="padding: 12px 0 12px 16px; color: #3B6F54; font-weight: 700;">2.</td>
            <td style="padding: 12px 16px 12px 8px; font-size: 15px; color: #374151;">Download the desktop app for iMessage</td>
          </tr>
        </table>
      </td>
    </tr>
    <tr>
      <td align="center" style="padding-bottom: 40px;">
        <table width="100%" cellspacing="0" cellpadding="0" border="0" style="background-color: #f8fafa; border-radius: 8px;">
          <tr>
            <td width="40" align="center" style="padding: 12px 0 12px 16px; color: #3B6F54; font-weight: 700;">3.</td>
            <td style="padding: 12px 16px 12px 8px; font-size: 15px; color: #374151;">Enable AI-powered smart replies</td>
          </tr>
        </table>
      </td>
    </tr>
    <tr>
      <td align="center" style="padding-bottom: 60px;">
        <a href="https://appmeee.com/inbox" style="${baseStyles.button}">Go to Inbox</a>
      </td>
    </tr>
    <tr>
      <td align="center">
        <p style="${baseStyles.smallText}">© 2025 AppMeee. All rights reserved.</p>
      </td>
    </tr>
  `);
}

// ============================================
// PASSWORD RESET
// ============================================
export function passwordResetEmail(resetLink: string): string {
  return emailWrapper(`
    <tr>
      <td align="center" style="padding-bottom: 16px;">
        <h1 style="${baseStyles.heading}">Reset your password</h1>
      </td>
    </tr>
    <tr>
      <td align="center" style="padding-bottom: 40px;">
        <p style="${baseStyles.text}">We received a request to reset your password.<br>Click below to choose a new one.</p>
      </td>
    </tr>
    <tr>
      <td align="center" style="padding-bottom: 32px;">
        <a href="${resetLink}" style="${baseStyles.button}">Reset Password</a>
      </td>
    </tr>
    <tr>
      <td align="center" style="padding-bottom: 40px;">
        <p style="margin: 0; font-size: 14px; color: #94a3b8;">This link expires in <strong style="color: #64748b;">1 hour</strong></p>
      </td>
    </tr>
    <tr>
      <td align="center" style="padding-bottom: 40px;">
        <table width="100%" cellspacing="0" cellpadding="0" border="0" style="background-color: #fef3c7; border-left: 4px solid #f59e0b; border-radius: 8px;">
          <tr>
            <td style="padding: 16px 20px; font-size: 14px; color: #92400e;">
              <strong>Didn't request this?</strong> You can safely ignore this email. Your password won't change.
            </td>
          </tr>
        </table>
      </td>
    </tr>
    <tr>
      <td align="center">
        <p style="${baseStyles.smallText}">© 2025 AppMeee. All rights reserved.</p>
      </td>
    </tr>
  `);
}

// ============================================
// PASSWORD CHANGED
// ============================================
export function passwordChangedEmail(): string {
  return emailWrapper(`
    <tr>
      <td align="center" style="padding-bottom: 16px;">
        <h1 style="${baseStyles.heading}">Password changed</h1>
      </td>
    </tr>
    <tr>
      <td align="center" style="padding-bottom: 40px;">
        <p style="${baseStyles.text}">Your password has been successfully updated.<br>You can now sign in with your new password.</p>
      </td>
    </tr>
    <tr>
      <td align="center" style="padding-bottom: 40px;">
        <table width="100%" cellspacing="0" cellpadding="0" border="0" style="background-color: #fef3c7; border-left: 4px solid #f59e0b; border-radius: 8px;">
          <tr>
            <td style="padding: 16px 20px; font-size: 14px; color: #92400e;">
              <strong>Wasn't you?</strong> Please <a href="https://appmeee.com/auth/reset-password" style="color: #92400e;">reset your password</a> immediately.
            </td>
          </tr>
        </table>
      </td>
    </tr>
    <tr>
      <td align="center" style="padding-bottom: 60px;">
        <a href="https://appmeee.com/inbox" style="${baseStyles.button}">Go to AppMeee</a>
      </td>
    </tr>
    <tr>
      <td align="center">
        <p style="${baseStyles.smallText}">© 2025 AppMeee. All rights reserved.<br>This is an automated security notification.</p>
      </td>
    </tr>
  `);
}

// ============================================
// TOS/PRIVACY POLICY UPDATE (Broadcast)
// ============================================
export function tosUpdateBroadcastEmail(effectiveDate: string): string {
  return emailWrapper(`
    <tr>
      <td align="center" style="padding-bottom: 16px;">
        <h1 style="${baseStyles.heading}">Important Policy Update</h1>
      </td>
    </tr>
    <tr>
      <td align="center" style="padding-bottom: 24px;">
        <p style="${baseStyles.text}">
          Hi {{{FIRST_NAME|there}}},
        </p>
      </td>
    </tr>
    <tr>
      <td align="center" style="padding-bottom: 24px;">
        <p style="${baseStyles.text}">
          We've updated our <strong>Terms of Service</strong> and <strong>Privacy Policy</strong> to better reflect how AppMeee handles your data.
        </p>
      </td>
    </tr>
    <tr>
      <td style="padding-bottom: 32px;">
        <table cellspacing="0" cellpadding="0" border="0" style="background-color: #ecfdf5; border-radius: 12px; padding: 24px; width: 100%;">
          <tr>
            <td style="padding: 16px;">
              <p style="margin: 0 0 12px 0; font-size: 15px; font-weight: 600; color: #065f46;">Key Changes:</p>
              <ul style="margin: 0; padding-left: 20px; font-size: 14px; color: #047857; line-height: 1.8;">
                <li>We do NOT store your message content or email bodies on our servers</li>
                <li>Messages are fetched in real-time and displayed locally on your device</li>
                <li>AI features only process content when you explicitly use them</li>
                <li>When you disconnect a service, OAuth tokens are immediately revoked</li>
              </ul>
            </td>
          </tr>
        </table>
      </td>
    </tr>
    <tr>
      <td align="center" style="padding-bottom: 24px;">
        <p style="${baseStyles.text}">
          These changes take effect on <strong>${effectiveDate}</strong>. By continuing to use AppMeee after this date, you agree to the updated terms.
        </p>
      </td>
    </tr>
    <tr>
      <td align="center" style="padding-bottom: 32px;">
        <table cellspacing="0" cellpadding="0" border="0">
          <tr>
            <td align="center" style="padding-right: 12px;">
              <a href="https://appmeee.com/terms" style="${baseStyles.button}">View Terms</a>
            </td>
            <td align="center">
              <a href="https://appmeee.com/privacy" style="display: inline-block; padding: 14px 28px; font-size: 15px; font-weight: 600; color: #3B6F54; text-decoration: none; background-color: #F0F5F2; border-radius: 8px; border: 1px solid #B6D5C4;">Privacy Policy</a>
            </td>
          </tr>
        </table>
      </td>
    </tr>
    <tr>
      <td align="center" style="padding-bottom: 16px;">
        <p style="${baseStyles.smallText}">
          Questions? Reply to this email or contact us at <a href="mailto:support@appmeee.com" style="color: #3B6F54;">support@appmeee.com</a>
        </p>
      </td>
    </tr>
    <tr>
      <td align="center">
        <p style="${baseStyles.smallText}">
          You're receiving this because you have an AppMeee account.<br>
          <a href="{{{RESEND_UNSUBSCRIBE_URL}}}" style="color: #94a3b8;">Unsubscribe from policy updates</a>
        </p>
      </td>
    </tr>
  `);
}

// ============================================
// CONTACT SALES (User confirmation)
// ============================================
export function contactSalesConfirmationEmail(name: string): string {
  return emailWrapper(`
    <tr>
      <td align="center" style="padding-bottom: 16px;">
        <h1 style="${baseStyles.heading}">We got your message!</h1>
      </td>
    </tr>
    <tr>
      <td align="center" style="padding-bottom: 40px;">
        <p style="${baseStyles.text}">Hi ${name},<br><br>Thanks for reaching out about AppMeee Enterprise. Our sales team will be in touch within 1 business day.</p>
      </td>
    </tr>
    <tr>
      <td align="center" style="padding-bottom: 40px;">
        <table width="100%" cellspacing="0" cellpadding="0" border="0" style="background-color: #F0F5F2; border-radius: 12px;">
          <tr>
            <td style="padding: 24px; text-align: center;">
              <p style="margin: 0 0 16px 0; font-size: 14px; font-weight: 600; color: #3B6F54;">In the meantime, you can:</p>
              <p style="${baseStyles.text}">• Start a free trial to explore AppMeee<br>• Check out our <a href="https://appmeee.com/pricing" style="color: #3B6F54;">pricing page</a> for plan details<br>• Reply to this email with any questions</p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
    <tr>
      <td align="center" style="padding-bottom: 60px;">
        <a href="https://appmeee.com/auth/signup" style="${baseStyles.button}">Start Free Trial</a>
      </td>
    </tr>
    <tr>
      <td align="center">
        <p style="${baseStyles.smallText}">© 2025 AppMeee. All rights reserved.</p>
      </td>
    </tr>
  `);
}

// ============================================
// CONTACT SALES (Admin notification)
// ============================================
export function contactSalesAdminEmail(data: {
  name: string;
  email: string;
  company?: string;
  teamSize?: string;
  message?: string;
  currentPlan?: string;
}): string {
  return emailWrapper(`
    <tr>
      <td align="center" style="padding-bottom: 16px;">
        <h1 style="${baseStyles.heading}">New Enterprise Inquiry</h1>
      </td>
    </tr>
    <tr>
      <td style="padding-bottom: 40px;">
        <table width="100%" cellspacing="0" cellpadding="0" border="0" style="background-color: #f1f5f9; border-radius: 12px;">
          <tr>
            <td style="padding: 8px 24px; font-size: 14px; color: #64748b;"><strong>Name:</strong></td>
            <td style="padding: 8px 24px; font-size: 14px; color: #0f172a;">${data.name}</td>
          </tr>
          <tr>
            <td style="padding: 8px 24px; font-size: 14px; color: #64748b;"><strong>Email:</strong></td>
            <td style="padding: 8px 24px; font-size: 14px; color: #0f172a;"><a href="mailto:${data.email}" style="color: #3B6F54;">${data.email}</a></td>
          </tr>
          ${
            data.company
              ? `
          <tr>
            <td style="padding: 8px 24px; font-size: 14px; color: #64748b;"><strong>Company:</strong></td>
            <td style="padding: 8px 24px; font-size: 14px; color: #0f172a;">${data.company}</td>
          </tr>
          `
              : ""
          }
          ${
            data.teamSize
              ? `
          <tr>
            <td style="padding: 8px 24px; font-size: 14px; color: #64748b;"><strong>Team Size:</strong></td>
            <td style="padding: 8px 24px; font-size: 14px; color: #0f172a;">${data.teamSize}</td>
          </tr>
          `
              : ""
          }
          ${
            data.currentPlan
              ? `
          <tr>
            <td style="padding: 8px 24px; font-size: 14px; color: #64748b;"><strong>Interest:</strong></td>
            <td style="padding: 8px 24px; font-size: 14px; color: #0f172a;">${data.currentPlan}</td>
          </tr>
          `
              : ""
          }
          <tr>
            <td style="padding: 8px 24px; font-size: 14px; color: #64748b;"><strong>Time:</strong></td>
            <td style="padding: 8px 24px; font-size: 14px; color: #0f172a;">${new Date().toISOString()}</td>
          </tr>
        </table>
      </td>
    </tr>
    ${
      data.message
        ? `
    <tr>
      <td style="padding-bottom: 40px;">
        <p style="margin: 0 0 12px 0; font-size: 14px; font-weight: 600; color: #64748b;">Message:</p>
        <table width="100%" cellspacing="0" cellpadding="0" border="0" style="background-color: #ffffff; border: 1px solid #e2e8f0; border-radius: 12px;">
          <tr>
            <td style="padding: 20px; font-size: 14px; color: #374151; line-height: 1.6;">${data.message.replace(/\n/g, "<br>")}</td>
          </tr>
        </table>
      </td>
    </tr>
    `
        : ""
    }
    <tr>
      <td align="center" style="padding-bottom: 40px;">
        <a href="mailto:${data.email}" style="${baseStyles.button}">Reply to ${data.name}</a>
      </td>
    </tr>
    <tr>
      <td align="center">
        <p style="${baseStyles.smallText}">AppMeee Sales Lead Notification</p>
      </td>
    </tr>
  `);
}

// ============================================
// NEW WAITLIST SIGNUP (Admin notification)
// ============================================
export function adminWaitlistNotificationEmail(
  email: string,
  name?: string,
  source?: string,
): string {
  return emailWrapper(`
    <tr>
      <td align="center" style="padding-bottom: 16px;">
        <h1 style="${baseStyles.heading}">New Waitlist Signup</h1>
      </td>
    </tr>
    <tr>
      <td align="center" style="padding-bottom: 40px;">
        <table cellspacing="0" cellpadding="0" border="0" style="background-color: #f1f5f9; border-radius: 12px; padding: 24px; text-align: left;">
          <tr>
            <td style="padding: 8px 24px; font-size: 14px; color: #64748b;"><strong>Email:</strong></td>
            <td style="padding: 8px 24px; font-size: 14px; color: #0f172a;">${email}</td>
          </tr>
          ${
            name
              ? `
          <tr>
            <td style="padding: 8px 24px; font-size: 14px; color: #64748b;"><strong>Name:</strong></td>
            <td style="padding: 8px 24px; font-size: 14px; color: #0f172a;">${name}</td>
          </tr>
          `
              : ""
          }
          <tr>
            <td style="padding: 8px 24px; font-size: 14px; color: #64748b;"><strong>Source:</strong></td>
            <td style="padding: 8px 24px; font-size: 14px; color: #0f172a;">${source || "download_page"}</td>
          </tr>
          <tr>
            <td style="padding: 8px 24px; font-size: 14px; color: #64748b;"><strong>Time:</strong></td>
            <td style="padding: 8px 24px; font-size: 14px; color: #0f172a;">${new Date().toISOString()}</td>
          </tr>
        </table>
      </td>
    </tr>
    <tr>
      <td align="center">
        <p style="${baseStyles.smallText}">AppMeee Admin Notification</p>
      </td>
    </tr>
  `);
}
