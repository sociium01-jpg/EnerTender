import { NextRequest, NextResponse } from 'next/server';
import { seedTenders } from '@/lib/seed';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  const adminPassword = process.env.ADMIN_PASSWORD;
  const adminSessionCookie = request.cookies.get('admin_session')?.value;

  if (!adminPassword || adminSessionCookie !== adminPassword) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const results = await seedTenders();
    return NextResponse.json({ 
      success: true, 
      seeded_count: results.length, 
      tenders: results 
    });
  } catch (error: any) {
    console.error('Seed API error:', error);
    return NextResponse.json({ error: error.message || String(error) }, { status: 500 });
  }
}
