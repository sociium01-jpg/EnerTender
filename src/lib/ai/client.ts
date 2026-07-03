import Anthropic from '@anthropic-ai/sdk';
import { getSupabaseServiceRole } from '../supabase';

const anthropicApiKey = process.env.ANTHROPIC_API_KEY;

// Create Anthropic client if key is present
const getAnthropicClient = () => {
  if (!anthropicApiKey) {
    throw new Error('Missing ANTHROPIC_API_KEY environment variable');
  }
  return new Anthropic({
    apiKey: anthropicApiKey,
  });
};

// Model names mapping for internal use
export const MODEL_SUMMARIZE = 'claude-3-5-haiku-20241022'; // Maps to claude-haiku-4-5 requirement
export const MODEL_SCORING = 'claude-3-5-sonnet-20241022';   // Maps to claude-sonnet-4-6 requirement

interface AISummaryResponse {
  plain_language_summary: string;
  work_category: string;
  value_bucket: string;
  eligibility_hints: string[];
}

// Calculate the cost in INR (using $1 = 85 INR)
function calculateCost(model: string, tokensIn: number, tokensOut: number): number {
  const isSonnet = model.includes('sonnet');
  const inputRateUsd = isSonnet ? 3.00 : 0.80; // per million tokens
  const outputRateUsd = isSonnet ? 15.00 : 4.00; // per million tokens
  
  const usdCost = ((tokensIn * inputRateUsd) + (tokensOut * outputRateUsd)) / 1_000_000;
  return usdCost * 85.0; // Convert to INR
}

// Log usage in Supabase DB using service role bypass
async function logAiUsage(model: string, purpose: string, tokensIn: number, tokensOut: number, costInr: number) {
  try {
    const supabase = getSupabaseServiceRole();
    await supabase.from('ai_usage').insert({
      model,
      purpose,
      tokens_in: tokensIn,
      tokens_out: tokensOut,
      est_cost_inr: costInr,
    });
  } catch (error) {
    console.error('Failed to log AI usage to database:', error);
  }
}

// Execute call to Claude and handle logging + retry logic
export async function callClaude<T = any>(
  model: string,
  purpose: string,
  systemPrompt: string,
  userPrompt: string,
  expectJson = false
): Promise<{ success: boolean; data?: T; rawText: string; error?: string }> {
  const executeCall = async () => {
    const anthropic = getAnthropicClient();
    const response = await anthropic.messages.create({
      model,
      max_tokens: 1024,
      system: systemPrompt,
      messages: [
        {
          role: 'user',
          content: userPrompt,
        },
      ],
    });

    const rawText = response.content[0].type === 'text' ? response.content[0].text : '';
    const tokensIn = response.usage.input_tokens;
    const tokensOut = response.usage.output_tokens;
    const costInr = calculateCost(model, tokensIn, tokensOut);

    await logAiUsage(model, purpose, tokensIn, tokensOut, costInr);

    return { rawText, tokensIn, tokensOut };
  };

  try {
    // Attempt 1
    const { rawText } = await executeCall();
    
    if (!expectJson) {
      return { success: true, rawText };
    }

    try {
      // Defensive parsing: clean up any markdown fences just in case
      const cleanedText = rawText.replace(/```json/g, '').replace(/```/g, '').trim();
      const parsed = JSON.parse(cleanedText) as T;
      return { success: true, data: parsed, rawText };
    } catch (parseError) {
      console.warn('JSON parsing failed on attempt 1. Retrying once...', parseError);
      
      // Attempt 2 (Retry once)
      try {
        const retryResult = await executeCall();
        const cleanedText = retryResult.rawText.replace(/```json/g, '').replace(/```/g, '').trim();
        const parsed = JSON.parse(cleanedText) as T;
        return { success: true, data: parsed, rawText: retryResult.rawText };
      } catch (retryError: any) {
        console.error('JSON parsing failed on retry attempt.', retryError);
        return { 
          success: false, 
          rawText, 
          error: `JSON parsing failed on retry: ${retryError.message || String(retryError)}` 
        };
      }
    }
  } catch (apiError: any) {
    console.error('Claude API call failed:', apiError);
    return { 
      success: false, 
      rawText: '', 
      error: `API error: ${apiError.message || String(apiError)}` 
    };
  }
}

// Function helper specifically for summarizing tenders
export async function summarizeTender(
  title: string,
  rawText: string
): Promise<{ success: boolean; data?: AISummaryResponse; error?: string }> {
  const systemPrompt = `You are an expert tender analyst for India's energy sector.
Analyze the tender details provided and respond ONLY with a valid JSON object.
Do NOT wrap the response in markdown fences (e.g. do not write \`\`\`json ... \`\`\`).
Do NOT write any introductory or explanatory text.
The JSON object MUST have the following keys:
- "plain_language_summary": A concise 2-3 sentence summary explaining what work is being requested.
- "work_category": Must be exactly one of: "Solar EPC", "Transmission", "O&M", "Supply — Equipment", "Metering", "Civil", "Other". Select the single best category.
- "value_bucket": Must be exactly one of: "<50L", "50L-1Cr", "1-5Cr", "5-25Cr", "25Cr+", "Not specified". Look for estimated tender values or EMD to infer size.
- "eligibility_hints": An array of strings representing key eligibility requirements mentioned (e.g., "Minimum turnover of 5 Cr", "Must have completed 1 similar solar project", "Class A electrical license required"). Return an empty array if none are found.`;

  const userPrompt = `Tender Title: ${title}
Tender Text:
${rawText}`;

  return callClaude<AISummaryResponse>(
    MODEL_SUMMARIZE,
    'Tender Summarization',
    systemPrompt,
    userPrompt,
    true
  );
}

