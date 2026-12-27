// Single place that talks to the Claude API. The key stays on the server.
const { HttpError } = require('../lib/httpError');

async function callClaude({ model, maxTokens, content, messages, system, label, unavailableMessage, failedMessage }) {
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) {
    console.error(`[${label}] ANTHROPIC_API_KEY is not set. Restart the server after setting it.`);
    throw new HttpError(503, unavailableMessage);
  }

  let response;
  try {
    response = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'x-api-key': apiKey,
        'anthropic-version': '2023-06-01',
      },
      body: JSON.stringify({
        model,
        max_tokens: maxTokens,
        system,
        messages: messages || [{ role: 'user', content }],
      }),
    });
  } catch (err) {
    console.error(`[${label}] network error:`, err.message);
    throw new HttpError(503, failedMessage);
  }

  if (!response.ok) {
    const body = await response.text();
    console.error(`[${label}] Claude API error ${response.status} (model ${model}):`, body.slice(0, 500));
    throw new HttpError(503, failedMessage);
  }

  const data = await response.json();
  return (data.content || []).filter((b) => b.type === 'text').map((b) => b.text).join('').trim();
}

module.exports = { callClaude };
