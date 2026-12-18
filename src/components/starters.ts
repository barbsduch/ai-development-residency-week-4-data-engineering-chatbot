export const starters = [
  {
    title: "What suits me?",
    question: "What do you enjoy doing?",
    hint: "An interest, hobby or activity…",
    examples: ["Helping people", "Solving puzzles", "Making things"],
    build: (value: string) =>
      `I enjoy ${value}. Which careers could suit me, and why?`,
    unsure:
      "What careers might suit me? Ask me one simple question at a time to help me discover what I enjoy.",
  },
  {
    title: "How do I start?",
    question: "Which job or field interests you?",
    hint: "A job title or field…",
    examples: ["Healthcare", "Skilled trades", "Technology"],
    build: (value: string) =>
      `I’m interested in ${value}. What training would I need, and how could I get started?`,
    unsure:
      "Which jobs can I get with little or no experience? Show me a few different kinds of work and what it takes to start.",
  },
  {
    title: "What pays well?",
    question: "What would you like to compare?",
    hint: "Jobs, a field or a yearly pay goal…",
    examples: [
      "$60,000 a year",
      "Jobs without a degree",
      "Nursing vs. teaching",
    ],
    build: (value: string) =>
      `I’m looking at ${value}. How do the options compare on pay, job growth and training?`,
    unsure:
      "Which careers pay well and are growing? Compare a few options at different levels of training.",
  },
  {
    title: "What’s next?",
    question: "What experience or skills can you build on?",
    hint: "A past role, skill or experience…",
    examples: ["Customer service", "Caregiving", "Organizing events"],
    build: (value: string) =>
      `I have experience in ${value}. What other jobs could use those skills, and what would I need to learn?`,
    unsure:
      "How can I explore a career change? Ask me one question at a time to uncover skills I could use in a new role.",
  },
];

export const ideas = [
  "Which jobs combine creativity and problem-solving?",
  "What careers involve working outdoors?",
  "Which growing careers can I enter without a four-year degree?",
  "What jobs involve helping people one-on-one?",
  "Which hands-on careers offer paid training on the job?",
  "What skills can I use across different industries?",
  "How do careers in design and engineering compare day to day?",
];
