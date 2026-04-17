import readline from 'node:readline/promises';
import { Groq } from 'groq-sdk';
import { tavily } from '@tavily/core';

const client = new Groq({ apiKey: process.env.GROQ_API_KEY });
const tvly = tavily({ apiKey: process.env.TAVILY_API_KEY });
const rl = readline.createInterface(process.stdin, process.stdout);

try {
  const messages = [
    {
      role: 'system',
      content: `You are a helpful assistant. Your task is to answer the questions. 
         You have access to the following tools:
         1) webSearch({query}: {query: string}) This function can be used to fetch the latest results from the web for a given query.
         `,
    },
  ];
  while (true) {
    const question = await rl.question('You: ');

    if (question === 'exit') {
      break;
    }

    messages.push({
      role: 'user',
      content: question,
    });

    while (true) {
      const completions = await client.chat.completions.create({
        model: 'llama-3.3-70b-versatile',
        temperature: 0,
        messages,
        tool_choice: 'auto',
        tools: [
          {
            type: 'function',
            function: {
              name: 'webSearch',
              description: 'This function can be used to fetch the latest results from the web using a search query',
              parameters: {
                type: 'object',
                properties: {
                  query: {
                    type: 'string',
                    description: 'The search query to search the web',
                  },
                },
                required: ['query'],
              },
            },
          },
        ],
      });
      const message = completions.choices[0].message;
      messages.push(message);

      if (!message?.tool_calls) {
        console.log('Assistant: ', message.content);
        break;
      }

      for (let toolCall of message.tool_calls) {
        const toolName = toolCall.function.name;
        const toolCallId = toolCall.id;
        const toolArgs = toolCall.function.arguments;

        if (toolName === 'webSearch') {
          const result = await webSearch(JSON.parse(toolArgs));
          messages.push({
            tool_call_id: toolCallId,
            role: 'tool',
            name: toolName,
            content: result,
          });
        }
      }
    }
  }
  rl.close();
} catch (error) {
  console.log(error);
  process.exit(1);
}

async function webSearch({ query }) {
  const response = await tvly.search(query);
  return response?.results?.map((res) => res.content).join('\n\n');
}