interface AIFitScoreResponse {
  score: number;
  verdict: "Strong fit" | "Likely eligible" | "Borderline" | "Not eligible";
  reasons_for: string[];
  reasons_against: string[];
  missing_info: string[];
  confidence: "high" | "medium" | "low";
}

// Function helper for AI fit-scoring of a tender against a company profile
export async function scoreTenderFit(
  tender: { title: string; authority: string; work_category: string; value_bucket: string; deadline: string; summary: string; eligibility_hints: string[] },
  profile: any
): Promise<{ success: boolean; data?: AIFitScoreResponse; error?: string }> {
  const systemPrompt = `You are an expert tender eligibility analyzer for India's energy sector.
You will assess the fit of a tender against a company's profile.
Your assessment MUST be based on the tender summary. Never claim absolute certainty about eligibility (e.g. use terms like "Likely eligible based on available info", "Borderline fit", "Not eligible").
Your response must be ONLY a valid JSON object.
Do NOT wrap the response in markdown fences (e.g. do not write \`\`\`json ... \`\`\`).
Do NOT write any introductory or explanatory text.
The JSON object MUST have the following keys:
- "score": An integer between 0 and 100 representing the fit score (higher is better fit, where 80+ is strong fit, 60-79 is likely eligible, 40-59 is borderline, and <40 is not eligible).
- "verdict": Must be exactly one of: "Strong fit", "Likely eligible", "Borderline", "Not eligible".
- "reasons_for": An array of strings explaining why the company is a good fit (e.g., matching turnover, matching states, matching categories, matching technical experience).
- "reasons_against": An array of strings explaining gaps or mismatches (e.g., turnover is lower than required, years operating is insufficient, lack of Class A license, states not serviceable).
- "missing_info": An array of strings describing any details not found in the profile or tender that are crucial to confirm eligibility (e.g., "Verification of ISO 9001 certification details", "Tender EMD exemption criteria").
- "confidence": Must be exactly one of: "high", "medium", "low". (Use "low" if the tender summary or profile is missing key details).`;

  const userPrompt = `Company Profile:
${JSON.stringify(profile, null, 2)}

Tender Details:
Title: ${tender.title}
Authority: ${tender.authority}
Category: ${tender.work_category}
Value Bucket: ${tender.value_bucket}
Deadline: ${tender.deadline}
Summary: ${tender.summary}
Eligibility Hints from Tender: ${JSON.stringify(tender.eligibility_hints)}`;

  return callClaude<AIFitScoreResponse>(
    MODEL_SCORING,
    'Tender Fit-Scoring',
    systemPrompt,
    userPrompt,
    true
  );
}

interface AIChecklistResponse {
  documents_required: { name: string; why: string; typically_sourced_from: string }[];
  forms_to_fill: string[];
  financial_instruments: { name: string; amount: string; mode: string }[];
  timeline: { task: string; days_before_deadline: number }[];
  red_flags: string[];
}

// Function helper for AI pre-qualification checklist generation
export async function generatePreQualChecklist(
  tender: { title: string; authority: string; work_category: string; value_bucket: string; deadline: string; summary: string; eligibility_hints: string[] },
  profile: any
): Promise<{ success: boolean; data?: AIChecklistResponse; error?: string }> {
  const systemPrompt = `You are a bid-preparation copilot for India's energy sector tenders.
Generate a comprehensive pre-qualification checklist for the given tender and the bidder's profile.
Provide detailed lists of documents, forms, financial instruments, timeline tasks (working backwards from the deadline), and potential red flags.
Your response must be ONLY a valid JSON object.
Do NOT wrap the response in markdown fences (e.g. do not write \`\`\`json ... \`\`\`).
Do NOT write any introductory or explanatory text.
The JSON object MUST have the following keys:
- "documents_required": An array of objects, where each object has:
  - "name": The name of the document required (e.g., "Chartered Accountant Turnover Certificate").
  - "why": Why it is needed (e.g., "To prove average annual turnover exceeds 5 Cr").
  - "typically_sourced_from": Where the bidder can obtain it (e.g., "Company Auditor / CA", "Internal Finance Team", "State Licensing Board").
- "forms_to_fill": An array of strings listing typical bidding templates or schedules to be completed (e.g., "Schedule A: Bid Submission Form", "Schedule B: Technical Details").
- "financial_instruments": An array of objects, where each object has:
  - "name": The name of the financial instrument (e.g., "Earnest Money Deposit (EMD)", "Performance Bank Guarantee").
  - "amount": The amount required (e.g., "₹ 2,50,000" or "10% of contract value").
  - "mode": The acceptable payment modes (e.g., "Demand Draft (DD)", "Bank Guarantee (BG)", "Online E-Payment").
- "timeline": An array of objects, where each object has:
  - "task": The step to be completed (e.g., "Submit pre-bid queries", "Request Bank Guarantee from bank", "Final online upload").
  - "days_before_deadline": An integer representing how many days before the tender deadline this task should be completed (e.g., 10, 5, 1).
- "red_flags": An array of strings highlighting critical, high-risk, or unusual clauses in the tender (e.g., "Severe Liquidated Damages clause (1% per week of delay)", "Strict local content / Make in India certification required").`;

  const userPrompt = `Company Profile:
${JSON.stringify(profile, null, 2)}

Tender Details:
Title: ${tender.title}
Authority: ${tender.authority}
Category: ${tender.work_category}
Value Bucket: ${tender.value_bucket}
Deadline: ${tender.deadline}
Summary: ${tender.summary}
Eligibility Hints: ${JSON.stringify(tender.eligibility_hints)}`;

  return callClaude<AIChecklistResponse>(
    MODEL_SCORING,
    'Checklist Generation',
    systemPrompt,
    userPrompt,
    true
  );
}

