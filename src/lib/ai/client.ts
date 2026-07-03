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
