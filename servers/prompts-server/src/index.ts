import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import {
  ListPromptsRequestSchema,
  GetPromptRequestSchema,
} from "@modelcontextprotocol/sdk/types.js";

const server = new Server(
  {
    name: "mcp-prompts-server",
    version: "1.0.0",
  },
  {
    capabilities: {
      prompts: {},
    },
  }
);

server.setRequestHandler(ListPromptsRequestSchema, async () => {
  return {
    prompts: [
      {
        name: "code-review",
        description:
          "Generates a structured code review prompt covering correctness, style, performance, and security.",
        arguments: [
          {
            name: "code",
            description: "The source code to be reviewed.",
            required: true,
          },
          {
            name: "language",
            description: "The programming language of the code (e.g. TypeScript, Python).",
            required: true,
          },
        ],
      },
      {
        name: "explain-concept",
        description:
          "Generates an explanation prompt for a technical concept tailored to the specified audience level.",
        arguments: [
          {
            name: "concept",
            description: "The concept or topic to explain.",
            required: true,
          },
          {
            name: "audience",
            description: "The target audience level: beginner, intermediate, or advanced.",
            required: true,
          },
        ],
      },
      {
        name: "debug-error",
        description:
          "Generates a debugging prompt to help diagnose and resolve an error.",
        arguments: [
          {
            name: "error_message",
            description: "The error message or stack trace to debug.",
            required: true,
          },
          {
            name: "context",
            description:
              "Relevant context such as the code, environment, or steps that led to the error.",
            required: true,
          },
        ],
      },
    ],
  };
});

server.setRequestHandler(GetPromptRequestSchema, async (request) => {
  const { name, arguments: args } = request.params;

  switch (name) {
    case "code-review": {
      const { code, language } = args as { code: string; language: string };
      return {
        messages: [
          {
            role: "user",
            content: {
              type: "text",
              text: `Please perform a thorough code review of the following ${language} code. Structure your review with these four sections:

**1. Correctness**
- Does the code do what it is intended to do?
- Are there any logic errors, off-by-one mistakes, or incorrect assumptions?
- Are edge cases and error conditions handled properly?

**2. Style**
- Does the code follow idiomatic ${language} conventions and best practices?
- Is naming (variables, functions, types) clear and consistent?
- Is the code well-organised and easy to read?

**3. Performance**
- Are there any unnecessary computations, redundant iterations, or memory inefficiencies?
- Could any algorithms or data structures be improved for better performance?

**4. Security**
- Are there any input validation issues, injection vulnerabilities, or insecure defaults?
- Is sensitive data handled appropriately?
- Are dependencies or APIs used in a secure way?

For each issue you identify, please state the problem, explain why it matters, and suggest a concrete improvement.

\`\`\`${language}
${code}
\`\`\``,
            },
          },
        ],
      };
    }

    case "explain-concept": {
      const { concept, audience } = args as {
        concept: string;
        audience: string;
      };

      const audienceGuidance: Record<string, string> = {
        beginner:
          "Assume no prior knowledge of the topic. Use simple, everyday language and relatable analogies. Avoid jargon; when technical terms are necessary, define them clearly. Focus on building a solid mental model before introducing details.",
        intermediate:
          "Assume familiarity with the broader field but not necessarily this specific concept. You may use standard technical vocabulary. Provide a clear definition, explain how the concept fits into what the audience already knows, and cover common use cases.",
        advanced:
          "Assume strong domain expertise. You may use precise technical language without simplification. Focus on nuance, trade-offs, edge cases, and deeper implementation details. Highlight areas of ongoing debate or recent developments where relevant.",
      };

      const guidance =
        audienceGuidance[audience.toLowerCase()] ?? audienceGuidance["intermediate"];

      return {
        messages: [
          {
            role: "user",
            content: {
              type: "text",
              text: `Please explain the following concept: **${concept}**

Target audience: ${audience}

${guidance}

Structure your explanation as follows:
1. **Overview** — A concise, one-paragraph summary of what the concept is.
2. **How it works** — A deeper explanation of the mechanics or principles involved.
3. **Why it matters** — Practical significance and real-world applications.
4. **Example** — A concrete, illustrative example appropriate for the audience level.
5. **Common misconceptions** (if any) — Briefly address frequent misunderstandings.`,
            },
          },
        ],
      };
    }

    case "debug-error": {
      const { error_message, context } = args as {
        error_message: string;
        context: string;
      };
      return {
        messages: [
          {
            role: "user",
            content: {
              type: "text",
              text: `I need help debugging the following error. Please analyse it systematically and help me resolve it.

**Error message / stack trace:**
\`\`\`
${error_message}
\`\`\`

**Context (code, environment, steps to reproduce):**
\`\`\`
${context}
\`\`\`

Please structure your response as follows:

**1. Error interpretation**
Explain what the error means in plain language. What has gone wrong, and where in the code is it originating?

**2. Most likely root causes**
List the most probable causes of this error in order of likelihood, with a brief explanation for each.

**3. Diagnostic steps**
Suggest concrete steps (e.g. logging, inspection, tests) to confirm or rule out each root cause.

**4. Recommended fix**
Provide the most likely fix with a clear explanation of why it resolves the issue. Include corrected code where applicable.

**5. Prevention**
Suggest practices or patterns that would prevent this class of error in the future.`,
            },
          },
        ],
      };
    }

    default:
      throw new Error(`Unknown prompt: ${name}`);
  }
});

const transport = new StdioServerTransport();
await server.connect(transport);
