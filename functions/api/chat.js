/**
 * Cloudflare Pages Function (POST handler)
 * URL: /api/chat
 * リクエストのJSON: { "text": "（文字起こしテキスト）" }
 * レスポンスのJSON: { "suggestion": "（AIが提案した話題）" }
 */
export async function onRequest(context) {
    if (context.request.method !== 'POST') {
        return new Response('Method Not Allowed', { status: 405 });
    }

    // 環境変数からAPIキーを取得
    const GEMINI_API_KEY = context.env.GEMINI_API_KEY;
    if (!GEMINI_API_KEY) {
        return new Response(JSON.stringify({ error: 'GEMINI_API_KEY is not set in Cloudflare' }), {
            status: 500,
            headers: { 'Content-Type': 'application/json' },
        });
    }

    try {
        const requestData = await context.request.json();
        const inputText = requestData.text; // 文字起こしされたテキスト

        if (!inputText) {
            return new Response(JSON.stringify({ error: 'No text provided' }), {
                status: 400,
                headers: { 'Content-Type': 'application/json' },
            });
        }

        // Gemini API (gemini-2.5-flash) を呼び出す
        const geminiApiUrl = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${GEMINI_API_KEY}`;
        
        // AIへの指示 (プロンプト)
        const prompt = `あなたは優秀なラジオ番組の放送作家です。
以下のトーク内容（文字起こし）を踏まえて、この次に話すと盛り上がりそうな「話題のアイデア」と「その具体的なトーク内容の例」を3つ、簡潔に提案してください。

# トーク内容
"${inputText}"

# 次の話題の提案
`;

        const apiRequestBody = {
            contents: [
                {
                    parts: [{ text: prompt }]
                }
            ],
            // FREETと同じ安全設定
            safetySettings: [
                { category: "HARM_CATEGORY_HARASSMENT", threshold: "BLOCK_NONE" },
                { category: "HARM_CATEGORY_HATE_SPEECH", threshold: "BLOCK_NONE" },
                { category: "HARM_CATEGORY_SEXUALLY_EXPLICIT", threshold: "BLOCK_NONE" },
                { category: "HARM_CATEGORY_DANGEROUS_CONTENT", threshold: "BLOCK_NONE" },
            ],
        };

        const apiResponse = await fetch(geminiApiUrl, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(apiRequestBody),
        });

        if (!apiResponse.ok) {
            const errorBody = await apiResponse.json();
            throw new Error(errorBody.error?.message || `Gemini API error: ${apiResponse.status}`);
        }

        const responseData = await apiResponse.json();
        
        // AIの提案テキストを取得
        let suggestion = "AI suggestion not found.";
        if (responseData.candidates && responseData.candidates[0]?.content?.parts[0]?.text) {
            suggestion = responseData.candidates[0].content.parts[0].text;
        }

        // フロントエンドに翻訳結果を返す
        return new Response(JSON.stringify({ suggestion: suggestion.trim() }), {
            status: 200,
            headers: { 'Content-Type': 'application/json' },
        });

    } catch (error) {
        console.error('Error in function:', error);
        return new Response(JSON.stringify({ error: error.message }), {
            status: 500,
            headers: { 'Content-Type': 'application/json' },
        });
    }
}
