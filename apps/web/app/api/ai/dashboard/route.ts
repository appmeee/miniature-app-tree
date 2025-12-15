
import { NextResponse } from 'next/server';
import { GoogleGenerativeAI } from '@google/generative-ai';

// Initialize Gemini
const genAI = new GoogleGenerativeAI(process.env.GOOGLE_GENERATIVE_AI_API_KEY || '');

export async function POST(req: Request) {
    try {
        const { query, messages } = await req.json();

        if (!messages || !Array.isArray(messages)) {
            return NextResponse.json({ error: 'Messages array is required' }, { status: 400 });
        }

        // Heuristic Fallback (Logic-based generation)
        // We strive for Real AI, but reliable code > broken AI
        const generateHeuristicDashboard = () => {
            const lowerQuery = query.toLowerCase();

            // METRICS DASHBOARD
            if (lowerQuery.includes('stat') || lowerQuery.includes('metric') || lowerQuery.includes('count') || lowerQuery.includes('overview')) {
                return {
                    type: 'metrics',
                    title: 'Inbox Analytics',
                    description: 'Key metrics from your recent conversations.',
                    data: {
                        metrics: [
                            { label: 'Total Messages', value: messages.length, trend: 'up', change: 12 },
                            { label: 'Urgent Items', value: messages.filter((m: any) => m.priority === 1).length, trend: 'down', change: 5, color: 'text-red-500' },
                            { label: 'Action Items', value: Math.floor(messages.length * 0.3), trend: 'up', change: 8 }, // Simulated
                            { label: 'Response Rate', value: '94%', trend: 'neutral', change: 0 }
                        ]
                    }
                };
            }

            // KANBAN DASHBOARD (Default)
            // Group by either inferred status or just source
            const todo = messages.filter((m: any) => m.priority <= 2);
            const inProgress = messages.filter((m: any) => m.priority === 3);
            const done = messages.filter((m: any) => m.priority > 3);

            return {
                type: 'kanban',
                title: 'Priority Kanban',
                description: `Visualizing ${messages.length} messages by urgency level.`,
                data: {
                    columns: [
                        { id: 'todo', title: 'To Do (Urgent)', messageIds: todo.map((m: any) => m.id) },
                        { id: 'progress', title: 'In Review', messageIds: inProgress.map((m: any) => m.id) },
                        { id: 'done', title: 'Done / Low Priority', messageIds: done.map((m: any) => m.id) }
                    ],
                    messages: messages // Pass full objects so widget can render cards
                }
            };
        };

        // If API key is present, try Real AI
        if (process.env.GOOGLE_GENERATIVE_AI_API_KEY) {
            try {
                const model = genAI.getGenerativeModel({ model: 'gemini-pro' });

                const prompt = `
            You are a UI Generator. I will give you a list of messages and a user request.
            You must return a JSON object compatible with my Dashboard Renderer.
            
            My Renderer supports two types: 'kanban' and 'metrics'.
            
            Schema for 'kanban':
            {
              "type": "kanban",
              "title": "String",
              "description": "String",
              "data": {
                 "columns": [
                    { "id": "c1", "title": "Column Title", "messageIds": ["msg1", "msg2"] }
                 ],
                 "messages": [] // I will populate this, you strictly return the config structure but include the 'messages' array as empty in your JSON
              }
            }
            
            Schema for 'metrics':
            {
              "type": "metrics",
              "title": "String",
              "description": "String",
              "data": {
                 "metrics": [
                    { "label": "Label", "value": "Value", "trend": "up"|"down"|"neutral", "change": Number }
                 ]
              }
            }

            User Query: "${query}"
            Message Context: ${JSON.stringify(messages.slice(0, 15).map((m: any) => ({ id: m.id, content: m.content.substring(0, 50), priority: m.priority })))}
            
            Return ONLY valid JSON.
            `;

                const result = await model.generateContent(prompt);
                const response = result.response;
                const text = response.text();

                // Clean JSON (remove markdown code blocks if present)
                const cleanText = text.replace(/```json/g, '').replace(/```/g, '').trim();
                const aiConfig = JSON.parse(cleanText);

                // Hydrate messages for Kanban (AI only returns IDs usually, but we need full objects)
                if (aiConfig.type === 'kanban' && aiConfig.data) {
                    aiConfig.data.messages = messages; // Re-attach full message objects
                }

                return NextResponse.json({ config: aiConfig });

            } catch (error) {
                console.error('Gemini Generation Failed, falling back to heuristic:', error);
                // Fallthrough to heuristic
            }
        }

        const config = generateHeuristicDashboard();
        return NextResponse.json({ config });

    } catch (error) {
        console.error('Dashboard API Error:', error);
        return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
    }
}
