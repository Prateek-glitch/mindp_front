import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
export const dynamic = "force-dynamic";


/**
 * GET /api/chat/analytics?period=7d
 * Get aggregated emotion analytics for HR dashboard
 */
export async function GET(request: NextRequest) {
  try {
    // Verify authentication
    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json(
        { error: "Unauthorized - Please log in" },
        { status: 401 }
      );
    }

    // Check if user has admin/HR role
    const { data: roleData, error: roleError } = await supabase
      .from("user_roles")
      .select("role, org_id")
      .eq("user_id", user.id)
      .single();

    if (
      roleError ||
      !roleData ||
      !["admin", "hr_manager"].includes(roleData.role)
    ) {
      return NextResponse.json(
        { error: "Forbidden - Admin or HR access required" },
        { status: 403 }
      );
    }

    // Get query parameters
    const { searchParams } = new URL(request.url);
    const period = searchParams.get("period") || "7d"; // 7d, 30d, 90d

    // Calculate date range
    const daysMap: Record<string, number> = {
      "7d": 7,
      "30d": 30,
      "90d": 90,
    };
    const days = daysMap[period] || 7;
    const startDate = new Date();
    startDate.setDate(startDate.getDate() - days);

    const adminClient = createAdminClient();

    // Get emotion distribution
    const { data: emotionData, error: emotionError } = await adminClient
      .from("chat_interactions")
      .select("detected_emotion, emotion_score")
      .gte("created_at", startDate.toISOString());

    if (emotionError) {
      throw emotionError;
    }

    // Aggregate emotions
    const emotionCounts: Record<string, number> = {};
    const emotionScores: Record<string, number[]> = {};

    emotionData?.forEach((interaction) => {
      const emotion = interaction.detected_emotion;
      emotionCounts[emotion] = (emotionCounts[emotion] || 0) + 1;

      if (!emotionScores[emotion]) {
        emotionScores[emotion] = [];
      }
      emotionScores[emotion].push(interaction.emotion_score);
    });

    // Calculate average scores
    const emotionStats = Object.entries(emotionCounts).map(
      ([emotion, count]) => {
        const scores = emotionScores[emotion];
        const avgScore = scores.reduce((a, b) => a + b, 0) / scores.length;

        return {
          emotion,
          count,
          avgScore: parseFloat(avgScore.toFixed(2)),
          percentage: parseFloat(
            ((count / emotionData.length) * 100).toFixed(1)
          ),
        };
      }
    );

    // Get user activity stats
    const { data: userStats, error: userStatsError } = await adminClient
      .from("chat_interactions")
      .select("anon_id")
      .gte("created_at", startDate.toISOString());

    if (userStatsError) {
      throw userStatsError;
    }

    // Count unique users
    const uniqueUsers = new Set(userStats?.map((s) => s.anon_id)).size;

    // Get daily trend
    const { data: dailyData, error: dailyError } = await adminClient
      .from("chat_interactions")
      .select("created_at, detected_emotion")
      .gte("created_at", startDate.toISOString())
      .order("created_at", { ascending: true });

    if (dailyError) {
      throw dailyError;
    }

    // Group by day
    const dailyTrend: Record<string, Record<string, number>> = {};
    dailyData?.forEach((interaction) => {
      const date = new Date(interaction.created_at!).toISOString().split("T")[0];
      if (!dailyTrend[date]) {
        dailyTrend[date] = {};
      }
      const emotion = interaction.detected_emotion;
      dailyTrend[date][emotion] = (dailyTrend[date][emotion] || 0) + 1;
    });

    return NextResponse.json({
      period,
      totalInteractions: emotionData.length,
      uniqueUsers,
      emotionDistribution: emotionStats.sort((a, b) => b.count - a.count),
      dailyTrend: Object.entries(dailyTrend).map(([date, emotions]) => ({
        date,
        ...emotions,
      })),
    });
  } catch (error: any) {
    console.error("Analytics API error:", error);
    return NextResponse.json(
      { error: error.message || "Internal server error" },
      { status: 500 }
    );
  }
}
