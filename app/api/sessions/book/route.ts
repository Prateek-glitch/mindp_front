import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { requireAuth } from "@/lib/auth-server";
import { handleApiError } from "@/lib/api-error-handler";
import { sessionBookingSchema } from "@/lib/validations/support";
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

    // Validate session booking
    const validatedData = sessionBookingSchema.parse(body);

    // Save to database
    const { data: booking, error } = await supabase
      .from("session_bookings")
      .insert({
        user_id: session.user.id,
        session_type: validatedData.session_type,
        preferred_date: validatedData.preferred_date,
        preferred_time: validatedData.preferred_time,
        contact_info: validatedData.contact_info,
        message: validatedData.message,
        status: "pending",
      })
      .select()
      .single();

    if (error) throw error;

    // Send email notification to team
    if (resend) {
      await resend.emails.send({
        from: "Mindpex Bookings <bookings@mindpex.com>",
        to: "bookings@mindpex.com",
        subject: `New ${validatedData.session_type} Session Booking`,
        html: `
          <h2>New Session Booking</h2>
          <p><strong>Type:</strong> ${validatedData.session_type}</p>
          <p><strong>Name:</strong> ${validatedData.contact_info.name}</p>
          <p><strong>Email:</strong> ${validatedData.contact_info.email}</p>
          ${validatedData.contact_info.phone ? `<p><strong>Phone:</strong> ${validatedData.contact_info.phone}</p>` : ""}
          <p><strong>Preferred Date:</strong> ${validatedData.preferred_date}</p>
          <p><strong>Preferred Time:</strong> ${validatedData.preferred_time}</p>
          ${validatedData.message ? `<p><strong>Message:</strong></p><p>${validatedData.message}</p>` : ""}
          <p><strong>Booking ID:</strong> ${booking.id}</p>
        `,
      });
    }

    // Send confirmation email to user
    if (resend) {
      await resend.emails.send({
        from: "Mindpex Bookings <bookings@mindpex.com>",
        to: validatedData.contact_info.email,
        subject: "Session Booking Confirmation",
        html: `
          <h2>Thank you for booking a session</h2>
          <p>Hi ${validatedData.contact_info.name},</p>
          <p>We've received your booking request for a ${validatedData.session_type} session.</p>
          <p><strong>Preferred Date:</strong> ${validatedData.preferred_date}</p>
          <p><strong>Preferred Time:</strong> ${validatedData.preferred_time}</p>
          <p>We'll confirm your session within 24 hours.</p>
          <p><strong>Booking ID:</strong> ${booking.id}</p>
        `,
      });
    }

    return NextResponse.json(
      {
        success: true,
        booking_id: booking.id,
      },
      { status: 201 }
    );
  } catch (error) {
    return handleApiError(error);
  }
}
