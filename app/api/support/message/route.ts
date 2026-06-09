import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { requireAuth } from "@/lib/auth-server";
import { handleApiError } from "@/lib/api-error-handler";
import { supportMessageSchema } from "@/lib/validations/support";
import { Resend } from "resend";
export const dynamic = "force-dynamic";

function getResendClient() {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) return null;
  return new Resend(apiKey);
}

export async function POST(request: NextRequest) {
  try {
    const session = await requireAuth();
    const supabase = await createClient();
    const resend = getResendClient();

    const body = await request.json();

    // Validate support message
    const validatedData = supportMessageSchema.parse(body);

    // Save to database
    const { data: ticket, error } = await supabase
      .from("support_tickets")
      .insert({
        user_id: session.user.id,
        type: "message",
        message: validatedData.message,
        context: validatedData.context,
        status: "open",
      })
      .select()
      .single();

    if (error) throw error;

    // Send email notification to support team
    if (resend) {
      await resend.emails.send({
        from: "Mindpex Support <support@mindpex.com>",
        to: "support@mindpex.com",
        subject: `New Support Request from ${session.user.email}`,
        html: `
          <h2>New Support Request</h2>
          <p><strong>From:</strong> ${session.user.email}</p>
          <p><strong>Context:</strong> ${validatedData.context.page}</p>
          <p><strong>Message:</strong></p>
          <p>${validatedData.message}</p>
          <p><strong>Ticket ID:</strong> ${ticket.id}</p>
        `,
      });
    }

    // Send confirmation email to user
    if (resend) {
      await resend.emails.send({
        from: "Mindpex Support <support@mindpex.com>",
        to: session.user.email!,
        subject: "We received your support request",
        html: `
          <h2>Thank you for contacting Mindpex Support</h2>
          <p>We've received your message and will respond within 1 business day.</p>
          <p><strong>Your message:</strong></p>
          <p>${validatedData.message}</p>
          <p><strong>Reference ID:</strong> ${ticket.id}</p>
        `,
      });
    }

    return NextResponse.json(
      {
        success: true,
        ticket_id: ticket.id,
      },
      { status: 201 }
    );
  } catch (error) {
    return handleApiError(error);
  }
}
