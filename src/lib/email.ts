import { Resend } from "resend";
import { BRAND } from "./brand";

const resend = new Resend(process.env.RESEND_API_KEY);

interface BrandedEmailOptions {
  preheader?: string;
  badgeText?: string;
  heading: string;
  greeting?: string;
  bodyHtml: string;
  ctaLabel?: string;
  ctaUrl?: string;
  footerNote?: string;
}

export function renderBrandedEmail({
  preheader = `${BRAND.name} Express & Logistics Notification`,
  badgeText = "CUSTOMER NOTIFICATION",
  heading,
  greeting,
  bodyHtml,
  ctaLabel,
  ctaUrl,
  footerNote = `This is an automated message from ${BRAND.name} Express & Logistics. Please do not reply directly to this email.`,
}: BrandedEmailOptions): string {
  const yellow = BRAND.primaryYellow || "#FFCC00";
  const red = BRAND.primaryRed || "#D40511";

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <meta name="color-scheme" content="light" />
  <meta name="supported-color-schemes" content="light" />
  <title>${heading}</title>
</head>
<body style="margin: 0; padding: 0; background-color: #f4f4f5; font-family: Arial, Helvetica, sans-serif; color: #171717; -webkit-text-size-adjust: 100%;">
  <div style="display: none; max-height: 0; overflow: hidden; opacity: 0; color: transparent;">
    ${preheader}
  </div>

  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background-color: #f4f4f5; padding: 28px 12px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="max-width: 580px; background-color: #ffffff; border: 1px solid #e4e4e7; border-radius: 4px; overflow: hidden;">
          
          <!-- Yellow Header Banner with Red Bottom Border -->
          <tr>
            <td style="background-color: ${yellow}; padding: 20px 28px; border-bottom: 5px solid ${red};">
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0">
                <tr>
                  <td align="left" valign="middle">
                    <span style="display: inline-block; background-color: ${red}; color: ${yellow}; font-weight: 900; font-style: italic; font-size: 20px; letter-spacing: -0.5px; padding: 4px 10px; border-radius: 2px;">
                      ${BRAND.name}
                    </span>
                    <span style="display: inline-block; margin-left: 8px; font-size: 12px; font-weight: 800; color: #171717; letter-spacing: 0.5px; text-transform: uppercase;">
                      Express Logistics
                    </span>
                  </td>
                  <td align="right" valign="middle">
                    <span style="display: inline-block; background-color: #ffffff; color: ${red}; font-size: 10px; font-weight: 800; letter-spacing: 0.6px; padding: 4px 8px; border-radius: 2px; border: 1px solid ${red};">
                      ${badgeText}
                    </span>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- White Main Body -->
          <tr>
            <td style="background-color: #ffffff; padding: 28px 28px 22px 28px; color: #171717;">
              <h1 style="margin: 0 0 14px 0; font-size: 20px; line-height: 1.3; font-weight: 800; color: #171717;">
                ${heading}
              </h1>

              ${
                greeting
                  ? `<p style="margin: 0 0 14px 0; font-size: 14px; line-height: 1.6; color: #262626;">${greeting}</p>`
                  : ""
              }

              <div style="font-size: 14px; line-height: 1.6; color: #262626;">
                ${bodyHtml}
              </div>

              ${
                ctaLabel && ctaUrl
                  ? `
              <table role="presentation" cellspacing="0" cellpadding="0" border="0" style="margin: 24px 0 14px 0;">
                <tr>
                  <td align="center" style="background-color: ${red}; border-radius: 3px;">
                    <a href="${ctaUrl}" target="_blank" style="display: inline-block; padding: 13px 26px; font-size: 14px; font-weight: 700; color: #ffffff; text-decoration: none; letter-spacing: 0.2px;">
                      ${ctaLabel}
                    </a>
                  </td>
                </tr>
              </table>
              `
                  : ""
              }
            </td>
          </tr>

          <!-- Yellow Accent Divider -->
          <tr>
            <td style="padding: 0 28px;">
              <div style="height: 2px; background-color: ${yellow};"></div>
            </td>
          </tr>

          <!-- White Footer -->
          <tr>
            <td style="background-color: #ffffff; padding: 16px 28px 24px 28px; font-size: 11px; line-height: 1.5; color: #52525b;">
              <p style="margin: 0 0 6px 0;">${footerNote}</p>
              <p style="margin: 0; font-weight: 700; color: ${red};">
                ${BRAND.name} Global Logistics &bull; Excellence. Simply Delivered.
              </p>
            </td>
          </tr>

        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

type EmailEventType =
  | "CREATED"
  | "IN_TRANSIT"
  | "PAUSED"
  | "RESUMED"
  | "DELIVERED"
  | "UPDATED";

interface SendShipmentEmailParams {
  to: string;
  customerName: string;
  trackingCode: string;
  goodsDescription: string;
  eventType: string;
  location: string;
  note?: string;
}

export async function sendShipmentNotification({
  to,
  customerName,
  trackingCode,
  goodsDescription,
  eventType,
  location,
  note,
}: SendShipmentEmailParams) {
  if (!process.env.RESEND_API_KEY) {
    console.log(
      `[Email Skipped - No API Key] ${eventType} -> ${to} (${trackingCode})`
    );
    return { success: false, skipped: true };
  }

  const statusConfig: Record<
    EmailEventType,
    { subject: string; headline: string; badgeText: string }
  > = {
    CREATED: {
      subject: `${BRAND.name} Shipment Created — Tracking #${trackingCode}`,
      headline: "Your shipment has been registered and is moving.",
      badgeText: "SHIPMENT REGISTERED",
    },
    IN_TRANSIT: {
      subject: `${BRAND.name} Shipment In Transit — Tracking #${trackingCode}`,
      headline: "Your shipment is actively in transit.",
      badgeText: "IN TRANSIT",
    },
    PAUSED: {
      subject: `Delivery Hold Alert: ${BRAND.name} Shipment Paused — #${trackingCode}`,
      headline: "Your delivery has been temporarily stopped at a checkpoint.",
      badgeText: "DELIVERY PAUSED",
    },
    RESUMED: {
      subject: `${BRAND.name} Delivery Resumed — Tracking #${trackingCode}`,
      headline: "Good news! Your shipment has resumed transit.",
      badgeText: "TRANSIT RESUMED",
    },
    DELIVERED: {
      subject: `${BRAND.name} Shipment Delivered — #${trackingCode}`,
      headline: "Your package has been delivered.",
      badgeText: "DELIVERED",
    },
    UPDATED: {
      subject: `${BRAND.name} Shipment Checkpoint Update — #${trackingCode}`,
      headline: "There is a new checkpoint update for your package.",
      badgeText: "CHECKPOINT UPDATE",
    },
  };

  const normalizedEvent = String(
    eventType || "UPDATED"
  ).toUpperCase() as EmailEventType;
  const config = statusConfig[normalizedEvent] || statusConfig.UPDATED;

  const baseUrl = (
    process.env.NEXT_PUBLIC_SITE_URL ||
    process.env.NEXT_PUBLIC_APP_URL ||
    "http://localhost:3000"
  ).replace(/\/$/, "");
  const trackingUrl = `${baseUrl}/track/${encodeURIComponent(trackingCode)}`;

  const red = BRAND.primaryRed || "#D40511";
  const yellow = BRAND.primaryYellow || "#FFCC00";

  const html = renderBrandedEmail({
    preheader: `${config.headline} (${trackingCode})`,
    badgeText: config.badgeText,
    heading: config.headline,
    greeting: `Hello ${customerName},`,
    bodyHtml: `
      <p style="margin: 0 0 16px 0;">
        Here is the latest checkpoint status for your shipment:
      </p>
      <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background-color: #ffffff; border: 1px solid #e4e4e7; border-left: 4px solid ${red}; border-radius: 3px; margin-bottom: 16px;">
        <tr>
          <td style="padding: 14px 16px; font-size: 13px; line-height: 1.7; color: #171717;">
            <div><strong style="color: ${red};">Tracking Code:</strong> ${trackingCode}</div>
            <div><strong>Goods / Contents:</strong> ${goodsDescription}</div>
            <div><strong>Current Checkpoint / Location:</strong> <span style="background-color: ${yellow}; padding: 1px 6px; font-weight: 700;">${location}</span></div>
            ${
              note
                ? `<div style="margin-top: 6px; padding-top: 6px; border-top: 1px solid #f4f4f5;"><strong>Details / Reason:</strong> ${note}</div>`
                : ""
            }
          </td>
        </tr>
      </table>
    `,
    ctaLabel: "Track Shipment Live",
    ctaUrl: trackingUrl,
  });

  try {
    const fromSender =
      process.env.EMAIL_FROM ||
      process.env.RESEND_FROM_EMAIL ||
      `${BRAND.name} Express Portal <onboarding@resend.dev>`;

    const data = await resend.emails.send({
      from: fromSender,
      to,
      subject: config.subject,
      html,
    });
    return { success: true, data };
  } catch (error) {
    console.error("Email send error:", error);
    return { success: false, error };
  }
}
