console.log("app.js loaded");

const textarea = document.getElementById("request-text");
const button = document.getElementById("analyze-btn");
const output = document.getElementById("output");

console.log(textarea, button, output);

button.addEventListener("click", () => {
  const text = textarea.value.trim();

  if (text === "") {
    output.textContent = "Please paste a client request first.";
    return;
  }

  output.textContent = `You submitted ${text.length} characters.`;
});

const sampleAnalysis = {
  requirements: [
    {
      title: "Modern website",
      description: "The client wants a modern-looking website.",
      priority: "critical",
      evidence: [{ quote: "Build a modern website", start_offset: 0, end_offset: 22, status: "exact" }],
    },
  ],
  ambiguities: [
    {
      phrase: "quickly",
      explanation: "No timeline is given, so 'quickly' has no defined meaning.",
      decision_needed: "What is the deadline?",
    },
  ],
  missing_information: [
    { field_name: "Budget", explanation: "No budget was mentioned.", importance: "critical" },
  ],
  contradictions: [],
  questions: [
    { question_text: "What is the deadline for launch?", priority: "critical" },
  ],
};

function renderResults(data) {
  output.innerHTML = "";

  const sections = [
    { title: "Confirmed requirements", items: data.requirements, render: (r) => `${r.title}: ${r.description}` },
    { title: "Unclear", items: data.ambiguities, render: (a) => `"${a.phrase}": ${a.explanation}` },
    { title: "Missing (to be confirmed)", items: data.missing_information, render: (m) => `${m.field_name}: ${m.explanation}` },
    { title: "Contradictions", items: data.contradictions, render: (c) => c.explanation },
    { title: "Questions for client", items: data.questions, render: (q) => q.question_text },
  ];

  for (const section of sections) {
    const heading = document.createElement("h3");
    heading.textContent = section.title;
    output.appendChild(heading);

    if (section.items.length === 0) {
      const empty = document.createElement("p");
      empty.textContent = "None found.";
      output.appendChild(empty);
      continue;
    }

    const list = document.createElement("ul");
    for (const item of section.items) {
      const li = document.createElement("li");
      li.textContent = section.render(item);
      list.appendChild(li);
    }
    output.appendChild(list);
  }
}
button.addEventListener("click", () => {
  const text = textarea.value.trim();

  if (text === "") {
    output.textContent = "Please paste a client request first.";
    return;
  }

  renderResults(sampleAnalysis);
});