// app/api/ai-refine/route.js
export async function POST(req) {
    try {
        const { text } = await req.json();
        const apiKey = process.env.GEMINI_API_KEY;

        if (!apiKey) {
            return Response.json({ error: 'GEMINI_API_KEY not set' }, { status: 500 });
        }

        const prompt = `You are a legal document assistant. Your job is to process the following legal document text and identify all variable fields that should be filled in per-client.

STEP 1 — ADDRESS RULES:
- If address refers to where the CLIENT LIVES (e.g. "residing at", "r/o", "native of"), use {{current_address}} or {{permanent_address}}.
- If address refers to a PROPERTY being sold/licensed/transacted (e.g. "property bearing", "situated at", "schedule of property", "plot no.", "survey no."), consolidate ALL property location details (door no., building, street, taluk, district, pincode) into ONE token: {{property_address}}.

STEP 2 — RESERVED CLIENT TOKENS (use EXACTLY these for the primary client):
{{client_name}}, {{client_age}}, {{guardian_relation}}, {{guardian_name}}, {{current_address}}, {{permanent_address}}, {{aadhar_number}}, {{phone_number}}

STEP 3 — FOR ALL OTHER VARIABLES: use snake_case {{token}} format. Examples: {{loan_amount}}, {{cheque_number}}, {{court_name}}, {{case_number}}, {{hearing_date}}, {{property_address}}, {{survey_number}}.

OUTPUT RULES:
- Return ONLY the processed document text with {{placeholders}} inserted.
- Do NOT add any commentary, explanation, or markdown code blocks.
- Do NOT change the document structure or legal language.

DOCUMENT:
${text}`;

        let res = await fetch(
            `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash-lite:generateContent?key=${apiKey}`,
            {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    contents: [{ parts: [{ text: prompt }] }],
                    safetySettings: [
                        { category: "HARM_CATEGORY_HARASSMENT", threshold: "BLOCK_NONE" },
                        { category: "HARM_CATEGORY_HATE_SPEECH", threshold: "BLOCK_NONE" },
                        { category: "HARM_CATEGORY_SEXUALLY_EXPLICIT", threshold: "BLOCK_NONE" },
                        { category: "HARM_CATEGORY_DANGEROUS_CONTENT", threshold: "BLOCK_NONE" }
                    ]
                })
            }
        );

        let data = await res.json();

        // FALLBACK TO GROQ IF GEMINI QUOTA EXCEEDED (429)
        const isQuotaExceeded = res.status === 429 || data.error?.code === 429;
        if (isQuotaExceeded && process.env.GROQ_API_KEY) {
            console.warn("Gemini quota exceeded. Falling back to Groq...");
            res = await fetch("https://api.groq.com/openai/v1/chat/completions", {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${process.env.GROQ_API_KEY}`
                },
                body: JSON.stringify({
                    model: "llama-3.3-70b-versatile",
                    messages: [
                        { role: "system", content: "You are a legal document expert. Output ONLY the raw processed document text with no commentary, no markdown, no preamble." },
                        { role: "user", content: prompt }
                    ],
                    temperature: 0.1
                })
            });
            data = await res.json();
            const result = data.choices?.[0]?.message?.content || '';
            const cleaned = result.replace(/^```(?:html)?\n?/, '').replace(/\n?```$/, '');
            return Response.json({ result: cleaned });
        }

        if (data.promptFeedback?.blockReason || !data.candidates || data.candidates.length === 0) {
            console.error("Gemini rejected or failed.", data);
            return Response.json({ error: data.error?.message || "AI Refinement failed." }, { status: 500 });
        }

        const result = data.candidates[0].content.parts[0].text || '';
        const cleaned = result.replace(/^```(?:html)?\n?/, '').replace(/\n?```$/, '');
        return Response.json({ result: cleaned });
    } catch (err) {
        console.error("AI ROUTE ERROR:", err);
        return Response.json({ error: err.message }, { status: 500 });
    }
}
