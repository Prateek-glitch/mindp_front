import { NextRequest, NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import crypto from "crypto";

export const dynamic = "force-dynamic";

const ML_MODEL_ENDPOINT = process.env.ML_MODEL_ENDPOINT || "";

const corsHeaders = {
  "Access-Control-Allow-Origin": "https://mindpex-chatbot.vercel.app",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization",
};

interface ChatRequest {
  username: string;
  text: string;
  timestamp: string;
}

interface MLModelResponse {
  emotion: string;
  score: number;
  reply: string;
  conversation_context: {
    turn: number;
    initial_emotion: string;
    topic: string | null;
  };
}

/**
 * Handle preflight
 */
export async function OPTIONS() {
  return NextResponse.json({}, { headers: corsHeaders });
}

/**
 * Generate or retrieve anonymous ID for a username
 */
async function getOrCreateAnonymousId(username: string): Promise<string> {
  const adminClient = createAdminClient();

  const normalized = username.trim().toLowerCase();
  const emailLocal =
    normalized.replace(/\s+/g, ".").replace(/[^a-z0-9._-]/g, "") ||
    crypto.createHash("sha256").update(normalized).digest("hex").slice(0, 24);
  const email = `${emailLocal}@mindpex.username`;

  const { data: existing } = await adminClient
    .from("user_anonymization")
    .select("anon_id")
    .eq("email", email)
    .maybeSingle();

  if (existing) return existing.anon_id;

  const anon_id = `ANON_${crypto.randomBytes(8).toString("hex").toUpperCase()}`;

  await adminClient.from("user_anonymization").insert({
    anon_id,
    email,
    created_at: new Date().toISOString(),
  });

  return anon_id;
}

/**
 * Get or create active session for user
 */
async function getOrCreateSession(anon_id: string): Promise<string> {
  const adminClient = createAdminClient();

  const { data, error } = await adminClient.rpc("get_or_create_session", {
    p_anon_id: anon_id,
  });

  if (error) {
    console.error("Error getting/creating session:", error);
    throw new Error("Failed to manage session");
  }

  return data as string;
}

/**
 * Check if message matches FAQ in knowledge base
 */
async function checkKnowledgeBase(text: string): Promise<string | null> {
  const adminClient = createAdminClient();

  const { data: faqs } = await adminClient
    .from("chat_knowledge_base")
    .select("*")
    .eq("is_active", true)
    .order("priority", { ascending: false });

  if (!faqs || faqs.length === 0) return null;

  const textLower = text.toLowerCase();

  for (const faq of faqs) {
    if (faq.match_type === "keywords") {
      const keywords: string[] = faq.keywords || [];
      const matched = keywords.some((keyword: string) =>
        textLower.includes(keyword.toLowerCase())
      );

      if (matched) {
        await adminClient
          .from("chat_knowledge_base")
          .update({ usage_count: (faq.usage_count || 0) + 1 })
          .eq("id", faq.id);

        return faq.answer;
      }
    } else if (faq.match_type === "exact") {
      if (textLower === faq.question_pattern.toLowerCase()) {
        await adminClient
          .from("chat_knowledge_base")
          .update({ usage_count: (faq.usage_count || 0) + 1 })
          .eq("id", faq.id);

        return faq.answer;
      }
    }
  }

  return null;
}

/**
 * Send data to ML model with generated email from anon_id
 */
async function sendToMLModel(
  anon_id: string,
  text: string,
  timestamp: string
): Promise<MLModelResponse> {
  const payload = {
    anon_id,
    email: `${anon_id.toLowerCase()}@mindpex.internal`,
    text,
    timestamp,
  };

  console.log("📤 Sending to ML:", {
    anon_id,
    text: text.substring(0, 50) + "...",
  });

  try {
    const response = await fetch(ML_MODEL_ENDPOINT, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-api-key": `${process.env.ML_MODEL_API_KEY}`,
      },
      body: JSON.stringify(payload),
    });

    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }

    const contentType = response.headers.get("content-type");
    if (contentType?.includes("text/html")) {
      console.error("⚠️ ML endpoint returned HTML — service is down");
      throw new Error("ML_SERVICE_DOWN");
    }

    return await response.json();
  } catch (error: any) {
    console.error("ML Model error:", error.message);

    return {
      emotion: "neutral",
      score: 0.7,
      reply:
        "I'm having trouble connecting to my analysis service right now. Could you try again in a moment? In the meantime, I'm here to listen.",
      conversation_context: {
        turn: 1,
        initial_emotion: "neutral",
        topic: null,
      },
    };
  }
}

