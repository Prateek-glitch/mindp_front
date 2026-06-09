import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { requireAuth } from "@/lib/auth-server";
import { handleApiError } from "@/lib/api-error-handler";
import { callRequestSchema } from "@/lib/validations/support";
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

    // Validate call request
    const validatedData = callRequestSchema.parse(body);

    // Save to database
    const { data: ticket, error } = await supabase
      .from("support_tickets")
      .insert({
        user_id: session.user.id,
        type: "call",
        message: validatedData.message,
        contact_info: {
          name: validatedData.name,
          phone: validatedData.phone,
          email: validatedData.email,
        },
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
        subject: `Call Request from ${validatedData.name}`,
        html: `
          <h2>New Call Request</h2>
          <p><strong>Name:</strong> ${validatedData.name}</p>
          <p><strong>Phone:</strong> ${validatedData.phone}</p>
          <p><strong>Email:</strong> ${validatedData.email}</p>
          <p><strong>Context:</strong> ${validatedData.context.page}</p>
          ${validatedData.message ? `<p><strong>Message:</strong></p><p>${validatedData.message}</p>` : ""}
          <p><strong>Ticket ID:</strong> ${ticket.id}</p>
        `,
      });
    }

    // Send confirmation email to user
    if (resend) {
      await resend.emails.send({
        from: "Mindpex Support <support@mindpex.com>",
        to: validatedData.email,
        subject: "We received your call request",
        html: `
          <h2>Thank you for requesting a call</h2>
          <p>Hi ${validatedData.name},</p>
          <p>We've received your call request and will contact you at ${validatedData.phone} within 24 hours.</p>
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
