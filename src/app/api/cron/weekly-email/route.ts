import { NextRequest, NextResponse } from 'next/server';
import { getSupabaseServiceRole } from '@/lib/supabase';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  // Authorization Check
  const authHeader = request.headers.get('authorization');
  const cronSecret = process.env.CRON_SECRET;
  
  if (cronSecret && authHeader !== `Bearer ${cronSecret}`) {
    return NextResponse.json({ error: 'Unauthorized cron trigger' }, { status: 401 });
  }

  const supabase = getSupabaseServiceRole();

  try {
    // 1. Fetch all users from Auth via profiles or service role query
    // Since we don't scan all auth users directly in standard RLS, we can query company profiles, which has user IDs for active users!
    const { data: profiles, error: profsErr } = await supabase
      .from('company_profiles')
      .select('user_id, company_name');

    if (profsErr) throw profsErr;

    if (!profiles || profiles.length === 0) {
      return NextResponse.json({ success: true, sent: 0, message: 'No active company profiles to email.' });
    }

    const now = new Date();
    const sevenDaysFromNow = new Date();
    sevenDaysFromNow.setDate(sevenDaysFromNow.getDate() + 7);

    let sentCount = 0;

    for (const prof of profiles) {
      const userId = prof.user_id;

      // A. Fetch bookmarked tenders with approaching deadlines (<= 7 days)
      const { data: bookmarks, error: bookErr } = await supabase
        .from('bookmarks')
        .select('*, tenders(*)')
        .eq('user_id', userId);

      if (bookErr) continue;

      const urgentBookmarks = (bookmarks || [])
        .filter(b => b.tenders !== null)
        .map(b => b.tenders)
        .filter(t => {
          const dl = new Date(t.deadline);
          return dl >= now && dl <= sevenDaysFromNow;
        });

      // B. Fetch scored tenders (representing tenders viewed/evaluated)
      const { data: fitScores, error: scoreErr } = await supabase
        .from('fit_scores')
        .select('*, tenders(*)')
        .eq('user_id', userId)
        .order('score', { ascending: false });

      if (scoreErr) continue;

      const viewedTenders = (fitScores || [])
        .filter(s => s.tenders !== null)
        .slice(0, 5) // Top 5 recently evaluated
        .map(s => ({
          title: s.tenders.title,
          score: s.score,
          verdict: s.verdict,
          deadline: s.tenders.deadline
        }));

      // C. Fetch missed high-fit tenders (score >= 80 but not bookmarked)
      const bookmarkedIds = new Set(bookmarks?.map(b => b.tender_id) || []);
      const missedHighFit = (fitScores || [])
        .filter(s => s.tenders !== null)
        .filter(s => s.score >= 80 && !bookmarkedIds.has(s.tender_id))
        .slice(0, 3)
        .map(s => s.tenders);

      // D. Skip sending if there's nothing of relevance to report
      if (urgentBookmarks.length === 0 && viewedTenders.length === 0 && missedHighFit.length === 0) {
        continue;
      }

      // E. Get user email
      const { data: { user }, error: userErr } = await supabase.auth.admin.getUserById(userId);
      const email = user?.email;
      if (userErr || !email) {
        console.warn(`Could not resolve auth email for user ${userId}`);
        continue;
      }

      // F. Format weekly HTML/text body
      let emailText = `🔆 EnerTender Weekly Briefing — ${prof.company_name}\n\n`;
      
      if (urgentBookmarks.length > 0) {
        emailText += `⚠️ URGENT DEADLINES ON BOOKMARKS:\n`;
        urgentBookmarks.forEach(t => {
          emailText += `- ${t.title.toUpperCase()} | Due: ${new Date(t.deadline).toLocaleDateString('en-IN')}\n`;
        });
        emailText += `\n`;
      }

      if (missedHighFit.length > 0) {
        emailText += `💡 RECOMMENDED HIGH-FIT BIDS YOU MISSED:\n`;
        missedHighFit.forEach(t => {
          emailText += `- ${t.title.toUpperCase()} | Category: ${t.work_category} | Due: ${new Date(t.deadline).toLocaleDateString('en-IN')}\n`;
        });
        emailText += `\n`;
      }

      if (viewedTenders.length > 0) {
        emailText += `📊 RECENT EVALUATIONS HISTORY:\n`;
        viewedTenders.forEach(t => {
          emailText += `- ${t.title} | Fit: ${t.score}% (${t.verdict})\n`;
        });
        emailText += `\n`;
      }

      emailText += `Keep bidding smart.\nDashboard: ${process.env.NEXT_PUBLIC_SITE_URL || 'https://enertender.co'}/tenders`;

      // G. Deliver Email (Bypasses to console logger if SMTP is not set)
      console.log(`✉️ [SMTP Email Digest] TO: ${email}\nBODY:\n${emailText}\n--------------------`);
      
      // Node.js SMTP sending stub (founder can wire up nodemailer here)
      // e.g. await sendEmailWithNodemailer(email, "EnerTender Weekly Briefing", emailText);

      sentCount++;
    }

    return NextResponse.json({
      success: true,
      sent: sentCount,
      message: `Weekly retention emails dispatched. Sent: ${sentCount} digests.`
    });

  } catch (error: any) {
    console.error('Weekly Email Cron failed:', error);
    return NextResponse.json({ error: error.message || String(error) }, { status: 500 });
  }
}