/**
 * Store chat interaction in database
 */
async function storeChatInteraction(
  anon_id: string,
  session_id: string,
  userMessage: string,
  mlResponse: MLModelResponse,
  timestamp: string
) {
  const adminClient = createAdminClient();

  const { error } = await adminClient.from("chat_interactions").insert({
    anon_id,
    session_id,
    user_message: userMessage,
    bot_reply: mlResponse.reply,
    detected_emotion: mlResponse.emotion,
    emotion_score: mlResponse.score,
    conversation_turn: mlResponse.conversation_context.turn,
    topic: mlResponse.conversation_context.topic,
    timestamp,
    created_at: new Date().toISOString(),
  });

  if (error) {
    console.error("Error storing chat interaction:", error);
    throw new Error("Failed to store chat interaction");
  }

  const { data: session } = await adminClient
    .from("chat_sessions")
    .select("message_count")
    .eq("id", session_id)
    .single();

  await adminClient
    .from("chat_sessions")
    .update({
      message_count: (session?.message_count || 0) + 1,
      last_activity: new Date().toISOString(),
      current_emotion: mlResponse.emotion,
    })
    .eq("id", session_id);
}

/**
 * POST /api/chat/send
 */
export async function POST(request: NextRequest) {
  try {
    const body: ChatRequest = await request.json();
    const { username, text, timestamp } = body;

    // ============= VALIDATE =============
    if (!username || !text || !timestamp) {
      return NextResponse.json(
        { error: "Missing required fields: username, text, timestamp" },
        { status: 400, headers: corsHeaders }
      );
    }

    // ============= STEP 1: Anonymize =============
    const anon_id = await getOrCreateAnonymousId(username);

    // ============= STEP 2: Session =============
    const session_id = await getOrCreateSession(anon_id);

    // ============= STEP 3: FAQ check =============
    const faqAnswer = await checkKnowledgeBase(text);

    let mlResponse: MLModelResponse;
    let bypassedML = false;

    ///****************REMOVED THIS PART FOR NOW******** */
    // if (faqAnswer) {
    //   console.log("✅ FAQ matched, bypassing ML");
    //   bypassedML = true;
    //
    //   mlResponse = {
    //     emotion: "neutral",
    //     score: 1.0,
    //     reply: faqAnswer,
    //     conversation_context: {
    //       turn: 1,
    //       initial_emotion: "neutral",
    //       topic: "faq",
    //     },
    //   };
    // } else {
    // ============= STEP 4: ML Model =============
    mlResponse = await sendToMLModel(anon_id, text, timestamp);
    // }

    // ============= STEP 5: Store =============
    await storeChatInteraction(
      anon_id,
      session_id,
      text,
      mlResponse,
      timestamp
    );

    // ============= STEP 6: Respond =============
    return NextResponse.json(
      {
        reply: mlResponse.reply,
        emotion: mlResponse.emotion,
        turn: mlResponse.conversation_context.turn,
        session_id,
        source: bypassedML ? "knowledge_base" : "ml_model",
      },
      { headers: corsHeaders }
    );
  } catch (error: any) {
    console.error("❌ Chat API error:", error);
    return NextResponse.json(
      { error: error.message || "Internal server error" },
      { status: 500, headers: corsHeaders }
    );
  }
}
